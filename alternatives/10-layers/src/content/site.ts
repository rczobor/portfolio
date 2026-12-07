/** A link to a page of this site, or to an address outside it. */
export type Target =
  | { to: '/' | '/work/tesco-routing-platform'; hash?: 'work' | 'projects' | 'contact' }
  | { href: string }

export type TextLink = { label: string; target: Target }

export const CASE_STUDY = { to: '/work/tesco-routing-platform' } satisfies Target
export const CV = { href: '/cv.pdf' } satisfies Target

export const site = {
  /** Where the site lives, for the addresses that must be written in full. */
  url: 'https://portfolio.czobor94.workers.dev',
  /** The picture shown with a link to the site. Drawn by `scripts/draw-social-image.ts`. */
  socialImage: { path: '/social.png', width: 1200, height: 630 },
  name: 'Róbert Czobor',
  email: 'robert.czobor16@gmail.com',
  nav: [
    { label: 'Work', target: { to: '/', hash: 'work' } },
    { label: 'Projects', target: { to: '/', hash: 'projects' } },
    { label: 'Contact', target: { to: '/', hash: 'contact' } },
  ],
  cv: { label: 'CV (PDF)', target: CV },
  notFound: {
    headline: "This road isn't on the map.",
    link: { label: 'Back to the start →', target: { to: '/' } },
  },
} satisfies { nav: TextLink[]; cv: TextLink; notFound: { headline: string; link: TextLink }; [key: string]: unknown }
