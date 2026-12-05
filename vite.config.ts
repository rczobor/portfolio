import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    // Every page is written to dist/client as static HTML at build time, and only that
    // folder is deployed. Pages are found by following links from the home page.
    tanstackStart({
      // No route answers this address, so it comes out as the page for an unknown address,
      // and is saved as 404.html (see src/server.ts).
      pages: [{ path: '/404' }],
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
  ],
})
