// The film's timeline. Everything is measured in screens of scrolling from the top of the
// film, so the same numbers place the title cards here and the car and the camera in
// `camera.ts`, which loads with the 3D scene.

/** Where the film ends. */
export const END = 6.3

/**
 * When each title card shows, and where the page scrolls to for it (`rest`). Between
 * cards there is a short stretch with only the drive on screen. The opening card leaves
 * before the camera has swung the avenue round under its headline.
 */
export const CARDS = [
  { from: -Infinity, to: 0.2, rest: 0 },
  { from: 1.05, to: 2.45, rest: 1.75 },
  { from: 2.95, to: 4.4, rest: 3.7 },
  { from: 5, to: Infinity, rest: 5.75 },
]

/**
 * Which card shows at `progress`, or -1 between cards. With `cuts` (reduced motion) there
 * is no in-between: each card holds until the next takes over.
 */
export function cardAt(progress: number, cuts: boolean) {
  if (!cuts) return CARDS.findIndex((card) => progress >= card.from && progress < card.to)
  return CARDS.findLastIndex((card, i) => i === 0 || progress >= (CARDS[i - 1].to + card.from) / 2)
}
