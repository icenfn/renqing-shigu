import * as THREE from 'three'
import { $, clamp, damp } from './core/utils.js'
import { GameState } from './core/state.js'
import { Audio } from './core/audio.js'
import { buildCity, POI_DEFS } from './world/city.js'
import { createNPCs } from './world/npcs.js'
import { Player } from './entities/player.js'
import { createVehicles } from './entities/vehicle.js'
import { UI } from './ui/ui.js'
import { Dialogue } from './ui/dialogue.js'
import { TouchControls, isTouchDevice } from './ui/touch.js'
import { TREES, AMBIENT_TREES, idleChatFor } from './world/dialogues.js'
import { CHAPTERS, judgeEnding, ENDING_TIPS } from './world/story.js'
import { buildSky, buildStars } from './render/sky.js'

// 章节步骤 → 对话起始节点
const STEP_NODES = {
  c1s1: 'wangjie:start', c1s2: 'xiaochen:start',
  c2s1: 'zhouzong:start', c2s2: 'liulao:start', c2s3: 'wangjie:c2_report',
  c3s1: 'laozhao:start', c3s2: 'lidr:start',
  c4s1: 'qiangge:start',
  c5s1: 'linxiaojie:start', c5s2: 'ayi:start', c5s3: 'wangjie:c5_final',
}

class Game {
  constructor() {
    this.state = new GameState()
    this.audio = new Audio()
    this.mode = 'title'        // title | playing | paused | ended
    this.inVehicle = null
    this.paused = false
    this.dialogueOpen = false
    this.phoneOpen = false
    this.mapOpen = false

    this.input = { f: 0, r: 0, run: false, jump: false, mouseDX: 0, mouseDY: 0, wheel: 0, brake: 0 }
    this.keys = new Set()
    this._lastT = performance.now()
    this._acc = 0
  }

