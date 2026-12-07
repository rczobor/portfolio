import { renderToStaticMarkup } from 'react-dom/server'
import { CaseStudyPage } from './components/CaseStudyPage.tsx'
import { HomePage } from './components/HomePage.tsx'
import { caseStudy } from './content/case-study.ts'
import { home } from './content/home.ts'
import type { PageName } from './links.ts'

/** A page as static HTML: what goes in its `<head>` and its `<body>`. Runs at build time only. */
export function render(page: PageName) {
  const { title, description } = page === 'home' ? home : caseStudy
  return {
    head: renderToStaticMarkup(
      <>
        <title>{title}</title>
        <meta name="description" content={description} />
      </>,
    ),
    body: renderToStaticMarkup(page === 'home' ? <HomePage /> : <CaseStudyPage />),
  }
}
