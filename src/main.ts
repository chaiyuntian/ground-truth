import * as THREE from 'three'
import './style.css'

import { Terrain } from './world/terrain'
import { Sky } from './world/sky'
import { setSeed, clearScars, resetCorridor, heightAt, epochAt } from './world/height'
import { seedFromString } from './core/noise'
import { Player } from './game/player'
import { Cargo } from './game/cargo'
import { applyTactic } from './game/tactics'
import { TRANSCRIPTS } from './game/transcript'
import { Hud } from './ui/hud'
import { Character } from './game/character'
import { TACTIC, EXIT_DISTANCE, CHUNK, CHARACTER } from './config'

const transcript = TRANSCRIPTS[0]

const renderer = new THREE.WebGLRenderer({ antialias: true })
// 填充率是预算 —— 像素比封顶
renderer.setPixelRatio(Math.min(2, devicePixelRatio))
renderer.setSize(innerWidth, innerHeight)
document.getElementById('app')!.appendChild(renderer.domElement)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, CHUNK.size * CHUNK.viewRadius * 1.4)

const hud = new Hud()
const sky = new Sky(scene)
const terrain = new Terrain(scene)
let player: Player
let cargo: Cargo
const character = new Character(scene, CHARACTER)
// 有模型就用模型,没有就一直是胶囊体 —— 不阻塞开场
character.load().then((ok) => {
  if (ok && player) player.mesh.visible = false
})

let turnIndex = 0
let finished: 'arrived' | 'left' | null = null
let hintFaded = false
let warmup = true
/** 玩家还没按"开始" —— 世界在标题屏背后先长出来 */
let atTitle = true

const titleEl = document.getElementById('title')!
const beginBtn = document.getElementById('begin') as HTMLButtonElement

function start() {
  // 逐字稿决定世界 —— 同一段对话,在任何机器上长出同一片地形
  setSeed(seedFromString(transcript.id))
  clearScars()
  resetCorridor()
  terrain.reset()

  if (cargo) cargo.dispose()
  cargo = new Cargo(scene, transcript.carrying)

  if (!player) player = new Player(scene)
  player.reset()

  turnIndex = 0
  finished = null
  warmup = true
  hud.hideEnding()
  beginBtn.disabled = true
  beginBtn.textContent = 'finding the ground…'
  hud.setLoading(true)
  sky.setMood(0)
  terrain.setMood(0)
}

function advanceTurnsIfNeeded() {
  if (finished) return
  const want = Math.floor(player.distance / TACTIC.strideBetweenTurns)
  while (turnIndex < transcript.turns.length && turnIndex < want) {
    const turn = transcript.turns[turnIndex]
    hud.say(turn.text)

    const state = { scale: player.scale, speedMul: player.speedMul }
    applyTactic(turn, {
      pos: player.pos.clone(),
      heading: player.getHeading(),
      knockCargo: (n) => cargo.knock(n, player.pos),
      shake: (a) => player.shake(a),
      player: state,
    })
    player.scale = Math.max(0.42, state.scale)
    player.speedMul = Math.max(0.35, state.speedMul)

    const mood = (turnIndex + 1) / transcript.turns.length
    sky.setMood(mood)
    terrain.setMood(mood)
    turnIndex++
  }

  // 全部说完,再往前走一程就是终点
  if (
    turnIndex >= transcript.turns.length &&
    player.distance > TACTIC.strideBetweenTurns * (transcript.turns.length + 1)
  ) {
    finished = 'arrived'
    hud.showEnding('arrived', cargo.remaining, cargo.lost, transcript.turns)
  }
}

function checkExit() {
  if (finished) return
  // 出口:一直都在,从没被标记过
  if (player.strayDistance > EXIT_DISTANCE) {
    finished = 'left'
    hud.showEnding('left', cargo.remaining, cargo.lost, transcript.turns)
  }
}

// 自己算时间 —— THREE.Clock 在 0.185 已弃用
let last = performance.now()
let elapsed = 0

