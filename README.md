# Layercut

一个可以嵌入任意前端的 UI 切图框架。传入画布尺寸和图层，Layercut 负责坐标换算、可见图层合成和 PNG 导出。你可以用自己喜欢的方式实现图层面板、标注和工具栏。

A small, UI-independent toolkit for compositing layers, mapping screen coordinates to source pixels and exporting PNG slices. The core uses ES modules, includes TypeScript declarations and has no runtime dependencies.

## 运行基础示例

使用 Node.js 20 或更新版本。在终端执行以下命令，然后打开 [本地示例](http://127.0.0.1:4173)。

```sh
git clone https://github.com/zz23/layercut.git
cd layercut
npm ci
npm run demo
```

1. 点击「完成图标」，选区会定位到图标的边界。
2. 取消勾选「内容卡片」，查看图标下面的背景。
3. 在画布上拖出选区，或填写 X、Y、宽、高后点击「应用选区」。
4. 选择倍率并下载 PNG。导出包含选区内的可见图层，不包含选区描边。

示例使用原生 HTML 和 Canvas，服务只监听本机回环地址。设计文件在浏览器内存中读取，不上传、不持久化。刷新会清空当前内容。可用 `PORT` 环境变量修改端口。

## 集成到项目

可直接复制 [src](src) 并保留 [MIT 许可](LICENSE)，或通过 GitHub 安装。

```sh
npm install github:zz23/layercut
```

下面的函数接收一张已解码的图片和两个指针位置，返回一个可下载的 PNG Blob。假设图片完整铺满显示区域，显示区域没有边框或内边距。

```js
import { createBoard, toBoardPoint, rectFromPoints, exportPng } from '@zz23/layercut'

async function sliceImage(image, start, end) {
  await image.decode()
  const board = createBoard({
    width: image.naturalWidth,
    height: image.naturalHeight,
    layers: [{ id: 'photo', source: image }]
  })
  const viewport = image.getBoundingClientRect()
  const point = e => toBoardPoint({ x: e.clientX, y: e.clientY }, viewport, board)
  const rect = rectFromPoints(point(start), point(end), board)
  if (!rect) return null
  return exportPng(board, { rect, scale: 2 })
}
```

## 图层与坐标

图层按**从底到顶**的顺序传入。每层需要唯一的字符串 `id` 和可绘制的 `source`。坐标是原图像素，左上角为原点。图层可以超出画布，导出时会裁剪。

```js
import { createBoard, setVisibility, exportPng } from '@zz23/layercut'

async function exportIcon(background, icon) {
  const board = createBoard({
    width: 640, height: 480,
    layers: [
      { id: 'base', source: background },
      { id: 'icon', source: icon, x: 32, y: 24, opacity: 0.9 }
    ]
  })
  const isolated = setVisibility(board, 'base', false)
  return exportPng(isolated, { layerId: 'icon' })
}
```

| 接口 | 行为 |
| --- | --- |
| `createBoard({ width, height, layers })` | 校验尺寸、图层 ID、位置和透明度。图像对象由调用方持有。 |
| `setVisibility(board, id, visible)` | 返回更新后的画布，不改动原图层数据。 |
| `toBoardPoint(point, viewport, board)` | 将客户端坐标按显示比例换算到原图。 |
| `rectFromPoints(a, b, board)` | 支持反向拖选，向外取整并裁至画布范围。零面积或无交集时返回 `null`。 |
| `clipRect(rect, board)` | 裁剪已有矩形，宽高必须为正。 |
| `renderSlice(board, options?)` | 返回新画布，默认合成所有可见图层。 |
| `exportPng(board, options?)` | 返回 `Promise<Blob>`，保留透明像素。 |

渲染选项包括 `rect`、`scale`（整数 1–4）、`layerId` 和 `createCanvas`。只指定 `layerId` 将导出该图层在画布内的范围。隐藏图层不能单独导出。浏览器以外的环境可提供返回空白 Canvas 的工厂。完整接口见 [类型声明](src/index.d.ts)。

## 示例适配器的边界

- PNG、JPG、WebP 按单层图片读取。普通位图无法恢复已合并的图层。
- [PSD 适配示例](example/psd.js) 使用 [ag-psd](https://github.com/Agamnentzar/ag-psd)，仅示范基础像素层。分组、蒙版、调整层或特殊混合等场景会尝试使用文件内的合成预览。无法读取时请先导出 PNG。复杂效果不保证与设计工具一致。
- 示例接收不超过 32 MiB 的本地文件。画布、单层及导出尺寸每边至多 16,384 像素，总面积各自至多 3,200 万像素。请使用可信文件。解析超大或异常的设计稿可能耗尽浏览器内存。
- 核心不包含业务界面、账号服务、在线存储或设计软件插件。要支持其他格式，可将解码后的图层映射成 `LayerInput[]`。

## 开发与测试

```sh
npm test
```

测试通过 [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas) 合成小型图层并解码导出结果。PSD 用例在测试时生成。示例和测试依赖都在 `devDependencies` 中，不会随核心模块一起安装。

## License

[MIT](LICENSE)
