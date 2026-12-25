import { clamp, fmtClock } from './utils.js'
import { CHAPTERS } from '../world/story.js'

const SAVE_KEY = 'rqsg-save-v1'

export class GameState {
  constructor() {
    this.reset()
  }

  reset() {
    this.money = 3200
    this.renqing = 30
    this.shigu = 10
    this.mood = 72
    this.heat = 0
    this.rel = {}
    this.flags = {}
    this.chapter = 0
    this.step = 0
    this.log = []
    this.time = 18 * 60        // 游戏内分钟
    this.day = 1
    this.playSeconds = 0
    this.talkedTo = {}
  }

  relOf(npcId) { return this.rel[npcId] ?? 0 }

  addRel(npcId, v) {
    const before = this.relOf(npcId)
    this.rel[npcId] = clamp(before + v, -100, 100)
    return this.rel[npcId] - before
  }

  /** 应用一组数值变化，返回实际变化（用于飘字提示） */
  apply(fx = {}, npcId = null) {
    const before = { money: this.money, renqing: this.renqing, shigu: this.shigu, mood: this.mood, heat: this.heat }
    if (fx.money) this.money = Math.max(0, this.money + fx.money)
    if (fx.renqing) this.renqing = clamp(this.renqing + fx.renqing, 0, 100)
    if (fx.shigu) this.shigu = clamp(this.shigu + fx.shigu, 0, 100)
    if (fx.mood) this.mood = clamp(this.mood + fx.mood, 0, 100)
    if (fx.heat) this.heat = clamp(this.heat + fx.heat, 0, 100)
    if (fx.rel && npcId) this.addRel(npcId, fx.rel)

    return {
      money: this.money - before.money,
      renqing: this.renqing - before.renqing,
      shigu: this.shigu - before.shigu,
      mood: this.mood - before.mood,
      heat: this.heat - before.heat,
      rel: fx.rel || 0,
    }
  }

  currentChapter() { return CHAPTERS[this.chapter] }
  currentStep() {
    const ch = CHAPTERS[this.chapter]
    if (!ch) return null
    return ch.steps[this.step] || null
  }

  /** 推进到下一步；一章结束返回 'chapter'，全部完成返回 'end' */
  advance() {
    const ch = CHAPTERS[this.chapter]
    if (!ch) return false
    if (this.step < ch.steps.length - 1) {
      this.step++
      return false
    }
    if (this.chapter < CHAPTERS.length - 1) {
      this.chapter++
      this.step = 0
      return 'chapter'
    }
    this.chapter = CHAPTERS.length
    this.step = 0
    return 'end'
  }

  advanceTime(min) {
    this.time += min
    while (this.time >= 1440) { this.time -= 1440; this.day++ }
  }

  clock() { return fmtClock(this.time) }

  addLog(text) {
    this.log.push({ t: this.clock(), text })
    if (this.log.length > 60) this.log.shift()
  }

  save(extra = {}) {
    const data = {
      money: this.money, renqing: this.renqing, shigu: this.shigu, mood: this.mood,
      heat: this.heat, rel: this.rel, flags: this.flags, chapter: this.chapter, step: this.step,
      log: this.log, time: this.time, day: this.day, playSeconds: this.playSeconds,
      talkedTo: this.talkedTo, ...extra,
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data))
      return true
    } catch (e) {
      console.warn('save failed', e)
      return false
    }
  }

  static hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY) } catch { return false }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      if (!raw) return null
      const d = JSON.parse(raw)
      Object.assign(this, {
        money: d.money ?? 3200, renqing: d.renqing ?? 30, shigu: d.shigu ?? 10,
        mood: d.mood ?? 72, heat: d.heat ?? 0, rel: d.rel || {}, flags: d.flags || {},
        chapter: d.chapter ?? 0, step: d.step ?? 0, log: d.log || [],
        time: d.time ?? 1080, day: d.day ?? 1, playSeconds: d.playSeconds ?? 0,
        talkedTo: d.talkedTo || {},
      })
      return d
    } catch {
      return null
    }
  }

  static clearSave() {
    try { localStorage.removeItem(SAVE_KEY) } catch {}
  }
}
