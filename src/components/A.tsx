import { Link, useRouterState } from '@tanstack/react-router'
import type { ComponentProps } from 'react'
import type { Target } from '../content/site.ts'

/** A link to a page of this site or to an address outside it. */
export function A({
  target,
  children,
  ...props
}: { target: Target } & Omit<ComponentProps<'a'>, 'href' | 'target'>) {
  // Keep the gallery's old design together. The same links on the 404 page lead to Vice.
  const classic = useRouterState({
    select: ({ location }) => location.pathname === '/classic' || location.pathname === '/work/classic',
  })
  if ('href' in target) {
    return (
      <a href={target.href} {...props}>
        {children}
      </a>
    )
  }
  const to = classic ? (target.to === '/' ? '/classic' : '/work/classic') : target.to
  return (
    <Link to={to} hash={target.hash} {...props}>
      {children}
    </Link>
  )
}
