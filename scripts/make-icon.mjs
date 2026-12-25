// 用纯 Node 生成应用图标（金色"人"字印章）— 无外部依赖
// 输出 1024x1024 PNG，随后由 tauri icon 生成全套尺寸
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const S = 1024
const px = new Uint8Array(S * S * 4)

function put(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= S || y >= S) return
  const i = (y * S + x) * 4
  const na = a / 255
  // alpha 混合
  px[i] = Math.round(px[i] * (1 - na) + r * na)
  px[i + 1] = Math.round(px[i + 1] * (1 - na) + g * na)
  px[i + 2] = Math.round(px[i + 2] * (1 - na) + b * na)
  px[i + 3] = Math.max(px[i + 3], a)
}

// 背景：深蓝黑 + 轻微径向渐变
const cx = S / 2, cy = S / 2
for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - cx, y - cy) / (S * 0.75)
    const v = 12 + d * 10
    const i = (y * S + x) * 4
    px[i] = v * 0.9; px[i + 1] = v; px[i + 2] = v * 1.5; px[i + 3] = 255
  }
}

// 多边形填充（扫描线 + 超采样）
function fillPoly(pts, color, alpha = 255, aa = 3) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const minY = Math.floor(Math.min(...ys)), maxY = Math.ceil(Math.max(...ys))
  const minX = Math.floor(Math.min(...xs)), maxX = Math.ceil(Math.max(...xs))
  const inside = (x, y) => {
    let c = false
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
    }
    return c
  }
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      // 3x3 超采样
      let hit = 0
      for (let sy = 0; sy < aa; sy++) {
        for (let sx = 0; sx < aa; sx++) {
          if (inside(x + (sx + 0.5) / aa, y + (sy + 0.5) / aa)) hit++
        }
      }
      if (hit > 0) put(x, y, color[0], color[1], color[2], Math.round(alpha * (hit / (aa * aa))))
    }
  }
}

// 圆环（印章边框）
function ring(rOut, rIn, color, alpha = 255) {
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= rOut && d >= rIn) {
        const edge = Math.min(rOut - d, d - rIn)
        const a = Math.min(1, edge / 1.2) * alpha
        put(x, y, color[0], color[1], color[2], a)
      }
    }
  }
}

const GOLD = [244, 199, 106]
const GOLD_DIM = [176, 138, 62]
const RED = [224, 90, 79]

// 印章圆环
ring(S * 0.40, S * 0.375, GOLD, 235)
ring(S * 0.352, S * 0.345, GOLD_DIM, 160)

// "人"字：两笔 —— 撇（左下斜）与 捺（右下斜），带笔锋宽度变化
// 撇：从顶部 (0.5, 0.30) 向左下 (0.28, 0.68)
function stroke(p0, p1, w0, w1) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1]
  const len = Math.hypot(dx, dy)
  const nx = -dy / len, ny = dx / len
  const steps = 260
  const left = [], right = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // 轻微弧度
    const bx = p0[0] + dx * t + nx * 0.012 * Math.sin(Math.PI * t)
    const by = p0[1] + dy * t + ny * 0.012 * Math.sin(Math.PI * t)
    const w = (w0 + (w1 - w0) * t) / 2
    left.push([bx + nx * w, by + ny * w])
    right.push([bx - nx * w, by - ny * w])
  }
  fillPoly([...left, ...right.reverse()].map((p) => [p[0] * S, p[1] * S]), GOLD, 255, 2)
}

// 人字两笔（以图幅比例）
stroke([0.50, 0.26], [0.265, 0.70], 0.085, 0.035)   // 撇
stroke([0.50, 0.26], [0.745, 0.70], 0.085, 0.035)   // 捺
// 收笔的顿点
fillPoly([[0.235, 0.675], [0.30, 0.70], [0.265, 0.745]].map((p) => [p[0] * S, p[1] * S]), GOLD, 255, 2)
fillPoly([[0.70, 0.70], [0.765, 0.675], [0.735, 0.745]].map((p) => [p[0] * S, p[1] * S]), GOLD, 255, 2)

// 右下角小印章（红底白字意象：就画个红方块 + 内部留白）
const seal = S * 0.085
const sx = S * 0.80, sy = S * 0.80
for (let y = Math.floor(sy); y < sy + seal; y++) {
  for (let x = Math.floor(sx); x < sx + seal; x++) {
    const inX = x - sx, inY = y - sy
    const margin = seal * 0.12
    if (inX > margin && inX < seal - margin && inY > margin && inY < seal - margin) continue
    put(x, y, RED[0], RED[1], RED[2], 235)
  }
}

// ---- PNG 编码 ----
function crc32(buf) {
  let table = crc32.table
  if (!table) {
    table = crc32.table = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c
    }
  }
  let c = 0 ^ -1
  for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ table[(c ^ buf[i]) & 0xff]
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(S, 0)
ihdr.writeUInt32BE(S, 4)
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0

// 每行前加 filter byte 0
const raw = Buffer.alloc(S * (S * 4 + 1))
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0
  Buffer.from(px.buffer, y * S * 4, S * 4).copy(raw, y * (S * 4 + 1) + 1)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])

mkdirSync('/home/projects/people/src-tauri/icons', { recursive: true })
writeFileSync('/home/projects/people/src-tauri/icons/app-icon.png', png)
console.log('icon written', png.length, 'bytes')
