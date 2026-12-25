import { $ } from '../core/utils.js'

const TONE_LABEL = { ke: '客气', shi: '世故', hua: '圆滑', ying: '强硬', zhen: '真诚' }

/** 对话引擎：打字机文本 + 选项 + 效果结算 */
export class Dialogue {
  constructor(game) {
    this.game = game
    this.el = {
      root: $('#dialogue'),
      portrait: $('#dlgPortrait'),
      name: $('#dlgName'),
      role: $('#dlgRole'),
      tags: $('#dlgTags'),
      text: $('#dlgText'),
      options: $('#dlgOptions'),
    }
    this.open = false
    this.npc = null
    this.node = null
    this.typed = false
    this.typeTimer = null
    this.focusIdx = 0
    this.onClose = null
  }

  show(npc, node, onDone) {
    this.open = true
    this.npc = npc
    this.onDone = onDone
    this.setNode(node)
    this.el.root.classList.remove('hidden')
    this.game.audio.confirm()
  }

  setNode(node) {
    this.node = node
    this._pendingNext = null
    this.typed = false
    this.focusIdx = 0
    clearInterval(this.typeTimer)

    // 头像与头部信息
    this.el.portrait.textContent = this.npc.name[0] || '?'
    this.el.name.textContent = this.npc.name
    this.el.role.textContent = `${this.npc.role} · 关系 ${Math.round(this.npc.relationship)}`
    const tags = (this.npc.trait || []).slice(0, 3).map((t) => `<span class="tag">${t}</span>`).join('')
    this.el.tags.innerHTML = tags

    // 打字机
    const raw = node.text || ''
    this.el.text.innerHTML = ''
    const plain = raw.replace(/<[^>]+>/g, '')
    let i = 0
    this.typeTimer = setInterval(() => {
      i += 1
      this.el.text.innerHTML = this._sliceWithTags(raw, i)
      if (i % 3 === 0) this.game.audio.type()
      if (i >= plain.length) {
        clearInterval(this.typeTimer)
        this.typed = true
        this.el.text.innerHTML = raw
        this.renderOptions()
      }
    }, 26)
  }

  /** 保留标签的截断（简单实现：标签整体保留） */
  _sliceWithTags(raw, n) {
    let out = ''
    let visible = 0
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '<') {
        const close = raw.indexOf('>', i)
        if (close !== -1) { out += raw.slice(i, close + 1); i = close; continue }
      }
      if (visible < n) { out += raw[i]; visible++ }
      else break
    }
    return out
  }

  skipTyping() {
    if (!this.typed && this.node) {
      clearInterval(this.typeTimer)
      this.typed = true
      this.el.text.innerHTML = this.node.text
      this.renderOptions()
    }
  }

  renderOptions() {
    const opts = this.node.options || []
    const box = this.el.options
    box.innerHTML = ''
    if (!opts.length) {
      this.renderEndOption()
      return
    }
    opts.forEach((opt, i) => {
      const disabled = this._checkLock(opt)
      const btn = document.createElement('button')
      btn.className = 'opt' + (disabled ? ' disabled' : '') + (i === this.focusIdx ? ' focus' : '')
      btn.innerHTML = `
        <span class="num">${i + 1}</span>
        <span>${opt.text}</span>
        ${opt.tone ? `<span class="tone ${opt.tone}">${TONE_LABEL[opt.tone] || opt.tone}</span>` : ''}
        ${disabled ? `<span class="lock">需要 ${opt.minShigu} 世故</span>` : ''}`
      if (!disabled) {
        btn.addEventListener('click', () => this.choose(i))
        btn.addEventListener('mouseenter', () => { this.focusIdx = i; this.refreshFocus() })
      }
      box.appendChild(btn)
    })
  }

  refreshFocus() {
    const box = this.el.options
    Array.from(box.children).forEach((c, i) => c.classList.toggle('focus', i === this.focusIdx))
  }

  _checkLock(opt) {
    return (opt.minShigu || 0) > this.game.state.shigu ||
      (opt.requireFlag && !this.game.state.flags[opt.requireFlag]) ||
      (opt.blockFlag && this.game.state.flags[opt.blockFlag])
  }

  choose(i) {
    const opts = this.node.options || []
    const opt = opts[i]
    if (!opt || this._checkLock(opt)) { this.game.audio.deny(); return }
    this.game.audio.confirm()

    this.game.applyChoice(this.npc, opt, this.node)

    const nextNode = opt.next ? this.game.getNode(this.npc, opt.next) : null
    this._pendingNext = nextNode ? opt.next : null

    // 先播回应文本
    if (opt.reply) {
      this.node = { text: opt.reply, options: [] }
      this.typed = false
      this.focusIdx = 0
      clearInterval(this.typeTimer)
      const raw = opt.reply
      this.el.text.innerHTML = ''
      const plain = raw.replace(/<[^>]+>/g, '')
      let n = 0
      this.typeTimer = setInterval(() => {
        n += 1
        this.el.text.innerHTML = this._sliceWithTags(raw, n)
        if (n % 3 === 0) this.game.audio.type()
        if (n >= plain.length) {
          clearInterval(this.typeTimer)
          this.typed = true
          this.el.text.innerHTML = raw
          this.renderEndOption()
        }
      }, 24)
      return
    }
    if (nextNode) this.goTo(this._pendingNext)
    else this.close()
  }

  goTo(nodeId) {
    const node = this.game.getNode(this.npc, nodeId)
    if (!node) { this.close(); return }
    this.setNode(node)
  }

  renderEndOption() {
    const box = this.el.options
    box.innerHTML = ''
    const btn = document.createElement('button')
    btn.className = 'opt'
    btn.innerHTML = `<span class="num">·</span><span>${this._pendingNext ? '（接着说）' : '（告辞）'}</span>`
    btn.addEventListener('click', () => this.continueOrClose())
    box.appendChild(btn)
  }

  continueOrClose() {
    if (this._pendingNext) this.goTo(this._pendingNext)
    else this.close()
  }

  moveFocus(delta) {
    const n = (this.node?.options || []).length
    if (!n) return
    this.focusIdx = (this.focusIdx + delta + n) % n
    this.refreshFocus()
  }

  confirmFocus() { this.choose(this.focusIdx) }

  close() {
    if (!this.open) return
    this.open = false
    clearInterval(this.typeTimer)
    this.el.root.classList.add('hidden')
    this.npc = null
    this.node = null
    const cb = this.onDone
    this.onDone = null
    if (cb) cb()
  }
}
