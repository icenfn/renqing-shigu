import * as THREE from 'three'
import { clamp, damp } from '../core/utils.js'

/**
 * 可驾驶车辆：街边停着的几辆车，按 F 上车。
 * 物理是街机式的：油门/刹车/转向 + 与建筑的推挤。
 */
export class Vehicle {
  constructor(scene, color = 0x8a1f2a, x = 0, z = 0, yaw = 0) {
    this.group = new THREE.Group()
    this.position = new THREE.Vector3(x, 0, z)
    this.yaw = yaw
    this.speed = 0
    this.steer = 0
    this.occupied = false
    this.radius = 1.6

    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.6 })
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 4.5), bodyMat)
    body.position.y = 0.72
    body.castShadow = true
    this.group.add(body)

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.2), bodyMat)
    hood.position.set(0, 1.08, 1.55)
    this.group.add(hood)

    const glass = new THREE.MeshStandardMaterial({ color: 0x0a1420, roughness: 0.08, metalness: 0.95 })
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.6, 2.2), glass)
    cabin.position.set(0, 1.3, -0.25)
    this.group.add(cabin)

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.9), bodyMat)
    roof.position.set(0, 1.62, -0.3)
    this.group.add(roof)

    // 车轮
    this.wheels = []
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12)
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.9 })
    for (const [wx, wz] of [[-1.02, 1.45], [1.02, 1.45], [-1.02, -1.45], [1.02, -1.45]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat)
      w.rotation.z = Math.PI / 2
      w.position.set(wx, 0.38, wz)
      this.group.add(w)
      this.wheels.push(w)
    }

    // 灯
    this.headMat = new THREE.MeshBasicMaterial({ color: 0xfff2cc })
    this.tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    for (const hx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), this.headMat)
      hl.position.set(hx, 0.78, 2.26)
      this.group.add(hl)
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.18), this.tailMat)
      tl.position.set(hx, 0.8, -2.26)
      tl.rotation.y = Math.PI
      this.group.add(tl)
    }

    // 车头盖 / 车顶 / 车窗：第一人称驾驶时隐藏，避免相机被车身糊住
    this.interiorParts = [body, hood, roof, cabin]
    this.light = new THREE.SpotLight(0xfff0d0, 260, 46, Math.PI / 5.5, 0.5, 1.4)
    this.light.position.set(0, 1.1, 2)
    this.light.target.position.set(0, 0, 18)
    this.group.add(this.light, this.light.target)

    this.group.position.copy(this.position)
    this.group.rotation.y = yaw
    scene.add(this.group)
  }

  update(dt, input, city) {
    const throttle = input.f || 0
    const brake = input.brake || 0
    const steerInput = input.r || 0

    const maxSpeed = input.run ? 26 : 16
    const accel = 14
    if (throttle > 0) this.speed += accel * throttle * dt
    else if (throttle < 0) this.speed += accel * 0.8 * throttle * dt
    if (brake > 0) this.speed -= Math.sign(this.speed) * 22 * brake * dt
    // 阻力
    this.speed -= this.speed * 0.7 * dt
    this.speed = clamp(this.speed, -7, maxSpeed)
    if (Math.abs(this.speed) < 0.05) this.speed = 0

    // 转向：速度越低越难转
    const steerFactor = clamp(Math.abs(this.speed) / 6, 0, 1)
    this.steer = damp(this.steer, steerInput, 8, dt)
    this.yaw += this.steer * 1.7 * steerFactor * dt * Math.sign(this.speed || 1)

    const fx = Math.sin(this.yaw)
    const fz = Math.cos(this.yaw)
    this.position.x += fx * this.speed * dt
    this.position.z += fz * this.speed * dt
    city.resolve(this.position, this.radius)
    this.position.y = 0

    this.group.position.copy(this.position)
    this.group.rotation.y = this.yaw

    // 车轮转动
    for (const w of this.wheels) w.rotation.x += this.speed * dt * 2.4
    this.tailMat.color.setHex(brake > 0 ? 0xff6b60 : 0x7a1a14)
  }

  /** 第一人称驾驶时隐藏车顶/车窗/车头盖 */
  setInteriorVisible(on) {
    for (const p of this.interiorParts) p.visible = on
  }
}

export function createVehicles(scene, city) {
  // 停在街区外圈马路边（街区半径 32，路宽 14）
  const spots = [
    { poi: 'office', dx: 38, dz: -11, yaw: 0, color: 0x9a2a30 },
    { poi: 'office', dx: 38, dz: 13, yaw: Math.PI, color: 0x243a5a },
    { poi: 'hotpot', dx: 38, dz: 9, yaw: Math.PI, color: 0xcfcfc4 },
    { poi: 'cafe', dx: 38, dz: -12, yaw: 0, color: 0x2f4a3a },
  ]
  const vehicles = []
  for (const s of spots) {
    const poi = city.pois.find((p) => p.id === s.poi)
    if (!poi) continue
    const v = new Vehicle(scene, s.color, poi.x + s.dx, poi.z + s.dz, s.yaw)
    vehicles.push(v)
  }
  return vehicles
}
