import { expect, test } from 'vitest'
import { parseColour } from './topo-shader.ts'

test('a computed colour is read with its opacity, which defaults to solid', () => {
  expect(parseColour('rgba(140, 122, 85, 0.34)')).toEqual([140 / 255, 122 / 255, 85 / 255, 0.34])
  expect(parseColour('rgb(255, 90, 79)')).toEqual([1, 90 / 255, 79 / 255, 1])
})
