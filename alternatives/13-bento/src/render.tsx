import { renderToStaticMarkup } from 'react-dom/server'
import { caseStudy } from './content/case-study.ts'
import { home } from './content/home.ts'
import { CaseStudy } from './pages/CaseStudy.tsx'
import { Home } from './pages/Home.tsx'

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** A page's head tags and body, as HTML. Called by the build for each HTML file (see `vite.config.ts`). */
export function render(path: string) {
  const page = path.includes('case-study') ? { ...caseStudy, body: <CaseStudy /> } : { ...home, body: <Home /> }
  return {
    head: `<title>${escape(page.title)}</title>\n    <meta name="description" content="${escape(page.description)}" />`,
    body: renderToStaticMarkup(page.body),
  }
}
