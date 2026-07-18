/**
 * Chunk 流式地形。围绕玩家生成,离开范围回收,每帧只建几块 —— 永不卡顿。
 * 面法线烘进非索引几何(低多边形的硬朗切面),而不是靠 flatShading。
 */

import * as THREE from 'three'
import { CHUNK, TERRAIN } from '../config'
import { heightAt, chunkKey, epochAt } from './height'

type Chunk = {
  mesh: THREE.Mesh
  cx: number
  cz: number
  /** 建这块地时的煤气灯纪元。跟当前不一致就必须重建。 */
  builtEpoch: number
}

const LOW = new THREE.Color('#6f7d63')
const HIGH = new THREE.Color('#98a189')
const ROCK = new THREE.Color('#7d7a72')

export class Terrain {
  private chunks = new Map<string, Chunk>()
  private queue: Array<[number, number]> = []
  private material: THREE.MeshToonMaterial
  private group = new THREE.Group()

  constructor(private scene: THREE.Scene) {
    this.material = new THREE.MeshToonMaterial({ vertexColors: true })
    this.group.name = 'terrain'
    scene.add(this.group)
  }

  /** 整体色调 —— 随对话推进变冷。不重建几何,只调材质。 */
  setMood(t: number) {
    const warm = new THREE.Color('#ffffff')
    const cold = new THREE.Color('#9aa0ab')
    this.material.color.copy(warm).lerp(cold, THREE.MathUtils.clamp(t, 0, 1))
  }

  update(px: number, pz: number) {
    const ccx = Math.floor(px / CHUNK.size)
    const ccz = Math.floor(pz / CHUNK.size)
    const R = CHUNK.viewRadius

    // 该在的没在(或纪元变了)→ 排队
    this.queue.length = 0
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dz * dz > R * R) continue
        const cx = ccx + dx
        const cz = ccz + dz
        const key = chunkKey(cx, cz)
        const existing = this.chunks.get(key)
        if (!existing) {
          this.queue.push([cx, cz])
        } else if (existing.builtEpoch !== epochAt(cx, cz)) {
          // 这块地被重写过 —— 拆掉重来
          this.disposeChunk(key)
          this.queue.push([cx, cz])
        }
      }
    }
    // 近的先建
    this.queue.sort(
      (a, b) =>
        (a[0] - ccx) ** 2 + (a[1] - ccz) ** 2 - ((b[0] - ccx) ** 2 + (b[1] - ccz) ** 2),
    )
    for (let i = 0; i < Math.min(CHUNK.buildsPerFrame, this.queue.length); i++) {
      this.build(this.queue[i][0], this.queue[i][1])
    }

    // 出圈的回收
    for (const [key, c] of this.chunks) {
      if ((c.cx - ccx) ** 2 + (c.cz - ccz) ** 2 > (R + 1.5) ** 2) this.disposeChunk(key)
    }
  }

  /** 本帧还有多少块没建好 */
  get pending(): number {
    return this.queue.length
  }

  /**
   * 核心圈是否已经铺好。开场只等最近的几圈,不等整个视野 ——
   * 否则玩家要盯着遮罩看一百多块地慢慢长出来。
   */
  coreReady(px: number, pz: number, radius = 2): boolean {
    const ccx = Math.floor(px / CHUNK.size)
    const ccz = Math.floor(pz / CHUNK.size)
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (!this.chunks.has(chunkKey(ccx + dx, ccz + dz))) return false
      }
    }
    return true
  }

  private build(cx: number, cz: number) {
    const S = CHUNK.segments
    const size = CHUNK.size
    const step = size / S
    const ox = cx * size
    const oz = cz * size

    // 先采一张高度表,避免每个三角形重复求值
    const H: number[] = new Array((S + 1) * (S + 1))
    for (let j = 0; j <= S; j++) {
      for (let i = 0; i <= S; i++) {
        H[j * (S + 1) + i] = heightAt(ox + i * step, oz + j * step)
      }
    }

    const tris = S * S * 2
    const pos = new Float32Array(tris * 3 * 3)
    const nor = new Float32Array(tris * 3 * 3)
    const col = new Float32Array(tris * 3 * 3)

    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const c = new THREE.Vector3()
    const ab = new THREE.Vector3()
    const ac = new THREE.Vector3()
    const n = new THREE.Vector3()
    const tint = new THREE.Color()

    let p = 0
    // 热路径:一个 chunk 有上千个三角形,这里不做任何分配
    const write = (v: THREE.Vector3) => {
      pos[p] = v.x
      pos[p + 1] = v.y
      pos[p + 2] = v.z
      nor[p] = n.x
      nor[p + 1] = n.y
      nor[p + 2] = n.z
      col[p] = tint.r
      col[p + 1] = tint.g
      col[p + 2] = tint.b
      p += 3
    }
    const emit = (v0: THREE.Vector3, v1: THREE.Vector3, v2: THREE.Vector3) => {
      ab.subVectors(v1, v0)
      ac.subVectors(v2, v0)
      n.crossVectors(ab, ac).normalize()
      // 坡度决定岩石感,高度决定草色 —— 可见世界与逻辑世界同源
      const slope = 1 - Math.abs(n.y)
      const hAvg = (v0.y + v1.y + v2.y) / 3
      tint.copy(LOW).lerp(HIGH, THREE.MathUtils.clamp(hAvg / 9 + 0.4, 0, 1))
      tint.lerp(ROCK, THREE.MathUtils.clamp((slope - 0.32) * 2.4, 0, 1))
      write(v0)
      write(v1)
      write(v2)
    }

    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const x0 = i * step
        const z0 = j * step
        const x1 = x0 + step
        const z1 = z0 + step
        const h00 = H[j * (S + 1) + i]
        const h10 = H[j * (S + 1) + i + 1]
        const h01 = H[(j + 1) * (S + 1) + i]
        const h11 = H[(j + 1) * (S + 1) + i + 1]
        a.set(x0, h00, z0)
        b.set(x0, h01, z1)
        c.set(x1, h10, z0)
        emit(a, b, c)
        a.set(x1, h10, z0)
        b.set(x0, h01, z1)
        c.set(x1, h11, z1)
        emit(a, b, c)
      }
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    // 真实包围球 —— 让渲染器能剔掉屏幕外的 chunk
    geo.computeBoundingSphere()

    const mesh = new THREE.Mesh(geo, this.material)
    mesh.position.set(ox, 0, oz)
    mesh.frustumCulled = true
    mesh.receiveShadow = false
    this.group.add(mesh)

    this.chunks.set(chunkKey(cx, cz), { mesh, cx, cz, builtEpoch: epochAt(cx, cz) })
  }

  private disposeChunk(key: string) {
    const c = this.chunks.get(key)
    if (!c) return
    this.group.remove(c.mesh)
    c.mesh.geometry.dispose()
    this.chunks.delete(key)
  }

  /** 强制丢弃所有 chunk(换关时用) */
  reset() {
    for (const key of [...this.chunks.keys()]) this.disposeChunk(key)
  }

  dispose() {
    this.reset()
    this.material.dispose()
    this.scene.remove(this.group)
  }

  static get fogFar() {
    return TERRAIN.fogFar
  }
}
