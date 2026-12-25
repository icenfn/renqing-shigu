import { $, clamp, fmtMoney, fmtClock } from '../core/utils.js'
import { CITY } from '../world/city.js'

/** HUD / 小地图 / 飘字 / 姓名标签 */
export class UI {
  constructor() {
    this.el = {
      hud: $('#hud'),
      clock: $('#clock'),
      money: $('#money'),
      bars: { renqing: $('#bar-renqing'), shigu: $('#bar-shigu'), mood: $('#bar-mood') },
      vals: { renqing: $('#val-renqing'), shigu: $('#val-shigu'), mood: $('#val-mood') },
      heat: $('#heat'),
      questTitle: $('#questTitle'),
      questDesc: $('#questDesc'),
      questProgress: $('#questProgress'),
      district: $('#districtName'),
      interact: $('#interact'),
      interactText: $('#interactText'),
      toasts: $('#toasts'),
      crosshair: $('#crosshair'),
      speedlines: $('#speedlines'),
      minimap: $('#minimap'),
      labels: null,
      phone: $('#phone'),
      contactList: $('#contactList'),
      phoneDetail: $('#phoneDetail'),
      phoneTime: $('#phoneTime'),
    }
    this.minimapCtx = this.el.minimap.getContext('2d')
    this.labelsLayer = document.createElement('div')
    this.labelsLayer.className = 'labels'
    $('#hud').appendChild(this.labelsLayer)
    this.el.labels = this.labelsLayer
    this._toastCount = 0
  }

  showHud(on) { this.el.hud.classList.toggle('hidden', !on) }

  setCrosshair(on) { this.el.crosshair.classList.toggle('on', on) }

  updateStats(S) {
    this.el.clock.textContent = fmtClock(S.time)
    this.el.money.textContent = fmtMoney(S.money)
    this.el.bars.renqing.style.width = S.renqing + '%'
    this.el.bars.shigu.style.width = S.shigu + '%'
    this.el.bars.mood.style.width = S.mood + '%'
    this.el.vals.renqing.textContent = Math.round(S.renqing)
    this.el.vals.shigu.textContent = Math.round(S.shigu)
    this.el.vals.mood.textContent = Math.round(S.mood)

    // 人情债警告 & 热度
    let heatText = ''
    if (S.renqing >= 80) heatText += '⚠ 人情债缠身 '
    if (S.heat >= 50) heatText += '🔥 街上都在议论你'
    this.el.heat.textContent = heatText

    this.el.speedlines.classList.toggle('on', !!this._sprinting)
  }

  setSprinting(v) { this._sprinting = v }

  updateQuest(S) {
    const step = S.currentStep()
    const ch = S.currentChapter()
    if (!ch || !step) {
      this.el.questTitle.textContent = '人生，下一章'
      this.el.questDesc.textContent = '想干嘛就干嘛，这座城市都是你的。'
      this.el.questProgress.innerHTML = ''
      return
    }
    this.el.questTitle.textContent = `${S.chapter + 1}-${S.step + 1} ${ch.title}`
    this.el.questDesc.textContent = step.text
    const total = ch.steps.length
    let dots = ''
    for (let i = 0; i < total; i++) dots += `<i class="${i < S.step ? 'on' : ''}"></i>`
    this.el.questProgress.innerHTML = dots
  }

  setInteract(text, on) {
    this.el.interact.classList.toggle('on', on)
    if (text) this.el.interactText.textContent = text
  }

  setDistrict(name) {
    if (this.el.district.textContent !== name) this.el.district.textContent = name
  }

  /** 驾驶仪表：km/h + 挡位 */
  setSpeed(speed, on) {
    const el = $('#speedo')
    if (!el) return
    el.classList.toggle('hidden', !on)
    if (!on) return
    const kmh = Math.round(Math.abs(speed) * 3.6)
    $('#speedoVal').textContent = kmh
    const gear = $('#speedoGear')
    const r = speed < -0.2
    gear.textContent = r ? 'R' : 'D'
    gear.classList.toggle('r', r)
  }

  toast(text, kind = '') {
    if (this._toastCount > 4) return
    this._toastCount++
    const el = document.createElement('div')
    el.className = 'toast ' + kind
    el.textContent = text
    this.el.toasts.appendChild(el)
    setTimeout(() => { el.remove(); this._toastCount-- }, 3100)
  }