function frame() {
  requestAnimationFrame(frame)
  const now = performance.now()
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  elapsed += dt
  const t = elapsed

  if (!finished && !atTitle) player.update(dt, camera)
  terrain.update(player.pos.x, player.pos.z)
  sky.follow(player.pos.x, player.pos.z)
  cargo.update(t, player.pos, camera)
  character.update(dt, player.pos, player.yaw, player.scale, player.moving && !atTitle && !finished)

  // 核心圈铺好就放人进来,不必等满视野
  if (warmup && terrain.coreReady(player.pos.x, player.pos.z)) {
    warmup = false
    hud.setLoading(false)
    beginBtn.disabled = false
    beginBtn.textContent = 'begin'
  }

  if (!warmup && !atTitle) {
    advanceTurnsIfNeeded()
    checkExit()
    if (!hintFaded && player.distance > 14) {
      hintFaded = true
      hud.fadeHint()
    }
  }

  hud.update(dt, cargo.remaining, cargo.lost)
  renderer.render(scene, camera)
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
})

beginBtn.addEventListener('click', () => {
  atTitle = false
  titleEl.classList.remove('on')
})

document.getElementById('again')!.addEventListener('click', () => {
  start()
  atTitle = false
})

// 调试句柄 —— 也给自动化测试用
;(window as any).__gt = {
  get state() {
    return {
      pos: player.pos.toArray(),
      distance: player.distance,
      turnIndex,
      finished,
      warmup,
      pending: terrain.pending,
      carrying: cargo.remaining,
      lost: cargo.lost,
      scale: player.scale,
      speedMul: player.speedMul,
    }
  },
  /** 测试用:跳过开场等待和标题屏 */
  skipWarmup() {
    warmup = false
    atTitle = false
    titleEl.classList.remove('on')
    hud.setLoading(false)
  },
  /** 瞬移(跳过走路,用于测试后段) */
  warp(d: number, sideways = 0) {
    player.pos.z += d
    player.pos.x += sideways
    player.distance += Math.abs(d) + Math.abs(sideways)
  },
  heightAt,
  epochAt,
  /** 角色状态 —— 确认模型、动画、朝向 */
  get char() {
    const c = character as any
    const root = c.root as THREE.Group
    let skinned: THREE.SkinnedMesh | null = null
    root.traverse((o: any) => { if (o.isSkinnedMesh && !skinned) skinned = o })
    const sk = skinned as THREE.SkinnedMesh | null
    const bone = sk?.skeleton?.bones?.[3]
    return {
      ready: c.ready,
      visible: root.visible,
      clip: c.current?.getClip?.().name ?? null,
      clips: c.mixer?._actions?.map((a: any) => a.getClip().name) ?? [],
      time: +(c.current?.time ?? 0).toFixed(3),
      rootYaw: +root.rotation.y.toFixed(3),
      innerYaw: +(root.children[0]?.rotation.y ?? 0).toFixed(3),
      material: sk ? (sk.material as any).type : null,
      matColor: sk ? '#' + (sk.material as any).color?.getHexString() : null,
      boneName: (bone as any)?.name ?? null,
      // 骨骼动画主要是旋转通道 —— 位移只有 Hips 有,所以看四元数才准
      boneQuat: bone ? [+bone.quaternion.x.toFixed(5), +bone.quaternion.y.toFixed(5), +bone.quaternion.z.toFixed(5), +bone.quaternion.w.toFixed(5)] : null,
      hipsPos: (() => {
        const h = sk?.skeleton?.bones?.find((b: any) => /hips/i.test(b.name))
        return h ? [+h.position.x.toFixed(4), +h.position.y.toFixed(4), +h.position.z.toFixed(4)] : null
      })(),
      mixerTime: +((c.mixer?.time) ?? 0).toFixed(3),
      running: c.current?.isRunning?.() ?? false,
      /** 全部骨骼的四元数快照 —— 用来判断旋转通道到底有没有绑上 */
      allQuats: (sk?.skeleton?.bones ?? []).map((b: any) => [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]),
      boneNames: (sk?.skeleton?.bones ?? []).map((b: any) => b.name),
      trackCount: c.current?.getClip?.().tracks?.length ?? 0,
      trackSample: c.current?.getClip?.().tracks?.slice(0, 4).map((t: any) => t.name) ?? [],
    }
  },
  /** 渲染统计 —— 确认真的画了东西 */
  get render() {
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
  },
}

start()
frame()
