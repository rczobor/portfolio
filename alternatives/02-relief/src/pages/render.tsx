import { renderToStaticMarkup } from 'react-dom/server'
import { caseStudy } from '../content/case-study.ts'
import { home } from '../content/home.ts'
import { CaseStudy } from './case-study.tsx'
import { Home } from './home.tsx'

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')

/** A page's title, description and markup, for `vite.config.ts` to write into its HTML file. */
export function render(path: string) {
  const [{ title, description }, page] = path.includes('case-study') ? [caseStudy, <CaseStudy />] : [home, <Home />]
  return { title: escape(title), description: escape(description), body: renderToStaticMarkup(page) }
}
