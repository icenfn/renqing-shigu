import * as THREE from 'three'
import { makeRng, TAU } from '../core/utils.js'
import { facadeTexture, asphaltTexture, sidewalkTexture, glowTexture } from '../render/textures.js'

/**
 * 程序化生成整座城市：街区、楼、道路、路灯、行道树、车辆、可交互地点。
 * 所有东西都由固定 seed 决定，保证每次进入的城市一致。
 */

const PITCH = 78          // 街区间距（含道路）
const BLOCK = 64          // 街区尺寸
const ROAD_W = 14         // 道路宽度
const N = 8               // 8x8 街区

export const CITY = { PITCH, BLOCK, ROAD_W, N }

const blockCenter = (i, j) => ({
  x: (i - (N - 1) / 2) * PITCH,
  z: (j - (N - 1) / 2) * PITCH,
})

// 可交互地点（世界坐标由街区推算）
export const POI_DEFS = [
  { id: 'office', name: '国贸大厦', kind: 'office', i: 4, j: 4, desc: '玻璃幕墙的写字楼，王姐的公司在 23 层。' },
  { id: 'hotpot', name: '老灶火锅', kind: 'restaurant', i: 3, j: 5, desc: '老赵的地盘，包间永远留着。' },
  { id: 'cafe', name: '半日咖啡', kind: 'cafe', i: 5, j: 3, desc: '相亲角指定地点，安静得能听见心跳。' },
  { id: 'store', name: '邻里便利', kind: 'store', i: 2, j: 4, desc: '买礼物、买烟、买一瓶撑场面的酒。' },
  { id: 'ktv', name: '星光KTV', kind: 'ktv', i: 5, j: 6, desc: '局的下半场，面子和酒量都在这里。' },
  { id: 'park', name: '江边公园', kind: 'park', i: 1, j: 1, desc: '不用说话也不会尴尬的地方。' },
  { id: 'campus', name: '青石大学', kind: 'campus', i: 6, j: 1, desc: '老同学的旧梦，和新来的实习生。' },
  { id: 'night', name: '长乐夜市', kind: 'night', i: 1, j: 6, desc: '人情味最浓，也最容易被人情绑住。' },
  { id: 'tea', name: '听雨茶楼', kind: 'tea', i: 2, j: 2, desc: '李主任谈事的地方，茶叶比话贵。' },
  { id: 'hotel', name: '云栖酒店', kind: 'hotel', i: 6, j: 5, desc: '接待外地领导的标准答案。' },
]

