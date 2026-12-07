import { useEffect, useRef, useState } from 'react'
import { startBoard, type Board, type Place } from './board/controller.ts'
import { BLEED, BOARD, DISTRICTS, LEGS, STOPS, type StopId } from './board/layout.ts'
import { site } from './content/site.ts'
import { Career, CaseStudy, Contact, Intro, Projects, Work } from './sections.tsx'
import { setMode, toggleTheme, useMode } from './settings.ts'

/** A line through the points with its corners rounded, as a route is drawn. */
function routePath(points: [number, number][], radius = 34) {
  return points
    .map(([x, y], index) => {
      const before = points[index - 1]
      const after = points[index + 1]
      if (!before) return `M${x} ${y}`
      if (!after) return `L${x} ${y}`
      const toward = ([px, py]: [number, number]) => {
        const length = Math.hypot(px - x, py - y)
        const r = Math.min(radius, length / 2)
        return `${x + ((px - x) / length) * r} ${y + ((py - y) / length) * r}`
      }
      return `L${toward(before)}Q${x} ${y} ${toward(after)}`
    })
    .join('')
}

/** How far in from the ground's edge its contour lines fade out. */
const FADE = { x: 620, y: 500 }

/** The board's ground: contour lines, and the route from stop to stop with each stop's number. */
function Ground() {
  const width = BOARD.w + 2 * BLEED.x
  const height = BOARD.h + 2 * BLEED.y
  return (
    <svg className="ground" viewBox={`${-BLEED.x} ${-BLEED.y} ${width} ${height}`} style={{ '--x': -BLEED.x, '--y': -BLEED.y, '--w': width }} aria-hidden="true">
      <defs>
        <linearGradient id="ground-fade-x">
          <stop className="ground-fade" />
          <stop className="ground-fade" offset="1" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ground-fade-y" x2="0" y2="1">
          <stop className="ground-fade" />
          <stop className="ground-fade" offset="1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <use href="./maps/ground.svg#plain" className="contour" />
      <use href="./maps/ground.svg#index" className="contour contour-index" />
      {/* The lines fade into the bare ground toward each edge, so the ground has no visible end. */}
      {[undefined, `translate(${BOARD.w}) scale(-1 1)`].map((mirror) => (
        <rect key={mirror ?? ''} x={-BLEED.x} y={-BLEED.y} width={FADE.x} height={height} fill="url(#ground-fade-x)" transform={mirror} />
      ))}
      {[undefined, `translate(0 ${BOARD.h}) scale(1 -1)`].map((mirror) => (
        <rect key={mirror ?? ''} x={-BLEED.x} y={-BLEED.y} width={width} height={FADE.y} fill="url(#ground-fade-y)" transform={mirror} />
      ))}
      <g className="legs">
        {LEGS.map((leg) => {
          const [x, y] = leg.points[leg.points.length - 1]
          const from = leg.points[leg.points.length - 2]
          // The side of its stop the number is on: zoomed out it grows, and moves that way to stay clear of the stop.
          const side = from && from[0] > x ? 1 : -1
          return (
            <g key={leg.to}>
              <path d={routePath(leg.points)} />
              <g className="leg-number" style={{ '--side': side }}>
                <circle cx={x} cy={y} r="22" />
                <text x={x} y={y} dy="8">
                  {STOPS.findIndex((stop) => stop.id === leg.to) + 1}
                </text>
              </g>
            </g>
          )
        })}
      </g>
    </svg>
  )
}

/** The whole board in small: its districts and the route. The controller draws the window's outline into `view`. */
function Miniature({ view, ...props }: React.SVGProps<SVGSVGElement> & { view?: React.Ref<SVGRectElement> }) {
  const margin = 220
  return (
    <svg viewBox={`${-margin} ${-margin} ${BOARD.w + 2 * margin} ${BOARD.h + 2 * margin}`} aria-hidden="true" {...props}>
      {DISTRICTS.map((district) => (
        <rect key={district.id} x={district.x} y={district.y} width={district.w} height={district.h} rx="40" className={district.id === 'intro' ? 'mini-block mini-intro' : 'mini-block'} />
      ))}
      {LEGS.map((leg) => (
        <path key={leg.to} d={routePath(leg.points)} className="mini-leg" />
      ))}
      {view && <rect ref={view} className="mini-view" rx="30" />}
    </svg>
  )
}

