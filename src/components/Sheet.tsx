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
 * On a phone the map is a band across the top. The header lies over it (see SiteHeader.tsx)
 * and the first box overlaps its bottom edge. On a wide screen the map fills the window, and
 * the boxes take their places in a grid over it: the first column is `--box` wide, and the
 * second is the rest.
 */
export function Sheet({ map, band = 'h-[min(50vw_+_145px,480px,85svh)]', className = '', children }: Props) {
  return (
    <div
      className={`relative grid grid-cols-[minmax(0,1fr)] wide:min-h-[max(100svh,50vw)] wide:grid-cols-[var(--box)_minmax(0,1fr)] wide:grid-rows-[auto_1fr] wide:p-10 wide:pb-14 ${className}`}
    >
      {/* The picture's size decides which picture it is, and which stops the map labels. */}
      <div className={`@container bg-map wide:absolute wide:inset-0 wide:h-auto ${band}`}>{map}</div>
      {children}
    </div>
  )
}

/**
 * The credit a picture of a map owes, in words, in its corner and clear of the box below it.
 * A live map carries its own.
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
