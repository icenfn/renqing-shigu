/**
 * 音频：WebAudio 程序化生成，无任何外部素材。
 * 轻量城市环境声 + 简单 UI 音效 + 饭局小调。
 */
export class Audio {
  constructor() {
    this.ctx = null
    this.master = null
    this.musicGain = null
    this.sfxGain = null
    this.enabled = true
    this.started = false
    this._nodes = []
  }

  init() {
    if (this.ctx) return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) { this.enabled = false; return }
    this.ctx = new AC()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0.55
    this.master.connect(this.ctx.destination)
    this.musicGain = this.ctx.createGain()
    this.musicGain.gain.value = 0.4
    this.musicGain.connect(this.master)
    this.sfxGain = this.ctx.createGain()
    this.sfxGain.gain.value = 0.8
    this.sfxGain.connect(this.master)
  }

  resume() {
    this.init()
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume()
  }

  setVolume(v) {
    if (this.master) this.master.gain.value = v
  }

  // 短音效：blip / confirm / deny / cash / talk
  blip(freq = 520, dur = 0.07, type = 'square', vol = 0.12) {
    if (!this.enabled || !this.ctx) return
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.6), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g); g.connect(this.sfxGain)
    o.start(t); o.stop(t + dur + 0.02)
  }

  type() { this.blip(700 + Math.random() * 250, 0.025, 'square', 0.05) }

  confirm() {
    this.blip(620, 0.06)
    setTimeout(() => this.blip(880, 0.09), 60)
  }

  deny() { this.blip(220, 0.14, 'sawtooth', 0.1) }

  cash() {
    if (!this.enabled || !this.ctx) return
    const t = this.ctx.currentTime
    ;[1320, 1760, 2100].forEach((f, i) => {
      const o = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      o.type = 'triangle'
      o.frequency.value = f
      g.gain.setValueAtTime(0.12, t + i * 0.05)
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.15)
      o.connect(g); g.connect(this.sfxGain)
      o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.2)
    })
  }

  bad() { this.blip(160, 0.22, 'sawtooth', 0.12) }

  /** 城市环境底噪：粉噪 + 低频嗡鸣 */
  startAmbience() {
    if (!this.enabled || !this.ctx || this.started) return
    this.started = true
    const ctx = this.ctx

    // 粉噪声
    const bufferSize = 2 * ctx.sampleRate
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99765 * b0 + white * 0.0990460
      b1 = 0.96300 * b1 + white * 0.2965164
      b2 = 0.57000 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.045
    }
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer
    noise.loop = true
    const noiseFilter = ctx.createBiquadFilter()
    noiseFilter.type = 'lowpass'
    noiseFilter.frequency.value = 500
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.35
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(this.musicGain)
    noise.start()

    // 缓慢的和声垫（五声音阶，中式情绪）
    const scale = [220, 261.6, 293.7, 329.6, 392, 440]
    const playPad = () => {
      if (!this.ctx || this.ctx.state !== 'running') return
      const t = ctx.currentTime
      const notes = [scale[Math.floor(Math.random() * scale.length)], scale[Math.floor(Math.random() * scale.length)]]
      for (const f of notes) {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'sine'
        o.frequency.value = f
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(0.055, t + 2.5)
        g.gain.linearRampToValueAtTime(0, t + 7)
        o.connect(g); g.connect(this.musicGain)
        o.start(t); o.stop(t + 7.2)
      }
      this._padTimer = setTimeout(playPad, 6000 + Math.random() * 5000)
    }
    playPad()
  }

  stopAmbience() {
    if (this._padTimer) clearTimeout(this._padTimer)
    this.started = false
  }
}
