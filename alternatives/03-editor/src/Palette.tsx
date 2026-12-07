import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { home } from './content/home.ts'
import { rowOf, WIDE } from './focus.ts'
import { KindIcon, OutIcon, PageIcon, PanelsIcon, SearchIcon, ThemeIcon } from './icons.tsx'
import { GROUPS, ITEMS } from './items.ts'
import { href, plain } from './links.tsx'
import { getState, open as openLink, setView, useStore } from './store.ts'
import { toggleTheme } from './theme.ts'

type Entry = { id: string; icon: ReactNode; title: string; meta?: string; text: string; run(): void }

/** Lower case and without accents, one character for one, so "kartyavar" finds Kártyavár. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The words around the first match, when the match is in an item's text and not its title. */
function excerpt(text: string, word: string) {
  const at = fold(text).indexOf(word)
  if (at < 0) return undefined
  const from = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 28)))
  const cut = text.slice(from, at + word.length + 44)
  return `${from ? '…' : ''}${cut.trim()}${from + cut.length < text.length ? '…' : ''}`
}

/** Ctrl/⌘ K: type to find any item or action, Enter to go. A native dialog, so focus and Escape are the browser's. */
export function Palette({ open, onClose }: { open: boolean; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const view = useStore((state) => state.view)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) {
      setQuery('')
      setActive(0)
      element.showModal()
    } else if (!open && element.open) element.close()
  }, [open])

  const entries = useMemo<Entry[]>(() => {
    const go = (address: string) => () => {
      location.href = address
    }
    return [
      ...ITEMS.map((item) => ({
        id: item.id,
        icon: <KindIcon kind={item.kind} />,
        title: item.title,
        meta: item.group ? GROUPS[item.group] : item.meta,
        text: item.text,
        run() {
          openLink(`#${item.id}`)
          // In the panels the list is where a selection lives: put the keyboard there.
          if (matchMedia(WIDE).matches && getState().view === 'editor') requestAnimationFrame(() => rowOf(item.id)?.focus())
        },
      })),
      view === 'editor'
        ? { id: 'view', icon: <PageIcon />, title: 'Document view', text: '', run: () => setView('doc') }
        : { id: 'view', icon: <PanelsIcon />, title: 'Editor view', text: '', run: () => setView('editor') },
      { id: 'theme', icon: <ThemeIcon />, title: 'Theme', text: '', run: toggleTheme },
      ...home.contact.links.map((link) => ({
        id: link.label,
        icon: <OutIcon />,
        title: plain(link.label),
        text: '',
        run: go(href(link.target)),
      })),
      { id: 'email', icon: <OutIcon />, title: home.contact.email, text: '', run: go(`mailto:${home.contact.email}`) },
    ]
  }, [view])

  const results = useMemo<(Entry & { hit?: string })[]>(() => {
    const words = fold(query).split(/\s+/).filter(Boolean)
    if (!words.length) return entries
    return entries
      .map((entry) => {
        const title = fold(`${entry.title} ${entry.meta ?? ''}`)
        const text = fold(entry.text)
        if (!words.every((word) => title.includes(word) || text.includes(word))) return null
        const inTitle = words.every((word) => title.includes(word))
        const rank = title.startsWith(words[0]) ? 0 : inTitle ? 1 : 2
        return { entry, rank, hit: inTitle ? undefined : excerpt(entry.text, words.find((word) => !title.includes(word))!) }
      })
      .filter((result) => result !== null)
      .sort((a, b) => a.rank - b.rank)
      .map(({ entry, hit }) => ({ ...entry, hit }))
  }, [entries, query])

  const choose = (entry: Entry | undefined) => {
    if (!entry) return
    dialog.current?.close()
    entry.run()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      const next = (active + step + results.length) % (results.length || 1)
      setActive(next)
      list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(results[active])
    }
  }

  return (
    <dialog
      className="palette"
      ref={dialog}
      aria-label="Search"
      onClose={onClose}
      onClick={(event) => {
        // A click on the dialog itself is a click on the dimmed page around the box.
        if (event.target === dialog.current) dialog.current.close()
      }}
    >
      <div className="palette-box">
        <label className="palette-field">
          <SearchIcon />
          <input
            type="text"
            role="combobox"
            aria-label="Search"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            aria-autocomplete="list"
            placeholder="Search"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
          />
          <kbd>Esc</kbd>
        </label>
        <ul className="palette-list" id="palette-list" role="listbox" aria-label="Search" ref={list}>
          {results.map((entry, i) => (
            <li
              key={entry.id}
              id={`palette-${entry.id}`}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => i !== active && setActive(i)}
              onClick={() => choose(entry)}
            >
              {entry.icon}
              <span className="palette-title">
                {entry.title}
                {entry.hit && <span className="palette-hit">{entry.hit}</span>}
              </span>
              {entry.meta && <span className="palette-meta">{entry.meta}</span>}
            </li>
          ))}
          {!results.length && (
            <li className="palette-empty" role="presentation">
              No results
            </li>
          )}
        </ul>
      </div>
    </dialog>
  )
}
