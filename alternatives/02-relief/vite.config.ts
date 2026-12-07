import { resolve } from 'node:path'
import { createServer, defineConfig, type Plugin, type ViteDevServer } from 'vite'

type Renderer = typeof import('./src/pages/render.tsx')

/**
 * Writes each page's markup into its HTML file, so the site reads in full without
 * JavaScript. React is only the template language here: it runs at build time and none
 * of it is sent to the browser.
 */
function prerender(): Plugin {
  // `vite build` has no dev server to load the page modules with, so it starts a bare one.
  let own: ViteDevServer | undefined
  return {
    name: 'prerender',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { server, path }) {
        const loader =
          server ??
          (own ??= await createServer({
            configFile: false,
            appType: 'custom',
            logLevel: 'error',
            server: { middlewareMode: true, hmr: false, ws: false, watch: null },
            optimizeDeps: { noDiscovery: true },
          }))
        const { render } = (await loader.ssrLoadModule('/src/pages/render.tsx')) as Renderer
        const page = render(path)
        return html
          .replace('<!--title-->', page.title)
          .replace('<!--description-->', page.description)
          .replace('<!--body-->', page.body)
      },
    },
    async closeBundle() {
      await own?.close()
      own = undefined
    },
  }
}

export default defineConfig({
  // Every address is relative, so the built site works from any folder.
  base: './',
  plugins: [prerender()],
  build: {
    // Nothing on the page waits for its scripts, so they need no preload hints, which a
    // browser with JavaScript off would fetch for nothing.
    modulePreload: false,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        'case-study': resolve(import.meta.dirname, 'case-study.html'),
      },
    },
  },
})
