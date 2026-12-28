// Example adapter. Keep PSD-specific types and decoding outside the core.
import { createBoard } from '../src/index.js'
import { checkSize } from '../src/geometry.js'

export function fromPsd(bytes, readPsd) {
  const options = { skipThumbnail: true, skipLinkedFilesData: true }
  const meta = readPsd(bytes, {
    ...options,
    skipLayerImageData: true,
    skipCompositeImageData: true,
  })
  checkSize(meta)
  const { width, height } = meta
  const layers = meta.children ?? []
  const simple =
    layers.length > 0 &&
    layers.length <= 128 &&
    layers.every(
      (l) =>
        !l.children &&
        !l.mask &&
        !l.vectorMask &&
        !l.clipping &&
        !l.effects &&
        !l.adjustment &&
        (!l.blendMode || l.blendMode === 'normal') &&
        l.right > l.left &&
        l.bottom > l.top,
    )
  if (!simple) {
    const { canvas } = readPsd(bytes, { ...options, skipLayerImageData: true })
    if (!canvas) throw new Error('文件没有合成预览，请先在设计工具中导出 PNG。')
    return {
      board: createBoard({
        width,
        height,
        layers: [{ id: 'merged', name: '合成预览', source: canvas }],
      }),
      notice: '该文件仅使用合成预览，无法单独隐藏图层。',
    }
  }
  let pixels = 0
  for (const l of layers) {
    const w = l.right - l.left,
      h = l.bottom - l.top
    checkSize({ width: w, height: h })
    pixels += w * h
  }
  if (pixels > 32_000_000) throw new Error('图层总面积过大，请分批导出。')
  const data = readPsd(bytes, { ...options, skipCompositeImageData: true })
  return {
    board: createBoard({
      width,
      height,
      layers: data.children.map((l, index) => ({
        id: String(index),
        name: l.name || '图层 ' + (index + 1),
        source: l.canvas,
        x: l.left,
        y: l.top,
        visible: !l.hidden,
        opacity: l.opacity ?? 1,
      })),
    }),
    notice: '已载入基础像素图层。',
  }
}
