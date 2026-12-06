import { createFileRoute } from '@tanstack/react-router'
import { A } from '../../components/A.tsx'
import { ContactFooter } from '../../components/ContactFooter.tsx'
import { EditorFigure } from '../../components/EditorFigure.tsx'
import { BOX, CONDENSED, DATA, GO, SECTION, SECTION_TITLE, TITLE } from '../../components/layout.ts'
import { RoutingSheet } from '../../components/RoutingDemo.tsx'
import { SiteHeader } from '../../components/SiteHeader.tsx'
import { caseStudy } from '../../content/case-study.ts'
import { CASE_STUDY } from '../../content/site.ts'
import { pageHead } from '../-page-head.ts'

export const Route = createFileRoute('/work/tesco-routing-platform')({
  head: () => pageHead({ title: caseStudy.title, description: caseStudy.description, path: CASE_STUDY.to }),
  component: CaseStudy,
})

const HEADING = `${SECTION_TITLE} mb-3`
// No line of the story runs longer than reads well.
const BODY = 'max-w-[42rem] text-lg leading-[1.55]'

function CaseStudy() {
  const { back, figures, facts, problem, built, decisions, bug, footer } = caseStudy
  return (
    <div className="relative">
      <SiteHeader />

      <main id="main">
        {/* The page opens on the demo: the idea first, then the story of the real thing. */}
        <RoutingSheet>
          <div
            // On a wide screen it joins the demo's box above it, as one column on the map.
            className={`${BOX} flex flex-col gap-3 px-[26px] pt-3 wide:col-start-1 wide:row-start-2 wide:self-start wide:px-8 wide:pb-[34px] wide:before:absolute wide:before:inset-x-8 wide:before:top-0 wide:before:border-t wide:before:border-ink`}
          >
            <A target={back.target} className={`${CONDENSED} inline-flex min-h-11 items-center self-start text-[17px] text-muted no-underline`}>
              {back.label}
            </A>
            <h1 className={`${TITLE} text-[35px] leading-[1.04] text-balance wide:text-[44px]`}>{caseStudy.headline}</h1>
            <p className="max-w-[38rem] text-lg leading-normal">{caseStudy.introduction}</p>
          </div>
        </RoutingSheet>

        <ul className={`${SECTION} mt-7 flex flex-col md:flex-row md:gap-x-8 wide:mt-16`}>
          {figures.map((item) => (
            <li key={item.label} className="flex min-w-0 flex-1 flex-col gap-1 border-t border-ink py-4 last:border-b md:border-b">
              <p className={`${TITLE} text-[23px] leading-[1.1] wide:text-[27px]`}>{item.figure}</p>
              <p className={DATA}>{item.label}</p>
            </li>
          ))}
        </ul>

        {/*
          The facts come first, so that where the columns stack, as on a phone, they show
          before the story, and a screen reader reads them there too. The reversed row keeps
          them on the right, beside the story, where there is room for both.
        */}
        <div className={`${SECTION} flex flex-row-reverse flex-wrap gap-x-16 gap-y-9 pt-9 pb-11 wide:pt-16 wide:pb-24`}>
          <aside className="min-w-0 flex-[1_1_260px]">
            <dl className="flex flex-col gap-4">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt className={`${DATA} text-base`}>{fact.label}</dt>
                  <dd className="mt-0.5 text-[17px] leading-normal">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </aside>

          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-9 wide:gap-14">
            <section>
              <h2 className={HEADING}>{problem.heading}</h2>
              <p className={BODY}>{problem.text}</p>
            </section>

            <section>
              <h2 className={HEADING}>{built.heading}</h2>
              <p className={`${BODY} mb-6`}>{built.text}</p>
              <EditorFigure />
            </section>

            <section>
              <h2 className={`${HEADING} mb-[18px]`}>{decisions.heading}</h2>
              <div className="border-b border-ink">
                {decisions.items.map((item) => (
                  <div key={item.title} className="flex flex-wrap gap-x-8 gap-y-1.5 border-t border-ink py-4">
                    <h3 className={`${TITLE} flex-[1_1_220px] text-[19px] leading-[1.2]`}>{item.title}</h3>
                    <p className="min-w-0 flex-[2_1_340px] text-[17px] leading-normal">{item.text}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className={HEADING}>{bug.heading}</h2>
              <p className={BODY}>
                {bug.before}
                <A target={bug.link.target}>{bug.link.label}</A>
                {bug.after}
              </p>
            </section>

            <nav className="flex flex-wrap justify-between gap-x-6 border-t border-ink pt-2">
              {footer.map((link) => (
                <A key={link.label} target={link.target} className={GO}>
                  {link.label}
                </A>
              ))}
            </nav>
          </div>
        </div>
      </main>

      <ContactFooter />
    </div>
  )
}
