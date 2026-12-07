// A small tagged template for writing the pages as HTML at build time. Text placed in a
// template is escaped; only another template's result goes in as markup.
import type { Target, TextLink } from '../content/site.ts'

export class Html {
  readonly markup: string
  constructor(markup: string) {
    this.markup = markup
  }
  toString() {
    return this.markup
  }
}

type Part = Html | string | number | false | null | undefined | Part[]

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = (text: string) => text.replace(/[&<>"']/g, (character) => ENTITIES[character])

const write = (part: Part): string => {
  if (part instanceof Html) return part.markup
  if (Array.isArray(part)) return part.map(write).join('')
  if (part === false || part === null || part === undefined) return ''
  return escape(String(part))
}

export const html = (strings: TemplateStringsArray, ...parts: Part[]) =>
  new Html(strings.reduce((markup, string, i) => markup + string + (i < parts.length ? write(parts[i]) : ''), ''))

/** The address of a link. Every address is relative, so the site works from any folder. */
export function href(target: Target) {
  if ('href' in target) return target.href.startsWith('/') ? `.${target.href}` : target.href
  const page = target.to === '/' ? './' : './case-study.html'
  return target.hash ? `${page}#${target.hash}` : page
}

export const anchor = (link: TextLink, className?: string) =>
  html`<a href="${href(link.target)}"${className ? html` class="${className}"` : ''}>${link.label}</a>`
