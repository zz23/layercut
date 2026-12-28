import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import {
  createBoard,
  setVisibility,
  rectFromPoints,
  clipRect,
  toBoardPoint,
  renderSlice,
  exportPng,
} from '../src/index.js'

function solid(color, width = 4, height = 4) {
  const source = createCanvas(width, height)
  const ctx = source.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, height)
  return source
}
const size = { width: 4, height: 4 }
const base = { id: 'base', source: solid('red') }
const top = { id: 'top', source: solid('blue', 2, 2), x: 1, y: 1 }
const board = createBoard({ ...size, layers: [base, top] })
const pixel = (surface, x, y) => [...surface.getContext('2d').getImageData(x, y, 1, 1).data]
const draw = (data, options) => renderSlice(data, { createCanvas, ...options })

test('pointer positions scale independently on the two axes', () => {
  assert.deepEqual(
    toBoardPoint(
      { x: 70, y: 85 },
      { left: 20, top: 10, width: 100, height: 100 },
      { width: 200, height: 400 },
    ),
    { x: 100, y: 300 },
  )
  assert.throws(() =>
    toBoardPoint({ x: 1, y: 1 }, { left: 0, top: 0, width: 0, height: 1 }, size),
  )
})
test('drag in any direction, round outward and clip', () => {
  const a = { x: 2.1, y: -3 },
    b = { x: 0.25, y: 5 }
  assert.deepEqual(rectFromPoints(a, b, size), { x: 0, y: 0, width: 3, height: 4 })
  assert.deepEqual(rectFromPoints(b, a, size), rectFromPoints(a, b, size))
  assert.equal(rectFromPoints(a, a, size), null)
  assert.equal(clipRect({ x: 4, y: 0, width: 2, height: 2 }, size), null)
  assert.deepEqual(clipRect({ x: -1, y: 1, width: 3, height: 2 }, size), {
    x: 0,
    y: 1,
    width: 2,
    height: 2,
  })
  assert.throws(() => clipRect({ x: 0, y: 0, width: -1, height: 1 }, size))
})
test('visibility is immutable and reveals underlying pixels', () => {
  const hidden = setVisibility(board, 'top', false)
  assert.deepEqual(pixel(draw(board), 1, 1), [0, 0, 255, 255])
  assert.deepEqual(pixel(draw(hidden), 1, 1), [255, 0, 0, 255])
  assert.deepEqual(pixel(draw(setVisibility(hidden, 'base', false)), 1, 1), [0, 0, 0, 0])
  assert.throws(() => draw(hidden, { layerId: 'top' }))
  assert.equal(setVisibility(hidden, 'top', false), hidden)
})
test('layer-only rendering trims the canvas and applies opacity', () => {
  const data = createBoard({ ...size, layers: [base, { ...top, x: -1, opacity: 0.5 }] })
  const out = draw(data, { layerId: 'top' })
  assert.deepEqual([out.width, out.height], [1, 2])
  assert.ok(Math.abs(pixel(out, 0, 0)[3] - 128) <= 1)
  assert.deepEqual(pixel(draw(data), 1, 1), [255, 0, 0, 255])
})
test('exported PNG decodes to the scaled selection without overlay pixels', async () => {
  const image = await exportPng(board, {
    createCanvas,
    rect: { x: 1, y: 1, width: 2, height: 2 },
    scale: 2,
  })
  assert.equal(image.type, 'image/png')
  const decoded = await loadImage(Buffer.from(await image.arrayBuffer()))
  assert.deepEqual([decoded.width, decoded.height], [4, 4])
  const out = createCanvas(4, 4)
  out.getContext('2d').drawImage(decoded, 0, 0)
  assert.deepEqual(pixel(out, 2, 2), [0, 0, 255, 255])
})
test('reject duplicate IDs, malformed numbers and oversized allocations', () => {
  assert.throws(() => createBoard({ ...size, layers: [top, top] }))
  assert.throws(() => createBoard({ ...size, layers: [{ ...top, opacity: NaN }] }))
  assert.throws(() => createBoard({ ...size, layers: [{ ...top, x: 1.2 }] }))
  assert.throws(() => setVisibility(board, 'missing', true))
  assert.throws(() => draw(board, { rect: { x: 5, y: 5, width: 2, height: 2 } }))
  assert.throws(() => draw(board, { scale: 0 }))
  const huge = createBoard({ width: 4000, height: 4000, layers: [] })
  let allocated = false
  assert.throws(
    () =>
      renderSlice(huge, {
        scale: 2,
        createCanvas() {
          allocated = true
        },
      }),
    RangeError,
  )
  assert.equal(allocated, false)
})
