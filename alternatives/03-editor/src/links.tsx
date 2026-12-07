import type { Target, TextLink as Link } from './content/site.ts'
import { OutIcon } from './icons.tsx'

/**
 * The approved links were written for a site of several pages. Here every page is an item
 * of this one, so a link to a page becomes a link to its item.
 */
export function href(target: Target) {
  if ('href' in target) return target.href.startsWith('/') ? `.${target.href}` : target.href
  if (target.to === '/work/tesco-routing-platform') return '#case-study'
  return target.hash === 'work' ? '#ishares-fund-screener' : `#${target.hash ?? 'about'}`
}

const leaves = (target: Target) => 'href' in target && /^https?:/.test(target.href)

/** The label without its arrow: the interface draws its own mark for a link that leaves the site. */
export const plain = (label: string) => label.replace(/\s*→$/, '').replace(/^←\s*/, '')

export function TextLink({ link, className }: { link: Link; className?: string }) {
  return (
    <a className={className} href={href(link.target)}>
      {plain(link.label)}
      {leaves(link.target) && <OutIcon />}
    </a>
  )
}
