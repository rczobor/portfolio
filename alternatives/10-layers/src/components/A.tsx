import type { ReactNode } from 'react'
import type { Target } from '../content/site.ts'
import { hrefOf, type PageName } from '../links.ts'

/** A link to a page of this site or to an address outside it. */
export function A({
  target,
  page,
  className,
  children,
}: {
  target: Target
  page: PageName
  className?: string
  children: ReactNode
}) {
  const outside = 'href' in target && target.href.startsWith('http')
  return (
    <a href={hrefOf(target, page)} className={className} rel={outside ? 'noopener' : undefined}>
      {children}
    </a>
  )
}
