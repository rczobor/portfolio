/**
 * The career as a line diagram: every coordinate is placed by hand on the diagram's own
 * grid (1240 × 640), and every segment runs at 0°, 45° or 90°. Every label and every word
 * of detail comes from the approved content; nothing here is new copy.
 */
import { caseStudy } from '../content/case-study.ts'
import { cv } from '../content/cv.ts'
import { home, stops } from '../content/home.ts'
import type { TextLink } from '../content/site.ts'

export const HEIGHT = 640
/**
 * The part of the grid that is shown: it starts at the first label's left edge and ends at
 * the last label's right edge, so the drawing sits flush with the page's text column.
 */
export const VIEW_X = 32
export const VIEW_WIDTH = 1204
/** The drawing ends here; the rows below are left empty for the panel and the zoom buttons. */
export const DRAWN_HEIGHT = 568

export type LineId = 'ge' | 'br' | 'tesco' | 'clinics' | 'react' | 'projects'
export type Pt = readonly [number, number]

/** Rich text: plain runs and bold runs, as the CV sets its bullets. */
export type Part = string | { b: string }
export type Paragraph = Part[]

export type Detail = {
  title: string
  /** The lines that serve the station, shown as the panel's context. */
  body: Paragraph[]
  link?: TextLink
}

export type Label = {
  at: Pt
  anchor: 'start' | 'middle' | 'end'
  /** The first line is the name; any further lines are set smaller. */
  text: string[]
  strong?: boolean
  /** The further lines carry on the name (a long name wrapped), so they are set like it. */
  wrapped?: boolean
}

export type Station = {
  id: string
  lines: LineId[]
  at: Pt
  /** Where a station served by two parallel lines ends: it is drawn as one long ring. */
  to?: Pt
  /** tick: one line stops here; ring: lines meet; end: the line starts or ends here. */
  kind: 'tick' | 'ring' | 'end'
  /** For a tick, the unit direction it points in (towards its label). */
  dir?: Pt
  label: Label
  detail: Detail
  /** What the plain document shows under the label, when it differs from the panel. */
  doc?: Paragraph[]
}

export type Line = {
  id: LineId
  name: string
  years?: string
  path: Pt[]
  /** Seconds after load at which the line starts to draw, in order of time. */
  delay: number
}

const company = (id: string) => {
  const entry = cv.experience.find((item) => item.id === id)
  if (!entry) throw new Error(`No CV entry ${id}`)
  return entry
}
const tesco = company('tesco')
const blackrock = company('blackrock')
const ge = company('ge-healthcare')
const clinics = company('clinics')

/**
 * A CV bullet as one paragraph. The CV sets its opening in bold; here the station's name
 * already does that job, so the sentence is plain.
 */
const bullet = (entry: typeof tesco, index: number): Paragraph => {
  const [bold, rest] = entry.bullets[index]
  return [bold + rest]
}
/** A CV bullet cut short before `stop`, keeping its full stop. */
const bulletUntil = (entry: typeof tesco, index: number, stop: string): Paragraph => {
  const [bold, rest] = entry.bullets[index]
  const end = rest.indexOf(stop)
  if (end < 0) throw new Error(`"${stop}" not in bullet`)
  const kept = `${bold}${rest.slice(0, end)}`
  return [kept.endsWith('.') ? kept : `${kept}.`]
}

const work = (n: string) => {
  const item = home.work.items.find((entry) => entry.number === n)
  if (!item) throw new Error(`No work item ${n}`)
  return item
}
const project = (title: string) => {
  const item = home.projects.items.find((entry) => entry.title === title)
  if (!item) throw new Error(`No project ${title}`)
  return item
}
const openSource = cv.projects.find((entry) => entry.name === 'Open source')
if (!openSource) throw new Error('No open source entry')

const [geStop, brStop, tescoStop] = stops

