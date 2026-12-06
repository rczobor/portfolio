import { createFileRoute } from '@tanstack/react-router'
import { A } from '../../components/A.tsx'
import { EditorFigure } from '../../components/EditorFigure.tsx'
import { COLUMN } from '../../components/layout.ts'
import { RoutingDemo } from '../../components/RoutingDemo.tsx'
import { SiteHeader } from '../../components/SiteHeader.tsx'
import { caseStudy } from '../../content/case-study.ts'
import { CASE_STUDY } from '../../content/site.ts'
import { pageHead } from '../-page-head.ts'

export const Route = createFileRoute('/work/tesco-routing-platform')({
  head: () => pageHead({ title: caseStudy.title, description: caseStudy.description, path: CASE_STUDY.to }),
  component: CaseStudy,
})

const HEADING = 'mb-3.5 text-[26px] leading-tight font-bold tracking-[-0.01em]'
const BODY = 'text-[17px] leading-[1.65]'

function CaseStudy() {
  const { back, figures, facts, problem, built, demo, decisions, bug, footer } = caseStudy
  return (
    <div className={COLUMN}>
      <SiteHeader />

      <main id="main">
        {/* A page transition moves the work list's row into this header (see router.tsx). */}
        <div data-carried="case-study" className="flex flex-col items-start gap-5 pt-14 pb-12">
          <A target={back.target} className="label inline-flex min-h-11 items-center text-muted no-underline">
            {back.label}
          </A>
          <h1 className="max-w-[900px] text-[clamp(2.2rem,4.4vw,3.4rem)] leading-[1.06] font-bold tracking-[-0.02em]">
            {caseStudy.headline}
          </h1>
          <p className="max-w-[760px] text-xl leading-normal text-ink-2">{caseStudy.introduction}</p>
        </div>

        <ul className="flex flex-wrap border-y border-ink">
          {figures.map((item) => (
            <li key={item.label} className="min-w-0 flex-[1_1_220px] py-6 pr-6">
              <p className="text-3xl leading-tight font-bold tracking-[-0.02em]">{item.figure}</p>
              <p className="mt-1.5 text-[15px] text-muted">{item.label}</p>
            </li>
          ))}
        </ul>

        {/*
          The facts come first, so that where the columns stack, as on a phone, they show
          before the story, and a screen reader reads them there too. The reversed row keeps
          them on the right, beside the story, where there is room for both.
        */}
        <div className="flex flex-row-reverse flex-wrap gap-16 pt-16 pb-[72px]">
          <aside className="min-w-0 flex-[1_1_260px]">
            <dl className="flex flex-col gap-6 text-[15px] leading-[1.55]">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="label mb-1.5 text-xs text-muted">{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </aside>

          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-12">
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
              <h2 className={HEADING}>{demo.heading}</h2>
              <p className={`${BODY} mb-5`}>{demo.text}</p>
              <RoutingDemo />
            </section>

            <section>
              <h2 className={`${HEADING} mb-5`}>{decisions.heading}</h2>
              <div className="border-b border-rule">
                {decisions.items.map((item) => (
                  <div key={item.title} className="flex flex-wrap gap-x-8 gap-y-2 border-t border-rule py-[18px]">
                    <h3 className="flex-[1_1_200px] text-[17px] font-bold">{item.title}</h3>
                    <p className="min-w-0 flex-[2_1_340px] leading-[1.6]">{item.text}</p>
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
          </div>
        </div>
      </main>

      <footer className="flex flex-wrap justify-between gap-x-6 border-t border-ink pt-6 pb-16 text-[17px] font-semibold">
        {footer.map((link) => (
          <A key={link.label} target={link.target} className="inline-flex min-h-11 items-center">
            {link.label}
          </A>
        ))}
      </footer>
    </div>
  )
}
