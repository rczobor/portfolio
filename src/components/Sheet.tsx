import type { ReactNode } from 'react'
import type { TextLink } from '../content/site.ts'
import { A } from './A.tsx'

type Props = {
  /** What fills the map's room: a `MapFrame`, or a picture alone. */
  map: ReactNode
  /** The height of the map where it is a band across the top. */
  band?: string
  /** The `--map-*` insets: the room the boxes take over the map (see styles.css). */
  className?: string
  /** The page's boxes. Each places itself (see `TITLE_BOX` in layout.ts). */
  children: ReactNode
}

/**
 * The top of a page, laid out as a sheet map: the map runs to the edges, and the page's
 * boxes sit on it, as the title and the key do on a printed sheet.
 *
 * On a wide screen the map fills the window, and the boxes take their places in a grid over
 * it: the first column is `--box` wide, and the second is the rest.
 *
 * On a phone the map is the first screen. The header lies over its head (see
 * SiteHeader.tsx) and one box of the page over its foot (see `ON_MAP` in layout.ts): the
 * first row is the map's own room, `--map-room` tall, the second is that box, and the map
 * runs behind both. The rest follows on the sheet below.
 *
 * On a screen between the two the map is a band across the top, under the header.
 */
export function Sheet({ map, band = 'h-[min(50vw_+_93px,428px,85svh)]', className = '', children }: Props) {
  return (
    <div
      className={`relative grid grid-cols-[minmax(0,1fr)] max-sm:grid-rows-[var(--map-room)_auto] wide:min-h-[max(100svh,50vw)] wide:grid-cols-[var(--box)_minmax(0,1fr)] wide:grid-rows-[auto_1fr] wide:p-10 wide:pb-14 ${className}`}
    >
      <div
        className={`map-ground @container-[size] max-sm:col-start-1 max-sm:row-span-2 max-sm:row-start-1 max-sm:h-auto wide:absolute wide:inset-0 wide:h-auto ${band}`}
      >
        {/* What the box at the map's foot covers on a phone is whatever the map's room leaves. */}
        <div className="size-full max-sm:[--map-bottom:calc(100cqh_-_var(--map-room))]">{map}</div>
      </div>
      {children}
    </div>
  )
}

/**
 * The credit a picture of a map owes, in words, in its corner. A live map carries its own.
 */
export function MapCredit({ links }: { links: TextLink[] }) {
  return (
    <p className="absolute right-0 bottom-(--map-bottom) flex text-[11px]">
      {links.map((link) => (
        // Taller than it looks, so that a finger can find it.
        <A key={link.label} target={link.target} className="flex min-h-11 min-w-11 items-end justify-end text-ink">
          <span className="bg-ground/80 px-1.5 leading-6">{link.label}</span>
        </A>
      ))}
    </p>
  )
}
