import * as THREE from 'three'
import { makeHumanoid, SKINS, HAIRS, SHIRTS, PANTS } from '../world/characters.js'
import { clamp, damp, angleLerp, makeRng, TAU } from '../core/utils.js'
import { POI_DEFS } from '../world/city.js'

const rng = makeRng(99123)

// 角色原型：决定语气偏好、台词风格、初始关系
export const ARCHETYPES = {
  boss:    { name: '领导型', prefer: 'shi', dislike: 'hua', desc: '看重结果与面子，讨厌空话。' },
  elder:   { name: '长辈型', prefer: 'ke', dislike: 'ying', desc: '讲规矩，吃软不吃硬。' },
  peer:    { name: '同辈型', prefer: 'shi', dislike: 'hua', desc: '图个实在，别太客气。' },
  social:  { name: '社会型', prefer: 'ying', dislike: 'ke', desc: '认兄弟、认气势，不认道理。' },
  client:  { name: '客户型', prefer: 'hua', dislike: 'ying', desc: '喜欢被捧着，但要捧得自然。' },
  junior:  { name: '后辈型', prefer: 'shi', dislike: 'ying', desc: '怕被否定，需要被看见。' },
  date:    { name: '相亲型', prefer: 'ke', dislike: 'hua', desc: '要真诚，最烦油嘴滑舌。' },
  vendor:  { name: '市井型', prefer: 'shi', dislike: 'hua', desc: '人情味浓，讨厌装。' },
  guard:   { name: '门卫型', prefer: 'ke', dislike: 'ying', desc: '手里有点小权力，吃客气这一套。' },
  artist:  { name: '文艺型', prefer: 'hua', dislike: 'shi', desc: '喜欢有趣的话，讨厌算计。' },
}

