import type { ComponentProps, ReactNode } from 'react'
import { site, type Target } from '../content/site.ts'

/** The two pages, by the file each is written to. */
export type Page = 'index' | 'case-study'

/**
 * The address of a target as seen from a page. Every address is relative, so the site
 * works from whichever folder it is served from.
 */
export function href(target: Target, from: Page) {
  if ('href' in target) return target.href.startsWith('/') ? target.href.slice(1) : target.href
  if (target.to !== '/') return 'case-study.html'
  const hash = target.hash ? `#${target.hash}` : ''
  // On the home page a link to one of its sections is a jump, not a page load.
  return from === 'index' && hash ? hash : `./${hash}`
}

/**
 * Copy with its arrows drawn. The fonts' Latin files have no arrows, so as characters
 * they would come from whichever other font the device has, and look different on each.
 */
export function Text({ children }: { children: string }) {
  return children.split(/([←→])/).map((part, index) =>
    part === '←' || part === '→' ? (
      <svg
        key={index}
        className="arrow"
        data-back={part === '←' || undefined}
        aria-hidden="true"
        viewBox="0 0 16 12"
        width="16"
        height="12"
      >
        <path d="M1 6h13M9.5 1.5 14 6l-4.5 4.5" />
      </svg>
    ) : (
      part
    ),
  )
}

/** A link to a page of this site or to an address outside it. */
export function A({
  target,
  from,
  children,
  ...props
}: { target: Target; from: Page; children: ReactNode } & Omit<ComponentProps<'a'>, 'href' | 'target'>) {
  return (
    <a href={href(target, from)} {...props}>
      {typeof children === 'string' ? <Text>{children}</Text> : children}
    </a>
  )
}

const THEMES = {
  system: (
    <>
      <rect x="3" y="4" width="18" height="12" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  dark: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
}

/**
 * One button that steps through system, light and dark (see `client/theme.ts`). Which
 * icon and name show is decided in CSS from the attribute on <html>, because the stored
 * choice is not known when the page is written.
 */
function ThemeToggle() {
  return (
    <button type="button" className="theme needs-js" data-theme-toggle>
      {Object.entries(THEMES).map(([theme, icon]) => (
        <span key={theme} data-shows={theme}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            {icon}
          </svg>
          <span className="sr-only">Theme: {theme}</span>
        </span>
      ))}
    </button>
  )
}

export function SiteHeader({ page }: { page: Page }) {
  return (
    <header className="site-header">
      <A target={{ to: '/' }} from={page} className="site-header__name">
        {site.name}
      </A>
      <nav>
        {site.nav.map((link) => (
          <A key={link.label} target={link.target} from={page}>
            {link.label}
          </A>
        ))}
      </nav>
      <ThemeToggle />
    </header>
  )
}

/**
 * The contour lines, drawn by `relief/`. `color` and `outline-color` in its CSS are how the
 * shader reads the line and accent colours. Without JavaScript or WebGL2 it stays empty
 * and invisible.
 */
export function ReliefCanvas() {
  return <canvas className="relief-canvas" aria-hidden="true" data-relief />
}
