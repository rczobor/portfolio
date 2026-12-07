/**
 * The CV (public/cv.pdf), word for word. Each bullet is its bold opening and the rest of
 * the sentence; join them with nothing in between.
 */
export const cv = {
  name: 'Róbert Czobor',
  title: 'Senior Frontend Engineer',
  location: 'Budapest, Hungary',
  email: 'robert.czobor16@gmail.com',
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/robert-czobor/' },
    { label: 'GitHub', href: 'https://github.com/rczobor' },
  ],
  profile:
    "Senior Frontend Engineer with 10 years building map-based and data-heavy web applications in logistics, finance and healthcare. Lead UI engineer on Tesco's routing platform; previously Vice President at BlackRock, leading rewrites of public iShares tools. Specialised in React and TypeScript, from frontend architecture to production on-call.",
  skills: [
    {
      label: 'Frontend',
      items: ['React', 'TypeScript', 'Angular', 'TanStack (Router, Query, Form, Start)', 'Redux', 'NgRx', 'RxJS', 'Tailwind CSS', 'Vite'],
    },
    {
      label: 'Maps & geospatial',
      items: ['MapLibre GL', 'Mapbox GL', 'react-map-gl', 'Turf.js', 'vector tiles', 'routing and travel-time matrix APIs'],
    },
    {
      label: 'Testing & delivery',
      items: ['Vitest', 'Playwright', 'Jest', 'Testing Library', 'CI/CD', 'Kubernetes', 'Splunk', 'New Relic'],
    },
    {
      label: 'Also',
      items: ['AI-assisted development with coding agents and MCP servers', 'working knowledge of Java and Android'],
    },
  ],
  experience: [
    {
      id: 'tesco',
      company: 'Tesco Technology',
      role: 'Senior Software Engineer (Frontend)',
      years: '2023–Present',
      bullets: [
        ["Lead UI engineer on Tesco's routing platform", " (React, TypeScript, MapLibre GL), which is replacing the company's in-house routing engines and plans routes for its delivery fleet across the UK, Ireland and Central Europe."],
        ['Designed and built the map-management UI', " that planners, risk assessors and transport managers use to maintain Tesco's own road rules on a commercial base map. Changes that took hours on the old tool now go live in under an hour, many instantly."],
        ['Owned frontend architecture', ' since the first production release in April 2024: Vite, TanStack Router, Query and Form, with unit, component and Playwright end-to-end tests running on every change.'],
        ['Built the conflict-review workflow for base map updates', ', moving the checks from engineers to business users. The map is now refreshed every few months, against every few years before.'],
        ['Shipped web UI features', ' including speed zones, per-vehicle turn restrictions, undo, version restore and trip playback, and contributed to the in-house Android SatNav.'],
        ['Share 24/7 on-call for the whole platform', ' with four other engineers, covering Java services and Kubernetes. Traced a rollout memory leak to MapLibre GL and fixed it upstream the same day.'],
      ],
    },
    {
      id: 'blackrock',
      company: 'BlackRock',
      role: 'Frontend Developer (Associate to Vice President)',
      years: '2019–2023',
      bullets: [
        ['Co-led the Angular rewrite of the iShares fund screener', ", the site's most visited tool, after an earlier refactor had stalled. One configuration-driven application serves regional iShares sites across the US, UK, Europe and Asia-Pacific, plus BlackRock.com: filters, table columns and all copy, including regulated legal text, are set per region."],
        ['Led the rewrite of Core Builder', ' in React and Tailwind CSS from kickoff to launch. I had inherited it half-modernised, untested and on a platform being shut down, and stabilised and migrated it first. It is still live.'],
        ['Made the case for React over Angular', ', using Core Builder as proof; management adopted React for all new projects.'],
        ['Frontend lead across 10+ investor tools', ', running squads of 3–4 frontend engineers plus backend and design.'],
        ['Managed three contractors', ', one of whom converted to a permanent hire, including reviews and compensation. Hosted a fortnightly engineering knowledge-sharing series across teams. Promoted to Vice President in 2022.'],
      ],
    },
    {
      id: 'ge-healthcare',
      company: 'GE Healthcare',
      role: 'Software Engineer (Frontend)',
      years: '2016–2019',
      bullets: [
        ['Helped rebuild the field-service app', " used by GE Healthcare's field engineers as an offline-first Angular and TypeScript application: work is recorded without a connection, using service workers, and synced to Salesforce on reconnect."],
        ['Worked directly against Salesforce', ' (SOQL) and on the per-region configuration that lets engineers record their work as local law requires; closely involved in the state-management design.'],
        ['Joined as an intern', ' and was hired full-time while completing my degree; later onboarded junior developers.'],
      ],
    },
    {
      id: 'clinics',
      company: 'Private Healthcare Clinics',
      role: 'Technical Consultant (Part-time)',
      years: '2019–Present',
      bullets: [
        ['Sole IT engineer for three clinics.', " Run a central Orthanc DICOM archive with custom forwarding, access-control and backup tooling, integrated with the radiology vendor's on-premise system."],
        ['Own networking, servers and workstations', ' across all three sites, and coordinate third-party vendors.'],
      ],
    },
  ],
  projects: [
    { name: 'Kártyavár', text: "Mapbox map and search for the places that accept Budapest's 1st district card, refreshed weekly. React.", href: 'https://kartyavar.czobor94.workers.dev' },
    { name: 'Calorie Counter', text: 'Multi-person calorie tracker with an MCP server so AI assistants can log meals. TanStack Start, Convex.', href: 'https://github.com/rczobor/calorie-counter' },
    { name: 'Pitlane', text: 'Watchlist for car listings with a tier board, change tracking, a Chrome extension and an MCP server. React, Convex.', href: 'https://github.com/rczobor/pitlane' },
    { name: 'Open source', text: 'Upstream fixes merged in MapLibre GL JS, Radix UI, TanStack and Turf.js.', href: null },
  ],
  education: { degree: 'BSc Computer Science', school: 'Eötvös Loránd University', years: '2014–2019' },
  languages: ['English (professional)', 'Hungarian (native)'],
}
