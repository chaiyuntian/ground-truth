/**
 * 可选的角色模型。没有它游戏照样能玩(退回胶囊体)——
 * 所以加载失败不是错误,只是少了一层皮。
 *
 * 关键处理:GLB 里的材质一律**换成 toon**。一个 PBR 小人站在 cel 地形上
 * 会立刻穿帮 —— 高光、环境反射、柔和的明暗过渡,全是这个世界没有的东西。
 */

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/** 按名字猜哪个片段是走路 / 待机 —— 各家导出器命名不一 */
const WALK = /walk|run|move|locomot|行走|走/i
const IDLE = /idle|stand|breath|待机|站/i

export type CharacterOptions = {
  url: string
  /** 模型高度归一化到多少米(游戏里人物约 1.8m) */
  targetHeight?: number
  /** 模型自身朝向修正:多数导出朝 -z,本游戏前进方向是 +z */
  yawOffset?: number
}

export class Character {
  readonly root = new THREE.Group()
  private mixer?: THREE.AnimationMixer
  private walk?: THREE.AnimationAction
  private idle?: THREE.AnimationAction
  private current?: THREE.AnimationAction
  private yawOffset: number
  private baseScale = 1
  /** 加载完成前一直是 false —— 调用方据此决定是否显示胶囊体 */
  ready = false

  constructor(
    private scene: THREE.Scene,
    private opts: CharacterOptions,
  ) {
    this.yawOffset = opts.yawOffset ?? Math.PI
    this.root.visible = false
    scene.add(this.root)
  }

  async load(): Promise<boolean> {
    try {
      const gltf = await new GLTFLoader().loadAsync(this.opts.url)
      const model = gltf.scene

      this.toonify(model)

      // 归一化高度 —— 不管美术导出时用的什么单位
      const box = new THREE.Box3().setFromObject(model)
      const size = new THREE.Vector3()
      box.getSize(size)
      const target = this.opts.targetHeight ?? 1.8
      this.baseScale = size.y > 0.001 ? target / size.y : 1
      // 脚底贴地:把模型抬到 y=0 之上
      model.position.y = -box.min.y * this.baseScale
      model.scale.setScalar(this.baseScale)
      model.rotation.y = this.yawOffset

      this.root.add(model)
      this.root.visible = true

      if (gltf.animations.length) {
        this.mixer = new THREE.AnimationMixer(model)
        const clips = gltf.animations
        const pick = (re: RegExp) => clips.find((c) => re.test(c.name))
        const walkClip = pick(WALK) ?? clips[0]
        const idleClip = pick(IDLE) ?? (clips.length > 1 ? clips[1] : undefined)
        if (walkClip) this.walk = this.mixer.clipAction(walkClip)
        if (idleClip && idleClip !== walkClip) this.idle = this.mixer.clipAction(idleClip)
        this.play(this.idle ?? this.walk, 0)
      }

      this.ready = true
      return true
    } catch (err) {
      console.warn('[character] model unavailable, falling back to capsule', err)
      return false
    }
  }

  /** 把任何材质压成 toon,保留底色和贴图,丢掉高光与环境反射 */
  private toonify(model: THREE.Object3D) {
    const cache = new Map<THREE.Material, THREE.MeshToonMaterial>()
    model.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material
      const list = Array.isArray(src) ? src : [src]
      const out = list.map((m) => {
        const prev = cache.get(m)
        if (prev) return prev
        const std = m as THREE.MeshStandardMaterial
        const toon = new THREE.MeshToonMaterial({
          color: std.color?.clone() ?? new THREE.Color('#e8d9c0'),
          map: std.map ?? null,
          transparent: std.transparent,
          opacity: std.opacity,
          alphaTest: std.alphaTest,
          side: std.side,
        })
        cache.set(m, toon)
        m.dispose()
        return toon
      })
      mesh.material = Array.isArray(src) ? out : out[0]
      mesh.castShadow = false
      mesh.receiveShadow = false
    })
  }

  private play(action: THREE.AnimationAction | undefined, fade: number) {
    if (!action || action === this.current) return
    action.reset().setEffectiveWeight(1).play()
    if (this.current && fade > 0) this.current.crossFadeTo(action, fade, false)
    else if (this.current) this.current.stop()
    this.current = action
  }

  /**
   * @param moving 是否在前进 —— 决定走 / 站
   * @param scale  玩家当前的缩放(被贬低之后会变小)
   */
  update(dt: number, pos: THREE.Vector3, yaw: number, scale: number, moving: boolean) {
    if (!this.ready) return
    this.root.position.copy(pos)
    // 朝向修正已经烘在内层模型上,这里只跟玩家的 yaw
    this.root.rotation.y = yaw
    this.root.scale.setScalar(scale)
    if (this.mixer) {
      this.play(moving ? (this.walk ?? this.idle) : (this.idle ?? this.walk), 0.22)
      this.mixer.update(dt)
    }
  }

  dispose() {
    this.scene.remove(this.root)
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.geometry?.dispose()
      const m = mesh.material
      ;(Array.isArray(m) ? m : [m]).forEach((x) => x?.dispose())
    })
    this.mixer?.stopAllAction()
  }
}
