import type { Target } from './content/site.ts'

export type PageName = 'home' | 'case-study'

/**
 * The address a link points to, written relative to the page it is on, so the built
 * folder works from any sub-folder.
 */
export function hrefOf(target: Target, page: PageName) {
  if ('href' in target) return target.href.startsWith('/') ? `.${target.href}` : target.href
  if (target.to !== '/') return './case-study.html'
  if (!target.hash) return './'
  return page === 'home' ? `#${target.hash}` : `./#${target.hash}`
}
