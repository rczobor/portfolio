import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Writes the host's `_headers` file, which lets a browser keep every built file under
 * /assets for good: each has a hash of its contents in its name, so it never changes.
 * Without it the host has each one checked on every visit.
 *
 * One rule per file and not `/assets/*`, because the host applies a rule to its "not found"
 * answers too. While a deploy is going out, a browser can ask for a file a moment before it
 * exists, and it would then keep "not found" for a year. The host allows 100 rules.
 */
const cacheHeaders: Plugin = {
  name: 'cache-headers',
  enforce: 'post',
  applyToEnvironment: (environment) => environment.name === 'client',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const rules = Object.keys(bundle)
        .filter((file) => file.startsWith('assets/'))
        .map((file) => `/${file}\n  Cache-Control: public, max-age=31536000, immutable\n`)
      this.emitFile({ type: 'asset', fileName: '_headers', source: rules.join('') })
    },
  },
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    // Every page is written to dist/client as static HTML at build time, and only that
    // folder is deployed. Pages are found by following links from the home page.
    tanstackStart({
      // No route answers this address, so it comes out as the page for an unknown address,
      // and is saved as 404.html (see src/server.ts).
      pages: [{ path: '/404' }, { path: '/classic' }],
      prerender: {
        enabled: true,
        crawlLinks: true,
        // /work/x.html rather than /work/x/index.html, so addresses have no trailing slash.
        autoSubfolderIndex: false,
        // Files such as the CV are linked from pages but are not pages.
        filter: ({ path }) => !path.includes('.'),
      },
    }),
    // Must come after the Start plugin.
    react(),
    cacheHeaders,
  ],
})
