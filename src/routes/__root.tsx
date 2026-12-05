import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { NotFound } from '../components/NotFound.tsx'
import { applyStoredTheme } from '../components/ThemeToggle.tsx'
import { home } from '../content/home.ts'
import styles from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      // For a page with no title of its own, which is the 404 page.
      { title: home.title },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      // Lets the browser paint the right background before the stylesheet arrives.
      { name: 'color-scheme', content: 'light dark' },
      // The site is unfinished. Remove this when it is ready to be found.
      { name: 'robots', content: 'noindex' },
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      // The .ico is for browsers that cannot show an SVG icon.
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      // The headline is set in Inter, so fetch it with the page instead of after the styles.
      { rel: 'preload', href: inter, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
    ],
    scripts: [{ children: applyStoredTheme }],
  }),
  component: Root,
  // Also what the build saves as 404.html (see src/server.ts).
  notFoundComponent: NotFound,
})

function Root() {
  return (
    // The script in the head may set the theme on <html> before React starts.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-card focus:px-4 focus:py-3"
        >
          Skip to content
        </a>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
