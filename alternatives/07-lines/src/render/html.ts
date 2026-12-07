import type { Target, TextLink } from '../content/site.ts'

/** Escapes text for HTML element content and attribute values. */
export const esc = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export type Page = 'home' | 'case'

/**
 * Turns a link from the content into a relative address, so the built site works from any
 * folder. Links to the page you are on keep only their hash.
 */
export function href(target: Target, from: Page): string {
  if ('href' in target) return target.href.startsWith('/') ? `.${target.href}` : target.href
  const page = target.to === '/' ? 'home' : 'case'
  const file = page === 'home' ? './' : './case-study.html'
  if (page === from) return target.hash ? `#${target.hash}` : file
  return target.hash ? `${file}#${target.hash}` : file
}

export const isExternal = (target: Target) => 'href' in target && /^https?:/.test(target.href)

export function link(item: TextLink, from: Page, className = 'link') {
  return `<a class="${className}" href="${esc(href(item.target, from))}">${esc(item.label)}</a>`
}
