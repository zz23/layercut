import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { initializeCanvas, readPsd, writePsdBuffer } from 'ag-psd'
import { fromPsd } from '../example/psd.js'
import { renderSlice, setVisibility } from '../src/index.js'

initializeCanvas(createCanvas)
function square(side, color) {
  const canvas = createCanvas(side, side)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, side, side)
  return canvas
}

test('basic PSD: stacked layers match the saved composite at overlapping pixels', () => {
  const bg = square(8, 'white'),
    fg = square(3, 'red'),
    merged = square(8, 'white')
  merged.getContext('2d').drawImage(fg, 2, 1)
  const bytes = writePsdBuffer({
    width: 8,
    height: 8,
    canvas: merged,
    children: [
      { name: 'Background', canvas: bg },
      { name: 'Mark', left: 2, top: 1, canvas: fg },
    ],
  })
  const { board } = fromPsd(bytes, readPsd)
  const read = (b) => [
    ...renderSlice(b, { createCanvas }).getContext('2d').getImageData(3, 2, 1, 1).data,
  ]
  assert.equal(board.layers.length, 2)
  assert.deepEqual(read(board), [255, 0, 0, 255])
  assert.deepEqual(read(setVisibility(board, '1', false)), [255, 255, 255, 255])
})
test('nested groups use the saved preview instead of fabricated layer boundaries', () => {
  const bytes = writePsdBuffer({
    width: 8,
    height: 8,
    canvas: square(8, 'blue'),
    children: [
      { name: 'Group', children: [{ name: 'Background', canvas: square(8, 'blue') }] },
    ],
  })
  const { board } = fromPsd(bytes, readPsd)
  assert.equal(board.layers[0].id, 'merged')
  assert.deepEqual(
    [...board.layers[0].source.getContext('2d').getImageData(0, 0, 1, 1).data],
    [0, 0, 255, 255],
  )
})
