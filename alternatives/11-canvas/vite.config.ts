import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Every address is relative, so the built folder works from any sub-folder.
  base: './',
  plugins: [react()],
})
