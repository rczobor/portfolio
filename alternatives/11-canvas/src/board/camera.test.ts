import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flight, formatView, frame, insetsFor, parseView, zoomAbout } from './camera.ts'

const close = (a: number, b: number, within = 1e-6) => assert.ok(Math.abs(a - b) <= within, `${a} is not within ${within} of ${b}`)

test('a view survives a trip through the address', () => {
  assert.deepEqual(parseView(formatView({ x: 2330.4, y: 1453.2, z: 0.97531 })), { x: 2330, y: 1453, z: 0.975 })
})

test('anything that is not a version 1 view is left alone', () => {
  for (const hash of ['', '#work', '#v2/1/2/3', '#v1/1/2', '#v1/a/b/c', '#v1/1/2/0']) assert.equal(parseView(hash), null, hash)
})

test('a framed rectangle sits wholly inside the part of the window the controls leave free', () => {
  const size = { w: 1440, h: 1000 }
  const insets = insetsFor(size.w)
  const rect = { x: 1000, y: 500, w: 1400, h: 700 }
  const view = frame(rect, size, insets, 2)
  const left = size.w / 2 + (rect.x - view.x) * view.z
  const top = size.h / 2 + (rect.y - view.y) * view.z
  assert.ok(left >= insets.left - 1e-6 && left + rect.w * view.z <= size.w - insets.right + 1e-6)
  assert.ok(top >= insets.top - 1e-6 && top + rect.h * view.z <= size.h - insets.bottom + 1e-6)
  // As large as it can be: one of the two directions is filled.
  close(Math.min((size.w - insets.left - insets.right) / rect.w, (size.h - insets.top - insets.bottom) / rect.h), view.z)
})

test('zooming keeps the board point under the pointer where it is', () => {
  const view = { x: 3000, y: 1500, z: 0.5 }
  const anchor = { x: 200, y: -120 }
  const zoomed = zoomAbout(view, 1.25, anchor)
  close(view.x + anchor.x / view.z, zoomed.x + anchor.x / zoomed.z)
  close(view.y + anchor.y / view.z, zoomed.y + anchor.y / zoomed.z)
})

test('a flight starts and ends where it should, and pulls back on the way', () => {
  const from = { x: 800, y: 1600, z: 1 }
  const to = { x: 5400, y: 400, z: 0.9 }
  const path = flight(from, to, { w: 1440, h: 1000 })
  const start = path.at(0)
  close(start.x, from.x)
  close(start.y, from.y)
  close(start.z, from.z)
  assert.deepEqual(path.at(1), to)
  assert.ok(path.at(0.5).z < Math.min(from.z, to.z), 'half-way it is zoomed out further than either end')
})

test('a flight between two zooms of one place only zooms', () => {
  const path = flight({ x: 10, y: 20, z: 0.25 }, { x: 10, y: 20, z: 1 }, { w: 1000, h: 800 })
  const half = path.at(0.5)
  close(half.x, 10)
  close(half.z, 0.5)
})