const Chevron = ({ back = false }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="icon">
    <path d={back ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5'} />
  </svg>
)

export function App() {
  const mode = useMode()
  const viewport = useRef<HTMLElement>(null)
  const boardElement = useRef<HTMLDivElement>(null)
  const minimap = useRef<SVGSVGElement>(null)
  const minimapView = useRef<SVGRectElement>(null)
  const board = useRef<Board | null>(null)
  /** Where the board opens when the reader comes to it from the page. */
  const startAt = useRef<StopId | undefined>(undefined)
  const [place, setPlace] = useState<Place>({ stop: 0, first: true, last: false })

  useEffect(() => {
    if (mode !== 'board' || !viewport.current || !boardElement.current) return
    const started = startBoard(
      { viewport: viewport.current, board: boardElement.current, minimap: minimap.current, minimapView: minimapView.current },
      { start: startAt.current, onStop: setPlace },
    )
    board.current = started
    return () => {
      started.destroy()
      board.current = null
    }
  }, [mode])

  function readAsPage() {
    const stop = board.current?.stop() ?? 'intro'
    setMode('page')
    // The address held a board view; as a page it names the section instead.
    history.replaceState(null, '', stop === 'intro' ? location.pathname + location.search : `#${stop}`)
    requestAnimationFrame(() => document.getElementById(stop)?.scrollIntoView({ behavior: 'instant' }))
  }

  function viewAsBoard() {
    // Open the board on the section the reader has scrolled to.
    const reading = STOPS.findLast(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight / 2)
    startAt.current = reading?.id ?? 'intro'
    scrollTo({ top: 0, behavior: 'instant' })
    setMode('board')
  }

  return (
    <>
      <header className="bar">
        <a className="wordmark" href="#intro">
          {site.name}
        </a>
        <nav className="bar-nav page-only" aria-label="Sections">
          {site.nav.map((link) => (
            <a key={link.label} href={'hash' in link.target ? `#${link.target.hash}` : '#intro'}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="bar-tools needs-js">
          <button type="button" className="tool page-only" onClick={viewAsBoard} aria-label="View as a board">
            <span className="tool-long">View as a board</span>
            <span className="tool-short">Board</span>
          </button>
          <button type="button" className="tool board-only" onClick={readAsPage}>
            Read as a page
          </button>
          <button type="button" className="tool tool-icon" onClick={toggleTheme} aria-label="Switch between light and dark">
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="icon">
              <circle cx="10" cy="10" r="6.5" />
              <path d="M10 3.5a6.5 6.5 0 0 1 0 13z" className="icon-fill" />
            </svg>
          </button>
        </div>
      </header>

      <div className="route board-only" role="group" aria-label="Guided route">
        <button type="button" className="tool tool-icon" onClick={() => board.current?.previous()} disabled={place.first} aria-label="Previous stop">
          <Chevron back />
        </button>
        <label className="route-stop">
          <span className="route-count">
            {place.stop + 1} / {STOPS.length}
          </span>
          <span className="route-name">{STOPS[place.stop].name}</span>
          <select aria-label="Go to a stop" value={place.stop} onChange={(event) => board.current?.goTo(Number(event.target.value))}>
            {STOPS.map((stop, index) => (
              <option key={stop.id} value={index}>
                {index + 1}. {stop.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="tool route-next" onClick={() => board.current?.next()} disabled={place.last}>
          Next
          <kbd>Space</kbd>
          <Chevron />
        </button>
      </div>

      <div className="zoom board-only" role="group" aria-label="Zoom">
        <button type="button" className="tool tool-icon" onClick={() => board.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="icon">
            <path d="M3 8h10" />
          </svg>
        </button>
        <button type="button" className="tool tool-icon" onClick={() => board.current?.zoomBy(1.5)} aria-label="Zoom in">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="icon">
            <path d="M3 8h10M8 3v10" />
          </svg>
        </button>
        <button type="button" className="tool" onClick={() => board.current?.fit()}>
          Fit
        </button>
      </div>

      <Miniature ref={minimap} view={minimapView} className="minimap board-only" />

      <main ref={viewport} className="viewport">
        <div ref={boardElement} className="board" style={{ '--board-w': BOARD.w, '--board-h': BOARD.h }}>
          <Ground />
          <Intro />
          <button type="button" className="invite page-only needs-js" onClick={viewAsBoard}>
            <Miniature />
            <span>View as a board</span>
          </button>
          <Career />
          <Work />
          <CaseStudy />
          <Projects />
          <Contact />
        </div>
      </main>
    </>
  )
}
