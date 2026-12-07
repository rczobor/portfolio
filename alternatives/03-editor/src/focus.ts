import type { ItemId } from './items.ts'

/** The editor's three panels sit side by side from this width up; below it the page scrolls as one column. */
export const WIDE = '(min-width: 960px)'

/** Set when a selection should hand the keyboard to the item's text (Enter on a row of the list). */
let reading = false
export const readNext = () => {
  reading = true
}
export const takeRead = () => {
  const wanted = reading
  reading = false
  return wanted
}

export const rowOf = (id: ItemId) => document.querySelector<HTMLAnchorElement>(`.layers a[data-id="${id}"]`)