export const lines: Line[] = [
  { id: 'ge', name: ge.company, years: ge.years, delay: 0, path: [[40, 70], [470, 70]] },
  { id: 'br', name: blackrock.company, years: blackrock.years, delay: 0.5, path: [[470, 70], [470, 490]] },
  { id: 'clinics', name: clinics.company, years: clinics.years, delay: 0.55, path: [[470, 70], [1160, 70]] },
  { id: 'react', name: 'React', delay: 0.9, path: [[482, 195], [482, 382], [521.5, 421.5]] },
  { id: 'tesco', name: tesco.company, years: tescoStop.years, delay: 1.15, path: [[470, 490], [710, 250], [1160, 250]] },
  { id: 'projects', name: home.projects.label, delay: 1.5, path: [[710, 250], [790, 170], [1160, 170]] },
]

export const lineById = (id: LineId) => {
  const line = lines.find((entry) => entry.id === id)
  if (!line) throw new Error(`No line ${id}`)
  return line
}

const UP: Pt = [0, -1]
const DOWN: Pt = [0, 1]
const LEFT: Pt = [-1, 0]
const DOWN_RIGHT: Pt = [Math.SQRT1_2, Math.SQRT1_2]

/** The interchange where one job ends and the next begins lists every line that meets there. */
const meeting = (ids: LineId[]): Paragraph[] =>
  ids.map((id) => {
    const line = lineById(id)
    return [{ b: line.name }, line.years ? ` ${line.years}` : '']
  })

