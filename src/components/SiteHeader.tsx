import { site } from '../content/site.ts'
import { A } from './A.tsx'
import { TITLE } from './layout.ts'
import { ThemeToggle } from './ThemeToggle.tsx'

// The padding is there for fingers: without it the shortest link is narrower than 44 px.
const LINK = 'inline-flex min-h-11 items-center px-2 first:pl-0 last:pr-0'

/**
 * The site's name, its links and the theme control, as a box on the map that opens every
 * page (see Sheet.tsx). It lies over the top of the map's band, or where the map fills the
 * window, it is the top of the first box.
 */
export function SiteHeader() {
  return (
    <header className="@container absolute inset-x-3 top-3 z-10 bg-ground wide:top-10 wide:right-auto wide:left-10 wide:w-(--box)">
      {/* In a narrow box the links take a row of their own, under the name and the control. */}
      <div className="flex flex-wrap items-center gap-x-1 pr-1.5 pl-3.5 @min-[33rem]:h-[60px] wide:border-b wide:border-ink wide:pl-8">
        <A target={{ to: '/' }} className={`${TITLE} mr-auto inline-flex min-h-11 items-center text-lg no-underline`}>
          {site.name}
        </A>
        <nav className="order-last flex w-full gap-x-1 border-t border-ink @min-[33rem]:order-none @min-[33rem]:w-auto @min-[33rem]:border-0">
          {site.nav.map((link) => (
            <A key={link.label} target={link.target} className={`${LINK} no-underline`}>
              {link.label}
            </A>
          ))}
          <A target={site.cv.target} className={`${LINK} font-semibold no-underline`}>
            {site.cv.label}
          </A>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  )
}
