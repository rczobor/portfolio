import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from '@tanstack/react-router'
import { NotFound } from '../components/NotFound.tsx'
import { applyStoredTheme } from '../components/ThemeToggle.tsx'
import { home } from '../content/home.ts'
import classicStyles from '../styles.css?url'
import viceStyles from '../../alternatives/14-vice/src/style.css?url'
import { CASE_STUDY } from '../content/site.ts'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      // For a page with none of its own, which is the 404 page. A page's own replace them.
      { title: home.title },
      { name: 'description', content: home.description },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      // Lets the browser paint the right background before the stylesheet arrives.
      { name: 'color-scheme', content: 'light dark' },
    ],
    links: [
      // The .ico is for browsers that cannot show an SVG icon.
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      // Both designs use Inter for body text.
      { rel: 'preload', href: inter, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
    ],
    scripts: [{ children: applyStoredTheme }],
  }),
  component: Root,
  // Also what the build saves as 404.html (see src/server.ts).
  notFoundComponent: NotFound,
})

function Root() {
  const vice = useRouterState({
    select: ({ location }) => location.pathname === '/' || location.pathname === CASE_STUDY.to,
  })
  return (
    // The script in the head may set the theme on <html> before React starts.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <link rel="stylesheet" href={vice ? viceStyles : classicStyles} />
      </head>
      <body>
        <a
          href="#main"
          className={vice ? 'skip' : 'sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-card focus:px-4 focus:py-3'}
        >
          Skip to content
        </a>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
