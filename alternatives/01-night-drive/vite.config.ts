import { defineConfig, type Plugin } from 'vite'
import { escape } from './src/pages/html.ts'
import { caseStudyPage } from './src/pages/case-study.ts'
import { homePage } from './src/pages/home.ts'

/**
 * Writes each page's content into its HTML file at build time, so the whole site reads
 * without JavaScript. The pages are plain template functions in `src/pages/`.
 */
const pages: Plugin = {
  name: 'pages',
  transformIndexHtml: {
    order: 'pre',
    handler(html, { path }) {
      const page = path.includes('case-study') ? caseStudyPage : homePage
      return html
        .replace('<!--title-->', escape(page.title))
        .replace('<!--description-->', escape(page.description))
        .replace('<!--page-->', page.body)
    },
  },
}

export default defineConfig({
  base: './',
  plugins: [pages],
  build: {
    modulePreload: false,
    rolldownOptions: {
      input: ['index.html', 'case-study.html'],
      // three.js carries warnings for its developers (deprecated calls and the like). The
      // built site leaves them out; errors, such as a shader that fails to compile, stay.
      treeshake: { manualPureFunctions: ['console.warn'] },
    },
  },
})
