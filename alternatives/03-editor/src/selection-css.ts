import { ITEMS } from './items.ts'

/**
 * The rules that make the document double as the inspector: in the editor's panels every
 * item is hidden, and these show the one the page's `data-sel` names, under the title of its
 * group. They are written into the built page so the right item is there at first paint.
 */
export const selectionCss = () =>
  `@media (min-width:960px){${ITEMS.map(
    ({ id, group }) =>
      `html[data-view=editor][data-sel="${id}"] :is([data-item="${id}"]${group ? `,[data-group="${group}"]>.group-title` : ''}){display:block}`,
  ).join('')}}`