export function buildCity(scene, seed = 20261223) {
  const rng = makeRng(seed)
  const root = new THREE.Group()
  root.name = 'city'
  scene.add(root)

  const colliders = []       // {x,z,hw,hd} AABB
  const buildings = []       // 给小地图用
  const pois = []
  const walkLoops = []
  const walkSpots = []
  const grid = new Map()     // 碰撞空间索引
  const CELL = 20

  const addCollider = (c) => {
    colliders.push(c)
    const x0 = Math.floor((c.x - c.hw) / CELL), x1 = Math.floor((c.x + c.hw) / CELL)
    const z0 = Math.floor((c.z - c.hd) / CELL), z1 = Math.floor((c.z + c.hd) / CELL)
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = x + ',' + z
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(c)
    }
  }

  // ---------- 地面 & 道路 ----------
  const asphalt = asphaltTexture()
  asphalt.repeat.set(N * 4, N * 4)
  const roadMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92, metalness: 0.05, color: 0xffffff })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.06
  root.add(ground)

  const roads = new THREE.Mesh(new THREE.PlaneGeometry(N * PITCH + ROAD_W, N * PITCH + ROAD_W), roadMat)
  roads.rotation.x = -Math.PI / 2
  root.add(roads)

  // 斑马线 / 路口标线
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xd8d2b4, transparent: true, opacity: 0.5 })
  const lineGeo = new THREE.PlaneGeometry(1, 1)
  const lines = new THREE.InstancedMesh(lineGeo, lineMat, (N + 1) * (N + 1) * 8)
  let li = 0
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  const one = new THREE.Vector3(1, 1, 1)
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const x = (i - N / 2) * PITCH
      const z = (j - N / 2) * PITCH
      // 四个方向的人行横道
      for (let s = 0; s < 4; s++) {
        const dir = s * (Math.PI / 2)
        for (let k = 0; k < 2; k++) {
          if (li >= lines.count) break
          const off = (k - 0.5) * 1.2
          const px = x + Math.cos(dir) * (ROAD_W / 2 + 1.6) + Math.cos(dir + Math.PI / 2) * off
          const pz = z + Math.sin(dir) * (ROAD_W / 2 + 1.6) + Math.sin(dir + Math.PI / 2) * off
          const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), dir))
          m4.compose(new THREE.Vector3(px, 0.012, pz), q2, new THREE.Vector3(0.45, 2.6, 1))
          lines.setMatrixAt(li++, m4)
        }
      }
    }
  }
  lines.count = li
  lines.instanceMatrix.needsUpdate = true
  root.add(lines)

  // ---------- 街区 ----------
  const sidewalkTex = sidewalkTexture()
  sidewalkTex.repeat.set(6, 6)
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95, color: 0xffffff })
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 1 })

  const buildingMats = [0, 1, 2, 3].map((k) => {
    const t = facadeTexture(k).clone()
    t.needsUpdate = true
    t.repeat.set(2.4, 3.2)
    return new THREE.MeshStandardMaterial({
      map: t,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.18,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: t,
      emissiveIntensity: 0.9,
    })
  })
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.9 })

  // 屋顶杂物用实例化，减少 draw call
  const acGeo = new THREE.BoxGeometry(1.6, 1, 1.4)
  const acMat = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.8 })
  const acInstances = []
  const antennaGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 5)
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0x555a63 })
  const antennaInstances = []
  // 行道树 / 路灯也走实例化
  const treeTrunkInstances = []
  const treeCrownInstances = []
  const lampPoleInstances = []
  const lampBulbInstances = []
  const colliderQueue = []

  const districtFor = (i, j) => {
    const cx = i - (N - 1) / 2, cz = j - (N - 1) / 2
    if (cz < -1.5) return i > 3 ? 'campus' : 'river'
    if (cx > 1.5 && cz > 1) return 'newtown'
    if (cz > 2.5) return 'oldtown'
    return 'cbd'
  }
  const districtNames = { cbd: '国贸', river: '滨江', campus: '大学城', newtown: '新区', oldtown: '老城' }

  const poiByBlock = new Map()
  for (const p of POI_DEFS) poiByBlock.set(p.i + ',' + p.j, p)

  const isParkBlock = (i, j) => {
    const c = blockCenter(i, j)
    return (i === 1 && j === 1) || (i === 6 && j === 1) || (i === 1 && j === 6)
  }

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const { x, z } = blockCenter(i, j)
      const dist = Math.hypot(x, z)
      const distName = districtFor(i, j)

      const walkLoop = [
        { x: x - BLOCK / 2 + 4, z: z - BLOCK / 2 + 4 },
        { x: x + BLOCK / 2 - 4, z: z - BLOCK / 2 + 4 },
        { x: x + BLOCK / 2 - 4, z: z + BLOCK / 2 - 4 },
        { x: x - BLOCK / 2 + 4, z: z + BLOCK / 2 - 4 },
      ]
      walkLoops.push({ points: walkLoop, center: { x, z } })

      const poi = poiByBlock.get(i + ',' + j)

      if (isParkBlock(i, j) || (poi && poi.kind === 'park')) {
        // 公园：草坪 + 树 + 长椅
        const grass = new THREE.Mesh(new THREE.BoxGeometry(BLOCK - 10, 0.1, BLOCK - 10), new THREE.MeshStandardMaterial({ color: 0x1d3324, roughness: 1 }))
        grass.position.set(x, 0.29, z)
        root.add(grass)
        if (poi) {
          const water = new THREE.Mesh(new THREE.CircleGeometry(12, 32), new THREE.MeshStandardMaterial({ color: 0x0f2430, roughness: 0.15, metalness: 0.6 }))
          water.rotation.x = -Math.PI / 2
          water.position.set(x + 8, 0.32, z - 6)
          root.add(water)
        }
        for (let t = 0; t < 16; t++) {
          const tx = x + rng.range(-24, 24), tz = z + rng.range(-24, 24)
          if (poi && Math.hypot(tx - (x + 8), tz - (z - 6)) < 14) continue
          addTree(tx, tz, rng.range(0.85, 1.4))
        }
      } else {
        // 建筑群：把街区切成 1~4 个地块
        const split = rng.chance(0.45) ? 1 : rng.chance(0.5) ? 2 : 4
        const inner = BLOCK - 10
        const lots = []
        if (split === 1) lots.push({ x, z, w: inner, d: inner })
        else if (split === 2) {
          const vertical = rng.chance(0.5)
          const half = inner / 2 - 1.5
          if (vertical) {
            lots.push({ x: x - half / 2 - 1.5, z, w: half, d: inner })
            lots.push({ x: x + half / 2 + 1.5, z, w: half, d: inner })
          } else {
            lots.push({ x, z: z - half / 2 - 1.5, w: inner, d: half })
            lots.push({ x, z: z + half / 2 + 1.5, w: inner, d: half })
          }
        } else {
          const half = inner / 2 - 1.5
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            lots.push({ x: x + sx * (half / 2 + 1.5), z: z + sz * (half / 2 + 1.5), w: half, d: half })
          }
        }

        for (const lot of lots) {
          // 建筑高度按区域变化
          let hBase
          switch (distName) {
            case 'cbd': hBase = rng.range(26, 72) * (1 - Math.min(dist, 300) / 900); break
            case 'newtown': hBase = rng.range(18, 44); break
            case 'campus': hBase = rng.range(10, 26); break
            case 'river': hBase = rng.range(8, 20); break
            default: hBase = rng.range(6, 18)
          }
          const h = Math.max(6, hBase)
          const w = Math.min(lot.w, rng.range(lot.w * 0.62, lot.w))
          const d = Math.min(lot.d, rng.range(lot.d * 0.62, lot.d))
          const bx = lot.x + rng.range(-1.5, 1.5)
          const bz = lot.z + rng.range(-1.5, 1.5)

          const mat = buildingMats[rng.int(0, buildingMats.length - 1)]
          const geo = new THREE.BoxGeometry(w, h, d)
          const b = new THREE.Mesh(geo, [mat, mat, roofMat, roofMat, mat, mat])
          b.position.set(bx, h / 2 + 0.28, bz)
          b.castShadow = true
          b.receiveShadow = true
          root.add(b)

          // 楼顶女儿墙
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4), roofMat)
          parapet.position.set(bx, h + 0.5, bz)
          root.add(parapet)

          for (let k = 0; k < Math.min(4, Math.floor(w * d / 90)); k++) {
            acInstances.push({ x: bx + rng.range(-w / 3, w / 3), y: h + 0.85, z: bz + rng.range(-d / 3, d / 3), s: rng.range(0.7, 1.4) })
          }
          if (h > 34 && rng.chance(0.6)) {
            antennaInstances.push({ x: bx, y: h + rng.range(4, 9), z: bz, h: rng.range(6, 14) })
          }

          addCollider({ x: bx, z: bz, hw: w / 2 + 0.2, hd: d / 2 + 0.2 })
          buildings.push({ x: bx, z: bz, w, d, h })
        }
      }

      // 行道树 & 路灯（沿街区边缘）
      for (let k = 0; k < 4; k++) {
        const side = k
        const edge = BLOCK / 2 - 1.6
        for (let t = -2; t <= 2; t++) {
          if (rng.chance(0.42)) continue
          const off = t * 12
          let px = x, pz = z
          if (side === 0) { px = x + off; pz = z - edge }
          else if (side === 1) { px = x + off; pz = z + edge }
          else if (side === 2) { px = x - edge; pz = z + off }
          else { px = x + edge; pz = z + off }
          if (rng.chance(0.55)) addTree(px, pz, rng.range(0.8, 1.15))
          else addLamp(px, pz)
        }
      }
      walkSpots.push([x, z])
    }
  }

  // ---------- 实例化落地：人行道 / 路缘 / 树 / 灯 ----------
  const walkGeo = new THREE.BoxGeometry(BLOCK, 0.28, BLOCK)
  const walkMesh = new THREE.InstancedMesh(walkGeo, sidewalkMat, walkSpots.length)
  const curbGeo = new THREE.BoxGeometry(BLOCK + 0.6, 0.34, BLOCK + 0.6)
  const curbMesh = new THREE.InstancedMesh(curbGeo, curbMat, walkSpots.length)
  walkSpots.forEach(([x, z], k) => {
    m4.compose(new THREE.Vector3(x, 0.14, z), new THREE.Quaternion(), one)
    walkMesh.setMatrixAt(k, m4)
    m4.compose(new THREE.Vector3(x, 0.1, z), new THREE.Quaternion(), one)
    curbMesh.setMatrixAt(k, m4)
  })
  walkMesh.receiveShadow = true
  walkMesh.instanceMatrix.needsUpdate = true
  curbMesh.instanceMatrix.needsUpdate = true
  root.add(walkMesh, curbMesh)

  const trunkMesh = new THREE.InstancedMesh(treeTrunkGeo, treeTrunkMat, Math.max(1, treeTrunkInstances.length))
  treeTrunkInstances.forEach((t, k) => {
    m4.compose(new THREE.Vector3(t.x, 0.3 + 1.6 * t.s, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s))
    trunkMesh.setMatrixAt(k, m4)
  })
  trunkMesh.count = treeTrunkInstances.length
  trunkMesh.castShadow = true
  trunkMesh.instanceMatrix.needsUpdate = true
  root.add(trunkMesh)

  const crownMesh = new THREE.InstancedMesh(treeCrownGeo, treeCrownMat, Math.max(1, treeCrownInstances.length))
  const eq = new THREE.Quaternion()
  treeCrownInstances.forEach((t, k) => {
    eq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot)
    m4.compose(new THREE.Vector3(t.x, 0.3 + 3.6 * t.s, t.z), eq, new THREE.Vector3(t.cs, t.cs, t.cs))
    crownMesh.setMatrixAt(k, m4)
  })
  crownMesh.count = treeCrownInstances.length
  crownMesh.castShadow = true
  crownMesh.instanceMatrix.needsUpdate = true
  root.add(crownMesh)

  const poleMesh = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, Math.max(1, lampPoleInstances.length))
  lampPoleInstances.forEach((t, k) => {
    m4.compose(new THREE.Vector3(t.x, 2.2, t.z), new THREE.Quaternion(), one)
    poleMesh.setMatrixAt(k, m4)
  })
  poleMesh.count = lampPoleInstances.length
  poleMesh.instanceMatrix.needsUpdate = true
  root.add(poleMesh)

  const bulbMesh = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, Math.max(1, lampBulbInstances.length))
  lampBulbInstances.forEach((t, k) => {
    m4.compose(new THREE.Vector3(t.x, 4.4, t.z), new THREE.Quaternion(), one)
    bulbMesh.setMatrixAt(k, m4)
  })
  bulbMesh.count = lampBulbInstances.length
  bulbMesh.instanceMatrix.needsUpdate = true
  root.add(bulbMesh)

  // 路灯光晕（一个 Points 搞定所有灯）
  if (lampBulbInstances.length) {
    const gpos = new Float32Array(lampBulbInstances.length * 3)
    lampBulbInstances.forEach((t, k) => {
      gpos[k * 3] = t.x
      gpos[k * 3 + 1] = 4.4
      gpos[k * 3 + 2] = t.z
    })
    const ggeo = new THREE.BufferGeometry()
    ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3))
    const gmat = new THREE.PointsMaterial({
      map: glowTexture(), color: 0xffd9a0, size: 5.5, transparent: true,
      opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false,
    })
    root.add(new THREE.Points(ggeo, gmat))
  }

  // 屋顶杂物实例化落地
  const acMesh = new THREE.InstancedMesh(acGeo, acMat, Math.max(1, acInstances.length))
  acInstances.forEach((a, k) => {
    m4.compose(new THREE.Vector3(a.x, a.y, a.z), new THREE.Quaternion(), new THREE.Vector3(a.s, a.s * 0.8, a.s))
    acMesh.setMatrixAt(k, m4)
  })
  acMesh.count = acInstances.length
  acMesh.instanceMatrix.needsUpdate = true
  root.add(acMesh)

  const antMesh = new THREE.InstancedMesh(antennaGeo, antennaMat, Math.max(1, antennaInstances.length))
  antennaInstances.forEach((a, k) => {
    m4.compose(new THREE.Vector3(a.x, a.y, a.z), new THREE.Quaternion(), new THREE.Vector3(1, a.h, 1))
    antMesh.setMatrixAt(k, m4)
  })
  antMesh.count = antennaInstances.length
  antMesh.instanceMatrix.needsUpdate = true
  root.add(antMesh)

  // ---------- 地点（招牌 + 门口） ----------
  for (const def of POI_DEFS) {
    const { x, z } = blockCenter(def.i, def.j)
    const dirX = x >= 0 ? 1 : -1
    const dirZ = z >= 0 ? 1 : -1
    const poi = {
      ...def,
      x,
      z,
      dirX,
      dirZ,
      // 门口在人行道内侧，靠街角
      doorX: x + dirX * (BLOCK / 2 - 4),
      doorZ: z + dirZ * (BLOCK / 2 - 4),
      district: districtNames[districtFor(def.i, def.j)],
    }
    pois.push(poi)
    addSignboard(poi, root, rng)
  }

  // ---------- 车辆 ----------
  const cars = createTraffic(root, rng)

  // ---------- 天空 ----------
  scene.fog = new THREE.FogExp2(0x0b0e16, 0.0062)

  const city = {
    root, colliders, buildings, pois, walkLoops, cars, rng,
    districtNames,
    districtAt(x, z) {
      const i = Math.round(x / PITCH + (N - 1) / 2)
      const j = Math.round(z / PITCH + (N - 1) / 2)
      return districtNames[districtFor(Math.max(0, Math.min(N - 1, i)), Math.max(0, Math.min(N - 1, j)))]
    },
    /** 圆形碰撞体与城市建筑的推挤 */
    resolve(pos, radius) {
      const x0 = Math.floor((pos.x - radius - 2) / CELL), x1 = Math.floor((pos.x + radius + 2) / CELL)
      const z0 = Math.floor((pos.z - radius - 2) / CELL), z1 = Math.floor((pos.z + radius + 2) / CELL)
      const seen = new Set()
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const list = grid.get(cx + ',' + cz)
          if (!list) continue
          for (const c of list) {
            if (seen.has(c)) continue
            seen.add(c)
            const nx = Math.max(c.x - c.hw, Math.min(pos.x, c.x + c.hw))
            const nz = Math.max(c.z - c.hd, Math.min(pos.z, c.z + c.hd))
            let dx = pos.x - nx, dz = pos.z - nz
            let d = Math.hypot(dx, dz)
            if (d < radius) {
              if (d < 1e-4) {
                // 在盒子里，沿最短轴推出
                const ox = c.hw + radius - Math.abs(pos.x - c.x)
                const oz = c.hd + radius - Math.abs(pos.z - c.z)
                if (ox < oz) pos.x += Math.sign(pos.x - c.x || 1) * ox
                else pos.z += Math.sign(pos.z - c.z || 1) * oz
              } else {
                const push = (radius - d) / d
                pos.x += dx * push
                pos.z += dz * push
              }
            }
          }
        }
      }
      const lim = N * PITCH / 2 - 6
      pos.x = Math.max(-lim, Math.min(lim, pos.x))
      pos.z = Math.max(-lim, Math.min(lim, pos.z))
      return pos
    },
    /** 相机视线是否被楼挡住 */
    blocked(x1, z1, x2, z2) {
      const steps = 10
      for (let s = 1; s < steps; s++) {
        const t = s / steps
        const x = x1 + (x2 - x1) * t
        const z = z1 + (z2 - z1) * t
        const list = grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL))
        if (!list) continue
        for (const c of list) {
          if (Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd) return true
        }
      }
      return false
    },
    nearestPoi(x, z, maxDist = 40) {
      let best = null, bd = maxDist
      for (const p of pois) {
        const d = Math.hypot(p.doorX - x, p.doorZ - z)
        if (d < bd) { bd = d; best = p }
      }
      return best
    },
  }

  return city

  // ---------------- 内部辅助 ----------------
  function addTree(x, z, s) {
    treeTrunkInstances.push({ x, z, s })
    treeCrownInstances.push({ x, z, s, rot: rng.range(0, TAU), cs: s * rng.range(0.9, 1.15) })
    addCollider({ x, z, hw: 0.5, hd: 0.5 })
  }

  function addLamp(x, z) {
    lampPoleInstances.push({ x, z })
    lampBulbInstances.push({ x, z })
    addCollider({ x, z, hw: 0.35, hd: 0.35 })
  }
}

