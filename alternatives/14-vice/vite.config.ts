import { defineConfig } from 'vite'
import { caseStudyPage } from '../01-night-drive/src/pages/case-study.ts'
import { escape } from '../01-night-drive/src/pages/html.ts'
import { homePage } from './src/home.ts'

// Reuse Night drive's static maps, routing demo and article. Only the built files
// travel with the design, so neither page depends on another design at runtime.
export default defineConfig({
  base: './',
  publicDir: '../01-night-drive/public',
  plugins: [{
    name: 'pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        const page = path.includes('case-study') ? caseStudyPage : homePage
        return html
          .replace('<!--title-->', escape(page.title))
          .replace('<!--description-->', escape(page.description))
          .replace('<!--page-->', page.body)
          .replace(/ +$/gm, '')
      },
    },
  }],
  build: {
    rolldownOptions: { input: ['index.html', 'case-study.html'] },
  },
})
