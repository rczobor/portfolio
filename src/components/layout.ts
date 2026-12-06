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
 * The box with the page's title. On a phone it overlaps the bottom of the map's band. Where
 * the map fills the window it is the first column, under the header, which is 60 px tall.
 */
export const TITLE_BOX = `${BOX} mx-3 -mt-13 flex flex-col px-3.5 pt-5 wide:col-start-1 wide:row-start-1 wide:m-0 wide:mt-[60px] wide:self-start wide:px-8 wide:py-[34px]`

/** The room the header and such a box take over the band of a map, for the map to keep clear. */
export const BAND_INSETS = '[--map-top:113px] [--map-bottom:52px] wide:[--map-top:0px] wide:[--map-bottom:0px]'

/** One of a set of choices, of which the pressed one is filled. */
export const CHOICE =
  'cursor-pointer font-semibold aria-pressed:bg-ink aria-pressed:text-ground [&[aria-pressed=false]:hover]:bg-map'