// 共享几何体 / 材质
const treeTrunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 3.2, 6)
const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 1 })
const treeCrownGeo = new THREE.IcosahedronGeometry(1.9, 1)
const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x2f5a3e, roughness: 1, flatShading: true })
const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6)
const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.7, metalness: 0.4 })
const lampBulbGeo = new THREE.SphereGeometry(0.26, 8, 6)
const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0 })

function addSignboard(poi, root, rng) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 128
  const g = c.getContext('2d')
  const colors = {
    office: ['#10202c', '#7fd4ff'], restaurant: ['#2a0f0c', '#ffb05c'], cafe: ['#1d1712', '#f0d3a0'],
    store: ['#10261a', '#8ff0b8'], ktv: ['#200f2a', '#ff8fd8'], park: ['#102018', '#9ff0c0'],
    campus: ['#1a1a26', '#cfd6ff'], night: ['#2a1a08', '#ffd06a'], tea: ['#1a2418', '#bfe0a0'], hotel: ['#1a1622', '#ffd9a0'],
  }[poi.kind] || ['#151515', '#ffffff']
  g.fillStyle = colors[0]
  g.fillRect(0, 0, 512, 128)
  g.strokeStyle = colors[1]
  g.globalAlpha = 0.5
  g.lineWidth = 4
  g.strokeRect(6, 6, 500, 116)
  g.globalAlpha = 1
  g.fillStyle = colors[1]
  g.font = 'bold 62px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = colors[1]
  g.shadowBlur = 18
  g.fillText(poi.name, 256, 68)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false })
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), mat)
  // 立在街区靠马路的一角，像一块灯箱招牌
  const { x, z, dirX, dirZ } = poi
  const sx = x + dirX * (BLOCK / 2 - 1.5)
  const sz = z + dirZ * (BLOCK / 2 - 1.5)
  sign.position.set(sx, 5.3, sz)
  sign.rotation.y = Math.atan2(dirX, dirZ)
  root.add(sign)
  // 招牌灯箱边框
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.4, 2.6, 0.25), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.6, metalness: 0.3 }))
  frame.position.copy(sign.position)
  frame.position.y -= 0.05
  frame.rotation.copy(sign.rotation)
  frame.translateZ(-0.16)
  root.add(frame)
  // 两根支腿
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4, 0.16), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.7, metalness: 0.4 }))
    leg.position.copy(sign.position)
    leg.position.y = 2.2
    leg.translateX(s * 3.8)
    root.add(leg)
  }

  // 门口地面光斑
  const glow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ color: colors[1], transparent: true, opacity: 0.09 }))
  glow.rotation.x = -Math.PI / 2
  glow.position.set(poi.doorX, 0.3, poi.doorZ)
  root.add(glow)
}

