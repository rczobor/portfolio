/** The centred column every section sits in. */
export const COLUMN = 'mx-auto max-w-[1200px] px-8'

/**
 * One button of a row of choices, of which the pressed one is filled. The row needs
 * `pt-px pl-px`, because each button overlaps its neighbours' borders by a pixel.
 */
export const SEGMENT =
  '-mt-px -ml-px min-h-11 cursor-pointer border border-ink bg-card px-[18px] text-sm font-medium aria-pressed:bg-ink aria-pressed:text-ground'
