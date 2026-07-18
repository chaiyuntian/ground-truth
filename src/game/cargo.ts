/**
 * 你背着的、想说出口的话。
 *
 * 出发时它们绕着你走。每一次战术命中就震掉几个,掉下去、落在地上、留在那儿。
 * 你走到终点时手里还剩多少,就是这一趟真正的结算。
 *
 * 落地的字**故意是读不出来的** —— 平铺、互相压着、朝向随机。
 * 你没说出口的话,你自己也不许再看。
 */

import * as THREE from 'three'
import { buildGlyphAtlas } from '../core/glyphs'
import { heightAt, normalAt } from '../world/height'
import { hash2 } from '../core/noise'
import { CARGO } from '../config'

const VERT = /* glsl */ `
  attribute vec2 aUvOffset;
  attribute float aFade;
  varying vec2 vUv;
  varying float vFade;
  uniform float uCell;
  void main() {
    vUv = aUvOffset + uv * uCell;
    vFade = aFade;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`

const FRAG = /* glsl */ `
  precision mediump float;
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vec4 t = texture2D(uMap, vUv);
    if (t.a < 0.35) discard;
    gl_FragColor = vec4(uColor, t.a * vFade);
  }
`

/** 掉在地上的一个字 —— 落地后就再也不动 */
type Fallen = { done: boolean }

export class Cargo {
  private atlas = buildGlyphAtlas()
  private texture: THREE.CanvasTexture
  private material: THREE.ShaderMaterial
  private geometry: THREE.PlaneGeometry

  private carried!: THREE.InstancedMesh
  private fallen!: THREE.InstancedMesh

  /** 还背着的字符 */
  private chars: string[] = []
  private carriedUv!: THREE.InstancedBufferAttribute
  private fallenUv!: THREE.InstancedBufferAttribute
  private fallenFade!: THREE.InstancedBufferAttribute
  private carriedFade!: THREE.InstancedBufferAttribute

  private fallenCount = 0
  private fallenState: Fallen[] = []
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private v = new THREE.Vector3()
  private nrm: [number, number, number] = [0, 1, 0]

  constructor(
    private scene: THREE.Scene,
    text: string,
  ) {
    this.texture = new THREE.CanvasTexture(this.atlas.canvas)
    this.texture.minFilter = THREE.LinearFilter
    this.texture.magFilter = THREE.LinearFilter

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: {
        uMap: { value: this.texture },
        uCell: { value: this.atlas.cell },
        uColor: { value: new THREE.Color('#f2e6d2') },
      },
    })

    this.geometry = new THREE.PlaneGeometry(CARGO.glyphSize, CARGO.glyphSize)

    // 从要说的那句话里取字符,循环填满 —— 你想说的东西比你能说的多
    const src = text.replace(/\s+/g, ' ').trim()
    for (let i = 0; i < CARGO.initial; i++) this.chars.push(src[i % src.length] ?? '.')

    this.buildCarried()
    this.buildFallen()
  }

  private buildCarried() {
    const n = CARGO.initial
    this.carried = new THREE.InstancedMesh(this.geometry, this.material, n)
    this.carried.frustumCulled = false
    this.carried.count = this.chars.length
    const uv = new Float32Array(n * 2)
    const fade = new Float32Array(n).fill(1)
    for (let i = 0; i < n; i++) {
      const [u, v] = this.atlas.uvOf(this.chars[i] ?? '.')
      uv[i * 2] = u
      uv[i * 2 + 1] = v
    }
    this.carriedUv = new THREE.InstancedBufferAttribute(uv, 2)
    this.carriedFade = new THREE.InstancedBufferAttribute(fade, 1)
    this.carried.geometry.setAttribute('aUvOffset', this.carriedUv)
    this.carried.geometry.setAttribute('aFade', this.carriedFade)
    this.scene.add(this.carried)
  }

  private buildFallen() {
    const n = CARGO.maxFallen
    this.fallen = new THREE.InstancedMesh(this.geometry, this.material, n)
    this.fallen.frustumCulled = false
    this.fallen.count = 0
    this.fallenUv = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)
    this.fallenFade = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(0.55), 1)
    this.fallen.geometry.setAttribute('aUvOffset', this.fallenUv)
    this.fallen.geometry.setAttribute('aFade', this.fallenFade)
    this.scene.add(this.fallen)
  }

  get remaining(): number {
    return this.chars.length
  }

  get lost(): number {
    return CARGO.initial - this.chars.length
  }

  /** 震掉 n 个字。它们落在玩家脚下,平铺贴地,朝向随机 —— 读不出来。 */
  knock(n: number, at: THREE.Vector3) {
    for (let i = 0; i < n; i++) {
      const ch = this.chars.pop()
      if (ch === undefined) break
      if (this.fallenCount >= CARGO.maxFallen) break

      const idx = this.fallenCount++
      const r = hash2(idx, 7, 91) * 3.4 + 0.6
      const a = hash2(idx, 13, 17) * Math.PI * 2
      const x = at.x + Math.cos(a) * r
      const z = at.z + Math.sin(a) * r
      const y = heightAt(x, z) + 0.04

      // 贴着地表躺平,再绕地表法线随机转一个角度
      normalAt(x, z, this.nrm)
      this.v.set(this.nrm[0], this.nrm[1], this.nrm[2])
      this.q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.v)
      const spin = new THREE.Quaternion().setFromAxisAngle(this.v, hash2(idx, 29, 5) * Math.PI * 2)
      this.q.premultiply(spin)

      this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1))
      this.fallen.setMatrixAt(idx, this.m)

      const [u, vv] = this.atlas.uvOf(ch)
      this.fallenUv.setXY(idx, u, vv)
      this.fallenState.push({ done: true })
    }
    this.fallen.count = this.fallenCount
    this.fallen.instanceMatrix.needsUpdate = true
    this.fallenUv.needsUpdate = true
    this.carried.count = this.chars.length
  }

  /** 每帧:剩下的字绕着你转,并且始终朝向相机 */
  update(t: number, center: THREE.Vector3, camera: THREE.Camera) {
    const n = this.chars.length
    camera.getWorldQuaternion(this.q)
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + t * 0.42
      const tier = i % 3
      const r = CARGO.orbitRadius + tier * 0.42
      const y = center.y + CARGO.orbitHeight + Math.sin(t * 1.6 + i * 0.7) * 0.12 + tier * 0.3
      this.v.set(center.x + Math.cos(a) * r, y, center.z + Math.sin(a) * r)
      this.m.compose(this.v, this.q, new THREE.Vector3(1, 1, 1))
      this.carried.setMatrixAt(i, this.m)
    }
    this.carried.count = n
    this.carried.instanceMatrix.needsUpdate = true
  }

  dispose() {
    this.scene.remove(this.carried)
    this.scene.remove(this.fallen)
    this.carried.dispose()
    this.fallen.dispose()
    this.geometry.dispose()
    this.material.dispose()
    this.texture.dispose()
  }
}
