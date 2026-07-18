/**
 * 地面的唯一真相 —— 这个文件就是标题的那个 "ground truth"。
 *
 * 地形网格、玩家贴地、掉落物着地,全都读这一个函数。可见的世界和逻辑的世界
 * 必须永远一致 —— 除非某句话让它们不一致,而那正是煤气灯机制干的事。
 *
 * heightAt() 是纯函数(给定当前形变场),不做任何 mesh raycast。
 */

import { fbm } from '../core/noise'
import { CHUNK, TERRAIN, TACTIC } from '../config'

/** 一次战术在地形上留下的疤 */
export type Scar = {
  x: number
  z: number
  radius: number
  /** 正数 = 隆起,负数 = 下陷 */
  drop: number
  /** 边缘硬度:1 = 平滑碗状,4 = 近乎垂直的坑 */
  hardness: number
}

let seed = 1
const scars: Scar[] = []

/**
 * 煤气灯纪元表。key = chunk 坐标,value = 该区域被重写过几次。
 * 高度采样会按纪元偏移噪声 —— 于是"你记得的那座山"不再在那儿,
 * 而世界坚称它一直是平的。
 */
const epochs = new Map<string, number>()

export function setSeed(s: number) {
  seed = s
  scars.length = 0
  epochs.clear()
}

export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`

export function chunkCoordOf(x: number, z: number): [number, number] {
  return [Math.floor(x / CHUNK.size), Math.floor(z / CHUNK.size)]
}

export function epochAt(cx: number, cz: number): number {
  return epochs.get(chunkKey(cx, cz)) ?? 0
}

/** 重写一块地。返回 true 表示这块地真的变了。 */
export function rewriteChunk(cx: number, cz: number): boolean {
  const k = chunkKey(cx, cz)
  epochs.set(k, (epochs.get(k) ?? 0) + 1)
  return true
}

export function addScar(s: Scar) {
  scars.push(s)
  // 封顶:高度查询是热路径,疤痕不能无限增长
  if (scars.length > TACTIC.maxScars) scars.shift()
}

export function clearScars() {
  scars.length = 0
}

/**
 * 走廊半宽。可变 —— 「权力控制」这个战术会把它收窄,
 * 你能走的范围在对话过程中真的变小。
 */
let corridorHalf: number = TERRAIN.corridorHalfWidth

export function setCorridorHalf(v: number) {
  corridorHalf = Math.max(2.5, v)
}
export function getCorridorHalf() {
  return corridorHalf
}
export function resetCorridor() {
  corridorHalf = TERRAIN.corridorHalfWidth
}

/** 走廊塑形:路沿 +z 延伸,|x| 越界就开始爬坡。 */
function corridor(x: number): number {
  const over = Math.abs(x) - corridorHalf
  if (over <= 0) return 0
  // 二次起坡 —— 边界处没有硬边,你不会"撞到墙",只会越走越吃力
  return over * over * 0.055 + over * TERRAIN.wallSteepness
}

/**
 * 地面高度。所有系统的唯一入口。
 */
export function heightAt(x: number, z: number): number {
  const [cx, cz] = chunkCoordOf(x, z)
  const e = epochAt(cx, cz)
  // 纪元把噪声整体挪到另一个宇宙 —— 同一块地,不同的历史
  const off = e * 977.31

  let h =
    fbm((x + off) * TERRAIN.frequency, (z + off) * TERRAIN.frequency, seed, TERRAIN.octaves) *
    TERRAIN.amplitude

  h += corridor(x)

  for (let i = 0; i < scars.length; i++) {
    const s = scars[i]
    const dx = x - s.x
    const dz = z - s.z
    const d2 = dx * dx + dz * dz
    const r2 = s.radius * s.radius
    if (d2 >= r2) continue
    const t = 1 - d2 / r2
    h += s.drop * Math.pow(t, s.hardness)
  }

  return h
}

/** 地表法线,用有限差分算 —— 同样不碰 mesh。 */
export function normalAt(x: number, z: number, out: [number, number, number]) {
  const e = 0.6
  const hL = heightAt(x - e, z)
  const hR = heightAt(x + e, z)
  const hD = heightAt(x, z - e)
  const hU = heightAt(x, z + e)
  const nx = hL - hR
  const nz = hD - hU
  const ny = 2 * e
  const len = Math.hypot(nx, ny, nz) || 1
  out[0] = nx / len
  out[1] = ny / len
  out[2] = nz / len
}
