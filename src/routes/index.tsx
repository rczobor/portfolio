import { createFileRoute } from '@tanstack/react-router'
import { A } from '../components/A.tsx'
import { CareerSheet } from '../components/CareerMap.tsx'
import { ContactFooter } from '../components/ContactFooter.tsx'
import { BELOW_MAP, DATA, GO, ON_MAP, SECTION, SECTION_TITLE, TEXT, TITLE, TITLE_BOX } from '../components/layout.ts'
import { SiteHeader } from '../components/SiteHeader.tsx'
import { home } from '../content/home.ts'
import { pageHead } from './-page-head.ts'

export const Route = createFileRoute('/')({
  head: () => pageHead({ title: home.title, description: home.description, path: '/' }),
  component: Home,
})

const BUTTON = 'inline-flex min-h-[52px] items-center px-[18px] text-[17px] font-bold no-underline hover:bg-ink hover:text-ground'
const ITEM_TITLE = `${TITLE} text-[21px] leading-[1.15]`

function Home() {
  const { hero, work, projects } = home
  return (
    <div className="relative">
      <SiteHeader />

      <main id="main">
        <CareerSheet>
          <div className={`${TITLE_BOX} gap-[18px] wide:gap-5`}>
            <div className={`${ON_MAP} flex flex-col gap-3 sm:gap-[18px] wide:gap-5`}>
              <h1 className={`${TITLE} text-[33px] leading-[1.04] text-balance wide:text-[47px] wide:leading-[1.03]`}>
                {hero.headline}
              </h1>
              <p className={`${DATA} wide:text-lg`}>{hero.label}</p>
            </div>
            <div className={`${BELOW_MAP} flex flex-col gap-[18px] wide:gap-5`}>
              <p className="max-w-[38rem] text-lg leading-normal">{hero.paragraph}</p>
              <div className="flex flex-wrap gap-2.5">
                <A target={hero.primary.target} className={`${BUTTON} bg-accent text-on-accent`}>
                  {hero.primary.label}
                </A>
                <A target={hero.secondary.target} className={`${BUTTON} border-2 border-ink`}>
                  {hero.secondary.label}
                </A>
              </div>
            </div>
          </div>
        </CareerSheet>

        <section id="work" className={`${SECTION} pt-11 wide:pt-20`}>
          <h2 className={`${SECTION_TITLE} mb-[18px] wide:mb-7`}>{work.label}</h2>
          {work.items.map((item) => (
            <article
              key={item.number}
              className="flex flex-col gap-1.5 border-t border-ink py-5 lg:grid lg:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.4fr)_7.5rem] lg:gap-x-8 lg:py-6"
            >
              <p className={DATA}>{item.number}</p>
              <div className="flex flex-col gap-1.5">
                <h3 className={`${ITEM_TITLE} lg:text-2xl`}>{item.title}</h3>
                <p className={DATA}>{item.role}</p>
              </div>
              <p className={TEXT}>{item.text}</p>
              <A target={item.link.target} className={`${GO} lg:-mt-2.5 lg:justify-self-end`}>
                {item.link.label}
              </A>
            </article>
          ))}
        </section>

        <section id="projects" className={`${SECTION} pt-9 pb-11 wide:pt-16 wide:pb-24`}>
          <h2 className={`${SECTION_TITLE} mb-[18px] wide:mb-7`}>{projects.label}</h2>
          <div className="md:grid md:grid-cols-3 md:gap-x-8">
            {projects.items.map((item) => (
              <article key={item.title} className="flex flex-col gap-1.5 border-t border-ink py-5">
                <h3 className={ITEM_TITLE}>{item.title}</h3>
                <p className={TEXT}>{item.text}</p>
                <p className={DATA}>{item.stack}</p>
                <A target={item.link.target} className={`${GO} mt-auto`}>
                  {item.link.label}
                </A>
              </article>
            ))}
          </div>
        </section>
      </main>

      <ContactFooter />
    </div>
  )
}
