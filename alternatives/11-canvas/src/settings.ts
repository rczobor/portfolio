// The reader's two choices: board or page, light or dark. Both live as attributes on
// <html>, set before first paint by the inline script in index.html, so CSS alone lays the
// page out and React only needs to know when one changes.
import { useSyncExternalStore } from 'react'

export type Mode = 'board' | 'page'
export type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage can be switched off; the choice then lasts for this visit.
  }
}

const readMode = (): Mode => (document.documentElement.dataset.mode === 'board' ? 'board' : 'page')

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode
  remember('mode', mode)
  for (const listener of listeners) listener()
}

/** Without JavaScript, and while the page is being written out at build time, it is a page. */
export const useMode = () => useSyncExternalStore(subscribe, readMode, (): Mode => 'page')

export function toggleTheme() {
  const root = document.documentElement
  const now: Theme = root.dataset.theme === 'light' || root.dataset.theme === 'dark' ? root.dataset.theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const next: Theme = now === 'dark' ? 'light' : 'dark'
  root.dataset.theme = next
  remember('theme', next)
  tintBrowser()
}

/** A chosen theme can differ from the system's: the browser's own bars take the ground's colour as it now is. */
export function tintBrowser() {
  const ground = getComputedStyle(document.body).backgroundColor
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = ground
}
