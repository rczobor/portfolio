import { createFileRoute } from '@tanstack/react-router'
import { A } from '../components/A.tsx'
import { CareerMap } from '../components/CareerMap.tsx'
import { COLUMN } from '../components/layout.ts'
import { SiteHeader } from '../components/SiteHeader.tsx'
import { TopoBackground } from '../components/TopoBackground.tsx'
import { home } from '../content/home.ts'
import { CASE_STUDY } from '../content/site.ts'
import { pageHead } from './-page-head.ts'

export const Route = createFileRoute('/classic')({
  head: () => pageHead({ title: home.title, description: home.description, path: '/', preview: true }),
  component: Home,
})

const BUTTON = 'inline-flex min-h-12 items-center px-[22px] text-[15px] font-semibold no-underline'
const SECTION_LABEL = 'label border-b border-ink pb-4'
const ROW_LINK = 'inline-flex min-h-11 items-center text-[15px] font-semibold'

function Home() {
  const { hero, work, projects, contact } = home
  return (
    // A grid of rows: header, hero, the other sections, contact. The background fills the
    // first two, which is why <main> passes its rows through to this grid.
    <div className="relative isolate grid grid-cols-[minmax(0,1fr)]">
      <TopoBackground className="absolute inset-0 -z-10 row-span-2 row-start-1 size-full mask-[linear-gradient(#000_60%,transparent)]" />

      <div className={`row-start-1 ${COLUMN} w-full`}>
        <SiteHeader />
      </div>

      <main id="main" className="row-span-2 row-start-2 grid grid-cols-[minmax(0,1fr)] grid-rows-subgrid">
        {/*
          The map has most of the row, and at a full column the two buttons still share a
          line. On a phone the space above is smaller, which keeps both buttons on the first
          screen under the headline.
        */}
        <section
          className={`${COLUMN} grid w-full items-start gap-14 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-10 lg:pt-[72px]`}
        >
          <div className="@container flex min-w-0 flex-col gap-6">
            <p className="label text-muted">{hero.label}</p>
            {/*
              Sized from its column (`cqi` is a hundredth of the column's width), so that it
              fills the column and breaks into the same four lines on a phone as beside the
              map. The fifth line starts at about 14.4cqi.
            */}
            <h1 className="text-[min(14cqi,3.7rem)] leading-none font-bold tracking-[-0.035em] text-balance">
              {hero.headline}
            </h1>
            <p className="text-lg leading-[1.55] text-ink-2">{hero.paragraph}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <A
                target={hero.primary.target}
                className={`${BUTTON} bg-accent text-on-accent hover:bg-ink hover:text-ground`}
              >
                {hero.primary.label}
              </A>
              <A target={hero.secondary.target} className={`${BUTTON} border border-ink hover:border-accent`}>
                {hero.secondary.label}
              </A>
            </div>
          </div>
          <div className="min-w-0">
            <CareerMap />
          </div>
        </section>

        <div className={`${COLUMN} w-full`}>
          <section id="work" className="pb-[88px]">
            <h2 className={SECTION_LABEL}>{work.label}</h2>
            {work.items.map((item) => (
              <article
                key={item.number}
                // A page transition moves this row into the case study's header (see router.tsx).
                data-carried={item.link.target === CASE_STUDY ? 'case-study' : undefined}
                className="grid gap-x-8 gap-y-3 border-b border-rule py-7 lg:grid-cols-[48px_minmax(0,1fr)_minmax(0,1.5fr)_7rem]"
              >
                <p className="pt-1.5 font-mono text-sm font-medium text-muted">{item.number}</p>
                <div>
                  <h3 className="mb-1.5 text-[26px] leading-tight font-bold tracking-[-0.01em]">{item.title}</h3>
                  <p className="text-[15px] text-muted">{item.role}</p>
                </div>
                <p className="leading-[1.55]">{item.text}</p>
                <A target={item.link.target} className={`${ROW_LINK} self-start justify-self-start lg:justify-self-end`}>
                  {item.link.label}
                </A>
              </article>
            ))}
          </section>

          <section id="projects" className="pb-[88px]">
            <h2 className={SECTION_LABEL}>{projects.label}</h2>
            <div className="flex flex-wrap gap-6 pt-7">
              {projects.items.map((item) => (
                <article
                  key={item.title}
                  className="flex min-w-0 flex-[1_1_280px] flex-col gap-3 border border-rule bg-card p-6"
                >
                  <h3 className="text-xl font-bold">{item.title}</h3>
                  <p className="text-[15px] leading-[1.55]">{item.text}</p>
                  <p className="font-mono text-xs text-muted">{item.stack}</p>
                  <A target={item.link.target} className={`${ROW_LINK} mt-auto self-start`}>
                    {item.link.label}
                  </A>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer id="contact" className={`${COLUMN} w-full`}>
        <div className="flex flex-wrap justify-between gap-8 border-t border-ink pt-12 pb-16">
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className="mb-1 text-[32px] font-bold tracking-[-0.01em]">{contact.heading}</h2>
            <a href={`mailto:${contact.email}`} className="inline-flex min-h-11 items-center text-lg">
              {contact.email}
            </a>
          </div>
          <ul className="flex flex-col">
            {contact.links.map((link) => (
              <li key={link.label}>
                <A target={link.target} className="inline-flex min-h-11 items-center">
                  {link.label}
                </A>
              </li>
            ))}
          </ul>
          <p className="font-mono text-[13px] leading-[1.7] text-muted">{contact.smallPrint}</p>
        </div>
      </footer>
    </div>
  )
}
