import type { KeyboardEvent, MouseEvent } from 'react'
import { readNext } from './focus.ts'
import { KindIcon } from './icons.tsx'
import { GROUPS, OUTLINE, type Item, type ItemId } from './items.ts'
import { select, useStore } from './store.ts'

/**
 * The list of everything on the page. Each row is a plain link to its item, so it is a
 * table of contents with JavaScript off; with it on, the arrow keys move the selection.
 */
export function Layers({ ready }: { ready: boolean }) {
  const sel = useStore((state) => state.sel)

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const rows = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>('a[data-id]')]
    const from = rows.findIndex((row) => row === document.activeElement)
    const to = { ArrowDown: from + 1, ArrowUp: from - 1, Home: 0, End: rows.length - 1 }[event.key]
    if (from < 0 || to === undefined) return
    event.preventDefault()
    const row = rows[Math.min(rows.length - 1, Math.max(0, to))]
    row.focus()
    select(row.dataset.id as ItemId, 'key')
  }

  // A click from the keyboard (Enter) opens the item to read; a click with a pointer stays in the list.
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (event.detail === 0 && (event.target as Element).closest('a[data-id]')) readNext()
  }

  const row = (item: Item) => (
    <li key={item.id}>
      {/* One stop in the tab order, as for any list worked with the arrow keys. */}
      <a href={`#${item.id}`} data-id={item.id} aria-current={ready && sel === item.id ? 'true' : undefined} tabIndex={ready && sel !== item.id ? -1 : undefined}>
        <KindIcon kind={item.kind} />
        <span className="layer-title">{item.title}</span>
        {item.meta && <span className="layer-meta">{item.meta}</span>}
      </a>
    </li>
  )

  return (
    <nav className="layers" aria-label="Contents" onKeyDown={onKeyDown} onClick={onClick}>
      <ul>
        {OUTLINE.map(({ group, items }) =>
          group === null ? (
            row(items[0])
          ) : (
            <li className="layer-group" key={group}>
              <span className="layer-group-title" id={`layers-${group}`}>
                {GROUPS[group]}
              </span>
              <ul aria-labelledby={`layers-${group}`}>{items.map(row)}</ul>
            </li>
          ),
        )}
      </ul>
    </nav>
  )
}
