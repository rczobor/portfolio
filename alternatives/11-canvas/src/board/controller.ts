// Drives the board: turns pointer, wheel, touch and keyboard input into camera moves and
// writes the result as one CSS transform on the board element. Nothing here re-renders
// React; the few things the interface shows (current stop) come back through `onStop`.
import {
  contains,
  detailAt,
  easeInOut,
  flight,
  formatView,
  frame,
  insetsFor,
  limit,
  pad,
  parseView,
  union,
  zoomAbout,
  type Size,
  type View,
} from './camera.ts'
import { BOARD, STOPS, STOP_PADDING, STOP_ZOOM, type Rect, type StopId } from './layout.ts'

const MAX_ZOOM = 2.5
/** Below this window width the route stops at single cards, not at whole groups. */
const NARROW = 700
/** Pixels a pointer must travel before a press becomes a drag. */
const DRAG_START = 5
/** How long a drag's speed takes to fall to about a third once it is let go, in milliseconds. */
const GLIDE = 300
const BOUNDS: Rect = { x: 0, y: 0, w: BOARD.w, h: BOARD.h }

type Step = { stop: number; rect: () => Rect }
/** One kind of movement in progress. Called every frame; returns false when it is done. */
type Motion = (now: number, elapsed: number) => boolean

/** Where the camera is on the route, for the controls that show it. */
export type Place = { stop: number; first: boolean; last: boolean }

export type Board = {
  next: () => void
  previous: () => void
  goTo: (stop: number) => void
  fit: () => void
  zoomBy: (factor: number) => void
  /** The stop the camera is on or nearest to. */
  stop: () => StopId
  destroy: () => void
}

