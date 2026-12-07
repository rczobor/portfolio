import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { clientData } from './src/diagram/client-data.ts'
import { renderCaseStudy } from './src/render/case.ts'
import { renderHome } from './src/render/home.ts'

/**
 * Writes each page's markup into its HTML at build time (and in dev), so everything reads
 * before any script runs. The scripts only add interaction on top.
 */
function prerender(): Plugin {
  return {
    name: 'prerender',
    transformIndexHtml(html, ctx) {
      const page = ctx.filename.endsWith('case-study.html') ? renderCaseStudy() : renderHome()
      return html.replace('<!--page-->', page)
    },
  }
}

/**
 * Hands the home page's script only what it needs to run the diagram, worked out at build
 * time, so the script does not carry the CV and the case study it never shows.
 */
function diagramData(): Plugin {
  const id = 'virtual:diagram'
  return {
    name: 'diagram-data',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load: (resolved) => (resolved === `\0${id}` ? `export default ${JSON.stringify(clientData())}` : undefined),
  }
}

export default defineConfig({
  base: './',
  plugins: [prerender(), diagramData()],
  build: {
    // No preload links: with scripts off they would still be fetched and then abandoned.
    modulePreload: false,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        case: resolve(import.meta.dirname, 'case-study.html'),
      },
    },
  },
})
