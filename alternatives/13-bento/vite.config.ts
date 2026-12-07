import { createServer, defineConfig, type Plugin, type ViteDevServer } from 'vite'

type Page = { head: string; body: string }

/**
 * Writes each page's content into its HTML file. The pages are React components that are
 * only ever rendered here, to plain HTML: no React reaches the browser, and the few things
 * that move are small scripts in `src/main.ts` working on that HTML.
 */
function prerender(): Plugin {
  let devServer: ViteDevServer | undefined
  let ownServer: ViteDevServer | undefined

  // A build has no dev server to load the components with, so it borrows one for a moment.
  async function load() {
    const server =
      devServer ??
      (ownServer ??= await createServer({
        configFile: false,
        appType: 'custom',
        logLevel: 'error',
        server: { middlewareMode: true, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true },
      }))
    return (await server.ssrLoadModule('/src/render.tsx')) as { render: (path: string) => Page }
  }
  async function done() {
    await ownServer?.close()
    ownServer = undefined
  }

  return {
    name: 'prerender',
    configureServer(server) {
      devServer = server
    },
    transformIndexHtml: {
      // After Vite has handled the template's own links, so the relative addresses in the
      // rendered content are left exactly as written.
      order: 'post',
      async handler(html, { path, bundle }) {
        const { render } = await load()
        const { head, body } = render(path)
        // The two Latin font files every page needs, fetched alongside the stylesheet
        // and not after it. (A build knows their final names; the dev server does not.)
        const fonts = Object.keys(bundle ?? {})
          .filter((file) => file.includes('-latin-wght-normal'))
          .map((file) => `<link rel="preload" href="./${file}" as="font" type="font/woff2" crossorigin />`)
        return html.replace('<!--head-->', [head, ...fonts].join('\n    ')).replace('<!--app-->', body)
      },
    },
    buildEnd: (error) => (error ? done() : undefined),
    closeBundle: done,
  }
}

export default defineConfig({
  // Every address is relative, so the built folder works from any sub-folder.
  base: './',
  plugins: [prerender()],
  build: {
    rolldownOptions: { input: ['index.html', 'case-study.html'] },
  },
})
