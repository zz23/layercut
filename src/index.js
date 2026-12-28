import { checkSize, clipRect } from './geometry.js'
export { clipRect, rectFromPoints, toBoardPoint } from './geometry.js'

// Each layer owns a reference to a drawable. The caller owns its lifetime.
// Arrays are in paint order: background first, foreground last.
export function createBoard({ width, height, layers }) {
  checkSize({ width, height })
  if (!Array.isArray(layers)) throw new TypeError('Expected an array of layers')
  const ids = new Set()
  const normalized = layers.map(
    ({ id, name = id, source, x = 0, y = 0, visible = true, opacity = 1 }) => {
      if (typeof id !== 'string' || !id.trim() || ids.has(id))
        throw new TypeError('Layer IDs must be nonempty and unique')
      ids.add(id)
      if (typeof name !== 'string' || typeof visible !== 'boolean' || !source)
        throw new TypeError('Invalid layer')
      if (
        ![x, y].every(Number.isSafeInteger) ||
        !Number.isFinite(opacity) ||
        opacity < 0 ||
        opacity > 1
      )
        throw new RangeError('Invalid position or opacity')
      const width = source.naturalWidth ?? source.width
      const height = source.naturalHeight ?? source.height
      checkSize({ width, height })
      return Object.freeze({ id, name, source, x, y, width, height, visible, opacity })
    },
  )
  return Object.freeze({ width, height, layers: Object.freeze(normalized) })
}

function byId(board, id) {
  const layer = board.layers.find((item) => item.id === id)
  if (!layer) throw new RangeError('Unknown layer')
  return layer
}

export function setVisibility(board, id, visible) {
  const target = byId(board, id)
  if (typeof visible !== 'boolean') throw new TypeError('Expected a boolean')
  if (target.visible === visible) return board
  const layers = board.layers.map((item) =>
    item === target ? Object.freeze({ ...item, visible }) : item,
  )
  return Object.freeze({ ...board, layers: Object.freeze(layers) })
}

function browserCanvas(width, height) {
  if (typeof document === 'undefined') {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height)
    throw new Error('Pass a createCanvas factory in non-browser environments')
  }
  const node = document.createElement('canvas')
  node.width = width
  node.height = height
  return node
}

export function renderSlice(
  board,
  { rect, scale = 1, layerId, createCanvas = browserCanvas } = {},
) {
  if (!Number.isInteger(scale) || scale < 1 || scale > 4)
    throw new RangeError('Scale must be an integer from 1 to 4')
  const layer = layerId === undefined ? null : byId(board, layerId)
  if (layer && !layer.visible) throw new RangeError('Cannot export a hidden layer')
  const area = clipRect(rect ?? layer ?? { x: 0, y: 0, ...board }, board)
  if (!area) throw new RangeError('Slice is outside the board')
  const width = area.width * scale,
    height = area.height * scale
  checkSize({ width, height })
  const out = createCanvas(width, height)
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is unavailable')
  ctx.save()
  try {
    ctx.clearRect(0, 0, width, height)
    ctx.scale(scale, scale)
    ctx.translate(-area.x, -area.y)
    for (const item of layer ? [layer] : board.layers) {
      if (!item.visible || !item.opacity) continue
      ctx.globalAlpha = item.opacity
      ctx.drawImage(item.source, item.x, item.y, item.width, item.height)
    }
  } finally {
    ctx.restore()
  }
  return out
}

export async function exportPng(board, options) {
  const canvas = renderSlice(board, options)
  if (canvas.convertToBlob) return canvas.convertToBlob({ type: 'image/png' })
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
      'image/png',
    ),
  )
}
