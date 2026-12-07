import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Every address in the built page is relative, so dist/ works from any sub-folder.
  base: './',
  plugins: [react()],
  // The one lazy chunk (the map) needs nothing preloaded for it, so the page carries no preload helper.
  build: { modulePreload: false },
})
