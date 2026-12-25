import * as THREE from 'three'
import { clamp, damp, angleLerp } from '../core/utils.js'
import { makeHumanoid, SKINS, HAIRS, SHIRTS, PANTS } from '../world/characters.js'

/**
 * 玩家：移动、跳跃、碰撞、第一/第三人称相机。
 */
export class Player {
  constructor(scene, camera) {
    this.scene = scene
    this.camera = camera
    this.camera.rotation.order = 'YXZ'

    this.position = new THREE.Vector3(0, 0.3, 0)
    this.velocity = new THREE.Vector3()
    this.radius = 0.36
    this.onGround = true
    this.speed = 0

    this.yaw = Math.PI          // 初始朝向 -Z 的反面（面向城市中心）
    this.pitch = 0.28
    this.dist = 5.2
    this.targetDist = 5.2
    this.firstPerson = false
    this.viewBlend = 0          // 0=第三人称, 1=第一人称（平滑过渡）

    this.headBob = 0
    this.walkPhase = 0
    this.phoneRaised = false
    this.phoneAmount = 0

    this.model = makeHumanoid({
      skin: SKINS[0], shirt: 0x2a3346, pants: 0x1c2029, hair: HAIRS[0], scale: 1.0,
    })
    this.model.group.position.copy(this.position)
    scene.add(this.model.group)

    // 第一人称时手上的手机
    this.phone = this.buildPhone()
    camera.add(this.phone)
    scene.add(camera)

    this.input = { f: 0, r: 0, run: false, jump: false }
    this._tmp = new THREE.Vector3()
    this._camTarget = new THREE.Vector3()
    this._desired = new THREE.Vector3()

    // 主角周围的暖光，保证夜里人物可读
    this.lamp = new THREE.PointLight(0xffd9a0, 55, 12, 2)
    this.lamp.position.set(0, 1.9, 0)
    scene.add(this.lamp)
  }

