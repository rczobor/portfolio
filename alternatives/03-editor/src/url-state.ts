export type View = 'editor' | 'doc'
export type Vehicle = 'van' | 'hgv'
export type Camera = { lat: number; lon: number; zoom: number }

export type UrlState = {
  view: View
  sel: string
  /** Where the reader left the map, once they have moved it themselves. */
  cam: Camera | null
  vehicle: Vehicle
  /** The version of the format the link was written in; null when there was no link. */
  version: 0 | 1 | 2 | null
}

export const VERSION = 2

/**
 * Reads a link written in any version of the format and returns today's state, so an old
 * link still opens.
 *
 *   v2  #v2/<view>/<item>[@<lat>,<lon>,<zoom>z][/hgv]
 *   v1  #v1/<item>[/<lon>,<lat>,<zoom>]    longitude first; no view and no vehicle yet
 *   v0  #<item>                            a plain anchor: what the document's own links
 *                                          are, and what the earlier site used (#work)
 *
 * Keep it self-contained (no names from outside its body): the build writes this function's
 * source into the page head, so the right panel is chosen before the first paint.
 */
export function readHash(hash: string, ids: readonly string[], aliases: Record<string, string>): UrlState {
  const state: UrlState = { view: 'editor', sel: ids[0], cam: null, vehicle: 'van', version: null }
  let text = hash.replace(/^#/, '')
  try {
    text = decodeURIComponent(text)
  } catch {
    // Not valid percent-encoding: read it as typed.
  }
  if (!text) return state
  const item = (name = '') => {
    const id = Object.hasOwn(aliases, name) ? aliases[name] : name
    return ids.includes(id) ? id : ids[0]
  }
  const camera = (lat: number, lon: number, zoom: number): Camera | null =>
    [lat, lon, zoom].every(Number.isFinite) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && zoom >= 0 && zoom <= 22
      ? { lat, lon, zoom }
      : null
  const parts = text.split('/')
  if (parts[0] === 'v2') {
    const [name, at] = (parts[2] ?? '').split('@')
    const [lat, lon, zoom] = (at ?? '').split(',').map(parseFloat)
    return {
      view: parts[1] === 'doc' ? 'doc' : 'editor',
      sel: item(name),
      cam: camera(lat, lon, zoom),
      vehicle: parts[3] === 'hgv' ? 'hgv' : 'van',
      version: 2,
    }
  }
  if (parts[0] === 'v1') {
    const [lon, lat, zoom] = (parts[2] ?? '').split(',').map(parseFloat)
    return { ...state, sel: item(parts[1]), cam: camera(lat, lon, zoom), version: 1 }
  }
  return { ...state, sel: item(parts[0]), version: 0 }
}

export function writeHash({ view, sel, cam, vehicle }: Omit<UrlState, 'version'>) {
  const at = cam ? `@${cam.lat.toFixed(5)},${cam.lon.toFixed(5)},${cam.zoom.toFixed(2)}z` : ''
  return `#v${VERSION}/${view}/${sel}${at}${vehicle === 'hgv' ? '/hgv' : ''}`
}
