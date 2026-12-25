import * as THREE from 'three'

// 程序化生成窗户贴图：返回不同配色/密度的建筑立面贴图
const cache = new Map()

export function facadeTexture(kind = 0) {
  if (cache.has(kind)) return cache.get(kind)
  const W = 128, H = 128
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')

  const palettes = [
    { base: '#2b3040', lit: '#f6d896', win: '#3d465c' },
    { base: '#3a3330', lit: '#ffd9a0', win: '#4a423c' },
    { base: '#232a33', lit: '#bfe3ff', win: '#33404d' },
    { base: '#423a4a', lit: '#f3c7ff', win: '#4e465a' },
  ]
  const p = palettes[kind % palettes.length]
  g.fillStyle = p.base
  g.fillRect(0, 0, W, H)

  const cols = 6, rows = 6
  const cw = W / cols, ch = H / rows
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const lit = Math.random() < 0.34
      g.fillStyle = lit ? p.lit : p.win
      g.globalAlpha = lit ? 0.9 : 1
      g.fillRect(x * cw + cw * 0.18, y * ch + ch * 0.16, cw * 0.64, ch * 0.5)
    }
  }
  g.globalAlpha = 1
  // 楼层分隔线
  g.strokeStyle = 'rgba(0,0,0,0.35)'
  g.lineWidth = 1
  for (let y = 0; y <= rows; y++) {
    g.beginPath(); g.moveTo(0, y * ch); g.lineTo(W, y * ch); g.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  cache.set(kind, tex)
  return tex
}

export function asphaltTexture() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = S; c.height = S
  const g = c.getContext('2d')
  g.fillStyle = '#23262d'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2600; i++) {
    const v = 34 + Math.random() * 30
    g.fillStyle = `rgba(${v},${v},${v + 4},${0.25 + Math.random() * 0.5})`
    g.fillRect(Math.random() * S, Math.random() * S, 2, 2)
  }
  // 车道中线
  g.fillStyle = 'rgba(230,220,170,0.5)'
  for (let i = 0; i < 4; i++) g.fillRect(S / 2 - 2, i * (S / 4) + 6, 4, S / 8)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

export function glowTexture() {
  const S = 128
  const c = document.createElement('canvas')
  c.width = S; c.height = S
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,240,210,0.55)')
  grad.addColorStop(0.6, 'rgba(255,220,170,0.12)')
  grad.addColorStop(1, 'rgba(255,220,170,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function sidewalkTexture() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = S; c.height = S
  const g = c.getContext('2d')
  g.fillStyle = '#35383f'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 900; i++) {
    const v = 44 + Math.random() * 20
    g.fillStyle = `rgba(${v},${v},${v + 2},0.5)`
    g.fillRect(Math.random() * S, Math.random() * S, 3, 3)
  }
  g.strokeStyle = 'rgba(0,0,0,0.4)'
  g.lineWidth = 2
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo((i * S) / 4, 0); g.lineTo((i * S) / 4, S); g.stroke()
    g.beginPath(); g.moveTo(0, (i * S) / 4); g.lineTo(S, (i * S) / 4); g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}
