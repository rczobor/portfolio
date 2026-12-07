/** What the home page's script needs to run the diagram, worked out at build time. */
import { DEFAULT_STATION, DRAWN_HEIGHT, VIEW_WIDTH, VIEW_X, order, stations, type LineId, type Pt } from './network.ts'
import { panelHtml } from './panel.ts'

export type ClientStation = { id: string; lines: LineId[]; at: Pt; panel: string }

export type ClientData = {
  /** The part of the drawing's grid that holds the drawing, which panning keeps in the frame. */
  view: { x: number; width: number; height: number }
  /** The station shown before anyone picks one. */
  start: string
  order: Record<LineId, string[]>
  stations: ClientStation[]
}

export const clientData = (): ClientData => ({
  view: { x: VIEW_X, width: VIEW_WIDTH, height: DRAWN_HEIGHT },
  start: DEFAULT_STATION,
  order,
  stations: stations.map((station) => ({ id: station.id, lines: station.lines, at: station.at, panel: panelHtml(station) })),
})