  async init() {
    // ---- 渲染器 ----
    this.isTouch = isTouchDevice()
    const canvas = $('#scene')
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isTouch ? 1.35 : 1.8))
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.shadowMap.enabled = !this.isTouch
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1600)

    // ---- 光照：黄昏 ----
    const hemi = new THREE.HemisphereLight(0x7d8cbc, 0x6a5848, 2.3)
    this.scene.add(hemi)
    const moon = new THREE.DirectionalLight(0xa8bcff, 1.25)
    moon.position.set(120, 190, -90)
    moon.castShadow = true
    moon.shadow.mapSize.set(2048, 2048)
    moon.shadow.camera.near = 10
    moon.shadow.camera.far = 480
    const sc = moon.shadow.camera
    sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90
    this.scene.add(moon, moon.target)
    this.moonLight = moon
    this.scene.add(new THREE.AmbientLight(0x6a6080, 1.1))
    // 城市光污染的暖色补光（不投影，只提亮地面）
    const cityGlow = new THREE.DirectionalLight(0xffc98a, 0.8)
    cityGlow.position.set(-80, 60, 40)
    this.scene.add(cityGlow)

    // ---- 天空 & 星星 ----
    buildSky(this.scene)
    this.stars = buildStars(this.scene)
    this.scene.add(this.stars)

    // ---- 世界 ----
    this.city = buildCity(this.scene)
    const { npcs, ambient, all } = createNPCs(this.scene, this.city)
    this.npcs = npcs
    this.ambient = ambient
    this.allNpcs = all

    this.vehicles = createVehicles(this.scene, this.city)
    this.player = new Player(this.scene, this.camera)

    // 标题画面：站在国贸大厦前的街上
    const office0 = this.city.pois.find((p) => p.id === 'office')
    this.player.setPosition(office0.doorX + office0.dirX * 12, office0.doorZ + office0.dirZ * 12)
    this.player.yaw = Math.atan2(-office0.dirX, -office0.dirZ)
    this.player.pitch = 0.05

    // 任务指引光柱（细、淡，远处才明显）
    this.beacon = new THREE.Group()
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 60, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf4c76a, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    )
    pillar.position.y = 30
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), new THREE.MeshBasicMaterial({ color: 0xffdf9a }))
    gem.position.y = 6
    this.beaconGem = gem
    this.beacon.add(pillar, gem)
    this.beacon.visible = false
    this.scene.add(this.beacon)

    // ---- UI ----
    this.ui = new UI()
    this.dialogue = new Dialogue(this)
    this.touch = new TouchControls(this)
    this.ui.showHud(false)

    this._bindEvents()
    this._bindMenus()
    if (this.isTouch) this.touch.mount()
    this._checkOrientation()
    window.addEventListener('resize', () => this._checkOrientation())
    window.addEventListener('orientationchange', () => this._checkOrientation())

    // 加载动画淡出
    setTimeout(() => {
      $('#loading').classList.add('hidden')
      $('#title').classList.remove('hidden')
      $('#btnContinue').classList.toggle('hidden', !GameState.hasSave())
    }, 400)

    this.renderer.setAnimationLoop(() => this.loop())
  }

  // ================= 事件 =================
  _lockPointer() {
    if (!this.isTouch) $('#scene').requestPointerLock?.()
  }

  _checkOrientation() {
    // 只支持横屏：竖屏一律用遮罩提示，不做竖屏适配
    const portrait = window.innerHeight > window.innerWidth * 1.1
    const el = $('#rotate')
    if (el) el.classList.toggle('hidden', !portrait)
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(window.innerWidth, window.innerHeight)
    })

    const canvas = $('#scene')
    canvas.addEventListener('click', () => {
      if (!this.isTouch && this.mode === 'playing' && !this.dialogueOpen && !this.phoneOpen && !this.mapOpen) {
        canvas.requestPointerLock?.()
      }
    })
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas
      this.ui.setCrosshair(this.locked)
    })
    document.addEventListener('mousemove', (e) => {
      if (this.locked) {
        this.input.mouseDX += e.movementX
        this.input.mouseDY += e.movementY
      }
    })
    window.addEventListener('wheel', (e) => { this.input.wheel += e.deltaY }, { passive: true })

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return
      this.keys.add(e.code)
      this._onKey(e.code, e)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.keys.clear())
  }

  _onKey(code, e) {
    // 全局
    if (code === 'Escape') {
      if (this.dialogueOpen) { this.dialogue.close(); return }
      if (this.phoneOpen) { this._togglePhone(false); return }
      if (this.mapOpen) { this._toggleMap(false); return }
      if (this.mode === 'playing') this._pause(true)
      else if (this.mode === 'paused') this._pause(false)
      return
    }
    if (this.mode !== 'playing') return

    // 对话中的按键
    if (this.dialogueOpen) {
      const opts = this.dialogue.node?.options?.length
      if (code.startsWith('Digit')) {
        const n = parseInt(code.slice(5)) - 1
        if (opts && n < opts) this.dialogue.choose(n)
        else this.dialogue.continueOrClose()
      } else if (code === 'ArrowUp' || code === 'KeyW') this.dialogue.moveFocus(-1)
      else if (code === 'ArrowDown' || code === 'KeyS') this.dialogue.moveFocus(1)
      else if (code === 'Enter' || code === 'Space') {
        if (!this.dialogue.typed) this.dialogue.skipTyping()
        else if (opts) this.dialogue.confirmFocus()
        else this.dialogue.continueOrClose()
      }
      e.preventDefault()
      return
    }

    if (this.phoneOpen) {
      if (code === 'KeyP') this._togglePhone(false)
      return
    }
    if (this.mapOpen) {
      if (code === 'KeyM') this._toggleMap(false)
      return
    }

    switch (code) {
      case 'KeyV': {
        const fp = this.player.toggleView()
        this.ui.toast(fp ? '第一人称视角' : '第三人称视角')
        this.audio.blip(500, 0.05)
        break
      }
      case 'KeyE': this._tryInteract(); break
      case 'KeyF': this._toggleVehicle(); break
      case 'KeyP': this._togglePhone(true); break
      case 'KeyM': this._toggleMap(true); break
    }
  }

  _bindMenus() {
    const howto = $('#howto')
    $('#btnStart').addEventListener('click', () => {
      GameState.clearSave()
      this.state.reset()
      this._startGame(true)
    })
    $('#btnContinue').addEventListener('click', () => {
      const d = this.state.load()
      this._startGame(false, d)
    })
    $('#btnHow').addEventListener('click', () => howto.classList.remove('hidden'))
    $('#btnHow2').addEventListener('click', () => howto.classList.remove('hidden'))
    $('#btnHowClose').addEventListener('click', () => howto.classList.add('hidden'))
    $('#btnResume').addEventListener('click', () => this._pause(false))
    $('#btnSave').addEventListener('click', () => {
      this._save()
      this.ui.toast('进度已保存')
      this.audio.confirm()
    })
    $('#btnTitle').addEventListener('click', () => location.reload())
    $('#btnEndingBack').addEventListener('click', () => location.reload())
  }

  // ================= 流程 =================
  _startGame(fresh, saveData) {
    this.audio.resume()
    this.audio.startAmbience()
    if (this.isTouch) {
      // 触屏：进全屏并尽量锁定横屏（浏览器不支持时静默失败）
      try {
        const el = document.documentElement
        if (!document.fullscreenElement) {
          const p = el.requestFullscreen?.({ navigationUI: 'hide' })
          if (p?.then) p.then(() => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}) } catch { /* ignore */ } }).catch(() => {})
        }
      } catch { /* ignore */ }
    }
    $('#title').classList.add('hidden')
    this.mode = 'playing'
    this.ui.showHud(true)

    if (fresh) {
      // 出生点：国贸大厦门口的马路上，正对着大楼
      const office = this.city.pois.find((p) => p.id === 'office')
      this.player.setPosition(office.doorX + office.dirX * 7, office.doorZ + office.dirZ * 7)
      this.player.yaw = Math.atan2(-office.dirX, -office.dirZ)
      this.ui.toast('第一章 · ' + CHAPTERS[0].title, 'special')
      this.ui.toast('按 E 和身边的人说话')
    } else {
      const office = this.city.pois.find((p) => p.id === 'office')
      const pos = saveData?.playerPos
      if (pos) this.player.setPosition(pos.x, pos.z)
      else this.player.setPosition(office.doorX + office.dirX * 7, office.doorZ + office.dirZ * 7)
      this.ui.toast('欢迎回来 · 第 ' + this.state.day + ' 天', 'special')
      // 恢复关系与回忆
      for (const n of this.npcs) {
        if (this.state.rel[n.id] !== undefined) n.relationship = this.state.rel[n.id]
        const mem = saveData?.npcMem?.[n.id]
        if (Array.isArray(mem)) n.memory = mem.slice(-8)
        const tc = saveData?.npcRel?.[n.id]
        if (typeof tc === 'number') n.talkCount = Math.max(0, tc)
      }
      // 恢复已推进章节的提示
      const ch = this.state.currentChapter()
      if (ch) this.ui.toast(ch.title + ' · ' + (this.state.currentStep()?.text || ''))
    }
    this.ui.updateQuest(this.state)
    this.ui.updateStats(this.state)
  }

  _pause(on) {
    this.paused = on
    this.mode = on ? 'paused' : 'playing'
    $('#pause').classList.toggle('hidden', !on)
    if (on) {
      document.exitPointerLock?.()
      const S = this.state
      $('#pauseStats').innerHTML = `
        第 ${S.day} 天 · ${S.clock()}　｜　人情 ${Math.round(S.renqing)} · 世故 ${Math.round(S.shigu)} · 心情 ${Math.round(S.mood)}<br>
        交际圈：${this.npcs.filter((n) => n.relationship >= 20).length} 位自己人 · 关注度 ${Math.round(S.heat)}
      `
    } else {
      this._lockPointer()
    }
  }

  _save() {
    this.state.save({
      playerPos: { x: this.player.position.x, z: this.player.position.z },
      npcRel: Object.fromEntries(this.npcs.map((n) => [n.id, n.relationship])),
      npcMem: Object.fromEntries(this.npcs.map((n) => [n.id, n.memory])),
      flags2: Object.fromEntries(this.npcs.map((n) => [n.id, n.talkCount])),
    })
  }

  _endGame() {
    this.mode = 'ended'
    document.exitPointerLock?.()
    const ending = judgeEnding(this.state)
    const S = this.state
    const avgRel = Object.values(S.rel).length
      ? Object.values(S.rel).reduce((a, b) => a + b, 0) / Object.values(S.rel).length
      : 0
    $('#endingTitle').textContent = ending.title
    $('#endingText').textContent = ending.text
    $('#endingScore').innerHTML = `
      人生评分 <b>${Math.max(0, Math.round(
        S.renqing * 1.2 + S.shigu * 1.4 + S.mood * 0.8 + Math.min(S.money / 100, 60) + avgRel * 0.9 - S.heat * 0.6
      ))}</b><br>
      人情 ${Math.round(S.renqing)} · 世故 ${Math.round(S.shigu)} · 心情 ${Math.round(S.mood)} · 存款 ${Math.round(S.money)}<br>
      <span style="opacity:.6">${ENDING_TIPS[Math.floor(Math.random() * ENDING_TIPS.length)]}</span>
    `
    $('#ending').classList.remove('hidden')
    GameState.clearSave()
  }

  // ================= 交互 =================
  _nearestNpc(maxDist = 3.2) {
    let best = null, bd = maxDist
    for (const n of this.allNpcs) {
      if (n.cooldown > 0) continue
      const d = Math.hypot(n.x - this.player.position.x, n.z - this.player.position.z)
      if (d < bd) { bd = d; best = n }
    }
    return best
  }

  _nearestVehicle(maxDist = 4) {
    let best = null, bd = maxDist
    for (const v of this.vehicles) {
      const d = Math.hypot(v.position.x - this.player.position.x, v.position.z - this.player.position.z)
      if (d < bd) { bd = d; best = v }
    }
    return best
  }

  _tryInteract() {
    if (this.inVehicle) return
    const npc = this._nearestNpc()
    if (npc) { this._talkTo(npc); return }
    const poi = this.city.nearestPoi(this.player.position.x, this.player.position.z, 6)
    if (poi) {
      this.ui.toast(`${poi.name}：${poi.desc}`)
      this.state.advanceTime(10)
      this.audio.blip(440, 0.06)
    }
  }

  _toggleVehicle() {
    if (this.inVehicle) {
      // 下车
      const v = this.inVehicle
      const side = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)).multiplyScalar(2.6)
      this.player.setPosition(v.position.x + side.x, v.position.z + side.z)
      this.inVehicle = null
      this.vehLookYaw = 0
      this.vehLookPitch = 0
      this.ui.toast('已下车')
      this.audio.deny()
      return
    }
    const v = this._nearestVehicle()
    if (v) {
      this.inVehicle = v
      this.vehLookYaw = 0
      this.vehLookPitch = 0
      this._lockPointer()
      this.ui.toast('上车了 · WASD 开车，Shift 加速，Space 刹车，F 下车')
      this.audio.confirm()
      this.state.advanceTime(2)
    }
  }

  _togglePhone(on) {
    this.phoneOpen = on
    if (on) {
      document.exitPointerLock?.()
      this.ui.openPhone(this.npcs, this.state)
      this.audio.blip(660, 0.06)
    } else {
      this.ui.closePhone()
      this._lockPointer()
    }
  }

  _toggleMap(on) {
    this.mapOpen = on
    let overlay = $('#bigmap')
    if (!overlay) {
      overlay = document.createElement('div')
      overlay.id = 'bigmap'
      overlay.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(3,4,7,.82);z-index:30'
      overlay.innerHTML = '<canvas width="640" height="640" style="border-radius:12px;border:1px solid rgba(244,199,106,.3);background:#0b0d12"></canvas>'
      document.getElementById('app').appendChild(overlay)
      this._mapCanvas = overlay.querySelector('canvas')
    }
    overlay.classList.toggle('hidden', !on)
    if (on) {
      document.exitPointerLock?.()
      this._drawBigMap()
      this.audio.blip(660, 0.06)
    } else {
      this._lockPointer()
    }
  }

  _drawBigMap() {
    const ctx = this._mapCanvas.getContext('2d')
    const W = 640
    const world = 8 * 78 / 2 + 10
    const k = W / (world * 2)
    const tx = (x) => W / 2 + x * k
    const tz = (z) => W / 2 + z * k
    ctx.clearRect(0, 0, W, W)
    ctx.fillStyle = '#0b0d12'
    ctx.fillRect(0, 0, W, W)

    // 街区
    for (const b of this.city.buildings) {
      ctx.fillStyle = 'rgba(110,118,136,0.5)'
      ctx.fillRect(tx(b.x - b.w / 2), tz(b.z - b.d / 2), b.w * k, b.d * k)
    }
    // POI
    ctx.font = '13px "PingFang SC","Noto Sans SC",sans-serif'
    ctx.textAlign = 'center'
    for (const p of this.city.pois) {
      ctx.fillStyle = '#7fb4d8'
      ctx.beginPath()
      ctx.arc(tx(p.doorX), tz(p.doorZ), 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(240,236,223,0.85)'
      ctx.fillText(p.name, tx(p.doorX), tz(p.doorZ) - 8)
    }
    // 任务目标
    const step = this.state.currentStep()
    if (step) {
      const n = this.allNpcs.find((x) => x.id === step.npc)
      if (n) {
        ctx.strokeStyle = '#f4c76a'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(tx(n.x), tz(n.z), 9, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#f4c76a'
        ctx.fillText('◈ ' + n.name, tx(n.x), tz(n.z) + 24)
      }
    }
    // 玩家
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(tx(this.player.position.x), tz(this.player.position.z), 5, 0, Math.PI * 2)
    ctx.fill()
  }

  // ================= 对话逻辑 =================
  _talkTo(npc) {
    const S = this.state
    S.advanceTime(2)
    npc.talkCount++

    // 任务节点？
    const step = S.currentStep()
    let nodeKey = null
    if (step && step.npc === npc.id && STEP_NODES[step.id]) {
      nodeKey = STEP_NODES[step.id]
    }

    if (nodeKey && TREES[npc.id]?.[nodeKey.split(':')[1]]) {
      const nodeId = nodeKey.split(':')[1]
      this._openDialogue(npc, nodeId)
      return
    }

    // 普通闲聊：主要 NPC 用各自树里的闲聊节点，路人用通用池
    if (!npc.isAmbient) {
      this._openDialogue(npc, null)
    } else {
      const pool = AMBIENT_TREES
      const node = pool[Math.floor(Math.random() * pool.length)]
      // 拷贝一份避免污染
      this._openRaw(npc, JSON.parse(JSON.stringify(node)))
    }
  }

  _openDialogue(npc, nodeId) {
    const tree = TREES[npc.id]
    let node
    if (nodeId && tree[nodeId]) {
      node = tree[nodeId]
      node._id = nodeId
    } else {
      // 随机闲聊节点
      node = {
        text: idleChatFor(npc),
        options: [
          { text: '「最近怎么样？」', tone: 'ke', reply: '「就那样，混着呗。你呢？」', fx: { rel: 1, mood: 1 } },
          { text: '「有事您说话。」', tone: 'shi', minShigu: 12, reply: npc.relationship >= 15 ? '「行，有你这句话就够了。」' : '「……你先把你自己顾好。」', fx: { rel: 2 } },
          { text: '（笑笑，告辞）', tone: 'zhen', reply: null, fx: { mood: 1 } },
        ],
      }
    }
    this.dialogue.show(npc, node, () => this._onDialogueClosed())
    this.dialogueOpen = true
    this.player.phoneRaised = true
    document.exitPointerLock?.()
  }

  _openRaw(npc, node) {
    this.dialogue.show(npc, node, () => this._onDialogueClosed())
    this.dialogueOpen = true
    this.player.phoneRaised = true
    document.exitPointerLock?.()
  }

  _onDialogueClosed() {
    this.dialogueOpen = false
    this.player.phoneRaised = false
    const S = this.state
    if (this.mode === 'playing') this._lockPointer()
    this.ui.updateStats(S)
    this.ui.updateQuest(S)
  }

  /** 供对话引擎取下一个节点 */
  getNode(npc, nodeId) {
    return TREES[npc.id]?.[nodeId] || null
  }

  /** 由对话引擎回调：结算一次选项 */
  applyChoice(npc, opt, node) {
    const S = this.state
    S.advanceTime(6)
    const fx = opt.fx || {}
    const actual = S.apply(fx, npc.id)
    // 同步到 NPC 本体（HUD / 通讯录都读这里）
    npc.relationship = S.relOf(npc.id)
    this.ui.fxToast({ ...actual, rel: actual.rel })

    if (opt.memory) {
      npc.memory.push(opt.memory)
      if (npc.memory.length > 8) npc.memory.shift()
    }
    if (actual.rel) npc.cooldown = 0
    if (fx.money && fx.money < 0) this.audio.cash()
    if (actual.rel < 0 || actual.mood < 0) this.audio.bad()

    if (fx.heat >= 15) this.ui.toast('风评受损：街上开始有人议论你了', 'bad')

    if (opt.flag) S.flags[opt.flag] = true
    if (opt.gift) S.flags['gift_bought'] = true

    if (opt.quest === 'next') {
      this._advanceQuest(npc)
    }
    S.addLog(`${npc.name}：${(opt.reply || opt.text).replace(/<[^>]+>/g, '').slice(0, 30)}`)
    return actual
  }

  _advanceQuest(npc) {
    const S = this.state
    const result = S.advance()
    this.audio.confirm()
    if (result === 'chapter') {
      const ch = S.currentChapter()
      this.ui.toast(`—— 新章节 · ${ch.title} ——`, 'special')
      this.ui.toast(ch.desc)
      // 阶段工资
      S.money += 2000
      this.ui.toast('工资到账 +¥2,000', 'good')
      this.audio.cash()
      this._save()
    } else if (result === 'end') {
      setTimeout(() => this._endGame(), 600)
    } else {
      const step = S.currentStep()
      if (step) this.ui.toast('✓ ' + step.text, 'good')
    }
    this.ui.updateQuest(S)
  }

  // ================= 主循环 =================
  loop() {
    const now = performance.now()
    let dt = (now - this._lastT) / 1000
    this._lastT = now
    dt = Math.min(dt, 0.05)

    const playing = this.mode === 'playing' && !this.paused && !this.dialogueOpen && !this.phoneOpen && !this.mapOpen

    // 输入聚合
    if (playing) {
      const k = this.keys
      let f = 0, r = 0
      if (k.has('KeyW') || k.has('ArrowUp')) f += 1
      if (k.has('KeyS') || k.has('ArrowDown')) f -= 1
      if (k.has('KeyA') || k.has('ArrowLeft')) r -= 1
      if (k.has('KeyD') || k.has('ArrowRight')) r += 1
      let run = k.has('ShiftLeft') || k.has('ShiftRight')
      // 触屏摇杆叠加
      if (this.touch?.mounted) {
        const v = this.touch.vector
        if (Math.hypot(v.f, v.r) > 0.12) { f = v.f; r = v.r }
        if (this.touch.run) run = true
      }
      this.input.f = f
      this.input.r = r
      this.input.run = run
      this.input.jump = k.has('Space')
      this.input.brake = k.has('Space') ? 1 : 0
    } else {
      this.input.f = this.input.r = 0
      this.input.jump = false
      this.input.brake = 0
    }

    // 游戏时间流逝（约 1 秒 = 15 秒游戏时间）
    if (this.mode === 'playing' && !this.paused) {
      this.state.advanceTime(dt * 0.25)
      this.state.playSeconds += dt
      // 热度随时间缓慢消退
      if (this.state.heat > 0) this.state.heat = Math.max(0, this.state.heat - dt * 0.15)
    }

    // 更新实体
    const t = now / 1000
    if (this.inVehicle) {
      const v = this.inVehicle
      // 驾驶时可用鼠标环顾（松开后缓慢回正）
      this.vehLookYaw = clamp((this.vehLookYaw || 0) - this.input.mouseDX * 0.0024, -2.4, 2.4)
      this.vehLookPitch = clamp((this.vehLookPitch || 0) + this.input.mouseDY * 0.0016, -0.25, 0.6)
      if (!this.locked && !(this.touch?.lookPointer !== null && this.touch?.lookPointer !== undefined)) {
        this.vehLookYaw = damp(this.vehLookYaw, 0, 3, dt)
      }
      v.update(dt, this.input, this.city)
      if (this.player.firstPerson) {
        // 驾驶位视角：随车头，可小幅转头
        v.setInteriorVisible(false)
        const px = v.position.x + Math.sin(v.yaw) * 0.15
        const pz = v.position.z + Math.cos(v.yaw) * 0.15
        this.camera.position.set(px, 1.52, pz)
        this.camera.rotation.set(-this.vehLookPitch * 0.8, v.yaw + Math.PI + this.vehLookYaw * 0.7, 0, 'YXZ')
        this.camera.fov = damp(this.camera.fov, 68 + Math.abs(v.speed) * 0.35, 4, dt)
      } else {
        v.setInteriorVisible(true)
        v.group.visible = true
        const camAng = v.yaw + this.vehLookYaw
        const camDist = 8.5 + Math.abs(v.speed) * 0.08
        const cx = v.position.x - Math.sin(camAng) * camDist
        const cz = v.position.z - Math.cos(camAng) * camDist
        this.camera.position.lerp(new THREE.Vector3(cx, 4.2 - this.vehLookPitch * 3, cz), 1 - Math.exp(-6 * dt))
        this.camera.lookAt(v.position.x + Math.sin(v.yaw) * 4, 1.4, v.position.z + Math.cos(v.yaw) * 4)
        this.camera.fov = damp(this.camera.fov, 64 + Math.abs(v.speed) * 0.3, 4, dt)
      }
      this.camera.updateProjectionMatrix()
      this.player.model.group.visible = false
      this.player.phoneRaised = false
      this.player.lamp.position.set(v.position.x, 2.6, v.position.z)
    } else {
      this.player.update(dt, this.city, this.input, t)
      // 停放车辆的碰撞
      for (const v of this.vehicles) {
        const dx = this.player.position.x - v.position.x
        const dz = this.player.position.z - v.position.z
        const d = Math.hypot(dx, dz)
        const min = 1.9
        if (d < min && d > 1e-3) {
          this.player.position.x = v.position.x + (dx / d) * min
          this.player.position.z = v.position.z + (dz / d) * min
        }
      }
    }
    this.city.cars.update(dt)

    // NPC 更新（对话时对面那个人面向玩家）
    for (const n of this.allNpcs) {
      const talking = this.dialogueOpen && this.dialogue.npc === n
      n.update(dt, this.player, talking)
    }
    if (this.inVehicle) this.player.lamp.intensity = 0
    else this.player.lamp.intensity = 55

    // 距离裁剪：太远的路人隐藏（省渲染）
    for (const n of this.ambient) {
      const d = Math.hypot(n.x - this.player.position.x, n.z - this.player.position.z)
      const vis = d < 90
      if (n.visible !== vis) { n.visible = vis; n.model.group.visible = vis }
    }

    // 影子相机跟随
    this.moonLight.position.set(this.player.position.x + 120, 190, this.player.position.z - 90)
    this.moonLight.target.position.set(this.player.position.x, 0, this.player.position.z)
    this.stars.position.copy(this.player.position)

    // 心情低 → 画面变灰
    const moodK = clamp((this.state.mood - 25) / 50, 0.4, 1)
    this.renderer.toneMappingExposure = 1.12 + moodK * 0.3

    // 交互提示
    if (playing) {
      const npc = this.inVehicle ? null : this._nearestNpc()
      if (npc) {
        this.ui.setInteract(`与 ${npc.name} 交谈`, true)
      } else if (this.inVehicle) {
        this.ui.setInteract('下车（F）', true)
      } else {
        const v = this._nearestVehicle()
        const poi = this.city.nearestPoi(this.player.position.x, this.player.position.z, 8)
        if (v) this.ui.setInteract('上车（F）', true)
        else if (poi) this.ui.setInteract(`看看 ${poi.name}`, true)
        else this.ui.setInteract('', false)
      }
      this.ui.setSprinting(this.input.run && this.player.speed > 6)
    } else {
      this.ui.setInteract('', false)
      this.ui.setSprinting(false)
    }
    this.ui.setSpeed(this.inVehicle ? this.inVehicle.speed : 0, !!this.inVehicle)

    // 任务指引光柱
    const step = this.state.currentStep()
    const markerNpc = step ? this.allNpcs.find((x) => x.id === step.npc) : null
    const markerDist = markerNpc ? Math.hypot(markerNpc.x - this.player.position.x, markerNpc.z - this.player.position.z) : 999
    if (markerNpc && !this.inVehicle && markerDist > 14) {
      this.beacon.visible = true
      this.beacon.position.set(markerNpc.x, 0, markerNpc.z)
      this.beaconGem.rotation.y = t * 1.6
      this.beaconGem.position.y = 6 + Math.sin(t * 2) * 0.3
    } else {
      this.beacon.visible = false
    }

    // 触屏操作层显示/隐藏 + 按钮文案
    if (this.touch?.mounted) this.touch.sync(playing)

    // HUD
    this.ui.updateStats(this.state)
    this.ui.updateLabels(this.allNpcs, this.camera, this.player, this.dialogueOpen)
    this.ui.setDistrict(this.city.districtAt(this.player.position.x, this.player.position.z))
    const marker = markerNpc ? { x: markerNpc.x, z: markerNpc.z } : null
    this.ui.drawMinimap(this.city, this.player, this.allNpcs, this.city.pois, marker, this.state)
    if (this.mapOpen) this._drawBigMap()

    // 标题模式：缓慢环绕镜头（城市当背景板）
    if (this.mode === 'title') {
      this.titleT = (this.titleT || 0) + dt
      const ang = 0.9 + this.titleT * 0.085
      const r = 10.5
      const cx = this.player.position.x + Math.cos(ang) * r
      const cz = this.player.position.z + Math.sin(ang) * r
      this.camera.position.lerp(new THREE.Vector3(cx, 3.1 + Math.sin(this.titleT * 0.3) * 0.5, cz), 1 - Math.exp(-2.5 * dt))
      this.camera.lookAt(this.player.position.x, 1.5, this.player.position.z)
      if (Math.abs(this.camera.fov - 52) > 0.1) {
        this.camera.fov = 52
        this.camera.updateProjectionMatrix()
      }
    }

    this.renderer.render(this.scene, this.camera)
    this.input.mouseDX = 0
    this.input.mouseDY = 0
    this.input.wheel = 0
  }
}

// 启动
const game = new Game()
game.init().catch((err) => {
  console.error(err)
  const loading = $('#loading')
  if (loading) loading.innerHTML = `<div class="loader"><div class="loader-title">出错了</div><div class="loader-tip">${String(err.message || err)}</div></div>`
})
window.__game = game
