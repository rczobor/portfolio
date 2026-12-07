import { startReliefWhenIdle } from './relief.ts'
import { initTheme } from './theme.ts'

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]

initTheme()
startReliefWhenIdle(() => ({
  chapters: all('[data-chapter]'),
  spots: all('[data-spot]'),
  spotLayer: all('[data-spots]')[0],
  ticks: all('[data-tick]'),
}))
