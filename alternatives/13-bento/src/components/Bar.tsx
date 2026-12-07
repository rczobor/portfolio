import type { ReactNode } from 'react'

/** The strip across the top of a page's first tile: who or where on the left, the theme on the right. */
export function Bar({ children }: { children: ReactNode }) {
  return (
    <div className="bar">
      {children}
      {/* Works only with scripts, so it is hidden without them. */}
      <button type="button" className="theme js-only" data-theme-toggle aria-label="Dark theme" aria-pressed="false">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="7.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10 2.4a7.6 7.6 0 0 1 0 15.2z" fill="currentColor" />
        </svg>
      </button>
    </div>
  )
}