// 主要 NPC：分布在城市各处
export const NPC_DEFS = [
  {
    id: 'wangjie', name: '王姐', role: '部门主管', arch: 'boss', poi: 'office', rel: 6,
    desc: '你的直属领导，四十五岁，雷厉风行。她记得每一个人的生日，也记得每一次迟到。',
    trait: ['要面子', '重结果', '护短'],
    outfit: { shirt: 0x2f3a4e, pants: 0x1a1d24, hair: 0x201811, skin: 1, bag: true },
  },
  {
    id: 'laozhao', name: '老赵', role: '火锅店老板', arch: 'social', poi: 'hotpot', rel: 22,
    desc: '开了二十年火锅店，半个城市的人都叫他赵哥。他敬酒时从不看杯子，看你的眼睛。',
    trait: ['讲义气', '好面子', '记仇'],
    outfit: { shirt: 0x5a1f1a, pants: 0x1a1a1e, hair: 0x2a1c12, skin: 2 },
  },
  {
    id: 'lidr', name: '李主任', role: '审批科主任', arch: 'elder', poi: 'tea', rel: 4,
    desc: '五十出头，说话慢，喝茶快。你的事在他那儿，永远"在研究"。',
    trait: ['讲规矩', '谨慎', '爱喝茶'],
    outfit: { shirt: 0x33352e, pants: 0x24261f, hair: 0x3a3028, skin: 1, bag: true },
  },
  {
    id: 'xiaochen', name: '小陈', role: '实习生', arch: 'junior', poi: 'office', rel: 12,
    desc: '刚毕业，眼里还有光。加班到十点还会说"没事我能行"。',
    trait: ['努力', '敏感', '想被认可'],
    outfit: { shirt: 0x6a7a8a, pants: 0x2a2e36, hair: 0x15100c, skin: 0 },
  },
  {
    id: 'linxiaojie', name: '林小姐', role: '相亲对象', arch: 'date', poi: 'cafe', rel: 0,
    desc: '二十九岁，做建筑设计。微信头像是一只橘猫，简介写着"不约"。',
    trait: ['直接', '独立', '讨厌油腻'],
    outfit: { shirt: 0x8a3a4a, pants: 0x1c1a1e, hair: 0x1a120c, skin: 0 },
  },
  {
    id: 'qiangge', name: '强哥', role: 'KTV 老板', arch: 'social', poi: 'ktv', rel: 8,
    desc: '脖子上一条金链子，说话声比音响大。他不管你对不对，只管你给不给面子。',
    trait: ['暴脾气', '护兄弟', '爱面子'],
    outfit: { shirt: 0x1a1a1e, pants: 0x101014, hair: 0x101010, skin: 2 },
  },
  {
    id: 'zhangayi', name: '张阿姨', role: '夜市摊主', arch: 'vendor', poi: 'night', rel: 18,
    desc: '在夜市卖了十五年烤串，认得所有常客的口味，也知道所有人的秘密。',
    trait: ['热心', '嘴快', '心软'],
    outfit: { shirt: 0x7a5a3a, pants: 0x2a241e, hair: 0x6a6a6a, skin: 2, hat: true },
  },
  {
    id: 'zhouzong', name: '周总', role: '投资人', arch: 'client', poi: 'hotel', rel: 2,
    desc: '四十来岁，说话总带三个英文单词。他投过七个项目，黄了六个。',
    trait: ['爱听好话', '精明', '没耐心'],
    outfit: { shirt: 0x22262e, pants: 0x1a1c22, hair: 0x101010, skin: 1 },
  },
  {
    id: 'amay', name: '阿May', role: '主播', arch: 'artist', poi: 'cafe', rel: 5,
    desc: '粉丝三十万，情绪比直播间的灯还亮。她说自己"社恐"，但话没停过。',
    trait: ['情绪化', '要关注', '善良'],
    outfit: { shirt: 0x9a5a8a, pants: 0x2a2430, hair: 0x8a4a2a, skin: 0 },
  },
  {
    id: 'liulao', name: '老刘', role: '小区保安', arch: 'guard', poi: 'store', rel: 14,
    desc: '在这个小区看了十年门。谁家几口人、几点回来，他都门儿清。',
    trait: ['讲人情', '爱聊天', '吃软'],
    outfit: { shirt: 0x1f2a3a, pants: 0x16181e, hair: 0x2a2a2a, skin: 2, hat: true },
  },
  {
    id: 'dapeng', name: '大鹏', role: '大学同学', arch: 'peer', poi: 'campus', rel: 26,
    desc: '睡你上铺的兄弟，现在做工程。一见面先拍你肩膀，再问你借钱。',
    trait: ['自来熟', '仗义', '嘴没把门'],
    outfit: { shirt: 0x3a4a5a, pants: 0x24282e, hair: 0x15100c, skin: 1 },
  },
  {
    id: 'mayi', name: '马哥', role: '外卖骑手', arch: 'vendor', poi: 'night', rel: 3,
    desc: '一天跑一百二十单，电梯里比谁都急。但他会记得给你带一根烟。',
    trait: ['急性子', '实在', '讲义气'],
    outfit: { shirt: 0x2a5a8a, pants: 0x1a1c22, hair: 0x101010, skin: 2 },
  },
  {
    id: 'xiaozhou', name: '小周', role: '王姐的助理', arch: 'junior', poi: 'office', rel: 8,
    desc: '王姐的传声筒。她知道所有会议的真正时间，也知道谁要倒霉了。',
    trait: ['谨慎', '消息灵通', '怕担责'],
    outfit: { shirt: 0x4a4a52, pants: 0x20232a, hair: 0x2a1c12, skin: 0, bag: true },
  },
  {
    id: 'ayi', name: '跳舞的阿姨', role: '广场舞队长', arch: 'elder', poi: 'park', rel: 10,
    desc: '公园音响的实际控制人。她一句话，整个广场的音量都得让路。',
    trait: ['热心', '要尊重', '爱管闲事'],
    outfit: { shirt: 0x8a2a3a, pants: 0x2a2428, hair: 0x555555, skin: 1 },
  },
  {
    id: 'xiaoyu', name: '小雨', role: '卖花姑娘', arch: 'junior', poi: 'night', rel: 2,
    desc: '夜市角落里卖花的大学生，一束二十。她说这是社会实践。',
    trait: ['害羞', '倔强', '认真'],
    outfit: { shirt: 0x5a7a6a, pants: 0x2a2a30, hair: 0x1a120c, skin: 0 },
  },
]

// 路人（可简单交谈，增加城市密度）
const AMBIENT_NAMES = ['穿西装的', '打电话的', '遛狗的', '等公交的', '拍照的', '加班回来的', '送快递的', '散步的老人']
const AMBIENT_ROLES = ['上班族', '路人', '居民', '游客', '打工人', '快递员', '退休职工', '学生']
const AMBIENT_ARCH = ['peer', 'vendor', 'guard', 'junior', 'elder', 'artist']

export class NPC {
  constructor(def, city, scene, opts = {}) {
    this.def = def
    this.id = def.id
    this.name = def.name
    this.role = def.role
    this.arch = def.arch
    this.desc = def.desc || ''
    this.trait = def.trait || []
    this.relationship = def.rel ?? 0
    this.memory = []       // 最近几次互动
    this.talkCount = 0
    this.cooldown = 0
    this.city = city
    this.isAmbient = !!opts.ambient

    const o = def.outfit || {}
    this.model = makeHumanoid({
      shirt: o.shirt ?? SHIRTS[Math.floor(rng() * SHIRTS.length)],
      pants: o.pants ?? PANTS[Math.floor(rng() * PANTS.length)],
      hair: o.hair ?? HAIRS[Math.floor(rng() * HAIRS.length)],
      skin: SKINS[o.skin ?? Math.floor(rng() * SKINS.length)],
      scale: 0.94 + rng() * 0.12,
      bag: o.bag,
      hat: o.hat,
    })
    this.model.group.traverse((m) => { if (m.isMesh) m.castShadow = true })
    scene.add(this.model.group)

    // 位置：POI 门口附近 / 随机人行道
    const poi = city.pois.find((p) => p.id === def.poi)
    if (poi) {
      const a = rng() * TAU
      this.home = new THREE.Vector3(poi.doorX + Math.cos(a) * 4, 0.3, poi.doorZ + Math.sin(a) * 4)
      this.poi = poi
    } else {
      const loop = city.walkLoops[Math.floor(rng() * city.walkLoops.length)]
      const pt = loop.points[Math.floor(rng() * 4)]
      this.home = new THREE.Vector3(pt.x, 0.3, pt.z)
      this.loop = loop
      this.loopT = Math.floor(rng() * 4)
    }
    this.position = this.home.clone()
    this.target = this.home.clone()
    this.velocity = new THREE.Vector3()
    this.yaw = rng() * TAU
    this.phase = rng() * TAU
    this.state = 'idle'
    this.idleTimer = rng() * 3
    this.walkSpeed = this.isAmbient ? 1.5 : 1.1
    this.model.group.position.copy(this.position)
    this.model.group.rotation.y = this.yaw
    this.visible = true
    this.labelEl = null
    this._tmp = new THREE.Vector3()
  }

