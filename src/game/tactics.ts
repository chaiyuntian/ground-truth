/**
 * 战术 → 地形动词。
 *
 * 这是整个作品的论点所在:语言暴力不是被"讲述"的,它是**地面对你做的事**。
 * 每个战术都必须改变你走路的手感,否则它只是字幕。
 */

import * as THREE from 'three'
import { addScar, rewriteChunk, chunkCoordOf, getCorridorHalf, setCorridorHalf } from '../world/height'
import type { Turn } from './transcript'
import { CHUNK } from '../config'

export type TacticContext = {
  pos: THREE.Vector3
  /** 玩家朝向(单位向量,y=0) */
  heading: THREE.Vector3
  /** 敲掉一部分随身携带的字 */
  knockCargo: (n: number) => void
  /** 屏幕效果:冲击 */
  shake: (amount: number) => void
  /** 一次性的玩家状态修改 */
  player: { scale: number; speedMul: number }
}

/** 返回这次战术带来的一句"地形注解"(仅用于结束后的复盘) */
export function applyTactic(turn: Turn, ctx: TacticContext): void {
  const k = turn.intensity
  const ahead = ctx.heading.clone().multiplyScalar(14)
  const front = ctx.pos.clone().add(ahead)

  switch (turn.tactic) {
    // 贬低:你脚下的地矮下去一档。世界没变,是你变小了。
    case 'belittle': {
      addScar({ x: ctx.pos.x, z: ctx.pos.z, radius: 26, drop: -2.6 * k, hardness: 1.2 })
      ctx.player.scale *= 1 - 0.07 * k
      ctx.knockCargo(Math.round(6 * k))
      ctx.shake(0.25 * k)
      break
    }

    // 全盘否定:你正要踩的那块地被直接删掉。硬边,没有过渡。
    case 'negate': {
      addScar({ x: front.x, z: front.z, radius: 17, drop: -13 * k, hardness: 3.6 })
      ctx.player.scale *= 1 - 0.12 * k
      ctx.knockCargo(Math.round(26 * k))
      ctx.shake(1.0 * k)
      break
    }

    // 煤气灯:重写你身后已经走过、且已经看不见的地。
    // 回头看时,那里不是你记得的样子 —— 而世界坚称它一直如此。
    case 'gaslight': {
      const back = ctx.heading.clone().multiplyScalar(-1)
      const [pcx, pcz] = chunkCoordOf(ctx.pos.x, ctx.pos.z)
      const R = CHUNK.viewRadius
      for (let dz = -R; dz <= R; dz++) {
        for (let dx = -R; dx <= R; dx++) {
          const cx = pcx + dx
          const cz = pcz + dz
          // chunk 中心相对玩家的方向
          const wx = (cx + 0.5) * CHUNK.size - ctx.pos.x
          const wz = (cz + 0.5) * CHUNK.size - ctx.pos.z
          const dist = Math.hypot(wx, wz)
          if (dist < CHUNK.size * 1.8) continue // 太近 —— 可能还在视野里,重写会被当成穿帮
          const dot = (wx * back.x + wz * back.z) / (dist || 1)
          if (dot < 0.45) continue // 只改身后
          rewriteChunk(cx, cz)
        }
      }
      ctx.knockCargo(Math.round(8 * k))
      break
    }

    // 冷处理:前方的地直接塌陷成一道无解的沟。没有解释,你只能停下。
    case 'stonewall': {
      addScar({ x: front.x, z: front.z, radius: 22, drop: -9 * k, hardness: 2.2 })
      ctx.player.speedMul *= 1 - 0.22 * k
      ctx.shake(0.2 * k)
      break
    }

    // 倒打一耙:地面向一侧倾斜,你滑倒 —— 然后判定是你自己没站稳。
    case 'darvo': {
      const side = ctx.heading.clone().cross(new THREE.Vector3(0, 1, 0)).normalize()
      const p = ctx.pos.clone().add(side.multiplyScalar(13))
      addScar({ x: p.x, z: p.z, radius: 30, drop: -7.5 * k, hardness: 1.05 })
      ctx.knockCargo(Math.round(18 * k))
      ctx.shake(0.7 * k)
      break
    }

    // 情感勒索:你变重。每一步都更费力,而路还是那条路。
    case 'guilt': {
      ctx.player.speedMul *= 1 - 0.16 * k
      addScar({ x: ctx.pos.x, z: ctx.pos.z, radius: 34, drop: 1.9 * k, hardness: 1.6 })
      ctx.knockCargo(Math.round(10 * k))
      break
    }

    // 权力控制:走廊收窄。你能去的地方,安静地变少了。
    case 'control': {
      setCorridorHalf(getCorridorHalf() * (1 - 0.3 * k))
      ctx.knockCargo(Math.round(8 * k))
      break
    }
  }
}
