import { defineConfig } from 'vite'

// Serves the built pages as plain files, the way the host does. The main config's preview
// renders pages on request instead, which would hide a page that was never prerendered.
export default defineConfig({
  appType: 'mpa',
  build: { outDir: 'dist/client' },
})
