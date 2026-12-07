// Where everything sits on the board, in board pixels: at zoom 1 one board pixel is one
// CSS pixel. This file is plain data so the map build script (run by Node) can read it too.

export type Rect = { x: number; y: number; w: number; h: number }

/** The board's own extent. The ground (contour lines) runs past it and fades out, so no view has a hard edge. */
export const BOARD = { w: 6840, h: 2900 } as const
export const BLEED = { x: 1000, y: 800 } as const

/**
 * Four columns of 1340 (three cards of 420 with two gaps of 40), 400 apart. The space
 * between columns and between the stops of one column is what keeps a framed stop alone
 * in the window: at the largest zoom a 1920-wide window shows 245 to each side of a
 * column, and a 1030 by 800 one about 300 above and below a stop.
 */
const X = [140, 1880, 3620, 5360] as const
const CARD = 460

/**
 * Top-left corner and width of every placed thing. Heights follow the content, except
 * where `h` is given: the introduction's exact height, and the least height of the cards
 * in a row, so that the row ends on one line.
 */
export const PLACES = {
  // Introduction, in the middle of the board.
  intro: { x: X[1], y: 1150, w: 1340, h: 660 },

  // Career, west of it: the map the three stops sit on, and under it the stops in order of time.
  // The map is narrower than its column: it is as tall as a window, and beside something
  // that tall a window shows more of the board than a column's gap covers.
  careerMap: { x: X[0], y: 120, w: 1000 },
  careerTitle: { x: X[0], y: 1220, w: 1340 },
  careerStop0: { x: X[0], y: 1430, w: 420, h: 410 },
  careerStop1: { x: X[0] + CARD, y: 1430, w: 420, h: 410 },
  careerStop2: { x: X[0] + CARD * 2, y: 1430, w: 420, h: 410 },

  // Selected work, north.
  workTitle: { x: X[1], y: 120, w: 1340 },
  work0: { x: X[1], y: 330, w: 420, h: 460 },
  work1: { x: X[1] + CARD, y: 330, w: 420, h: 460 },
  work2: { x: X[1] + CARD * 2, y: 330, w: 420, h: 460 },

  // The Tesco case study, east: two columns read as a snake.
  caseTitle: { x: X[2], y: 120, w: 1340 },
  caseIntro: { x: X[2], y: 544, w: 860 },
  figure0: { x: X[2], y: 720, w: 420 },
  figure1: { x: X[2] + CARD, y: 720, w: 420 },
  figure2: { x: X[2] + CARD * 2, y: 720, w: 420 },
  problem: { x: X[3], y: 150, w: 600 },
  facts: { x: X[3] + 700, y: 150, w: 640 },
  built: { x: X[3], y: 990, w: 440 },
  editor: { x: X[3] + 500, y: 1010, w: 840 },
  demo: { x: X[2], y: 1300, w: 440 },
  demoMap: { x: X[2] + 500, y: 1300, w: 640 },
  decisions: { x: X[3], y: 1810, w: 1340 },
  // Under the demo's map, on its left edge.
  bug: { x: X[2] + 500, y: 2412, w: 640 },

  // Projects, south.
  projectsTitle: { x: X[1], y: 2230, w: 1340 },
  project0: { x: X[1], y: 2440, w: 420 },
  project1: { x: X[1] + CARD, y: 2440, w: 420 },
  project2: { x: X[1] + CARD * 2, y: 2440, w: 420 },

  // Contact, at the south-west edge.
  contact: { x: X[0], y: 2230, w: 1340 },
} satisfies Record<string, { x: number; y: number; w: number; h?: number }>

export type PlaceId = keyof typeof PLACES

/** The guided route, in reading order. `id` is also the address fragment (`#work`). */
export const STOPS = [
  { id: 'intro', name: 'Róbert Czobor' },
  { id: 'career', name: 'Career' },
  { id: 'map', name: 'Váci út' },
  { id: 'work', name: 'Selected work' },
  { id: 'case-study', name: "A live map of Tesco's own road rules" },
  { id: 'problem', name: 'The problem' },
  { id: 'built', name: 'What I built' },
  { id: 'demo', name: 'Try the idea' },
  { id: 'decisions', name: 'Decisions' },
  { id: 'bug', name: 'One bug worth telling' },
  { id: 'projects', name: 'Projects' },
  { id: 'contact', name: 'Get in touch' },
] as const

