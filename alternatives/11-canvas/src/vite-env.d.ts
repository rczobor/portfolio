/// <reference types="vite/client" />
import 'react'

declare module 'react' {
  // The custom properties that place a thing on the board (see board/layout.ts).
  interface CSSProperties {
    '--x'?: number
    '--y'?: number
    '--w'?: number
    '--h'?: number
    '--tilt'?: string
    '--side'?: number
    '--board-w'?: number
    '--board-h'?: number
  }
}
