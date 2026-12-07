// Runs the film from the page's own scroll: which title card shows, which tick is current,
// and (once it has loaded) where the camera is. The scroll itself is never touched except
// to answer a link, a tick or the keyboard.
import { currentTheme, onThemeChange } from '../theme.ts'
import { CARDS, END, cardAt } from './timeline.ts'

/** Starts the film. Returns a test for whether the page has scrolled past its last frame. */
export function setUpFilm(film: HTMLElement) {
  const stage = film.querySelector<HTMLElement>('.stage')
  const canvas = film.querySelector<HTMLCanvasElement>('.scene')
  const rail = film.querySelector<HTMLElement>('.ticks')
  if (!stage || !canvas || !rail) return
  const cards = [...film.querySelectorAll<HTMLElement>('.chapter')]
  const ticks = [...rail.querySelectorAll('a')]
  const markers = [...film.querySelectorAll<HTMLElement>('.marker')]
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  // What the scene draws from: screens scrolled, the card showing (-1 between cards), and whether to cut instead of move.
  const state = { progress: 0, card: -2, cuts: false }
  let scene: { invalidate: () => void } | undefined

  // Where the film starts and ends on the page, and the pixels of scrolling from its first
  // frame to its last. Read when the film changes size, so scrolling reads no layout.
  let top = 0
  let bottom = 0
  let range = 1
  const measure = () => {
    top = film.getBoundingClientRect().top + scrollY
    bottom = top + film.offsetHeight
    range = film.offsetHeight - stage.offsetHeight
    update()
  }

  function update() {
    const progress = (Math.max(0, Math.min(1, (scrollY - top) / range)) || 0) * END
    const card = cardAt(progress, reducedMotion.matches)
    if (card !== state.card) {
      state.card = card
      film.dataset.chapter = cards[card]?.id ?? ''
      cards.forEach((element, i) => element.classList.toggle('is-active', i === card))
      // The first card is the opening; ticks stand for the three stops after it.
      ticks.forEach((tick, i) => (i + 1 === card ? tick.setAttribute('aria-current', 'step') : tick.removeAttribute('aria-current')))
    }
    // With reduced motion the camera cuts to where each card rests.
    state.cuts = reducedMotion.matches
    state.progress = state.cuts ? CARDS[Math.max(card, 0)].rest : progress
    scene?.invalidate()
  }

  function goTo(index: number, smooth: boolean) {
    scrollTo({ top: top + (CARDS[index].rest / END) * range, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant' })
  }

  ticks.forEach((tick, i) =>
    tick.addEventListener('click', (event) => {
      event.preventDefault()
      history.replaceState(null, '', tick.hash)
      goTo(i + 1, true)
    }),
  )
  // Tabbing into a card that is not on screen brings the film to it, as focus would in a plain page.
  cards.forEach((element, i) => element.addEventListener('focusin', () => i !== state.card && goTo(i, false)))

  measure()
  new ResizeObserver(measure).observe(film)
  addEventListener('scroll', update, { passive: true })
  reducedMotion.addEventListener('change', update)
  // A link straight to a stop, such as #blackrock.
  const linked = cards.findIndex((element) => `#${element.id}` === location.hash)
  if (linked > 0) goTo(linked, false)

  // The 3D scene and its data load once the page has painted and the film is near the screen.
  const loader = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      loader.disconnect()
      // Without WebGL 2 the flat plan stays, the film still reads, and the 3D code is never fetched.
      const phone = matchMedia('(max-width: 45rem), (pointer: coarse)').matches
      const context = canvas.getContext('webgl2', {
        alpha: false,
        stencil: false,
        // Dense phone screens hide the stair-steps that multisampling would pay to remove.
        antialias: !(phone && devicePixelRatio >= 2),
        powerPreference: 'high-performance',
      })
      if (!context) return
      const start = async () => {
        try {
          const { createScene } = await import('./scene.ts')
          const created = await createScene({
            canvas,
            context,
            phone,
            stage,
            markers,
            cards,
            ticks: rail,
            cityUrl: new URL('city.bin', document.baseURI).href,
            theme: currentTheme(),
            state,
            onFirstFrame: () => film.classList.add('has-scene'),
          })
          scene = created
          onThemeChange(created.setTheme)
        } catch (error) {
          // The data did not arrive, or the scene could not start: the flat plan stays.
          console.info('The 3D scene is not available; showing the flat plan.', error)
        }
      }
      if (typeof requestIdleCallback === 'function') requestIdleCallback(start, { timeout: 1500 })
      else setTimeout(start, 200)
    },
    { rootMargin: '50%' },
  )
  loader.observe(film)

  return () => scrollY + innerHeight > bottom + 1
}
