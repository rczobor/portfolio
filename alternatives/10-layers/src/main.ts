// Everything the browser runs. The pages are complete HTML without it; this adds the
// theme switch, keeps the demo's two vehicle switches in step, and, after first paint
// and only when motion is welcome, loads the code that moves the drawings.

const root = document.documentElement

// ---- Theme: follows the system until the reader chooses ----

const toggle = document.querySelector<HTMLButtonElement>('[data-theme-toggle]')
const systemDark = matchMedia('(prefers-color-scheme: dark)')
const isDark = () => (root.dataset.theme ?? (systemDark.matches ? 'dark' : 'light')) === 'dark'
const showTheme = () => toggle?.setAttribute('aria-pressed', String(isDark()))

toggle?.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark'
  root.dataset.theme = next
  try {
    localStorage.setItem('theme', next)
  } catch {
    // Private windows may refuse storage; the choice then lasts for this page.
  }
  showTheme()
})
systemDark.addEventListener('change', showTheme)
showTheme()

// ---- The routing demo: one choice of vehicle, shown by both switches ----

const vehicleInputs = [...document.querySelectorAll<HTMLInputElement>('[data-vehicle-input]')]
const vehicleStatus = document.querySelector('[data-vehicle-status]')

for (const input of vehicleInputs) {
  input.addEventListener('change', () => {
    for (const other of vehicleInputs) other.checked = other.value === input.value
    // CSS has already swapped the route and the read-outs; say the new ones aloud.
    const shown = document.querySelector(`.readouts dl[data-only="${input.value}"]`)
    if (shown && vehicleStatus) {
      vehicleStatus.textContent = [...shown.children].map((pair) => [...pair.children].map((part) => part.textContent).join(' ')).join(', ')
    }
  })
}

// ---- Motion: loaded when the page is idle ----

if (root.classList.contains('live')) {
  const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200))
  idle(async () => {
    const { explodeOnScroll, tiltWithPointer } = await import('./motion.ts')
    const stack = document.querySelector<HTMLElement>('[data-stack]')
    if (stack) explodeOnScroll(stack)
    for (const scene of document.querySelectorAll<HTMLElement>('.strata')) tiltWithPointer(scene)
  })
}
