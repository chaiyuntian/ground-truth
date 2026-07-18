/**
 * 光与雾。雾的远端必须等于地形可视半径 ——
 * 我们不画、也不生成任何看不见的东西。
 */

import * as THREE from 'three'
import { TERRAIN } from '../config'

const WARM_BG = new THREE.Color('#e9dcc6')
const COLD_BG = new THREE.Color('#9fa4ad')
const WARM_SUN = new THREE.Color('#ffe9c8')
const COLD_SUN = new THREE.Color('#b9bfc9')

export class Sky {
  private sun: THREE.DirectionalLight
  private hemi: THREE.HemisphereLight
  private bg = new THREE.Color()

  constructor(private scene: THREE.Scene) {
    this.sun = new THREE.DirectionalLight(WARM_SUN.clone(), 1.65)
    this.sun.position.set(-40, 58, -26)
    scene.add(this.sun)
    scene.add(this.sun.target)

    this.hemi = new THREE.HemisphereLight('#dfe6ee', '#5c5a4e', 0.85)
    scene.add(this.hemi)

    scene.fog = new THREE.Fog(WARM_BG.clone(), TERRAIN.fogFar * 0.35, TERRAIN.fogFar)
    this.setMood(0)
  }

  /** 0 = 出发时的暖光,1 = 走到最后的冷光 */
  setMood(t: number) {
    const k = THREE.MathUtils.clamp(t, 0, 1)
    this.bg.copy(WARM_BG).lerp(COLD_BG, k)
    this.scene.background = this.bg
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.bg)
      // 越到后面视野越窄 —— 世界主动向你收拢
      this.scene.fog.near = TERRAIN.fogFar * (0.35 - 0.22 * k)
      this.scene.fog.far = TERRAIN.fogFar * (1 - 0.42 * k)
    }
    this.sun.color.copy(WARM_SUN).lerp(COLD_SUN, k)
    this.sun.intensity = 1.65 - 0.7 * k
    this.hemi.intensity = 0.85 - 0.3 * k
  }

  /** 跟着玩家走,免得阳光方向随距离漂移 */
  follow(x: number, z: number) {
    this.sun.position.set(x - 40, 58, z - 26)
    this.sun.target.position.set(x, 0, z)
    this.sun.target.updateMatrixWorld()
  }

  dispose() {
    this.scene.remove(this.sun, this.sun.target, this.hemi)
    this.sun.dispose()
    this.hemi.dispose()
    this.scene.fog = null
  }
}
