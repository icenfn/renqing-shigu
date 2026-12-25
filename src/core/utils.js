// 通用工具与确定性随机数（保证同一 seed 生成同一座城市）
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const TAU = Math.PI * 2

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeRng(seed) {
  const r = mulberry32(seed)
  const api = () => r()
  api.next = r
  api.range = (a, b) => a + r() * (b - a)
  api.int = (a, b) => Math.floor(a + r() * (b - a + 1))
  api.pick = (arr) => arr[Math.floor(r() * arr.length)]
  api.chance = (p) => r() < p
  return api
}

// 帧率无关的指数平滑
export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt))
}

export function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % TAU) - Math.PI
  if (d < -Math.PI) d += TAU
  return a + d * t
}

export const fmtMoney = (n) => '¥ ' + Math.round(n).toLocaleString('zh-CN')

export function fmtClock(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  const mm = Math.floor(m % 60)
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export const $ = (sel) => document.querySelector(sel)
