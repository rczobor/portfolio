import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'

const BUILT = 'dist/client'

// Serves the built pages as plain files, the way the host does. The main config's preview
// renders pages on request instead, which would hide a page that was never prerendered.
export default defineConfig({
  appType: 'mpa',
  build: { outDir: BUILT },
  plugins: [
    {
      name: 'not-found-page',
      // As the host does (`not_found_handling` in wrangler.jsonc): an address with no file
      // gets 404.html. By this point Vite has turned a page's address into its file's.
      configurePreviewServer: (server) => () => {
        server.middlewares.use((request, response, next) => {
          const file = join(BUILT, decodeURIComponent(new URL(request.url ?? '', 'http://localhost').pathname))
          if (existsSync(file) && statSync(file).isFile()) return next()
          response.statusCode = 404
          response.setHeader('Content-Type', 'text/html')
          response.end(readFileSync(join(BUILT, '404.html')))
        })
      },
    },
  ],
})
