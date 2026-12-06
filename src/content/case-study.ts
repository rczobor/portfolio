import type { Target, TextLink } from './site.ts'

const MAPLIBRE_FIX = 'https://github.com/maplibre/maplibre-gl-js/pull/4284'

export const caseStudy = {
  title: "A live map of Tesco's own road rules | Róbert Czobor",
  description:
    "How I built the map-management tool behind Tesco's routing platform: the problem, the decisions and one bug.",
  // Both ways back land on the work list, where a page transition returns the header to its row.
  back: { label: '← All work · 01', target: { to: '/', hash: 'work' } },
  headline: "A live map of Tesco's own road rules",
  introduction:
    "I lead the frontend of Tesco's routing platform: the tool planners use to keep the company's own road rules on a commercial base map, and the routes that depend on them.",
  figures: [
    { figure: 'Hours → under an hour', label: 'for a road change to go live' },
    { figure: 'Years → months', label: 'between base map updates' },
    { figure: 'April 2024', label: 'first production release, shipping continuously since' },
  ],
  facts: [
    { label: 'Role', value: 'Lead UI engineer' },
    { label: 'Period', value: '2023–present' },
    { label: 'Where it runs', value: 'UK, Ireland and Central Europe' },
    {
      label: 'Stack',
      value: 'React, TypeScript, Vite, MapLibre GL, TanStack Router, Query and Form, Vitest, Playwright',
    },
    { label: 'Also', value: '24/7 on-call for the whole platform, shared with four other engineers' },
  ],
  problem: {
    heading: 'The problem',
    text: 'Tesco plans its deliveries from travel times between depots, stores and customers. The in-house routing engines behind those plans ran on a static map. One road change took hours to reach planners, the base map was refreshed every few years, and only a handful of specialists could use the map tool.',
  },
  built: {
    heading: 'What I built',
    text: "The platform takes routing and a base map from a commercial provider and adds Tesco's own rule layer on top. I designed and built the web application for that layer. Planners, risk assessors and transport managers use it to close roads, change the limits on a road, draw areas to avoid, set speed zones and control turns per vehicle type. Every edit goes through approval, can be undone and keeps a version history.",
    figure: {
      caption: 'An illustration of the editor, not a screenshot: the real tool is internal.',
      avoidArea: 'Avoid area',
      speedLimit: '30',
      panel: { title: 'Selected road', limit: ['Max height', '3.8 m'], status: 'Edited · awaiting approval' },
    },
  },
  demo: {
    heading: 'Try the idea',
    text: 'A toy version of the core behaviour: the same trip planned for two vehicles. Gubacsi híd in Budapest carries a 12-tonne limit, so the HGV is sent the long way round.',
    description: 'Map of a trip in Budapest whose route changes with the vehicle',
    /** Both ends as `[longitude, latitude]`: from Csepel to Pesterzsébet, across an arm of the Danube. */
    trip: [
      { label: 'A', point: [19.07, 47.4322] },
      { label: 'B', point: [19.1008, 47.4318] },
    ],
    vehicleLabel: 'Vehicle',
    /** The two plans differ in nothing but the weight. */
    vehicles: [
      { id: 'van', button: 'Van · 3.5 t', tonnes: 3.5 },
      { id: 'hgv', button: 'HGV · 26 t', tonnes: 26 },
    ],
    /** The shortest way across. OpenStreetMap way 25827937, tagged `maxweight=12`. */
    bridge: {
      name: 'Gubacsi híd',
      limit: '12 t',
      line: [
        [19.08734, 47.43602],
        [19.08999, 47.43624],
      ],
    },
    readouts: { distance: 'Distance', time: 'Drive time', allowed: 'Allowed', avoided: 'Avoided' },
    /** The routes are OpenStreetMap data, which asks to be credited wherever they are shown. */
    credit: { label: '© OpenStreetMap', target: { href: 'https://www.openstreetmap.org/copyright' } },
  },
  decisions: {
    heading: 'Decisions',
    items: [
      {
        title: 'MapLibre GL over Leaflet',
        text: 'Vector tiles are drawn on the GPU, so the map stays responsive under layers the old tool could not show.',
      },
      {
        title: 'State in the URL, versioned',
        text: 'Any view can be shared as a link. The state format carries a version and old links are migrated, so a link from last year still opens.',
      },
      {
        title: 'Tests as the safety net',
        text: 'A large suite of unit, component and end-to-end tests runs on every change, which is what lets a small frontend team release often.',
      },
      {
        title: 'Map updates as a workflow',
        text: 'When a new base map arrives, the tool flags the edits that conflict with it and hands the review to the business users who own them.',
      },
    ],
  },
  bug: {
    heading: 'One bug worth telling',
    /** The link sits between the two halves of the sentence. */
    before:
      'During the production rollout the map began to leak memory. Heap snapshots traced it to MapLibre GL itself: markers kept an event listener after they were removed. I fixed it upstream, and the maintainers shipped it the same day as ',
    link: { label: 'release 4.4.1', target: { href: MAPLIBRE_FIX } },
    after: '.',
  },
  footer: [
    { label: '← All work', target: { to: '/', hash: 'work' } },
    {
      label: 'Next: iShares fund screener →',
      target: { href: 'https://www.ishares.com/us/products/etf-investments' },
    },
  ],
} satisfies Record<string, unknown> & { back: TextLink; footer: TextLink[] }

/** Every link on the case study, for checks that none is malformed. */
export const caseStudyTargets: Target[] = [
  caseStudy.back.target,
  caseStudy.demo.credit.target,
  caseStudy.bug.link.target,
  ...caseStudy.footer.map((link) => link.target),
]
