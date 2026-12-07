import { useSyncExternalStore } from 'react'
import { ALIASES, ITEM_IDS, type ItemId } from './items.ts'
import { readHash, writeHash, type Camera, type Vehicle, type View } from './url-state.ts'

export type State = {
  view: View
  sel: ItemId
  cam: Camera | null
  vehicle: Vehicle
  /** Counts the times the map was asked to go to the selection. A reader moving the map does not count. */
  flight: number
  /** Counts the selections made on purpose (a link, a key, the search), as opposed to by scrolling past. */
  jump: number
  /** Set while the page shows a link that was written in an older format and migrated. */
  opened: 1 | null
}

/** What the built HTML shows, and what the page shows with JavaScript off: the plain document. */
const SERVER: State = { view: 'doc', sel: 'about', cam: null, vehicle: 'van', flight: 0, jump: 0, opened: null }

const listeners = new Set<() => void>()
let state = SERVER

function fromLink(current: State | null): State {
  const link = readHash(location.hash, ITEM_IDS, ALIASES)
  // Links from before version 2 say nothing about the view or the vehicle: keep what is on screen.
  const older = current !== null && link.version !== 2
  return {
    view: older ? current.view : link.view,
    vehicle: older ? current.vehicle : link.vehicle,
    sel: link.sel as ItemId,
    cam: link.cam,
    flight: (current?.flight ?? 0) + 1,
    jump: (current?.jump ?? 0) + 1,
    opened: link.version === 1 ? 1 : null,
  }
}

function commit(next: State, entry: 'push' | 'replace' | 'keep') {
  state = next
  const { dataset } = document.documentElement
  dataset.view = next.view
  dataset.sel = next.sel
  dataset.vehicle = next.vehicle
  if (entry !== 'keep') {
    const hash = writeHash(next)
    if (hash !== location.hash) history[entry === 'push' ? 'pushState' : 'replaceState'](null, '', hash)
  }
  for (const listener of listeners) listener()
}

/** Takes up whatever link the address bar now holds, unless it is the one this state wrote. */
function follow() {
  // Both events fire for one step through history; the second finds nothing left to do.
  if (location.hash !== writeHash(state)) commit(fromLink(state), 'replace')
}

/** Opens a link to somewhere on this page, in any version of the format, as a new step in history. */
export function open(hash: string) {
  history.pushState(null, '', hash)
  follow()
}

if (typeof window !== 'undefined') {
  // A page opened without a link keeps its clean address until something is selected.
  commit(fromLink(null), location.hash ? 'replace' : 'keep')
  addEventListener('hashchange', follow)
  addEventListener('popstate', follow)
  // The page's own links are plain anchors, so they work with JavaScript off. With it on they are
  // opened here instead: the browser's own jump to an anchor would scroll the page and drop the focus.
  addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    open(link.getAttribute('href')!)
  })
}

export const getState = () => state

/** Selects an item. Scrolling past one selects it too, but leaves the page where the reader put it. */
export function select(sel: ItemId, by: 'key' | 'scroll') {
  if (sel === state.sel) return
  commit({ ...state, sel, cam: null, opened: null, flight: state.flight + 1, jump: state.jump + (by === 'key' ? 1 : 0) }, 'replace')
}

export const setView = (view: View) => commit({ ...state, view, jump: state.jump + 1 }, 'push')
export const setVehicle = (vehicle: Vehicle) => commit({ ...state, vehicle }, 'replace')
/** The reader moved the map: the link now remembers where to. */
export const setCamera = (cam: Camera) => commit({ ...state, cam }, 'replace')
/** Back to where the selection puts the map. */
export const resetCamera = () => commit({ ...state, cam: null, flight: state.flight + 1 }, 'replace')

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** One field of the state. While the built HTML is being taken over it reads as the plain document. */
export function useStore<T>(pick: (state: State) => T) {
  return useSyncExternalStore(
    subscribe,
    () => pick(state),
    () => pick(SERVER),
  )
}
