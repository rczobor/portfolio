import { useEffect, useRef, useState } from 'react'
import { home } from './content/home.ts'
import { site } from './content/site.ts'
import { Document } from './Document.tsx'
import { rowOf, takeRead, WIDE } from './focus.ts'
import { PageIcon, PanelsIcon, SearchIcon, ThemeIcon } from './icons.tsx'
import { ITEM_IDS, type ItemId } from './items.ts'
import { Layers } from './Layers.tsx'
import { href } from './links.tsx'
import { Palette } from './Palette.tsx'
import { getState, open, select, setView, useStore } from './store.ts'
import { toggleTheme } from './theme.ts'
import { writeHash } from './url-state.ts'
import { Viewport } from './Viewport.tsx'

/** True when the three panels are on screen; false when the page is one scrolling column. */
const panels = () => matchMedia(WIDE).matches && getState().view === 'editor'

export function App() {
  const [ready, setReady] = useState(false)
  const [searching, setSearching] = useState(false)
  useEffect(() => setReady(true), [])
  useShortcuts(setSearching)
  useSelectionFollowsPage()

  return (
    <div className="app">
      <TopBar ready={ready} onSearch={() => setSearching(true)} />
      <Layers ready={ready} />
      <Viewport />
      <Document />
      <StatusBar />
      <Palette open={searching} onClose={() => setSearching(false)} />
    </div>
  )
}

function TopBar({ ready, onSearch }: { ready: boolean; onSearch(): void }) {
  const view = useStore((state) => state.view)
  const mac = ready && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <header className="bar">
      <h1 className="name">
        <a href="#about">
          <span className="mark" aria-hidden="true">
            RC
          </span>
          {site.name}
        </a>
      </h1>
      {/* The labels are also the names: on a phone the words are hidden and only the icons show. */}
      <button type="button" className="search live" onClick={onSearch} aria-label="Search" aria-keyshortcuts="Control+K Meta+K">
        <SearchIcon />
        <span>Search</span>
        <kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <div className="tools">
        <div className="views live" role="group" aria-label="View">
          <button type="button" aria-label="Editor" aria-pressed={view === 'editor'} onClick={() => setView('editor')}>
            <PanelsIcon />
            <span>Editor</span>
          </button>
          <button type="button" aria-label="Document" aria-pressed={view === 'doc'} onClick={() => setView('doc')}>
            <PageIcon />
            <span>Document</span>
          </button>
        </div>
        <button type="button" className="icon-button live" aria-label="Theme" onClick={toggleTheme}>
          <ThemeIcon />
        </button>
        <a className="button cv" href={href(home.hero.secondary.target)}>
          {home.hero.secondary.label}
        </a>
      </div>
    </header>
  )
}

/** The foot of the editor: the page's state as its link, which is the whole of what a shared link carries. */
function StatusBar() {
  const state = useStore((state) => state)
  const [copied, setCopied] = useState(false)
  const hash = writeHash(state)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(hash, location.href).href)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // No clipboard here (an insecure page, or permission refused): the link is on screen to copy by hand.
    }
  }
  return (
    <footer className="status live">
      <code className="status-link">{hash}</code>
      <button type="button" onClick={copy}>
        {copied ? 'Copied' : 'Copy link'}
      </button>
      {state.opened && <span className="status-note">Opened a v{state.opened} link as v2</span>}
      <p className="keys">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> select
        </span>
        <span>
          <kbd>Enter</kbd> read
        </span>
        <span>
          <kbd>Esc</kbd> back
        </span>
      </p>
    </footer>
  )
}

function useShortcuts(setSearching: (update: (open: boolean) => boolean) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearching((open) => !open)
        return
      }
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]') || !panels()) return
      // Escape steps back: from the text or the map to the list, and from the list to nothing selected.
      const { sel } = getState()
      const inList = document.activeElement?.closest('.layers')
      if (!inList && document.activeElement !== document.body) rowOf(sel)?.focus()
      else if (sel !== 'about') {
        open('#about')
        rowOf('about')?.focus()
      }
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [setSearching])
}

/**
 * Keeps the page and the selection together.
 *
 * In the panels, a new selection starts the inspector at its top and never leaves the
 * keyboard on something that has just been hidden. In the scrolling column it is the other
 * way round as well: the item being read becomes the selection, which is what moves the map.
 */
function useSelectionFollowsPage() {
  const jump = useStore((state) => state.jump)
  const view = useStore((state) => state.view)
  /**
   * True while the page is on its way to a selection made on purpose. Until it has come to
   * rest the items it passes are not selected, and neither is the one above the target
   * when the page is too short to bring the target to the top.
   */
  const travelling = useRef(false)
  const rest = useRef(0)
  const settle = () => {
    clearTimeout(rest.current)
    rest.current = window.setTimeout(() => {
      travelling.current = false
    }, 160)
  }

  /** In the column, brings the selected item to the top of the page. */
  const arrive = () => {
    const { sel } = getState()
    travelling.current = true
    settle()
    if (sel === 'about') scrollTo(0, 0)
    else document.getElementById(sel)?.scrollIntoView()
  }

  useEffect(() => {
    const { sel } = getState()
    const item = document.getElementById(sel)
    if (!item) return
    const read = takeRead()
    if (panels()) {
      const inspector = document.querySelector('.doc')
      if (inspector) inspector.scrollTop = 0
      rowOf(sel)?.scrollIntoView({ block: 'nearest' })
      const active = document.activeElement
      const stranded = !active || active === document.body || (inspector?.contains(active) && !item.contains(active))
      // Not on arrival: a page that has just loaded leaves the keyboard where the browser put it.
      if (read || (stranded && jump > 1)) item.querySelector<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true })
    } else arrive()
  }, [jump, view])

  // A window narrowed from the panels to the column (a tablet turned upright) keeps its place.
  useEffect(() => {
    const wide = matchMedia(WIDE)
    const onChange = () => {
      if (!wide.matches && getState().view === 'editor') arrive()
    }
    wide.addEventListener('change', onChange)
    return () => wide.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    let queued = 0
    const spy = () => {
      queued = 0
      if (panels()) return
      const map = document.querySelector('.viewport')
      const top = (map?.clientHeight ? map : document.querySelector('.bar'))?.getBoundingClientRect().bottom ?? 0
      // An item is being read once its start is a third of the way down what is left of the screen.
      const line = top + Math.max(96, (innerHeight - top) * 0.33)
      let current: ItemId = ITEM_IDS[0]
      for (const id of ITEM_IDS) {
        const item = document.getElementById(id)
        if (item && item.getBoundingClientRect().top <= line) current = id
      }
      select(current, 'scroll')
    }
    const onScroll = () => {
      if (travelling.current) settle()
      else queued ||= requestAnimationFrame(spy)
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(queued)
      clearTimeout(rest.current)
      removeEventListener('scroll', onScroll)
    }
  }, [])
}
