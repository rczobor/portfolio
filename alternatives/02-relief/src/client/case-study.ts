import { startReliefWhenIdle } from './relief.ts'
import { initTheme } from './theme.ts'

initTheme()
startReliefWhenIdle()

// The routing demo: a vehicle's button shows that vehicle's route and read-outs. Which
// those are is decided in CSS, from `data-selected` on the demo.
for (const demo of document.querySelectorAll<HTMLElement>('[data-demo]')) {
  const buttons = [...demo.querySelectorAll<HTMLButtonElement>('button[data-vehicle]')]
  for (const button of buttons) {
    button.addEventListener('click', () => {
      demo.dataset.selected = button.dataset.vehicle
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
    })
  }
}
