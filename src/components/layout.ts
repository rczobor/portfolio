/** A title: the expanded cut of the typeface. */
export const TITLE = 'font-stretch-expanded font-bold tracking-[-0.01em]'

/** The condensed cut, for data. */
export const CONDENSED = 'font-stretch-condensed font-semibold'

/** Data beside a title: years, roles, stacks, the names of read-outs. */
export const DATA = `${CONDENSED} text-[17px] leading-[1.3] text-muted`

/** Running text. */
export const TEXT = 'text-[17px] leading-normal'

/** A link that leads on, on a line of its own, tall enough for a finger. */
export const GO = 'inline-flex min-h-11 items-center self-start text-[17px] font-semibold'

/** A section of the sheet under the map. Its text lines up with the text of the boxes above. */
export const SECTION = 'px-[26px] wide:px-[72px]'

/** The heading of such a section. */
export const SECTION_TITLE = `${TITLE} text-[27px] leading-none wide:text-[34px]`

/**
 * A box of the page that sits on the map: square, with no border, in the page's ground, as
 * the title and key boxes of a printed sheet map.
 */
export const BOX = 'relative bg-ground'

/**
 * The box with the page's title. Where the map fills the window it is a box on the map: the
 * first column, under the header, which is 60 px tall. Where the map is a band it is the
 * sheet under it. On a phone it comes apart (see `ON_MAP`).
 */
export const TITLE_BOX = `${BOX} flex flex-col px-[26px] pt-6 max-sm:contents wide:col-start-1 wide:row-start-1 wide:mt-[60px] wide:self-start wide:px-8 wide:py-[34px]`

/**
 * On a phone the map is the first screen, and a box of the page comes apart there. Its first
 * part is a box on the map, at its foot, as wide as the header at its head. It sits in the
 * second row of the sheet, which the map runs behind (see Sheet.tsx).
 */
export const ON_MAP = 'max-sm:z-1 max-sm:col-start-1 max-sm:row-start-2 max-sm:mx-3 max-sm:mb-3 max-sm:bg-ground max-sm:px-3.5 max-sm:py-4'

/** And the rest of it follows on the sheet below the map. */
export const BELOW_MAP = 'max-sm:px-[26px] max-sm:pt-6'

/**
 * The room the header takes over a map that is not the whole window, for the map to keep
 * clear. On a phone `--map-room` is how far down the map's own room ends, header included:
 * what is left of a first screen once the box at its foot has its place. A page says about
 * how tall that box is, with `--map-foot`. The box then ends where the screen does, or
 * sooner on a tall phone, so that the map keeps one shape there and its picture fits it.
 */
export const MAP_ROOM =
  '[--map-top:113px] max-sm:[--map-room:max(320px,min(160vw,100svh)_-_var(--map-foot))] wide:[--map-top:0px]'

/** One of a set of choices, of which the pressed one is filled. */
export const CHOICE =
  'cursor-pointer font-semibold aria-pressed:bg-ink aria-pressed:text-ground [&[aria-pressed=false]:hover]:bg-map'
