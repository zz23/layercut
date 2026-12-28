// Board coordinates are source pixels. Right and bottom edges are exclusive.
function point({ x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError('Expected a finite point')
}
export function checkSize({ width, height }) {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 16384 ||
    height > 16384 ||
    width * height > 32_000_000
  )
    throw new RangeError('Invalid size or pixel budget exceeded')
}

export function toBoardPoint(pointOnScreen, viewport, board) {
  checkSize(board)
  point(pointOnScreen)
  if (
    ![viewport.left, viewport.top, viewport.width, viewport.height].every(Number.isFinite) ||
    viewport.width <= 0 ||
    viewport.height <= 0
  )
    throw new RangeError('Invalid viewport')
  return {
    x: ((pointOnScreen.x - viewport.left) * board.width) / viewport.width,
    y: ((pointOnScreen.y - viewport.top) * board.height) / viewport.height,
  }
}

export function rectFromPoints(a, b, board) {
  checkSize(board)
  point(a)
  point(b)
  // Check the continuous intersection before rounding. A click must not turn
  // into a one-pixel slice just because its position was fractional.
  const x0 = Math.max(0, Math.min(a.x, b.x)),
    y0 = Math.max(0, Math.min(a.y, b.y))
  const x1 = Math.min(board.width, Math.max(a.x, b.x)),
    y1 = Math.min(board.height, Math.max(a.y, b.y))
  if (x1 <= x0 || y1 <= y0) return null
  const x = Math.floor(x0),
    y = Math.floor(y0)
  return { x, y, width: Math.ceil(x1) - x, height: Math.ceil(y1) - y }
}

export function clipRect(rect, board) {
  const { x, y, width, height } = rect
  if (!(width > 0 && height > 0) || ![width, height].every(Number.isFinite))
    throw new RangeError('Invalid rectangle')
  return rectFromPoints(rect, { x: x + width, y: y + height }, board)
}
