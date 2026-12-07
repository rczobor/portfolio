import type { ReactNode } from 'react'
import type { Kind } from './items.ts'

/** Line icons on a 16 px grid. They are decoration: the text beside each one says what it is. */
function Icon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const kinds: Record<Kind, ReactNode> = {
  map: (
    <>
      <path d="M2.5 4.2 6 2.8l4 1.4 3.5-1.4v9L10 13.2l-4-1.4-3.5 1.4z" />
      <path d="M6 2.8v9M10 4.2v9" />
    </>
  ),
  point: (
    <>
      <circle cx="8" cy="8" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="5.3" />
    </>
  ),
  area: (
    <>
      <path d="M3.2 5.6 8.4 3l4.4 3.4-1.6 6.2H5z" />
      <path d="M3.2 5.6h.01M8.4 3h.01M12.8 6.4h.01M11.2 12.6h.01M5 12.6h.01" strokeWidth="2.6" />
    </>
  ),
  route: (
    <>
      <path d="M4 10.4V7.5a2 2 0 0 1 2-2h4a2 2 0 0 0 2-2" />
      <circle cx="4" cy="12.2" r="1.6" />
      <circle cx="12" cy="3.4" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  text: <path d="M3.5 4.5h9M3.5 8h9M3.5 11.5h5.5" />,
}

export const KindIcon = ({ kind }: { kind: Kind }) => <Icon>{kinds[kind]}</Icon>

export const SearchIcon = () => (
  <Icon>
    <circle cx="7" cy="7" r="4.2" />
    <path d="m10.2 10.2 3 3" />
  </Icon>
)

export const ThemeIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 2.5a5.5 5.5 0 0 0 0 11z" fill="currentColor" stroke="none" />
  </Icon>
)

export const PanelsIcon = () => (
  <Icon>
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M5.5 3v10M10.5 3v10" />
  </Icon>
)

export const PageIcon = () => (
  <Icon>
    <path d="M4 2.5h5.2L12 5.3v8.2H4z" />
    <path d="M6.2 8h3.6M6.2 10.6h3.6" />
  </Icon>
)

export const PlusIcon = () => (
  <Icon>
    <path d="M8 3.5v9M3.5 8h9" />
  </Icon>
)

export const MinusIcon = () => (
  <Icon>
    <path d="M3.5 8h9" />
  </Icon>
)

export const FitIcon = () => (
  <Icon>
    <path d="M2.8 6V2.8H6M10 2.8h3.2V6M13.2 10v3.2H10M6 13.2H2.8V10" />
    <circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none" />
  </Icon>
)

export const OutIcon = () => (
  <Icon className="icon-out">
    <path d="M6 4h6v6M12 4l-7.5 7.5" />
  </Icon>
)

export const NorthIcon = () => (
  <Icon>
    <path d="M8 13V3M4.5 6.5 8 3l3.5 3.5" />
  </Icon>
)
