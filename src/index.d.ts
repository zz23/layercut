export interface Point {
  x: number
  y: number
}
export interface Size {
  width: number
  height: number
}
export interface Rect extends Point, Size {}
export interface Viewport extends Size {
  left: number
  top: number
}
export type Drawable = HTMLCanvasElement | OffscreenCanvas | ImageBitmap | HTMLImageElement
export interface LayerInput {
  id: string
  name?: string
  source: Drawable
  x?: number
  y?: number
  visible?: boolean
  opacity?: number
}
export type Layer = Readonly<Required<LayerInput> & Size>
export interface Board extends Readonly<Size> {
  readonly layers: readonly Layer[]
}
export type Surface = HTMLCanvasElement | OffscreenCanvas
export interface RenderOptions {
  rect?: Rect
  scale?: 1 | 2 | 3 | 4
  layerId?: string
  createCanvas?: (width: number, height: number) => Surface
}
export function createBoard(options: Size & { layers: readonly LayerInput[] }): Board
export function setVisibility(board: Board, id: string, visible: boolean): Board
export function toBoardPoint(point: Point, viewport: Viewport, board: Size): Point
export function rectFromPoints(a: Point, b: Point, board: Size): Rect | null
export function clipRect(rect: Rect, board: Size): Rect | null
export function renderSlice(board: Board, options?: RenderOptions): Surface
export function exportPng(board: Board, options?: RenderOptions): Promise<Blob>
