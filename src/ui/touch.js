/**
 * 触屏操作层：虚拟摇杆（左）+ 视角滑动（右）+ 动作按钮（右下）。
 * 手机 / 平板横屏游玩用；桌面端不挂载。
 */
import { $ } from '../core/utils.js'

export function isTouchDevice() {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0
}

const STICK_RADIUS = 52

export class TouchControls {
  constructor(game) {
    this.game = game
    this.mounted = false
    this.visible = false
    this.active = false          // 摇杆是否在推
    this.vector = { f: 0, r: 0 } // -1..1
    this.run = false
    this.movePointer = null
    this.lookPointer = null
    this._origin = { x: 0, y: 0 }
    this._lastLook = { x: 0, y: 0 }
    this._labelCache = ''
  }

  mount() {
    if (this.mounted) return
    this.mounted = true
    document.body.classList.add('touch')
    const root = document.createElement('div')
    root.id = 'touch'
    root.innerHTML = `
      <div class="t-layer" id="tLayer"></div>
      <div class="t-stick hidden" id="tStick"><i id="tKnob"></i></div>
      <div class="t-btns">
        <div class="t-col">
          <button class="t-btn sm" data-act="view">视角</button>
          <button class="t-btn sm" data-act="phone">手机</button>
          <button class="t-btn sm" data-act="map">地图</button>
        </div>
        <div class="t-col">
          <button class="t-btn sm" data-act="jump">跳</button>
          <button class="t-btn sm" data-act="vehicle">车</button>
          <button class="t-btn big" data-act="interact" id="tInteract">互动</button>
        </div>
        <button class="t-btn sm menu" data-act="menu">☰</button>
      </div>
    `
    document.getElementById('app').appendChild(root)
    root.classList.add('hidden')
    this.el = {
      root,
      layer: root.querySelector('#tLayer'),
      stick: root.querySelector('#tStick'),
      knob: root.querySelector('#tKnob'),
      interact: root.querySelector('#tInteract'),
      btns: root.querySelector('.t-btns'),
    }
    this._bindLayer()
    this._bindButtons()
  }

  _bindLayer() {
    const layer = this.el.layer

    layer.addEventListener('pointerdown', (e) => {
      if (this.movePointer !== null && this.lookPointer !== null) return
      e.preventDefault()
      const half = window.innerWidth * 0.44
      if (e.clientX < half && this.movePointer === null) {
        // 移动摇杆
        this.movePointer = e.pointerId
        this._origin = { x: e.clientX, y: e.clientY }
        this.el.stick.classList.remove('hidden')
        this.el.stick.style.left = e.clientX + 'px'
        this.el.stick.style.top = e.clientY + 'px'
        this._setKnob(0, 0)
        this.active = true
      } else if (this.lookPointer === null) {
        // 视角滑动
        this.lookPointer = e.pointerId
        this._lastLook = { x: e.clientX, y: e.clientY }
      }
      try { layer.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    })

    layer.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.movePointer) {
        let dx = e.clientX - this._origin.x
        let dy = e.clientY - this._origin.y
        const mag = Math.hypot(dx, dy)
        const max = STICK_RADIUS
        if (mag > max) { dx = (dx / mag) * max; dy = (dy / mag) * max }
        this._setKnob(dx, dy)
        const strength = Math.min(1, mag / max)
        const inv = mag > 0.01 ? 1 / mag : 0
        // 屏幕上方 = 向前
        this.vector.f = (-dy * inv) * strength
        this.vector.r = (dx * inv) * strength
        this.run = strength > 0.82
      } else if (e.pointerId === this.lookPointer) {
        this.game.input.mouseDX += (e.clientX - this._lastLook.x) * 1.15
        this.game.input.mouseDY += (e.clientY - this._lastLook.y) * 1.15
        this._lastLook = { x: e.clientX, y: e.clientY }
      }
    })

    const end = (e) => {
      if (e.pointerId === this.movePointer) {
        this.movePointer = null
        this.active = false
        this.run = false
        this.vector.f = 0
        this.vector.r = 0
        this.el.stick.classList.add('hidden')
      } else if (e.pointerId === this.lookPointer) {
        this.lookPointer = null
      }
    }
    layer.addEventListener('pointerup', end)
    layer.addEventListener('pointercancel', end)
  }

  _setKnob(dx, dy) {
    this.el.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`
  }

  /** 触发一个虚拟按钮动作（供按钮点击/自动化调用） */
  act(name) {
    const g = this.game
    const fake = { repeat: false, preventDefault() {} }
    switch (name) {
      case 'interact': g._onKey('KeyE', fake); break
      case 'vehicle': g._onKey('KeyF', fake); break
      case 'view': g._onKey('KeyV', fake); break
      case 'phone': g._onKey(g.phoneOpen ? 'Escape' : 'KeyP', fake); break
      case 'map': g._onKey(g.mapOpen ? 'Escape' : 'KeyM', fake); break
      case 'menu': g._onKey('Escape', fake); break
    }
  }

  _bindButtons() {
    for (const btn of this.el.btns.querySelectorAll('.t-btn')) {
      const name = btn.dataset.act
      if (name === 'jump') {
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.keys.add('Space') })
        btn.addEventListener('pointerup', () => this.game.keys.delete('Space'))
        btn.addEventListener('pointercancel', () => this.game.keys.delete('Space'))
      } else {
        btn.addEventListener('click', (e) => { e.preventDefault(); this.act(name) })
      }
    }
    // 点对话文本 = 跳过打字机
    document.getElementById('dialogue')?.addEventListener('click', () => {
      const d = this.game.dialogue
      if (d.open && !d.typed) d.skipTyping()
    })
  }

  /** 每帧同步：显示/隐藏 + 互动按钮文案 */
  sync(playing) {
    if (!this.mounted) return
    const shouldShow = playing && !this.game.dialogueOpen && !this.game.phoneOpen && !this.game.mapOpen
    if (shouldShow !== this.visible) {
      this.visible = shouldShow
      this.el.root.classList.toggle('hidden', !shouldShow)
    }
    // 互动按钮文案跟随交互提示
    const label = $('#interactText')?.textContent || ''
    if (label && label !== this._labelCache) {
      this._labelCache = label
      const short = label.replace(/^与\s*/, '').replace(/\s*交谈$/, '')
      this.el.interact.textContent = label.includes('下车') ? '下车'
        : label.includes('上车') ? '上车'
        : label.includes('看看') ? '查看'
        : short || '互动'
    }
  }
}
