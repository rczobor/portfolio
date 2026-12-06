import { site } from '../content/site.ts'
import { A } from './A.tsx'
import { CareerPicture } from './CareerMap.tsx'
import { BAND_INSETS, GO, TITLE, TITLE_BOX } from './layout.ts'
import { Sheet } from './Sheet.tsx'
import { SiteHeader } from './SiteHeader.tsx'

/** What an address with no page shows: the map, and the way back to it. */
export function NotFound() {
  const { headline, link } = site.notFound
  return (
    <div className="relative">
      <SiteHeader />
      <main id="main">
        <Sheet
          className={BAND_INSETS}
          map={
            <div className="relative size-full">
              <CareerPicture />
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
