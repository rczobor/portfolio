import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    // Every page is written to dist/client as static HTML at build time, and only that
    // folder is deployed. Pages are found by following links from the home page.
    tanstackStart({ prerender: { enabled: true, crawlLinks: true } }),
    // Must come after the Start plugin.
    react(),
  ],
})
