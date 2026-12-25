import * as THREE from 'three'
import { clamp } from '../core/utils.js'

// 共享几何体（所有角色复用，减少显存）
const G = {
  torso: new THREE.BoxGeometry(0.5, 0.62, 0.27),
  hips: new THREE.BoxGeometry(0.46, 0.2, 0.25),
  head: new THREE.BoxGeometry(0.25, 0.28, 0.25),
  hair: new THREE.BoxGeometry(0.27, 0.11, 0.27),
  arm: new THREE.BoxGeometry(0.13, 0.56, 0.14),
  leg: new THREE.BoxGeometry(0.17, 0.72, 0.18),
  shoe: new THREE.BoxGeometry(0.19, 0.12, 0.3),
  neck: new THREE.CylinderGeometry(0.07, 0.08, 0.1, 6),
}

const matCache = new Map()
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts)
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.05, ...opts }))
  return matCache.get(key)
}

export const SKINS = [0xe8c4a0, 0xd9ab84, 0xc08b62, 0x9a6b46, 0xf0d3b6]
export const HAIRS = [0x15100c, 0x2a1c12, 0x4a3324, 0x6b4a30, 0x8a8a8a, 0x1a1a1a]
export const SHIRTS = [0x2b3a55, 0x5a2a2e, 0x2f4a3a, 0x4a4a52, 0x7a6a4a, 0x1f2530, 0xa89a80, 0x6a2f4a, 0x3a5a7a, 0x8a4a2a]
export const PANTS = [0x1a1c22, 0x252a33, 0x2a241e, 0x3a3a44, 0x14161c]

/**
 * 程序化低多边形人形。返回可做行走动画的部件引用。
 */
export function makeHumanoid({ skin = SKINS[0], shirt = SHIRTS[0], pants = PANTS[0], hair = HAIRS[0], scale = 1, hat = false, bag = false } = {}) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  body.scale.setScalar(scale)
  root.add(body)

  const shirtMat = mat(shirt)
  const pantsMat = mat(pants)
  const skinMat = mat(skin)
  const hairMat = mat(hair, { roughness: 0.55 })
  const shoeMat = mat(0x101014, { roughness: 0.5 })

  // 躯干
  const torso = new THREE.Mesh(G.torso, shirtMat)
  torso.position.y = 1.22
  torso.castShadow = true
  body.add(torso)

  const hips = new THREE.Mesh(G.hips, pantsMat)
  hips.position.y = 0.86
  body.add(hips)

  // 脖子 + 头
  const neck = new THREE.Mesh(G.neck, skinMat)
  neck.position.y = 1.58
  body.add(neck)
  const head = new THREE.Mesh(G.head, skinMat)
  head.position.y = 1.75
  head.castShadow = true
  body.add(head)

  const hairMesh = new THREE.Mesh(G.hair, hairMat)
  hairMesh.position.y = 1.885
  body.add(hairMesh)
  if (hat) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.1, 10), mat(0x1a1a1e))
    cap.position.y = 1.92
    body.add(cap)
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.16), mat(0x1a1a1e))
    brim.position.set(0, 1.9, 0.17)
    body.add(brim)
  }
  // 眼睛（两点高光，让脸有朝向）
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 })
  for (const ex of [-0.06, 0.06]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.01), eyeMat)
    eye.position.set(ex, 1.77, 0.128)
    body.add(eye)
  }

  // 手臂（肩部为旋转支点）
  const arms = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.33, 1.5, 0)
    body.add(pivot)
    const arm = new THREE.Mesh(G.arm, shirtMat)
    arm.position.y = -0.28
    arm.castShadow = true
    pivot.add(arm)
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.13), skinMat)
    hand.position.y = -0.6
    pivot.add(hand)
    arms.push(pivot)
  }

  // 腿
  const legs = []
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.12, 0.86, 0)
    body.add(pivot)
    const leg = new THREE.Mesh(G.leg, pantsMat)
    leg.position.y = -0.36
    leg.castShadow = true
    pivot.add(leg)
    const shoe = new THREE.Mesh(G.shoe, shoeMat)
    shoe.position.set(0, -0.74, 0.04)
    pivot.add(shoe)
    legs.push(pivot)
  }

  if (bag) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.16), mat(0x2a2118))
    b.position.set(0.28, 1.05, -0.16)
    body.add(b)
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 0.04), mat(0x2a2118))
    strap.position.set(0.18, 1.4, -0.02)
    strap.rotation.z = 0.25
    body.add(strap)
  }

  const parts = { body, torso, head, hair: hairMesh, arms, legs, headY: 1.75 * scale }

  return {
    group: root,
    parts,
    setTint(color) {
      shirtMat.color.setHex(color)
    },
    /** 行走/待机姿态 */
    pose(phase, moveAmount, time = 0) {
      const s = clamp(moveAmount, 0, 1)
      const swing = Math.sin(phase) * 0.75 * s
      legs[0].rotation.x = swing
      legs[1].rotation.x = -swing
      arms[0].rotation.x = -swing * 0.85
      arms[1].rotation.x = swing * 0.85
      // 待机时轻微呼吸
      const breathe = Math.sin(time * 1.6) * 0.012
      body.position.y = Math.abs(Math.sin(phase)) * 0.045 * s + breathe
      torso.rotation.y = Math.sin(phase) * 0.06 * s
      head.rotation.y = Math.sin(time * 0.6) * 0.12 * (1 - s)
    },
    /** 坐下（简单折腿） */
    sit() {
      legs[0].rotation.x = -1.4
      legs[1].rotation.x = -1.4
      arms[0].rotation.x = -0.3
      arms[1].rotation.x = -0.3
      body.position.y = -0.32
    },
  }
}
