import type { ReactNode } from 'react'
import { screenX, vars, type Geo, type XY } from '../sheet.ts'

/**
 * The parts of an axonometric drawing of stacked sheets.
 *
 * `Scene > Layer > (svg.sheet, Pin…)`. The scene is pitched and turned with CSS 3D
 * transforms and has no perspective, so it is a true axonometric: parallel lines stay
 * parallel. Each layer is lifted along the vertical. A pin marks a point on its sheet and
 * holds a label that is turned back to face the reader, so text is never skewed.
 */
export function Scene({
  className = '',
  ratio = 1,
  layers,
  children,
}: {
  className?: string
  /** Width of a sheet over its height. */
  ratio?: number
  layers: number
  children: ReactNode
}) {
  return (
    <div className={`scene ${className}`} style={vars({ '--ratio': ratio, '--layers': layers })}>
      <div className="iso">{children}</div>
    </div>
  )
}

export function Layer({ index, name, children }: { index: number; name: string; children: ReactNode }) {
  return (
    <div className="layer" data-layer={name} data-n={index + 1} style={vars({ '--i': index })}>
      {children}
    </div>
  )
}

const share = (value: number, of: number) => `${Math.round((value / of) * 10000) / 100}%`

/** A point on a sheet, in the sheet's units. Its children face the reader. */
export function Pin({
  at,
  geo,
  className = '',
  children,
}: {
  at: XY
  geo: Geo
  className?: string
  children?: ReactNode
}) {
  return (
    <span className={`pin ${className}`} style={{ left: share(at[0], geo.width), top: share(at[1], geo.height) }}>
      {children}
    </span>
  )
}

/**
 * How far from the stack's middle the labels' column stands, as a share of a sheet's
 * width: just past the sheet's left- and right-hand corners.
 */
const gutter = ({ width, height }: Geo) => ((width + height) / width) * (Math.SQRT1_2 / 2) + 0.05

/**
 * A label in the margin with a leader line to the thing it names. The label stands in a
 * column left or right of the stack; `drop` is how far below the point it sits, as a share
 * of the sheet's width (negative: above).
 */
export function Callout({
  at,
  geo,
  side,
  drop,
  column = gutter(geo),
  className = '',
  children,
}: {
  at: XY
  geo: Geo
  side: 'left' | 'right'
  drop: number
  /** Where the label stands if not in the margin: how far from the stack's middle. */
  column?: number
  className?: string
  children: ReactNode
}) {
  const x = screenX(at, geo)
  const reach = side === 'right' ? column - x : column + x
  return (
    <span
      className={`pin call call--${side} ${drop < 0 ? 'call--up' : 'call--down'} ${className}`}
      style={{
        left: share(at[0], geo.width),
        top: share(at[1], geo.height),
        ...vars({ '--x': x.toFixed(3), '--reach': reach.toFixed(3), '--drop': Math.abs(drop) }),
      }}
    >
      <svg className="call__lead" viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 10L10 0" />
      </svg>
      <span className="call__text">{children}</span>
    </span>
  )
}

/** The edge of a sheet and the register marks that line the sheets up when they lie together. */
export function Frame({ geo }: { geo: Geo }) {
  const { width: w, height: h } = geo
  const inset = 36
  return (
    <g className="frame">
      <rect x="1" y="1" width={w - 2} height={h - 2} />
      {[
        [inset, inset],
        [w - inset, inset],
        [inset, h - inset],
        [w - inset, h - inset],
      ].map(([x, y]) => (
        <g key={`${x} ${y}`}>
          <circle cx={x} cy={y} r="10" />
          <path d={`M${x - 18} ${y}h36M${x} ${y - 18}v36`} />
        </g>
      ))}
    </g>
  )
}
