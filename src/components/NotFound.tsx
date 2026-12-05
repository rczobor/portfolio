import { site } from '../content/site.ts'
import { A } from './A.tsx'
import { COLUMN } from './layout.ts'
import { SiteHeader } from './SiteHeader.tsx'

/** What an address with no page shows. */
export function NotFound() {
  const { headline, link } = site.notFound
  return (
    <div className={COLUMN}>
      <SiteHeader />
      <main id="main" className="flex flex-col items-start gap-6 pt-24 pb-32">
        <h1 className="text-[clamp(2.2rem,4.4vw,3.4rem)] leading-[1.06] font-bold tracking-[-0.02em]">{headline}</h1>
        <A target={link.target} className="inline-flex min-h-11 items-center text-lg font-semibold">
          {link.label}
        </A>
      </main>
    </div>
  )
}
