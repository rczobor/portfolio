// The colours of the model at each time of day. They are written to the screen as they
// are, so they match the page's CSS colours exactly.
import { Vector3 } from 'three'
import { AREA, LINE } from '../city/format.ts'

export const tone = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/** Kinds of flat surface, as the flat shader numbers them: lines first, then the ground and areas. */
export const KIND = { ...LINE, ground: 9, water: 10 + AREA.water, park: 10 + AREA.park } as const
export const KINDS = 12

type Flat = { roads: [string, string, string, string, string]; tram: string; rail: string; avenue: string; ground: string; water: string; park: string }

const flat = ({ roads, tram, rail, avenue, ground, water, park }: Flat) => {
  const tones = Array.from({ length: KINDS }, () => tone(ground))
  roads.forEach((road, kind) => (tones[kind] = tone(road)))
  tones[KIND.tram] = tone(tram)
  tones[KIND.rail] = tone(rail)
  tones[KIND.avenue] = tone(avenue)
  tones[KIND.water] = tone(water)
  tones[KIND.park] = tone(park)
  return tones
}

export const DAY = {
  fog: tone('#edeff2'),
  flat: flat({
    roads: ['#3a4250', '#566070', '#828b97', '#b6bcc5', '#cdd2d8'],
    tram: '#98a0ac',
    rail: '#6a7381',
    avenue: '#2a313e',
    ground: '#eaecf0',
    water: '#c8d5e1',
    park: '#dbe6d9',
  }),
  wallLit: tone('#fcfdfe'),
  wallShade: tone('#c3cad5'),
  roof: tone('#f7f8fa'),
  shadow: tone('#d3d8df'),
  accent: tone('#d6321f'),
}

export const NIGHT = {
  fog: tone('#070b15'),
  flat: flat({
    roads: ['#2b334d', '#222a42', '#1b2338', '#151c2e', '#121828'],
    tram: '#2c3554',
    rail: '#1e2843',
    avenue: '#3a3136',
    ground: '#090e1a',
    water: '#0e1e37',
    park: '#0a1519',
  }),
  wall: tone('#111a2d'),
  roof: tone('#18233a'),
  lamp: tone('#ffb463'),
  windowWarm: tone('#ffbf74'),
  windowPale: tone('#ffe6bd'),
  accent: tone('#ff5a45'),
  hot: tone('#fff0da'),
}
