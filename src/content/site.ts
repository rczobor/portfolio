/** A link to a page of this site, or to an address outside it. */
export type Target =
  | { to: '/' | '/work/tesco-routing-platform'; hash?: 'work' | 'projects' | 'contact' }
  | { href: string }

export type TextLink = { label: string; target: Target }

export const CASE_STUDY = { to: '/work/tesco-routing-platform' } satisfies Target
export const CV = { href: '/cv.pdf' } satisfies Target

export const site = {
  name: 'Róbert Czobor',
  email: 'robert.czobor16@gmail.com',
  nav: [
    { label: 'Work', target: { to: '/', hash: 'work' } },
    { label: 'Projects', target: { to: '/', hash: 'projects' } },
    { label: 'Contact', target: { to: '/', hash: 'contact' } },
  ],
  cv: { label: 'CV (PDF)', target: CV },
} satisfies { nav: TextLink[]; cv: TextLink; name: string; email: string }
