import { CASE_STUDY, CV, site, type Target, type TextLink } from './site.ts'

export type Stop = {
  id: string
  /** Text of the button that selects this stop. */
  button: string
  /** Name and years, shown beside the marker on the map. */
  marker: [name: string, years: string]
  title: string
  years: string
  text: string
  link: TextLink
  coordinates: { latitude: number; longitude: number }
}

/**
 * In order of time. The route between them starts at the first stop and passes through
 * each of the others in turn.
 */
export const stops: Stop[] = [
  {
    id: 'ge-healthcare',
    button: '2016 · GE Healthcare',
    marker: ['GE Healthcare', '2016–2019'],
    title: 'GE Healthcare · Software Engineer (Frontend)',
    years: '2016–2019',
    text: "Joined as an intern and stayed three years, rebuilding the field engineers' service app to work offline.",
    link: { label: 'Full history in the CV →', target: CV },
    coordinates: { latitude: 47.5445, longitude: 19.0732 },
  },
  {
    id: 'blackrock',
    button: '2019 · BlackRock',
    marker: ['BlackRock', '2019–2023'],
    title: 'BlackRock · Associate to Vice President',
    years: '2019–2023',
    text: 'Led rewrites of public iShares tools, made the case for React and managed a small team.',
    link: { label: 'See the iShares work →', target: { to: '/', hash: 'work' } },
    coordinates: { latitude: 47.529, longitude: 19.0655 },
  },
  {
    id: 'tesco',
    button: '2023 · Tesco',
    marker: ['Tesco', '2023–now'],
    title: 'Tesco Technology · Lead UI engineer',
    years: '2023–present',
    text: "The map-management tool planners use to keep Tesco's own road rules on a live map.",
    link: { label: 'Read the case study →', target: CASE_STUDY },
    coordinates: { latitude: 47.5556, longitude: 19.0765 },
  },
]

export const home = {
  title: 'Róbert Czobor | Senior Frontend Engineer',
  description:
    "Senior frontend engineer in Budapest building map and routing tools with React and TypeScript. Lead UI engineer on Tesco's routing platform; previously at BlackRock.",
  hero: {
    label: 'Senior Frontend Engineer · Budapest',
    headline: 'I build map and routing tools that people work in all day.',
    paragraph:
      "I'm the lead UI engineer on Tesco's routing platform, where planners keep the company's own road rules on a live map. Before that I was a Vice President at BlackRock, leading rewrites of public iShares tools.",
    primary: { label: 'Read the Tesco case study →', target: CASE_STUDY },
    secondary: { label: 'Download CV', target: CV },
  },
  map: {
    caption: 'Ten years, three stops, one three-kilometre stretch of Váci út in Budapest.',
    /** What the map shows, for visitors who cannot see it. */
    description: 'Map of Váci út in Budapest with three offices marked in the order I worked at them',
    /** What a picture of the map owes its makers, as the live map says it. */
    credit: [
      { label: '© Mapbox', target: { href: 'https://www.mapbox.com/about/maps/' } },
      { label: '© OpenStreetMap', target: { href: 'https://www.openstreetmap.org/about/' } },
    ] satisfies TextLink[],
  },
  work: {
    label: 'Selected work',
    items: [
      {
        number: '01',
        title: 'Tesco routing platform',
        role: 'Lead UI engineer · 2023–present',
        text: "The map-management tool planners use to keep Tesco's own road rules on a commercial base map. React, TypeScript, MapLibre GL.",
        link: { label: 'Case study →', target: CASE_STUDY },
      },
      {
        number: '02',
        title: 'iShares fund screener',
        role: 'BlackRock · co-led the rewrite',
        text: 'One configuration-driven application behind the regional iShares sites and BlackRock.com, with filters, columns and legal copy set per region.',
        link: { label: 'View live →', target: { href: 'https://www.ishares.com/us/products/etf-investments' } },
      },
      {
        number: '03',
        title: 'iShares Core Builder',
        role: 'BlackRock · led the rewrite',
        text: "A portfolio-building tool for individual investors, rebuilt in React and Tailwind CSS. It was the team's first React application and is still live.",
        link: { label: 'View live →', target: { href: 'https://www.ishares.com/us/resources/tools/core-builder' } },
      },
    ],
  },
  projects: {
    label: 'Projects',
    items: [
      {
        title: 'Kártyavár',
        text: "Search and a Mapbox map for the places that accept Budapest's 1st district card. The data refreshes weekly.",
        stack: 'React · Mapbox GL · Cloudflare Workers',
        link: { label: 'Open the site →', target: { href: 'https://kartyavar.czobor94.workers.dev' } },
      },
      {
        title: 'Calorie Counter',
        text: 'A multi-person calorie tracker with an MCP server, so AI assistants can log meals.',
        stack: 'TanStack Start · Convex · Clerk',
        link: { label: 'View on GitHub →', target: { href: 'https://github.com/rczobor/calorie-counter' } },
      },
      {
        title: 'Pitlane',
        text: 'A watchlist for car listings with a tier board, change tracking and a Chrome extension.',
        stack: 'React · Convex · Mapbox GL',
        link: { label: 'View on GitHub →', target: { href: 'https://github.com/rczobor/pitlane' } },
      },
    ],
  },
  contact: {
    heading: 'Get in touch',
    email: site.email,
    links: [
      {
        label: 'LinkedIn',
        target: { href: 'https://www.linkedin.com/in/robert-czobor/' },
      },
      { label: 'GitHub', target: { href: 'https://github.com/rczobor' } },
      { label: 'Download CV (PDF)', target: CV },
    ] satisfies TextLink[],
    // No-break spaces keep the coordinates whole on a narrow screen.
    smallPrint: 'Budapest, Hungary · 47.4979°\u00a0N,\u00a019.0402°\u00a0E',
  },
}

/** Every link on the home page, for checks that none is malformed. */
export const homeTargets: Target[] = [
  home.hero.primary.target,
  home.hero.secondary.target,
  ...stops.map((stop) => stop.link.target),
  ...home.map.credit.map((link) => link.target),
  ...home.work.items.map((item) => item.link.target),
  ...home.projects.items.map((item) => item.link.target),
  ...home.contact.links.map((link) => link.target),
]
