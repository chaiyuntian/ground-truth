/**
 * 运行时字形图集。不引第三方文字库 —— 拉丁字符集很小,
 * 一张 canvas 烘出来就够,而且保证"实例化一切重复的东西"。
 */

const FIRST = 32
const LAST = 126
const COLS = 10
const ROWS = 10
const CELL_PX = 64

export type GlyphAtlas = {
  canvas: HTMLCanvasElement
  /** 每个字符在图集里的 uv 原点(左下),配合 cell 尺寸使用 */
  uvOf: (ch: string) => [number, number]
  cell: number
}

export function buildGlyphAtlas(): GlyphAtlas {
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL_PX
  canvas.height = ROWS * CELL_PX
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${Math.round(CELL_PX * 0.68)}px ui-monospace, SFMono-Regular, Menlo, monospace`

  for (let code = FIRST; code <= LAST; code++) {
    const idx = code - FIRST
    const col = idx % COLS
    const row = Math.floor(idx / COLS)
    ctx.fillText(
      String.fromCharCode(code),
      col * CELL_PX + CELL_PX / 2,
      row * CELL_PX + CELL_PX / 2,
    )
  }

  const uvOf = (ch: string): [number, number] => {
    let code = ch.charCodeAt(0)
    if (isNaN(code) || code < FIRST || code > LAST) code = FIRST
    const idx = code - FIRST
    const col = idx % COLS
    const row = Math.floor(idx / COLS)
    // canvas 的 y 轴向下,uv 向上 —— 翻一下
    return [col / COLS, 1 - (row + 1) / ROWS]
  }

  return { canvas, uvOf, cell: 1 / COLS }
}
