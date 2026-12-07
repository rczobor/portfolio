import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig, type Plugin, type ViteDevServer } from 'vite'

type Pages = typeof import('./src/pages.tsx')

/**
 * Writes each page's content into its HTML file at build time, so the site reads in full
 * with JavaScript off. The pages are React components rendered once, here; nothing is
 * hydrated, and the browser gets a few small scripts for the parts that move.
 *
 * `pnpm build` first builds src/pages.tsx for Node into .prerender, then this plugin
 * imports it. In development the dev server loads the same module directly.
 */
function prerender(): Plugin {
  let dev: ViteDevServer | undefined
  return {
    name: 'prerender',
    configureServer(server) {
      dev = server
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { path }) {
        const pages = (
          dev
            ? await dev.ssrLoadModule('/src/pages.tsx')
            : await import(pathToFileURL(resolve(import.meta.dirname, '.prerender/pages.js')).href)
        ) as Pages
        const { head, body } = pages.render(path.includes('case-study') ? 'case-study' : 'home')
        return html.replace('<!--head-->', head).replace('<!--page-->', body)
      },
    },
  }
}

export default defineConfig({
  // Every address is relative, so the built folder works from any sub-folder.
  base: './',
  plugins: [prerender()],
  build: {
    rollupOptions: {
      input: [resolve(import.meta.dirname, 'index.html'), resolve(import.meta.dirname, 'case-study.html')],
    },
  },
})