  /** 效果飘字：+人情 -钱 等 */
  fxToast(fx) {
    const parts = []
    if (fx.rel) parts.push(`关系 ${fx.rel > 0 ? '+' : ''}${fx.rel}`)
    if (fx.renqing) parts.push(`人情 ${fx.renqing > 0 ? '+' : ''}${fx.renqing}`)
    if (fx.shigu) parts.push(`世故 ${fx.shigu > 0 ? '+' : ''}${fx.shigu}`)
    if (fx.mood) parts.push(`心情 ${fx.mood > 0 ? '+' : ''}${fx.mood}`)
    if (fx.money) parts.push(`${fx.money > 0 ? '+' : '-'}¥${Math.abs(fx.money)}`)
    if (fx.heat) parts.push(`关注度 ${fx.heat > 0 ? '+' : ''}${fx.heat}`)
    if (!parts.length) return
    const good = parts.every((p) => !p.includes('-'))
    const bad = parts.every((p) => p.includes('-'))
    this.toast(parts.join('　'), bad ? 'bad' : good ? 'good' : '')
  }

  // ---------- NPC 姓名标签 ----------
  updateLabels(npcs, camera, player, dialogueOpen) {
    const w = window.innerWidth, h = window.innerHeight
    const seen = new Set()
    let idx = 0
    const children = this.el.labels.children

    for (const npc of npcs) {
      const dx = npc.x - player.position.x
      const dz = npc.z - player.position.z
      const dist = Math.hypot(dx, dz)
      if (dist > 16 || !npc.visible) continue

      const p = npc.position.clone()
      p.y += 2.1
      p.project(camera)
      if (p.z > 1 || p.x < -1.1 || p.x > 1.1 || p.y < -1.1 || p.y > 1.1) continue

      const rel = npc.relationship
      let el = children[idx]
      if (!el) {
        el = document.createElement('div')
        el.className = 'npc-label'
        this.el.labels.appendChild(el)
      }
      el.style.left = ((p.x * 0.5 + 0.5) * w) + 'px'
      el.style.top = ((-p.y * 0.5 + 0.5) * h) + 'px'
      el.classList.toggle('enemy', npc.isAmbient === false && rel < -20)
      if (el.dataset.id !== npc.id) {
        el.innerHTML = `${npc.name}<small>${rel >= 0 ? '+' : ''}${Math.round(rel)}</small>`
        el.dataset.id = npc.id
      }
      el.style.opacity = dialogueOpen ? 0 : clamp(1.4 - dist / 16, 0.25, 1)
      seen.add(el)
      idx++
    }
    for (let i = idx; i < children.length; i++) children[i].style.opacity = 0
  }

