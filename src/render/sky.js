/**
 * 程序化天空：黄昏渐变 + 星星 + 一轮低月。
 */
import * as THREE from 'three'

export function buildSky(scene) {
  const geo = new THREE.SphereGeometry(900, 24, 16)
  const c = document.createElement('canvas')
  c.width = 64; c.height = 256
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0.0, '#0a0e1c')
  grad.addColorStop(0.42, '#101a30')
  grad.addColorStop(0.62, '#2c2a45')
  grad.addColorStop(0.74, '#7a4038')
  grad.addColorStop(0.82, '#c97b4a')
  grad.addColorStop(0.88, '#e8a05c')
  grad.addColorStop(1.0, '#3a2c30')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 256)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace

  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
  const sky = new THREE.Mesh(geo, mat)
  scene.add(sky)
  return sky
}

export function buildStars(scene) {
  const N = 900
  const pos = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 0.85)
    const r = 850
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    pos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.9 + 30
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const mat = new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false })
  return new THREE.Points(geo, mat)
}
