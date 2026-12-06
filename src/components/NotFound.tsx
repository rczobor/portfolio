import { site } from '../content/site.ts'
import { A } from './A.tsx'
import { BAND_INSETS, GO, TITLE, TITLE_BOX } from './layout.ts'
import { Sheet } from './Sheet.tsx'
import { SiteHeader } from './SiteHeader.tsx'

/**
 * What an address with no page shows: a map with no road on it, only the sign for a road
 * that may not be entered, and the way back.
 */
export function NotFound() {
  const { headline, link } = site.notFound
  return (
    <div className="relative">
      <SiteHeader />
      <main id="main">
        <Sheet
          className={BAND_INSETS}
          map={
            <div className="grid size-full place-items-center pt-(--map-top) wide:pl-[calc(var(--box)_+_80px)]">
              <svg viewBox="0 0 96 96" aria-hidden="true" className="size-24 wide:size-40">
                <circle cx="48" cy="48" r="46" className="fill-limit stroke-ground stroke-[4]" />
                <rect x="18" y="39" width="60" height="18" className="fill-ground" />
              </svg>
            </div>
          }
        >
          <div className={`${TITLE_BOX} gap-3 pb-16 wide:pb-[34px]`}>
            <h1 className={`${TITLE} text-[33px] leading-[1.04] text-balance wide:text-[47px] wide:leading-[1.03]`}>{headline}</h1>
            <A target={link.target} className={`${GO} text-lg`}>
              {link.label}
            </A>
          </div>
        </Sheet>
      </main>
    </div>
  )
}