  get x() { return this.position.x }
  get z() { return this.position.z }

  faceTo(x, z, dt) {
    const target = Math.atan2(x - this.position.x, z - this.position.z)
    this.yaw = angleLerp(this.yaw, target, 1 - Math.exp(-8 * dt))
    this.model.group.rotation.y = this.yaw
  }

  update(dt, player, talking) {
    this.cooldown = Math.max(0, this.cooldown - dt)
    const distToPlayer = Math.hypot(player.position.x - this.x, player.position.z - this.z)

    if (talking) {
      this.faceTo(player.position.x, player.position.z, dt)
      this.model.pose(0, 0, performance.now() / 1000)
      return
    }
    if (distToPlayer < 2.2 && this.state === 'walk') {
      this.state = 'idle'
      this.idleTimer = 1.5
    }

    let moveAmt = 0
    if (this.state === 'idle') {
      this.idleTimer -= dt
      // 慢慢看向玩家，像在观察
      if (distToPlayer < 8) this.faceTo(player.position.x, player.position.z, dt * 0.4)
      if (this.idleTimer <= 0) {
        this.pickNextTarget(player)
      }
    } else {
      this._tmp.set(this.target.x - this.position.x, 0, this.target.z - this.position.z)
      const d = this._tmp.length()
      if (d < 0.5) {
        this.state = 'idle'
        this.idleTimer = 2 + rng() * 6
        this.velocity.set(0, 0, 0)
      } else {
        this._tmp.normalize()
        // 避让玩家
        if (distToPlayer < 1.6) {
          const px = this.position.x - player.position.x
          const pz = this.position.z - player.position.z
          const pd = Math.hypot(px, pz) || 1
          this._tmp.x += (px / pd) * 0.9
          this._tmp.z += (pz / pd) * 0.9
          this._tmp.normalize()
        }
        this.position.x += this._tmp.x * this.walkSpeed * dt
        this.position.z += this._tmp.z * this.walkSpeed * dt
        this.yaw = angleLerp(this.yaw, Math.atan2(this._tmp.x, this._tmp.z), 1 - Math.exp(-6 * dt))
        this.model.group.rotation.y = this.yaw
        moveAmt = 0.55
        this.phase += dt * 4.5
      }
    }

    this.city.resolve(this.position, 0.32)
    this.position.y = 0.3
    this.model.group.position.copy(this.position)
    this.model.pose(this.phase, moveAmt, performance.now() / 1000 + this.phase)
  }

  pickNextTarget(player) {
    if (this.loop) {
      // 沿人行道绕街区走
      this.loopT = (this.loopT + 1) % 4
      const p = this.loop.points[this.loopT]
      this.target.set(p.x + rng() * 1.2, 0.3, p.z + rng() * 1.2)
      this.state = 'walk'
    } else {
      // 在门口附近晃
      const a = rng() * TAU
      const r = 1 + rng() * 7
      this.target.set(this.home.x + Math.cos(a) * r, 0.3, this.home.z + Math.sin(a) * r)
      this.state = 'walk'
    }
  }
}

export function createNPCs(scene, city) {
  const npcs = NPC_DEFS.map((d) => new NPC(d, city, scene))
  const ambient = []
  for (let i = 0; i < 18; i++) {
    const arch = AMBIENT_ARCH[i % AMBIENT_ARCH.length]
    ambient.push(new NPC({
      id: 'amb' + i,
      name: AMBIENT_NAMES[i % AMBIENT_NAMES.length],
      role: AMBIENT_ROLES[i % AMBIENT_ROLES.length],
      arch,
      desc: '这座城市里再普通不过的一个人。你们大概只会聊上两句。',
      rel: 0,
      trait: [],
    }, city, scene, { ambient: true }))
  }
  return { npcs, ambient, all: [...npcs, ...ambient] }
}
