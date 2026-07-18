/**
 * 走路的人。贴地靠 heightAt() 这个纯函数,不做任何 mesh raycast。
 */

import * as THREE from 'three'
import { heightAt } from '../world/height'
import { PLAYER } from '../config'

export class Player {
  pos = new THREE.Vector3(0, 0, 0)
  /** 朝向角(弧度),0 = +z */
  yaw = 0
  /** 被贬低之后你相对世界变小 */
  scale = 1
  /** 被勒索之后你变重 */
  speedMul = 1

  private keys = new Set<string>()
  private smoothY = 0
  private heading = new THREE.Vector3(0, 0, 1)
  private shakeAmt = 0
  private shakeT = 0

  /** 走过的总路程 —— 用来推进对白 */
  distance = 0

  readonly mesh: THREE.Mesh

  constructor(scene: THREE.Scene) {
    const geo = new THREE.CapsuleGeometry(0.34, 0.85, 4, 10)
    const mat = new THREE.MeshToonMaterial({ color: '#e8d9c0' })
    this.mesh = new THREE.Mesh(geo, mat)
    scene.add(this.mesh)

    addEventListener('keydown', (e) => {
      this.keys.add(e.key.toLowerCase())
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase()))
        e.preventDefault()
    })
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()))
    addEventListener('blur', () => this.keys.clear())

    this.smoothY = heightAt(0, 0)
  }

  private down(...k: string[]) {
    return k.some((x) => this.keys.has(x))
  }

  shake(a: number) {
    this.shakeAmt = Math.min(1.2, this.shakeAmt + a)
  }

  getHeading(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw))
  }

  update(dt: number, camera: THREE.PerspectiveCamera) {
    const turn = (this.down('a', 'arrowleft') ? 1 : 0) - (this.down('d', 'arrowright') ? 1 : 0)
    this.yaw += turn * PLAYER.turnSpeed * dt

    const fwd = (this.down('w', 'arrowup') ? 1 : 0) - (this.down('s', 'arrowdown') ? 1 : 0)
    this.getHeading(this.heading)

    const speed = PLAYER.walkSpeed * this.speedMul * dt
    if (fwd !== 0) {
      const step = this.heading.clone().multiplyScalar(fwd * speed)
      this.pos.add(step)
      this.distance += step.length()
    }

    // 贴地 —— 唯一真相
    const ground = heightAt(this.pos.x, this.pos.z)
    this.smoothY += (ground - this.smoothY) * Math.min(1, PLAYER.groundLerp * dt * 60)
    this.pos.y = this.smoothY

    this.mesh.position.set(this.pos.x, this.pos.y + 0.95 * this.scale, this.pos.z)
    this.mesh.scale.setScalar(this.scale)
    this.mesh.rotation.y = this.yaw

    // 相机在身后上方
    this.shakeT += dt * 34
    this.shakeAmt *= 1 - Math.min(1, dt * 2.6)
    const jitter = this.shakeAmt * 0.35
    const back = this.heading.clone().multiplyScalar(-PLAYER.cameraBack * this.scale)
    camera.position.set(
      this.pos.x + back.x + Math.sin(this.shakeT) * jitter,
      this.pos.y + PLAYER.cameraUp * this.scale + Math.cos(this.shakeT * 1.3) * jitter,
      this.pos.z + back.z,
    )
    const look = this.heading.clone().multiplyScalar(6)
    camera.lookAt(
      this.pos.x + look.x,
      this.pos.y + PLAYER.eyeHeight * this.scale,
      this.pos.z + look.z,
    )
  }

  /** 离走廊中心多远 —— 用来判断"你走了" */
  get strayDistance(): number {
    return Math.abs(this.pos.x)
  }

  reset() {
    this.pos.set(0, 0, 0)
    this.yaw = 0
    this.scale = 1
    this.speedMul = 1
    this.distance = 0
    this.smoothY = heightAt(0, 0)
  }
}