export const stations: Station[] = [
  // GE Healthcare, 2016–2019.
  {
    id: 'ge-start',
    lines: ['ge'],
    at: [40, 70],
    kind: 'end',
    label: { at: [32, 32], anchor: 'start', text: [ge.company, '2016'], strong: true },
    detail: { title: geStop.title, body: [[geStop.text]], link: geStop.link },
  },
  {
    id: 'ge-field',
    lines: ['ge'],
    at: [170, 70],
    kind: 'tick',
    dir: UP,
    label: { at: [162, 50], anchor: 'start', text: ['Field-service app'] },
    detail: { title: 'Field-service app', body: [bullet(ge, 0)] },
  },
  {
    id: 'ge-salesforce',
    lines: ['ge'],
    at: [280, 70],
    kind: 'tick',
    dir: DOWN,
    label: { at: [272, 102], anchor: 'start', text: ['Salesforce'] },
    detail: { title: 'Salesforce', body: [bullet(ge, 1)] },
  },
  {
    id: 'ge-junior',
    lines: ['ge'],
    at: [370, 70],
    kind: 'tick',
    dir: UP,
    label: { at: [362, 32], anchor: 'start', text: ['Onboarded junior', 'developers'], wrapped: true },
    detail: { title: 'Onboarded junior developers', body: [bullet(ge, 2)] },
  },
  {
    id: 'y2019',
    lines: ['ge', 'br', 'clinics'],
    at: [470, 70],
    kind: 'ring',
    label: { at: [452, 104], anchor: 'end', text: ['2019'], strong: true },
    detail: { title: '2019', body: meeting(['ge', 'br', 'clinics']), link: brStop.link },
  },

  // BlackRock, 2019–2023.
  {
    id: 'br-screener',
    lines: ['br'],
    at: [470, 140],
    kind: 'tick',
    dir: LEFT,
    label: { at: [448, 145], anchor: 'end', text: [work('02').title] },
    detail: { title: work('02').title, body: [bullet(blackrock, 0)], link: work('02').link },
  },
  {
    id: 'br-core',
    lines: ['br', 'react'],
    at: [470, 195],
    to: [482, 195],
    kind: 'ring',
    label: { at: [448, 200], anchor: 'end', text: ['Core Builder'] },
    detail: { title: work('03').title, body: [bullet(blackrock, 1)], link: work('03').link },
  },
  {
    id: 'br-react',
    lines: ['br', 'react'],
    at: [470, 250],
    to: [482, 250],
    kind: 'ring',
    label: { at: [448, 255], anchor: 'end', text: ['React over Angular'] },
    detail: { title: 'React over Angular', body: [bullet(blackrock, 2)] },
  },
  {
    id: 'br-tools',
    lines: ['br'],
    at: [470, 305],
    kind: 'tick',
    dir: LEFT,
    label: { at: [448, 310], anchor: 'end', text: ['10+ investor tools'] },
    detail: { title: '10+ investor tools', body: [bullet(blackrock, 3)] },
  },
  {
    id: 'br-team',
    lines: ['br'],
    at: [470, 360],
    kind: 'tick',
    dir: LEFT,
    label: { at: [448, 365], anchor: 'end', text: ['Managed three contractors'] },
    detail: { title: 'Managed three contractors', body: [bulletUntil(blackrock, 4, ' Promoted')] },
  },
  {
    id: 'br-vp',
    lines: ['br'],
    at: [470, 415],
    kind: 'tick',
    dir: LEFT,
    label: { at: [448, 420], anchor: 'end', text: ['Promoted to Vice President in 2022'] },
    detail: { title: brStop.title, body: [['Promoted to Vice President in 2022.'], [brStop.text]] },
    doc: [],
  },
  {
    id: 'y2023',
    lines: ['br', 'tesco'],
    at: [470, 490],
    kind: 'ring',
    label: { at: [452, 495], anchor: 'end', text: ['2023'], strong: true },
    detail: { title: '2023', body: meeting(['br', 'tesco']), link: tescoStop.link },
  },

  // Tesco Technology, 2023–present.
  {
    id: 'tesco-platform',
    lines: ['tesco', 'react'],
    at: [530, 430],
    to: [521.5, 421.5],
    kind: 'ring',
    label: { at: [554, 440], anchor: 'start', text: ['Routing platform'] },
    detail: { title: work('01').title, body: [bullet(tesco, 0)], link: work('01').link },
  },
  {
    id: 'tesco-ui',
    lines: ['tesco'],
    at: [590, 370],
    kind: 'tick',
    dir: DOWN_RIGHT,
    label: { at: [612, 382], anchor: 'start', text: ['Map-management UI'] },
    detail: { title: 'Map-management UI', body: [bullet(tesco, 1)] },
  },
  {
    id: 'tesco-april',
    lines: ['tesco'],
    at: [650, 310],
    kind: 'tick',
    dir: DOWN_RIGHT,
    label: { at: [672, 322], anchor: 'start', text: ['April 2024', caseStudy.figures[2].label.split(',')[0]] },
    detail: { title: 'April 2024', body: [bullet(tesco, 2)] },
  },
  {
    id: 'tesco-maplibre',
    lines: ['tesco', 'projects'],
    at: [710, 250],
    kind: 'ring',
    label: { at: [692, 242], anchor: 'end', text: ['MapLibre GL'] },
    detail: {
      title: 'MapLibre GL',
      body: [bullet(tesco, 5), [{ b: openSource.name }, ` ${openSource.text}`]],
      link: caseStudy.bug.link,
    },
  },
  {
    id: 'tesco-conflict',
    lines: ['tesco'],
    at: [830, 250],
    kind: 'tick',
    dir: DOWN,
    label: { at: [822, 282], anchor: 'start', text: ['Conflict-review workflow'] },
    detail: { title: 'Conflict-review workflow', body: [bullet(tesco, 3)] },
  },
  {
    id: 'tesco-speed',
    lines: ['tesco'],
    at: [1040, 250],
    kind: 'tick',
    dir: DOWN,
    label: { at: [1032, 282], anchor: 'start', text: ['Speed zones'] },
    detail: { title: 'Speed zones', body: [bulletUntil(tesco, 4, ', and contributed')] },
  },
  {
    id: 'tesco-now',
    lines: ['tesco'],
    at: [1160, 250],
    kind: 'end',
    label: { at: [1182, 255], anchor: 'start', text: ['Tesco'] },
    detail: { title: tescoStop.title, body: [[tescoStop.text]], link: tescoStop.link },
  },

  // Private Healthcare Clinics, part-time, 2019–present.
  {
    id: 'clinics-archive',
    lines: ['clinics'],
    at: [700, 70],
    kind: 'tick',
    dir: UP,
    label: { at: [692, 50], anchor: 'start', text: ['Orthanc DICOM archive'] },
    detail: { title: clinics.company, body: [bullet(clinics, 0)] },
  },
  {
    id: 'clinics-network',
    lines: ['clinics'],
    at: [930, 70],
    kind: 'tick',
    dir: DOWN,
    label: { at: [922, 102], anchor: 'start', text: ['Networking, servers', 'and workstations'], wrapped: true },
    detail: { title: clinics.company, body: [bullet(clinics, 1)] },
  },
  {
    id: 'clinics-now',
    lines: ['clinics'],
    at: [1160, 70],
    kind: 'end',
    label: { at: [1182, 75], anchor: 'start', text: ['Clinics'] },
    detail: { title: `${clinics.company} · ${clinics.role}`, body: [bullet(clinics, 0), bullet(clinics, 1)] },
  },

  // Projects, a branch from the upstream fix.
  {
    id: 'project-kartyavar',
    lines: ['projects'],
    at: [870, 170],
    kind: 'tick',
    dir: UP,
    label: { at: [862, 150], anchor: 'start', text: [project('Kártyavár').title] },
    detail: projectDetail('Kártyavár'),
  },
  {
    id: 'project-calorie',
    lines: ['projects'],
    at: [1000, 170],
    kind: 'tick',
    dir: UP,
    label: { at: [992, 150], anchor: 'start', text: [project('Calorie Counter').title] },
    detail: projectDetail('Calorie Counter'),
  },
  {
    id: 'project-pitlane',
    lines: ['projects'],
    at: [1160, 170],
    kind: 'end',
    label: { at: [1182, 175], anchor: 'start', text: [project('Pitlane').title] },
    detail: projectDetail('Pitlane'),
  },
]

