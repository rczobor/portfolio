import { site } from '../content/site.ts'
import { A } from './A.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

// The padding is there for fingers: without it the shortest link is narrower than 44 px.
const LINK = 'inline-flex min-h-11 items-center px-2 text-[15px]'

export function SiteHeader() {
  return (
    // On a phone the links take a row of their own, under the name and the theme control.
    // A page transition holds the header still while the page changes (see router.tsx).
    <header data-carried="site-header" className="flex flex-wrap items-center gap-x-5 border-b border-ink py-4">
      <A target={{ to: '/' }} className="mr-auto inline-flex min-h-11 items-center text-lg font-bold no-underline">
        {site.name}
      </A>
      <nav className="order-last -mx-2 flex w-[calc(100%+1rem)] flex-wrap gap-x-3 sm:order-none sm:w-auto">
        {site.nav.map((link) => (
          <A key={link.label} target={link.target} className={`${LINK} no-underline`}>
            {link.label}
          </A>
        ))}
        <A target={site.cv.target} className={`${LINK} font-semibold`}>
          {site.cv.label}
        </A>
      </nav>
      <ThemeToggle />
    </header>
  )
}