  buildPhone() {
    const g = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.17, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.3, metalness: 0.6 })
    )
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.078, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x8fd6ff })
    )
    screen.position.z = 0.005
    g.add(body, screen)
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.14, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xe8c4a0, roughness: 0.8 })
    )
    hand.position.set(0, -0.12, -0.02)
    g.add(hand)
    g.position.set(0.24, -0.22, -0.42)
    g.rotation.set(-0.25, -0.35, 0.1)
    g.scale.setScalar(1.25)
    g.visible = false
    return g
  }

  toggleView() {
    this.firstPerson = !this.firstPerson
    return this.firstPerson
  }

  setPosition(x, z) {
    this.position.set(x, 0.3, z)
    this.velocity.set(0, 0, 0)
  }

  update(dt, city, input, time) {
    const fp = this.firstPerson
    // ---- 视角 ----
    this.yaw -= input.mouseDX * 0.0022
    this.pitch = clamp(this.pitch + input.mouseDY * 0.0019, fp ? -1.1 : -0.25, fp ? 1.1 : 1.15)
    this.targetDist = clamp(this.targetDist - input.wheel * 0.006, 2.2, 9.5)
    this.dist = damp(this.dist, this.targetDist, 8, dt)
    this.viewBlend = damp(this.viewBlend, fp ? 1 : 0, 10, dt)

    // ---- 移动 ----
    const f = input.f, r = input.r
    const len = Math.hypot(f, r) || 1
    const nf = f / len, nr = r / len
    const run = input.run && f > 0.1
    const maxSpeed = run ? 8.6 : 4.3

    const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw)
    const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw)
    let moveX = fwdX * nf + rightX * nr
    let moveZ = fwdZ * nf + rightZ * nr
    const moveLen = Math.hypot(moveX, moveZ)
    if (moveLen > 0.001) { moveX /= moveLen; moveZ /= moveLen }

    const accel = this.onGround ? 42 : 12
    const targetVX = moveX * maxSpeed * (moveLen > 0.001 ? 1 : 0)
    const targetVZ = moveZ * maxSpeed * (moveLen > 0.001 ? 1 : 0)
    this.velocity.x = damp(this.velocity.x, targetVX, accel / 6, dt)
    this.velocity.z = damp(this.velocity.z, targetVZ, accel / 6, dt)

    // 跳跃与重力
    if (input.jump && this.onGround) {
      this.velocity.y = 6.4
      this.onGround = false
    }
    this.velocity.y -= 21 * dt

    this.position.x += this.velocity.x * dt
    this.position.z += this.velocity.z * dt
    city.resolve(this.position, this.radius)

    this.position.y += this.velocity.y * dt
    const groundY = 0.3
    if (this.position.y <= groundY) {
      this.position.y = groundY
      this.velocity.y = 0
      this.onGround = true
    }

    // ---- 角色朝向 & 动画 ----
    const hSpeed = Math.hypot(this.velocity.x, this.velocity.z)
    this.speed = hSpeed
    if (hSpeed > 0.4) {
      const targetRot = Math.atan2(this.velocity.x, this.velocity.z)
      this.model.group.rotation.y = angleLerp(this.model.group.rotation.y, targetRot, 1 - Math.exp(-14 * dt))
    }
    this.walkPhase += hSpeed * dt * 2.6
    const moveAmt = clamp(hSpeed / 5, 0, 1.35)
    this.model.pose(this.walkPhase, moveAmt, time)
    this.model.group.position.set(this.position.x, this.position.y, this.position.z)
    this.lamp.position.set(this.position.x, this.position.y + 1.9, this.position.z)

    // 第一人称隐藏身体，避免看到后脑勺
    this.model.group.visible = this.viewBlend < 0.92

    // 手机
    this.phoneAmount = damp(this.phoneAmount, this.phoneRaised ? 1 : 0, 12, dt)
    this.phone.visible = this.phoneAmount > 0.02
    this.phone.position.set(0.24, -0.42 + this.phoneAmount * 0.2, -0.42)
    this.phone.rotation.set(-0.25 - this.phoneAmount * 0.35, -0.35 + this.phoneAmount * 0.15, 0.1)

    // ---- 相机 ----
    this.headBob += hSpeed * dt * 7.5
    const bobY = Math.sin(this.headBob) * 0.045 * clamp(hSpeed / 5, 0, 1)
    const bobX = Math.cos(this.headBob * 0.5) * 0.03 * clamp(hSpeed / 5, 0, 1)

    const headY = this.position.y + 1.62
    this._camTarget.set(this.position.x, this.position.y + 1.55, this.position.z)

    // 第三人称：沿 yaw/pitch 的反方向拉开距离
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch)
    this._desired.set(
      this._camTarget.x + Math.sin(this.yaw) * cp * this.dist,
      this._camTarget.y + sp * this.dist,
      this._camTarget.z + Math.cos(this.yaw) * cp * this.dist
    )
    // 遮挡检测：距离从远到近找第一个不被挡的点
    if (!fp) {
      let d = this.dist
      while (d > 1.2) {
        const px = this._camTarget.x + Math.sin(this.yaw) * cp * d
        const pz = this._camTarget.z + Math.cos(this.yaw) * cp * d
        if (!city.blocked(this._camTarget.x, this._camTarget.z, px, pz)) break
        d -= 0.35
      }
      this._desired.set(
        this._camTarget.x + Math.sin(this.yaw) * cp * d,
        Math.max(0.9, this._camTarget.y + sp * d),
        this._camTarget.z + Math.cos(this.yaw) * cp * d
      )
    }

    // 第一人称位置
    const fpX = this.position.x + bobX
    const fpY = headY + bobY
    const fpZ = this.position.z

    // 混合两种视角
    const t = this.viewBlend
    this.camera.position.set(
      THREE.MathUtils.lerp(this._desired.x, fpX, t),
      THREE.MathUtils.lerp(this._desired.y, fpY, t),
      THREE.MathUtils.lerp(this._desired.z, fpZ, t)
    )
    if (t > 0.001) {
      // 第一人称的朝向
      const qFP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.pitch, this.yaw, 0, 'YXZ'))
      // 第三人称：看向角色
      this.camera.lookAt(this._camTarget.x, this._camTarget.y + 0.1, this._camTarget.z)
      const qTP = this.camera.quaternion.clone()
      this.camera.quaternion.copy(qTP).slerp(qFP, t)
    } else {
      this.camera.lookAt(this._camTarget.x, this._camTarget.y + 0.1, this._camTarget.z)
    }

    // 视野（奔跑时略广，增强速度感）
    const targetFov = 62 + (run ? 6 : 0) + hSpeed * 0.5
    this.camera.fov = damp(this.camera.fov, targetFov, 4, dt)
    this.camera.updateProjectionMatrix()
  }

  /** 交互检测用的朝向向量 */
  forward() {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))
  }
}