function projectDetail(title: string): Detail {
  const item = project(title)
  return { title: item.title, body: [[item.text], [item.stack]], link: item.link }
}

/** Names set beside the lines, in the line's colour bar, as a map labels its routes. */
export const lineLabels: { line: LineId; at: Pt; text: string[] }[] = [
  { line: 'clinics', at: [492, 104], text: [clinics.company, clinics.years] },
  { line: 'br', at: [492, 154], text: [blackrock.company, blackrock.years] },
  { line: 'react', at: [496, 322], text: ['React'] },
  { line: 'tesco', at: [494, 522], text: [tesco.company, tescoStop.years] },
  { line: 'projects', at: [804, 208], text: [home.projects.label] },
]

/** The station shown before anyone picks one: where the career is now. */
export const DEFAULT_STATION = 'tesco-now'

/** Each line's stations in order of time, for walking along it with the arrow keys. */
export const order: Record<LineId, string[]> = {
  ge: ['ge-start', 'ge-field', 'ge-salesforce', 'ge-junior', 'y2019'],
  br: ['y2019', 'br-screener', 'br-core', 'br-react', 'br-tools', 'br-team', 'br-vp', 'y2023'],
  clinics: ['y2019', 'clinics-archive', 'clinics-network', 'clinics-now'],
  react: ['br-core', 'br-react', 'tesco-platform'],
  tesco: ['y2023', 'tesco-platform', 'tesco-ui', 'tesco-april', 'tesco-maplibre', 'tesco-conflict', 'tesco-speed', 'tesco-now'],
  projects: ['tesco-maplibre', 'project-kartyavar', 'project-calorie', 'project-pitlane'],
}