export function startBoard(
  elements: { viewport: HTMLElement; board: HTMLElement; minimap: SVGSVGElement | null; minimapView: SVGRectElement | null },
  options: { start?: StopId; onStop: (place: Place) => void },
): Board {
  const { viewport, board, minimap, minimapView } = elements
  const root = document.documentElement
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const stopping = new AbortController()
  const { signal } = stopping

  let size: Size = { w: viewport.clientWidth, h: viewport.clientHeight }
  let view: View = { x: BOARD.w / 2, y: BOARD.h / 2, z: 1 }
  let motion: Motion | null = null
  let frameRequest = 0
  let lastFrame = 0
  let settleTimer = 0
  /** The route step the camera was last sent to, or -1 once the reader has moved it themselves. */
  let onStep = -1
  let reported = ''
  /**
   * During a flight, the zoom below which the detail drawn does not drop. A flight pulls
   * back on its way, often past where text is hidden; hiding it for that moment and
   * bringing it straight back would read as a blink.
   */
  let detailFloor = 0

  // ------------------------------------------------------------------ geometry

  /** An element's box in board pixels, whatever the camera is doing. */
  function boardRect(element: Element): Rect {
    const origin = board.getBoundingClientRect()
    const box = element.getBoundingClientRect()
    return { x: (box.left - origin.left) / view.z, y: (box.top - origin.top) / view.z, w: box.width / view.z, h: box.height / view.z }
  }

  const stopRect = (id: StopId) => union([...board.querySelectorAll(`[data-stop="${id}"]`)].map(boardRect))

  /**
   * The route. On a wide window it is the stops themselves; on a phone a stop's cards are
   * too small to read side by side, so each card marked `data-step` is a step of its own.
   */
  function steps(): Step[] {
    return STOPS.flatMap(({ id }, stop): Step[] => {
      const cards = size.w < NARROW ? [...board.querySelectorAll(`[data-stop="${id}"][data-step]`)] : []
      return cards.length ? cards.map((card) => ({ stop, rect: () => boardRect(card) })) : [{ stop, rect: () => stopRect(id) }]
    })
  }

  const viewOf = (rect: Rect) => frame(pad(rect, STOP_PADDING), size, insetsFor(size.w), STOP_ZOOM)
  const fitView = () => frame(pad(BOUNDS, 40), size, insetsFor(size.w), 1)
  /** No further out than the whole board: past that there is only less to see. */
  const limits = () => ({ min: fitView().z, max: MAX_ZOOM })

  // ------------------------------------------------------------------ drawing

  function draw() {
    const x = size.w / 2 - view.x * view.z
    const y = size.h / 2 - view.y * view.z
    board.style.transform = `translate(${x}px,${y}px) scale(${view.z})`
    const detail = detailAt(Math.max(view.z, detailFloor))
    if (root.dataset.detail !== detail) root.dataset.detail = detail
    if (minimapView) {
      minimapView.setAttribute('x', String(view.x - size.w / 2 / view.z))
      minimapView.setAttribute('y', String(view.y - size.h / 2 / view.z))
      minimapView.setAttribute('width', String(size.w / view.z))
      minimapView.setAttribute('height', String(size.h / view.z))
    }
  }

  /** Shows a view now, and tidies up shortly after the last change. */
  function show(next: View) {
    view = limit(next, BOUNDS, limits())
    // While it moves, let the compositor slide the board as one picture. Not when zoomed
    // far out: the browser would keep the whole board painted at full size for that.
    board.style.willChange = view.z >= 0.5 ? 'transform' : ''
    draw()
    clearTimeout(settleTimer)
    settleTimer = window.setTimeout(settle, 140)
  }

  function settle() {
    if (motion) return
    // Whole pixels, and no compositor layer: the text is repainted sharp at this zoom.
    const z = view.z
    view = { x: Math.round(view.x * z) / z, y: Math.round(view.y * z) / z, z }
    board.style.willChange = ''
    draw()
    history.replaceState(null, '', formatView(view))
    report()
  }

  /** Tells the interface where the camera is, when that has changed. */
  function report() {
    const route = steps()
    const stop = route[onStep]?.stop ?? stopNow()
    const place: Place = { stop, first: onStep === 0, last: onStep === route.length - 1 }
    const key = JSON.stringify(place)
    if (key === reported) return
    reported = key
    currentStop = stop
    options.onStop(place)
  }
  let currentStop = 0

  /**
   * The stop a camera the reader has moved is at: the nearest one. Zoomed out, where the
   * whole board is in view and no stop is nearer than another, the route keeps its place.
   */
  const stopNow = () => (reported && detailAt(view.z) === 'far' ? currentStop : nearestStop())

  function nearestStop() {
    let best = 0
    let bestDistance = Infinity
    STOPS.forEach(({ id }, index) => {
      const rect = stopRect(id)
      const distance = contains(rect, view.x, view.y) ? 0 : Math.hypot(rect.x + rect.w / 2 - view.x, rect.y + rect.h / 2 - view.y)
      if (distance < bestDistance) [best, bestDistance] = [index, distance]
    })
    return best
  }

  // ------------------------------------------------------------------ motion

  function run(next: Motion | null) {
    motion = next
    detailFloor = 0
    if (!motion || frameRequest) return
    lastFrame = performance.now()
    frameRequest = requestAnimationFrame(tick)
  }

  function tick(now: number) {
    frameRequest = 0
    const elapsed = Math.min(64, now - lastFrame)
    lastFrame = now
    if (motion && !motion(now, elapsed)) motion = null
    if (motion) frameRequest = requestAnimationFrame(tick)
  }

  /** Moves the camera to a view: a flight, or a cut for readers who asked for less motion. */
  function travel(to: View) {
    const target = limit(to, BOUNDS, limits())
    if (reducedMotion.matches) {
      run(null)
      show(target)
      return
    }
    const path = flight(view, target, size)
    const duration = Math.min(1100, Math.max(420, Math.abs(path.length) * 330))
    const started = performance.now()
    run((now) => {
      const t = Math.min(1, (now - started) / duration)
      if (t === 1) detailFloor = 0
      show(t < 1 ? path.at(easeInOut(t)) : target)
      return t < 1
    })
    detailFloor = Math.min(view.z, target.z)
  }

  function goToStep(index: number) {
    const route = steps()
    onStep = Math.min(route.length - 1, Math.max(0, index))
    report()
    travel(viewOf(route[onStep].rect()))
  }

  /** The step to count from: the one the camera is on, or the first step of the nearest stop. */
  function stepNow() {
    if (onStep >= 0) return onStep
    const nearest = stopNow()
    return steps().findIndex((step) => step.stop === nearest)
  }

  function zoomTo(zoom: number, anchor = { x: 0, y: 0 }) {
    onStep = -1
    const { min, max } = limits()
    const target = Math.min(max, Math.max(min, zoom))
    if (reducedMotion.matches) {
      run(null)
      show(zoomAbout(view, target, anchor))
      return
    }
    // Ease toward the target zoom; a second turn of the wheel simply moves the target.
    wheelTarget = { zoom: target, anchor }
    run((_now, elapsed) => {
      if (!wheelTarget) return false
      const done = Math.abs(Math.log(wheelTarget.zoom / view.z)) < 0.002
      const zoom = done ? wheelTarget.zoom : view.z * (wheelTarget.zoom / view.z) ** (1 - Math.exp(-elapsed / 70))
      show(zoomAbout(view, zoom, wheelTarget.anchor))
      if (done) wheelTarget = null
      return !done
    })
  }
  let wheelTarget: { zoom: number; anchor: { x: number; y: number } } | null = null

  /** Any input from the reader takes the camera over from whatever was moving it. */
  function interrupt() {
    wheelTarget = null
    run(null)
    onStep = -1
  }

  const fromMiddle = (event: { clientX: number; clientY: number }) => {
    const box = viewport.getBoundingClientRect()
    return { x: event.clientX - box.left - size.w / 2, y: event.clientY - box.top - size.h / 2 }
  }

  // ------------------------------------------------------------------ wheel and trackpad

  let lastWheel = 0
  let wheelIsMouse = false
  viewport.addEventListener(
    'wheel',
    (event) => {
      // The board owns the wheel only while it is on screen as a board; "Read as a page"
      // is always there to give scrolling back.
      event.preventDefault()
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.h : 1
      const dx = event.deltaX * scale
      const dy = event.deltaY * scale
      // A mouse wheel turns in big steps, a trackpad starts a gesture with small ones.
      // Decide once per gesture, so a fast swipe is not taken for a wheel half-way.
      if (event.timeStamp - lastWheel > 250) wheelIsMouse = event.deltaMode !== 0 || (event.deltaX === 0 && Math.abs(dy) >= 50)
      lastWheel = event.timeStamp

      if (event.ctrlKey || event.metaKey) {
        // A pinch on a trackpad arrives as Ctrl+wheel; so does a real Ctrl+wheel.
        interrupt()
        const { min, max } = limits()
        const zoom = Math.min(max, Math.max(min, view.z * Math.exp(-Math.max(-60, Math.min(60, dy)) * 0.01)))
        show(zoomAbout(view, zoom, fromMiddle(event)))
      } else if (wheelIsMouse) {
        const from = wheelTarget?.zoom ?? view.z
        run(null)
        zoomTo(from * 2 ** (-dy / 320), fromMiddle(event))
      } else {
        interrupt()
        show({ ...view, x: view.x + dx / view.z, y: view.y + dy / view.z })
      }
    },
    { passive: false, signal },
  )

  // Safari reports a trackpad pinch with its own events instead of Ctrl+wheel.
  let gestureZoom = 1
  const onGesture = (event: Event) => {
    event.preventDefault()
    if (!('scale' in event) || typeof event.scale !== 'number') return
    if (event.type === 'gesturestart') {
      interrupt()
      gestureZoom = view.z
    } else {
      const anchor = 'clientX' in event && typeof event.clientX === 'number' && 'clientY' in event && typeof event.clientY === 'number' ? fromMiddle({ clientX: event.clientX, clientY: event.clientY }) : { x: 0, y: 0 }
      const { min, max } = limits()
      show(zoomAbout(view, Math.min(max, Math.max(min, gestureZoom * event.scale)), anchor))
    }
  }
  viewport.addEventListener('gesturestart', onGesture, { signal })
  viewport.addEventListener('gesturechange', onGesture, { signal })

  // ------------------------------------------------------------------ drag, pinch, glide

  const pointers = new Map<number, { x: number; y: number }>()
  let press: { x: number; y: number; dragging: boolean } | null = null
  let speed = { x: 0, y: 0 }
  let lastMove = 0
  let pinchDistance = 0
  let swallowClick = false

  /** With a mouse, a press on text selects it and a press on a control uses it; the ground and the cards' own surface drag the board. */
  const TEXT = 'a, button, input, select, label, summary, p, li, dt, dd, h1, h2, h3, h4, figcaption, text'
  const startsDrag = (event: PointerEvent) =>
    event.pointerType !== 'mouse' ||
    event.button === 1 ||
    (event.button === 0 && (root.dataset.detail === 'far' || !(event.target instanceof Element && event.target.closest(TEXT))))

  viewport.addEventListener(
    'pointerdown',
    (event) => {
      swallowClick = false
      if (!startsDrag(event)) return
      if (event.button === 1) event.preventDefault()
      interrupt()
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointers.size === 1) {
        press = { x: event.clientX, y: event.clientY, dragging: false }
        speed = { x: 0, y: 0 }
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y)
        swallowClick = true
      }
    },
    { signal },
  )

  viewport.addEventListener(
    'pointermove',
    (event) => {
      const last = pointers.get(event.pointerId)
      if (!last) return
      const dx = event.clientX - last.x
      const dy = event.clientY - last.y
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (pointers.size === 2) {
        // Two fingers: the board follows their middle and scales with their spread.
        const [a, b] = [...pointers.values()]
        const distance = Math.hypot(a.x - b.x, a.y - b.y)
        const middle = fromMiddle({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })
        const { min, max } = limits()
        const zoom = Math.min(max, Math.max(min, (view.z * distance) / (pinchDistance || distance)))
        pinchDistance = distance
        const zoomed = zoomAbout(view, zoom, middle)
        show({ ...zoomed, x: zoomed.x - dx / 2 / zoom, y: zoomed.y - dy / 2 / zoom })
        return
      }
      if (!press || pointers.size !== 1) return
      if (!press.dragging) {
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_START) return
        press.dragging = true
        swallowClick = true
        // From here every move comes to the board, even outside the window.
        viewport.setPointerCapture(event.pointerId)
        viewport.classList.add('is-dragging')
        getSelection()?.removeAllRanges()
      }
      const elapsed = Math.max(1, event.timeStamp - lastMove)
      lastMove = event.timeStamp
      // A running average, so one jittery sample at the end does not decide the glide.
      speed = { x: speed.x * 0.7 + (dx / elapsed) * 0.3, y: speed.y * 0.7 + (dy / elapsed) * 0.3 }
      show({ ...view, x: view.x - dx / view.z, y: view.y - dy / view.z })
    },
    { signal },
  )

  const release = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return
    if (pointers.size === 1) {
      // One finger of a pinch lifted: carry on as a drag with the other, without a jump.
      const [rest] = [...pointers.values()]
      press = { x: rest.x, y: rest.y, dragging: true }
      speed = { x: 0, y: 0 }
      return
    }
    viewport.classList.remove('is-dragging')
    const wasDragging = press?.dragging
    press = null
    const stale = event.timeStamp - lastMove > 80
    if (!wasDragging || stale || reducedMotion.matches || Math.hypot(speed.x, speed.y) < 0.08) return
    // Let go while moving: the board glides on and slows down.
    let { x: vx, y: vy } = speed
    run((_now, elapsed) => {
      const decay = Math.exp(-elapsed / GLIDE)
      show({ ...view, x: view.x - (vx * elapsed) / view.z, y: view.y - (vy * elapsed) / view.z })
      vx *= decay
      vy *= decay
      return Math.hypot(vx, vy) > 0.02
    })
  }
  viewport.addEventListener('pointerup', release, { signal })
  viewport.addEventListener('pointercancel', release, { signal })

  viewport.addEventListener(
    'click',
    (event) => {
      if (swallowClick) {
        // The end of a drag is not a click on whatever was under it.
        swallowClick = false
        event.preventDefault()
        event.stopPropagation()
        return
      }
      const link = event.target instanceof Element ? event.target.closest('a') : null
      const fragment = link?.getAttribute('href')
      if (fragment?.startsWith('#')) {
        // A link to another part of the board flies there.
        const stop = STOPS.findIndex(({ id }) => id === fragment.slice(1))
        if (stop < 0) return
        event.preventDefault()
        goTo(stop)
      } else if (!link && root.dataset.detail === 'far') {
        // Zoomed out, a click on a place goes to it.
        const box = board.getBoundingClientRect()
        const x = (event.clientX - box.left) / view.z
        const y = (event.clientY - box.top) / view.z
        const stop = STOPS.findIndex(({ id }) => contains(pad(stopRect(id), 20), x, y))
        if (stop >= 0) goTo(stop)
      }
    },
    { capture: true, signal },
  )

  // ------------------------------------------------------------------ minimap

  if (minimap) {
    const moveTo = (event: PointerEvent) => {
      const box = minimap.getBoundingClientRect()
      const { x, y, width, height } = minimap.viewBox.baseVal
      interrupt()
      show({ ...view, x: x + ((event.clientX - box.left) / box.width) * width, y: y + ((event.clientY - box.top) / box.height) * height })
    }
    minimap.addEventListener(
      'pointerdown',
      (event) => {
        minimap.setPointerCapture(event.pointerId)
        moveTo(event)
      },
      { signal },
    )
    minimap.addEventListener('pointermove', (event) => minimap.hasPointerCapture(event.pointerId) && moveTo(event), { signal })
  }

  // ------------------------------------------------------------------ keyboard and focus

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return
      const target = event.target instanceof Element ? event.target : null
      // Keys a control needs for itself stay with it.
      if (target?.closest('input, select, textarea, [contenteditable]')) return
      const onButton = Boolean(target?.closest('button, summary'))
      const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey && !onButton)
      const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey && !onButton)
      if (forward) next()
      else if (back) previous()
      else if (event.key === '+' || event.key === '=') zoomBy(1.5)
      else if (event.key === '-') zoomBy(1 / 1.5)
      else if (event.key === '0') fit()
      else if (event.key === 'Home') goTo(0)
      else if (event.key === 'End') goTo(STOPS.length - 1)
      else return
      event.preventDefault()
    },
    { signal },
  )

  // Tabbing to something outside the window brings the camera to it.
  board.addEventListener(
    'focusin',
    (event) => {
      const target = event.target
      if (!(target instanceof HTMLElement || target instanceof SVGElement) || !target.matches(':focus-visible')) return
      const box = target.getBoundingClientRect()
      const frameBox = viewport.getBoundingClientRect()
      const insets = insetsFor(size.w)
      const visible =
        box.left >= frameBox.left + insets.left &&
        box.right <= frameBox.right - insets.right &&
        box.top >= frameBox.top + insets.top &&
        box.bottom <= frameBox.bottom - insets.bottom
      if (visible && root.dataset.detail !== 'far') return
      const route = steps()
      const card = target.closest('[data-stop]')
      const step = route.findIndex((candidate) => card && contains(pad(candidate.rect(), 1), ...middle(boardRect(card))))
      if (step >= 0) goToStep(step)
      else travel({ ...view, ...centre(boardRect(target)), z: Math.max(view.z, 0.8) })
    },
    { signal },
  )
  const centre = (rect: Rect) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 })
  const middle = (rect: Rect): [number, number] => [rect.x + rect.w / 2, rect.y + rect.h / 2]

  // ------------------------------------------------------------------ address and window size

  /** Goes where an address fragment points: a saved view, or a stop by its id. */
  function follow(hash: string, cut: boolean) {
    const saved = parseView(hash)
    const stop = STOPS.findIndex(({ id }) => id === hash.slice(1))
    if (saved) {
      onStep = -1
      if (cut) show(saved)
      else travel(saved)
    } else if (stop >= 0) goTo(stop)
    else return false
    return true
  }
  window.addEventListener('hashchange', () => follow(location.hash, false), { signal })

  const resizes = new ResizeObserver(() => {
    const next = { w: viewport.clientWidth, h: viewport.clientHeight }
    if (next.w === size.w && next.h === size.h) return
    size = next
    run(null)
    // Still on a stop: keep it framed. Otherwise keep looking at the same place.
    const step = steps()[onStep]
    show(step ? viewOf(step.rect()) : view)
  })
  resizes.observe(viewport)

  // ------------------------------------------------------------------ what the interface calls

  function goTo(stop: number) {
    goToStep(steps().findIndex((step) => step.stop === stop))
  }
  const next = () => goToStep(stepNow() + 1)
  const previous = () => goToStep(stepNow() - 1)
  function fit() {
    onStep = -1
    travel(fitView())
  }
  const zoomBy = (factor: number) => zoomTo((wheelTarget?.zoom ?? view.z) * factor)

  // ------------------------------------------------------------------ first view

  // Without motion: the reader has not asked for any yet. Draw once before measuring, so
  // the board's transform is the one `boardRect` assumes.
  draw()
  const startAt = (id: StopId) => {
    onStep = steps().findIndex((step) => STOPS[step.stop].id === id)
    show(viewOf(steps()[onStep].rect()))
  }
  const saved = parseView(location.hash)
  if (saved) show(saved)
  else startAt(options.start ?? STOPS.find(({ id }) => id === location.hash.slice(1))?.id ?? 'intro')
  report()
  // Web fonts change the cards' heights a little: frame the stop again once they are in.
  void document.fonts.ready.then(() => {
    const step = steps()[onStep]
    if (step && !signal.aborted && !motion) show(viewOf(step.rect()))
  })

  return {
    next,
    previous,
    goTo,
    fit,
    zoomBy,
    stop: () => STOPS[currentStop].id,
    destroy() {
      stopping.abort()
      resizes.disconnect()
      cancelAnimationFrame(frameRequest)
      clearTimeout(settleTimer)
      viewport.classList.remove('is-dragging')
      board.style.transform = ''
      board.style.willChange = ''
      delete root.dataset.detail
    },
  }
}
