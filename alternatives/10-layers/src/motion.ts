// What moves: the pointer leans and turns a drawing a few degrees, and on the case study
// the scroll takes the stack of sheets apart. Only transforms change while moving, on a
// handful of elements, and nothing runs unless a value is still on its way to its target.

const LEAN = 3
const TURN = 5
const finePointer = matchMedia('(hover: hover) and (pointer: fine)')

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
/** Slow at both ends, so the sheets ease off the table and settle. */
const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * A value that follows a target with a little lag. `step` moves it and says whether it
 * has arrived. The lag is in milliseconds, so it feels the same at any frame rate.
 */
function follower(lag: number) {
  let value = 0
  let target = 0
  return {
    get value() {
      return value
    },
    set(next: number) {
      target = next
    },
    /** Be at the target now, without travelling there. */
    arrive() {
      value = target
    },
    step(elapsed: number) {
      value += (target - value) * (1 - Math.exp(-elapsed / lag))
      if (Math.abs(target - value) < 0.0005) value = target
      return value === target
    },
  }
}

/** Runs `draw` once a frame for as long as it returns false ("not settled yet"). */
function animator(draw: (elapsed: number) => boolean) {
  let frame = 0
  let last = 0
  const tick = (now: number) => {
    frame = 0
    const settled = draw(Math.min(now - last, 50))
    last = now
    if (!settled) frame = requestAnimationFrame(tick)
  }
  return () => {
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
}

/** Where the pointer is over a scene, from -1 to 1 each way; 0, 0 when it leaves. */
function watchPointer(scene: HTMLElement, moved: (x: number, y: number) => void) {
  if (!finePointer.matches) return
  scene.addEventListener('pointermove', (event) => {
    const box = scene.getBoundingClientRect()
    moved(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1)
  })
  scene.addEventListener('pointerleave', () => moved(0, 0))
}

/**
 * The pointer leans and turns the drawing slightly, as if the reader moved round it. The
 * angles go to the drawing itself (see iso.css), so its labels stay on their points.
 */
export function tiltWithPointer(scene: HTMLElement) {
  const iso = scene.querySelector<HTMLElement>('.iso')
  if (!iso) return
  const x = follower(140)
  const y = follower(140)
  const wake = animator((elapsed) => {
    const settled = [x.step(elapsed), y.step(elapsed)].every(Boolean)
    iso.style.setProperty('--lean', `${(-y.value * LEAN).toFixed(3)}deg`)
    iso.style.setProperty('--turn', `${(-x.value * TURN).toFixed(3)}deg`)
    return settled
  })
  watchPointer(scene, (px, py) => {
    x.set(px)
    y.set(py)
    wake()
  })
}

/**
 * The case study's drawing. The sheets lie together until the first step of the text
 * comes up the screen, lift apart with the scroll, and the sheet being read about is lit.
 * The page scrolls natively throughout; this only reads where it is.
 */
export function explodeOnScroll(section: HTMLElement) {
  const figure = section.querySelector<HTMLElement>('.built__figure')
  const scene = section.querySelector<HTMLElement>('.scene')
  const iso = scene?.querySelector<HTMLElement>('.iso')
  if (!figure || !scene || !iso) return

  const layers = [...iso.querySelectorAll<HTMLElement>(':scope > .layer')]
  const guides = [...iso.querySelectorAll<HTMLElement>(':scope > .guide > i')].map(
    (outer) => [outer, outer.firstElementChild as HTMLElement] as const,
  )
  const steps = [...section.querySelectorAll<HTMLElement>('[data-step]')]
  const middle = (layers.length - 1) / 2

  let gap = 0
  const apart = follower(90)

  const wake = animator((elapsed) => {
    const settled = apart.step(elapsed)
    const lift = gap * smooth(apart.value)
    // Half a pixel between sheets even when together, so the browser keeps their order.
    for (const [index, layer] of layers.entries()) {
      layer.style.transform = `translateZ(${((index - middle) * (lift + 0.6)).toFixed(2)}px)`
    }
    // The dashed verticals grow with the gap; the inner counter-scale keeps their dashes the same length.
    const grown = Math.max(smooth(apart.value), 0.002)
    for (const [outer, inner] of guides) {
      outer.style.transform = `scaleY(${grown.toFixed(4)})`
      inner.style.transform = `scaleY(${(1 / grown).toFixed(4)})`
    }
    section.toggleAttribute('data-apart', apart.value > 0.55)
    return settled
  })

  function measure() {
    gap = iso!.offsetWidth * Number(getComputedStyle(scene!).getPropertyValue('--gr'))
  }

  function read() {
    const height = window.innerHeight
    // On a narrow screen the drawing is held at the top and the text passes under it:
    // `floor` is where the drawing ends once it is held there.
    const stacked = figure!.offsetLeft <= steps[0].offsetLeft
    const floor = stacked ? figure!.offsetHeight : 0
    const line = floor + (height - floor) * (stacked ? 0.5 : 0.62)
    const tops = steps.map((step) => step.getBoundingClientRect())

    apart.set(clamp((height - tops[0].top) / (height - line)))

    let focus = '0'
    for (const [index, box] of tops.entries()) if (box.top <= line) focus = String(index + 1)
    // Past the last step every sheet is lit again: the finished, labelled drawing.
    if (tops[tops.length - 1].bottom < floor + (height - floor) * (stacked ? 0.35 : 0.7)) focus = 'all'
    if (section.dataset.focus !== focus) section.dataset.focus = focus
    wake()
  }

  measure()
  read()
  // Start where the scroll already is, without playing the lift.
  apart.arrive()
  section.toggleAttribute('data-ready', true)

  // Only listen while the section is anywhere near the screen.
  const onScroll = () => read()
  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) addEventListener('scroll', onScroll, { passive: true })
      else removeEventListener('scroll', onScroll)
    },
    { rootMargin: '50% 0px' },
  ).observe(section)
  new ResizeObserver(() => {
    measure()
    read()
  }).observe(scene)

  tiltWithPointer(scene)
}