  // ---------- 小地图 ----------
  drawMinimap(city, player, npcs, pois, questTarget, S) {
    const ctx = this.minimapCtx
    const W = this.el.minimap.width
    const R = W / 2
    const range = 110 // 世界半径
    ctx.clearRect(0, 0, W, W)

    ctx.save()
    ctx.beginPath()
    ctx.arc(R, R, R - 2, 0, Math.PI * 2)
    ctx.clip()

    // 背景
    ctx.fillStyle = '#0b0d12'
    ctx.fillRect(0, 0, W, W)

    const px = player.position.x
    const pz = player.position.z
    const rot = player.yaw
    const toMap = (x, z) => {
      const dx = x - px, dz = z - pz
      // 旋转到玩家朝向（前方向上）
      const c = Math.cos(rot), s = Math.sin(rot)
      const rx = dx * c - dz * s
      const rz = dx * s + dz * c
      const k = R / range
      return [R + rx * k, R + rz * k]
    }

    // 楼块
    ctx.fillStyle = 'rgba(90, 96, 112, 0.55)'
    for (const b of city.buildings) {
      const d = Math.hypot(b.x - px, b.z - pz)
      if (d > range + 20) continue
      const [mx, my] = toMap(b.x, b.z)
      const k = R / range
      ctx.fillRect(mx - (b.w * k) / 2, my - (b.d * k) / 2, Math.max(2, b.w * k), Math.max(2, b.d * k))
    }

    // 地点标记
    for (const p of pois) {
      const d = Math.hypot(p.doorX - px, p.doorZ - pz)
      if (d > range) continue
      const [mx, my] = toMap(p.doorX, p.doorZ)
      ctx.fillStyle = p.kind === 'restaurant' ? '#e8a23c' : '#7fb4d8'
      ctx.beginPath()
      ctx.arc(mx, my, 2.4, 0, Math.PI * 2)
      ctx.fill()
    }

    // NPC 点
    for (const n of npcs) {
      const d = Math.hypot(n.x - px, n.z - pz)
      if (d > range) continue
      const [mx, my] = toMap(n.x, n.z)
      ctx.fillStyle = n.isAmbient ? 'rgba(180,180,180,0.5)' : (n.relationship < -20 ? '#e05a4f' : '#f4c76a')
      ctx.beginPath()
      ctx.arc(mx, my, n.isAmbient ? 1.4 : 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // 任务目标箭头（超出范围时贴边）
    if (questTarget) {
      const d = Math.hypot(questTarget.x - px, questTarget.z - pz)
      let mx, my
      if (d > range - 6) {
        const ang = Math.atan2(questTarget.x - px, questTarget.z - pz)
        const c = Math.cos(rot), s = Math.sin(rot)
        const wx = Math.sin(ang), wz = Math.cos(ang)
        const rx = wx * c - wz * s
        const rz = wx * s + wz * c
        mx = R + rx * (R - 10)
        my = R + rz * (R - 10)
        ctx.fillStyle = '#f4c76a'
        ctx.beginPath()
        ctx.moveTo(mx, my)
        const a = Math.atan2(my - R, mx - R)
        ctx.lineTo(mx - Math.cos(a - 0.5) * 8, my - Math.sin(a - 0.5) * 8)
        ctx.lineTo(mx - Math.cos(a + 0.5) * 8, my - Math.sin(a + 0.5) * 8)
        ctx.closePath()
        ctx.fill()
      } else {
        ;[mx, my] = toMap(questTarget.x, questTarget.z)
        ctx.strokeStyle = '#f4c76a'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(mx, my, 5, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // 玩家箭头
    ctx.fillStyle = '#ffffff'
    ctx.save()
    ctx.translate(R, R)
    ctx.beginPath()
    ctx.moveTo(0, -6)
    ctx.lineTo(4.2, 5)
    ctx.lineTo(-4.2, 5)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    ctx.restore()
  }

  // ---------- 手机通讯录 ----------
  openPhone(npcs, S) {
    this.el.phone.classList.remove('hidden')
    this.el.phoneTime.textContent = fmtClock(S.time)
    this.renderContacts(npcs, S)
  }

  closePhone() { this.el.phone.classList.add('hidden') }

  renderContacts(npcs, S) {
    const list = this.el.contactList
    list.innerHTML = ''
    const main = npcs.filter((n) => !n.isAmbient)
    main.sort((a, b) => b.relationship - a.relationship)
    for (const n of main) {
      const el = document.createElement('div')
      el.className = 'contact'
      const rel = Math.round(n.relationship)
      el.innerHTML = `
        <div class="av" style="background:${relColor(rel)}">${n.name[0]}</div>
        <div><div class="nm">${n.name}</div><div class="rl">${n.role}</div></div>`
      el.addEventListener('click', () => {
        list.querySelectorAll('.contact').forEach((c) => c.classList.remove('sel'))
        el.classList.add('sel')
        this.renderContactDetail(n, S)
      })
      list.appendChild(el)
    }
    if (list.firstChild) list.firstChild.click()
  }

  renderContactDetail(n, S) {
    const rel = Math.round(n.relationship)
    const relLabel = rel >= 40 ? '过命的交情' : rel >= 20 ? '自己人' : rel >= 5 ? '熟人' : rel >= -10 ? '点头之交' : rel >= -30 ? '不对付' : '结了梁子'
    const memories = (n.memory || []).slice(-4).map((m) => `<div class="quote">· ${m}</div>`).join('')
    this.el.phoneDetail.innerHTML = `
      <h4>${n.name} <span style="font-size:11px;color:var(--muted)">${n.role}</span></h4>
      <div class="rel">关系 ${rel} · ${relLabel}</div>
      <p>${n.desc || ''}</p>
      <p style="color:#8a8a8a">特长：${(n.trait || []).join(' / ') || '暂无'}</p>
      ${memories || '<div class="quote">你们之间还没有故事。</div>'}
    `
  }
}

function relColor(rel) {
  if (rel >= 40) return '#7fe0b4'
  if (rel >= 15) return '#f4c76a'
  if (rel <= -20) return '#f09187'
  return '#c9c2b2'
}
