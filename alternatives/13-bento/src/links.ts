import type { Target } from './content/site.ts'

export type PageName = 'home' | 'case-study'

const FILES = { '/': './', '/work/tesco-routing-platform': './case-study.html' } as const
const PAGES = { '/': 'home', '/work/tesco-routing-platform': 'case-study' } as const

/**
 * A link's address as written in the HTML. Every address inside the site is relative, so
 * the built folder works wherever it is served from.
 */
export function address(target: Target, from: PageName) {
  if ('href' in target) return target.href.startsWith('/') ? `.${target.href}` : target.href
  const hash = target.hash ? `#${target.hash}` : ''
  // A link to a part of the page it is on needs no page address.
  if (PAGES[target.to] === from && hash) return hash
  return FILES[target.to] + hash
}

/** Whether a link is the CV, which is offered as a download. */
export const isDownload = (target: Target) => 'href' in target && target.href.endsWith('.pdf')
