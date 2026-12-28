import {
  createBoard,
  renderSlice,
  setVisibility,
  clipRect,
  rectFromPoints,
  toBoardPoint,
  exportPng,
} from '../src/index.js'
import { fromPsd } from './psd.js'

const $ = (id) => document.getElementById(id)
const canvas = $('canvas'),
  ctx = canvas.getContext('2d')
const fields = $('selection').elements
let board, preview, rect, drag, fileName
function status(message) {
  $('status').textContent = message
}
function paint() {
  ctx.clearRect(0, 0, board.width, board.height)
  ctx.drawImage(preview, 0, 0)
  if (!rect) return
  const { x, y, width, height } = rect
  const line = Math.max(1.5, (1.5 * canvas.width) / (canvas.clientWidth || canvas.width))
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, canvas.width, canvas.height)
  ctx.rect(x, y, width, height)
  ctx.fillStyle = 'rgba(15,24,44,.22)'
  ctx.fill('evenodd')
  ctx.lineWidth = line * 2
  ctx.strokeStyle = 'white'
  ctx.strokeRect(x, y, width, height)
  ctx.lineWidth = line
  ctx.strokeStyle = '#205fdf'
  ctx.strokeRect(x, y, width, height)
  ctx.restore()
}
function select(area) {
  rect = area
  for (const key of ['x', 'y', 'width', 'height']) fields[key].value = area[key]
  paint()
}
function selectAll() {
  select({ x: 0, y: 0, width: board.width, height: board.height })
}
function present(data, title) {
  const rendered = renderSlice(data)
  if (board) for (const layer of board.layers) layer.source.close?.()
  board = data
  fileName = title
  preview = rendered
  drag = null
  canvas.width = board.width
  canvas.height = board.height
  $('name').textContent = title
  $('size').textContent = board.width + ' × ' + board.height
  $('layers').replaceChildren()
  for (const item of [...board.layers].reverse()) {
    const row = document.createElement('div'),
      check = document.createElement('input'),
      label = document.createElement('button')
    row.className = 'layer'
    check.type = 'checkbox'
    check.checked = item.visible
    check.setAttribute('aria-label', '显示 ' + item.name)
    check.onchange = () => {
      board = setVisibility(board, item.id, check.checked)
      preview = renderSlice(board)
      paint()
    }
    label.textContent = item.name
    label.title = item.name
    label.onclick = () => {
      const region = clipRect(item, board)
      if (region) select(region)
      else status('该图层不在画布内。')
    }
    row.append(check, label)
    $('layers').append(row)
  }
  selectAll()
}
function pointer(e) {
  return toBoardPoint({ x: e.clientX, y: e.clientY }, canvas.getBoundingClientRect(), board)
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || drag || !e.isPrimary) return
  canvas.setPointerCapture(e.pointerId)
  drag = { start: pointer(e), previous: rect, id: e.pointerId }
}
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return
  select(rectFromPoints(drag.start, pointer(e), board) ?? drag.previous)
}
canvas.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return
  canvas.onpointermove(e)
  drag = null
}
canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
  if (drag?.id === e.pointerId) {
    select(drag.previous)
    drag = null
  }
}
$('selection').onsubmit = (e) => {
  e.preventDefault()
  const area = clipRect(
    Object.fromEntries(['x', 'y', 'width', 'height'].map((k) => [k, fields[k].valueAsNumber])),
    board,
  )
  if (area) select(area)
  else status('选区不在画布内。')
}
$('all').onclick = selectAll
$('open').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  $('open').disabled = true
  try {
    if (file.size > 32 * 1024 * 1024) throw new Error('请使用 32 MiB 以内的文件。')
    if (/\.psd$/i.test(file.name)) {
      await import('/vendor/psd.js')
      const result = fromPsd(await file.arrayBuffer(), globalThis.agPsd.readPsd)
      present(result.board, file.name)
      status(result.notice)
    } else {
      if (!/\.(png|jpe?g|webp)$/i.test(file.name))
        throw new Error('仅支持 PNG、JPG、WebP 或 PSD。')
      const source = await createImageBitmap(file)
      try {
        present(
          createBoard({
            width: source.width,
            height: source.height,
            layers: [{ id: 'image', name: file.name, source }],
          }),
          file.name,
        )
      } catch (error) {
        source.close()
        throw error
      }
      status('已载入单层图片，拖动框选切图。')
    }
  } catch (error) {
    status('无法打开文件。' + error.message)
  } finally {
    $('open').disabled = false
    e.target.value = ''
  }
}
$('save').onclick = async () => {
  $('save').disabled = true
  try {
    const scale = Number($('scale').value)
    const file =
      fileName.replace(/\.[^.]+$/, '') +
      '-' +
      rect.width +
      'x' +
      rect.height +
      '@' +
      scale +
      'x.png'
    const blob = await exportPng(board, { rect, scale })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = file
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    status('已生成 ' + file)
  } catch (error) {
    status('导出失败，请减小选区或倍率。' + error.message)
  } finally {
    $('save').disabled = false
  }
}

// A small, fully local fixture. Select the icon or hide it to see the layer below.
function sample() {
  function layer(id, name, x, y, width, height, draw) {
    const source = document.createElement('canvas')
    source.width = width
    source.height = height
    draw(source.getContext('2d'))
    return { id, name, x, y, source }
  }
  return createBoard({
    width: 720,
    height: 448,
    layers: [
      layer('base', '背景', 0, 0, 720, 448, (g) => {
        g.fillStyle = '#e2eafa'
        g.fillRect(0, 0, 720, 448)
      }),
      layer('panel', '内容卡片', 126, 94, 468, 260, (g) => {
        g.fillStyle = 'white'
        g.fillRect(0, 0, 468, 260)
        g.fillStyle = '#1c293c'
        g.font = '600 24px sans-serif'
        g.fillText('文件已就绪', 36, 142)
        g.fillStyle = '#5d697b'
        g.font = '16px sans-serif'
        g.fillText('选择图层，或拖动鼠标框选任意区域。', 36, 183)
      }),
      layer('check', '完成图标', 162, 126, 64, 64, (g) => {
        g.fillStyle = '#215bca'
        g.beginPath()
        g.arc(32, 32, 32, 0, 2 * Math.PI)
        g.fill()
        g.strokeStyle = 'white'
        g.lineWidth = 5
        g.lineCap = 'round'
        g.lineJoin = 'round'
        g.beginPath()
        g.moveTo(18, 33)
        g.lineTo(28, 43)
        g.lineTo(46, 22)
        g.stroke()
      }),
    ],
  })
}
present(sample(), '示例画布')
