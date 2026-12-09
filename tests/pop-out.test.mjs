import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hangingParts } from '../src/tokens/pop-out.ts'

// A 40 × 40 grid, one design unit per cell, centered on the token; the ring's inner radius is 10.
const size = 40
const inner = 10
const toDesign = (x, y) => ({ x: x + 0.5 - size / 2, y: y + 0.5 - size / 2 })
function grid(paint) {
  const opaque = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) opaque[y * size + x] = paint(toDesign(x, y)) ? 1 : 0
  return { opaque, width: size, height: size, toDesign, inner }
}
const at = (mask, dx, dy) => mask[Math.floor(dy - 0.5 + size / 2) * size + Math.floor(dx - 0.5 + size / 2)]

test('an arm that starts above the middle and hangs down beside the ring pops out', () => {
  // A body inside the ring, and an arm from the shoulder (upper right, outside the ring) down to a claw below the middle.
  const arm = ({ x, y }) => x >= 11 && x <= 14 && y >= -6 && y <= 8
  const mask = hangingParts(grid((point) => Math.hypot(point.x, point.y) < 9 || arm(point)))
  assert.equal(at(mask, 12.5, 6.5), 1, 'the claw below the middle')
  assert.equal(at(mask, 12.5, -3.5), 0, 'the top half is selected whole, not here')
  assert.equal(at(mask, 0.5, 5.5), 0, 'the body inside the ring stays')
})

test('legs leaving the bottom of the ring stay inside it', () => {
  const legs = ({ x, y }) => Math.abs(x) >= 1 && Math.abs(x) <= 3 && y > 0 && y < 16
  const head = ({ x, y }) => Math.abs(x) <= 3 && y < -6 && y > -14
  const mask = hangingParts(grid((point) => Math.hypot(point.x, point.y) < 9 || legs(point) || head(point)))
  assert.equal(at(mask, 2.5, 13.5), 0)
  assert.ok(!mask.some(Boolean), 'nothing below the middle pops out')
})

test('a wide creature does not wrap around under the ring', () => {
  // Wider than the ring all the way down: the sides pop out, the part under the ring doesn't.
  const mask = hangingParts(grid(({ x, y }) => Math.abs(x) < 16 && y > -14 && y < 16))
  assert.equal(at(mask, 13.5, 6.5), 1, 'the side below the middle')
  assert.equal(at(mask, 0.5, 13.5), 0, 'under the ring')
  assert.equal(at(mask, 3.5, 13.5), 0, 'under the ring, off center')
})

test('something hanging down that never reached the top half stays inside', () => {
  // A tail outside the ring on the lower left, not joined to anything above the middle outside the ring.
  const tail = ({ x, y }) => x <= -10 && x >= -14 && y >= 3 && y <= 9
  const mask = hangingParts(grid((point) => Math.hypot(point.x, point.y) < 9 || tail(point)))
  assert.equal(at(mask, -12.5, 6.5), 0)
})
