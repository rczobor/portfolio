import { Link } from '@tanstack/react-router'
import type { ComponentProps } from 'react'
import type { Target } from '../content/site.ts'

/** A link to a page of this site or to an address outside it. */
export function A({
  target,
  children,
  ...props
}: { target: Target } & Omit<ComponentProps<'a'>, 'href' | 'target'>) {
  if ('href' in target) {
    return (
      <a href={target.href} {...props}>
        {children}
      </a>
    )
  }
  return (
    <Link to={target.to} hash={target.hash} {...props}>
      {children}
    </Link>
  )
}