function createTraffic(root, rng) {
  const cars = []
  const bodyColors = [0x8a1f2a, 0x1f3b6a, 0x2a2a30, 0xd8d8d0, 0x3a5f3a, 0x6a5a2a, 0x555, 0xa0a8b0]
  const bodyGeo = new THREE.BoxGeometry(2.1, 0.75, 4.4)
  const cabinGeo = new THREE.BoxGeometry(1.85, 0.62, 2.2)
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10)
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.9 })
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a1420, roughness: 0.12, metalness: 0.9 })
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff2cc })
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 })

  const lane = (k) => k * (CITY.PITCH / 2) // 道路中心线（街区中心之间的道路）

  for (let n = 0; n < 26; n++) {
    const g = new THREE.Group()
    const col = rng.pick(bodyColors)
    const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.5 })
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    body.position.y = 0.75
    body.castShadow = true
    g.add(body)
    const cabin = new THREE.Mesh(cabinGeo, glassMat)
    cabin.position.set(0, 1.38, -0.25)
    g.add(cabin)
    for (const [wx, wz] of [[-1, 1.4], [1, 1.4], [-1, -1.4], [1, -1.4]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat)
      w.rotation.z = Math.PI / 2
      w.position.set(wx * 1.02, 0.38, wz)
      g.add(w)
    }
    for (const hx of [-0.7, 0.7]) {
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), headMat)
      hl.position.set(hx, 0.78, 2.21)
      g.add(hl)
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.18), tailMat)
      tl.position.set(hx, 0.78, -2.21)
      tl.rotation.y = Math.PI
      g.add(tl)
    }
    root.add(g)

    const axis = rng.chance(0.5) ? 'x' : 'z'
    const dir = rng.chance(0.5) ? 1 : -1
    const laneIdx = rng.int(-CITY.N / 2, CITY.N / 2 - 1)
    const offset = (dir > 0 ? 1 : -1) * 2.2
    const pos = rng.range(-260, 260)
    const speed = rng.range(9, 17)
    cars.push({ group: g, axis, dir, offset, lane: laneIdx, pos, speed, baseSpeed: speed })
  }

  return {
    list: cars,
    update(dt) {
      for (const c of cars) {
        c.pos += c.speed * c.dir * dt
        if (c.pos > 280) c.pos = -280
        if (c.pos < -280) c.pos = 280
        const along = c.pos
        const across = lane(c.lane) + c.offset
        if (c.axis === 'x') {
          c.group.position.set(along, 0, across)
          c.group.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2
        } else {
          c.group.position.set(across, 0, along)
          c.group.rotation.y = c.dir > 0 ? 0 : Math.PI
        }
      }
    },
  }
}
