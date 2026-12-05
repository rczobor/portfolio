import { site } from '../content/site.ts'
import { A } from './A.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

const LINK = 'inline-flex min-h-11 items-center text-[15px]'

export function SiteHeader() {
  return (
    // On a phone the links take a row of their own, under the name and the theme control.
    <header className="flex flex-wrap items-center gap-x-5 border-b border-ink py-4">
      <A target={{ to: '/' }} className="mr-auto inline-flex min-h-11 items-center text-lg font-bold no-underline">
        {site.name}
      </A>
      <nav className="order-last flex w-full flex-wrap gap-x-7 sm:order-none sm:w-auto">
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
