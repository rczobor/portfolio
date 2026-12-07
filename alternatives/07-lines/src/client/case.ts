import '../styles/base.css'
import '../styles/case.css'
import { initTheme } from './theme.ts'

initTheme()

// The section strip marks the section being read as its current station.
const links = new Map(
  [...document.querySelectorAll<HTMLAnchorElement>('.rail a[data-section]')].map((a) => [a.dataset.section, a]),
)
const visible = new Set<string>()
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target.id)
      else visible.delete(entry.target.id)
    }
    const current = [...links.keys()].find((id) => id && visible.has(id))
    for (const [id, a] of links) {
      const on = id === current
      a.classList.toggle('is-current', on)
      if (on) a.setAttribute('aria-current', 'location')
      else a.removeAttribute('aria-current')
    }
  },
  { rootMargin: '-35% 0px -55% 0px' },
)
for (const id of links.keys()) {
  const section = id && document.getElementById(id)
  if (section) observer.observe(section)
}