export type StopId = (typeof STOPS)[number]['id']

/** Space kept around a stop when the camera frames it. */
export const STOP_PADDING = 44
/** The largest a stop is shown: beyond this the text is bigger than anyone reads it. */
export const STOP_ZOOM = 1.05

/**
 * The introduction's frame, known without measuring so that the very first paint can
 * already sit on it (see the inline script in index.html).
 */
export const FIRST_STOP: Rect = { ...PLACES.intro }

/** How far outside a stop's edge its number sits: inside the space kept around a framed stop, so it is never cut off. */
const NODE = 36
/** Where a leg leaves the stop before it. */
const LEAVE = 30
/** The legs that turn a corner do it in the middle of the space between two columns. */
const TURN = 200

/**
 * The route drawn on the board: one leg into each stop after the first, from the edge of
 * the stop before it. The stop's number sits at the end of its leg.
 */
export const LEGS: { to: StopId; points: [number, number][] }[] = [
  { to: 'intro', points: [[X[1] - NODE, 1190]] },
  { to: 'career', points: [[X[1] - LEAVE, 1740], [X[0] + 1340 + NODE, 1740]] },
  { to: 'map', points: [[X[1] - TURN, 1740], [X[1] - TURN, 780], [X[0] + 1000 + NODE, 780]] },
  { to: 'work', points: [[X[0] + 1000 + LEAVE, 430], [X[1] - NODE, 430]] },
  { to: 'case-study', points: [[X[1] + 1340 + LEAVE, 430], [X[2] - NODE, 430]] },
  { to: 'problem', points: [[X[2] + 1340 + LEAVE, 300], [X[3] - NODE, 300]] },
  { to: 'built', points: [[X[3] - TURN, 300], [X[3] - TURN, 1040], [X[3] - NODE, 1040]] },
  // Leaves the leg above before that one's corner begins, so the two part cleanly.
  { to: 'demo', points: [[X[3] - TURN, 1000], [X[3] - TURN, 1500], [X[2] + 1140 + NODE, 1500]] },
  { to: 'decisions', points: [[X[2] + 1140 + LEAVE, 1860], [X[3] - NODE, 1860]] },
  { to: 'bug', points: [[X[3] - TURN, 1860], [X[3] - TURN, 2462], [X[2] + 1140 + NODE, 2462]] },
  { to: 'projects', points: [[X[2] + 500 - LEAVE, 2560], [X[1] + 1340 + NODE, 2560]] },
  { to: 'contact', points: [[X[1] - LEAVE, 2350], [X[0] + 1340 + NODE, 2350]] },
]

/** Blocks drawn on the minimap: what each stop covers. */
export const DISTRICTS: (Rect & { id: StopId })[] = [
  { id: 'map', x: X[0], y: 120, w: 1000, h: 834 },
  { id: 'career', x: X[0], y: 1220, w: 1340, h: 620 },
  { id: 'work', x: X[1], y: 120, w: 1340, h: 670 },
  { id: 'intro', x: X[1], y: 1150, w: 1340, h: 660 },
  { id: 'case-study', x: X[2], y: 120, w: 1340, h: 791 },
  { id: 'problem', x: X[3], y: 150, w: 1340, h: 466 },
  { id: 'built', x: X[3], y: 990, w: 1340, h: 434 },
  { id: 'demo', x: X[2], y: 1300, w: 1140, h: 782 },
  { id: 'decisions', x: X[3], y: 1810, w: 1340, h: 527 },
  { id: 'bug', x: X[2] + 500, y: 2412, w: 640, h: 355 },
  { id: 'projects', x: X[1], y: 2230, w: 1340, h: 550 },
  { id: 'contact', x: X[0], y: 2230, w: 1340, h: 363 },
]
