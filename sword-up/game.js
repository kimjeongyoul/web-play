// +99 Sword Up: one button upgrades the sword. Success +1, failure back to +0. Sell it, or push one more?
import { TEXT, LANGUAGES } from './text.js'
import * as D from './data.js'
import { drawSword, drawFigure, joints, swordLine, swordLength, POSES, lerpPose, INK, SUB, subLook, nextLook } from './art.js'

const Q = new URLSearchParams(location.search)
// test runs (bot or any screen-setup query) send no telemetry and no scores, so dashboards and the ranking stay real
const BOT = Q.has('bot')
// test query values (level= gold= ad=ok …) work only off the portal: on Playgama they would hand out free swords and gold
const DEV = /[?&]nobridge/.test(location.search) || ['localhost', '127.0.0.1', ''].includes(location.hostname)
const TEST = BOT || ['level', 'gold', 'guards', 'best', 'fresh', 'board', 'played'].some((k) => Q.has(k))
const BUILD = '2026-11-14'
const $ = (id) => document.getElementById(id)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const rnd = (a, b) => a + Math.random() * (b - a)
const now = () => Date.now()
const LANG_KEYS = Object.keys(LANGUAGES)
let lang = 'en'
const t = (key) => TEXT[lang][key] ?? TEXT.en[key] ?? key
// below 100,000 the whole number; above it the biggest unit (K M B T) that gives 1 to 999 of it, so 1,000B is 1T.
// Under 10 of a unit one decimal (1.8M), or neighbouring rows of the table would all read 1B; whole numbers from 10 up.
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa']
export function fmt(n) {
  n = Math.floor(n)
  if (n < 100000) return n.toLocaleString('en-US')
  const k = Math.min(UNITS.length - 1, Math.floor(Math.log10(n * (1 + 1e-14)) / 3)), v = n / Math.pow(10, 3 * k) * (1 + 1e-14)
  // whole numbers only (user: no decimals): below 10 of a unit, show the smaller unit instead (1.4B -> 1,400M)
  if (v < 10 && k > 1) return Math.floor(v * 1000).toLocaleString('en-US') + UNITS[k - 1]
  return Math.floor(v).toLocaleString('en-US') + UNITS[k]
}
const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}` }

// ---------------------------------------------------------------- save
const SAVE_KEY = 'sword_up'
const save = { gold: D.BASE, level: 0, best: 0, guards: 0, guardOn: false, autoGuard: 0, tower: 0, towerDay: -1, onDay: -1, onS: 0, onN: 0, spares: [], spareAuto: 1, trap: 0, jumpDay: -1, rescueDay: -1, adGuardDay: -1, adGuardN: 0, boxAt: 0, refillAt: 0, seen: D.TIERS.map((_, i) => i === 0), goals: null, goalsSeen: -1, goalsDoneSeen: 0, cxNew: false, tut: 0, boots: 0, firstAt: 0, lastAt: 0, playS: 0, seenAt: 0, attDay: -1, attN: 0, rival: -1, sname: null, grave: [], graveTop: null, shards: 0, hone: 0, start: 0, forge: 0, tries: 0, sells: 0, hints: 0, runs: 0, loginAsk: 0, music: 0.5, sfx: 0.9, shake: 1, vib: 1, lang: '' }
let saveTimer = 0
function writeSave() {
  nameCheck()
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    save.savedAt = Date.now()
    const text = JSON.stringify(save)
    if (platform.ready && window.bridge?.storage) window.bridge.storage.set(SAVE_KEY, text).catch(() => {})
    try { localStorage.setItem(SAVE_KEY, text) } catch {}
    idb.set(SAVE_KEY, text)
  }, 250)
}
// third place for the save: IndexedDB. iPhone Safari empties a portal frame's localStorage when the tab closes (user 11-16
// "아이폰 사파리는 들어가면 새것처럼"), so the save is also kept here and the newest of the three places wins.
const idb = {
  open() { return new Promise((res) => { try { const r = indexedDB.open(SAVE_KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null); setTimeout(() => res(null), 1500) } catch { res(null) } }) },
  async get(k) { const db = await this.open(); if (!db) return null; return new Promise((res) => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); setTimeout(() => res(null), 1500) } catch { res(null) } }) },
  async set(k, v) { const db = await this.open(); if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k) } catch {} },
}
try { navigator.storage?.persist?.().catch(() => {}) } catch {}
// where the save came from this start: 'bridge', 'local', 'idb', 'none' (new or wiped) or 'bad'
let loadFrom = 'none'
// a platform call that never answers must not keep the loading screen up (11-21: 17 of 64 Playgama starts ended before game_ready)
const within = (p, ms) => Promise.race([p, new Promise((res) => setTimeout(res, ms))])
async function readSave() {
  if (DEV && Q.has('fresh')) return
  const found = []
  const take = (from, v) => { if (typeof v !== 'string' || !v) return; let at = 0; try { const o = JSON.parse(v); at = o.savedAt || o.lastAt || 1 } catch {}; found.push({ from, v, at }) }
  try { if (platform.ready && window.bridge?.storage) take('bridge', await within(window.bridge.storage.get(SAVE_KEY, false), 3000)) } catch {}
  try { take('local', localStorage.getItem(SAVE_KEY)) } catch {}
  take('idb', await idb.get(SAVE_KEY))
  if (!found.length) return
  found.sort((a, b) => b.at - a.at) // the newest place wins (a stale copy never overwrites a newer one)
  const text = found[0].v; loadFrom = found[0].from
  try {
    const old = JSON.parse(text); Object.assign(save, old); save.seen = D.TIERS.map((_, i) => !!(old.seen?.[i] || i === 0))
    // saves from before play time was kept: about 2 s an upgrade and 35 s a scarecrow run
    if (typeof old.playS !== 'number') save.playS = Math.min(D.NEWCOMER_S, (old.tries || 0) * 2 + (old.runs || 0) * 35)
  } catch { loadFrom = 'bad' }
}
// Every place above lives inside the game frame (games.playgama.net inside playgama.ai), and iPhone Safari empties a
// cross-site frame's storage: 11-16 a live check showed Bridge writes a guest's save to the frame's own localStorage too.
// Only a logged-in Playgama player gets cloud saves (Bridge switches to platform storage on login), so offer the login.
// (user 11-16 "아이폰 저장안되는거 수정한거 맞아??? 안되는데 특히 스워드")
const IOS_FRAME = window.top !== window && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
// Safari engine (every iPhone browser, Mac Safari): Playgama's login reaches the game frame as a guest and authorize()
// opens a blank tab (user 11-16 iPhone photos, logged in on playgama.ai). Safari clearing guest saves is how Safari works,
// so leave it (user "원래 그런거면 내버려둬"), but never offer a login that ends on a blank page.
const WEBKIT = /iP(hone|ad|od)/.test(navigator.userAgent) || (/^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent))
const account = {
  can() { try { return !WEBKIT && platform.ready && !!window.bridge.player?.isAuthorizationSupported && !window.bridge.player.isAuthorized } catch { return false } },
  on() { try { return platform.ready && !!window.bridge.player?.isAuthorized } catch { return false } },
  async login() {
    try { await window.bridge.player.authorize() } catch { return false }
    if (!this.on()) return false
    platform.track('login', { best: save.best, ios: IOS_FRAME })
    // the account may already hold a newer save (played on another device): then load that one
    let cloud = null
    try { cloud = await window.bridge.storage.get(SAVE_KEY, false) } catch {}
    let at = 0
    try { at = cloud ? JSON.parse(cloud).savedAt || 0 : 0 } catch {}
    if (at > (save.savedAt || 0)) {
      try { localStorage.setItem(SAVE_KEY, cloud) } catch {}
      await idb.set(SAVE_KEY, cloud); location.reload(); return true
    }
    save.savedAt = Date.now()
    try { await window.bridge.storage.set(SAVE_KEY, JSON.stringify(save)) } catch {}
    return true
  },
}
// once, on an iPhone in the portal frame, when there is something worth losing (+5)
function askLogin() {
  if (!IOS_FRAME || save.loginAsk || save.best < 5 || !account.can() || BOT || TEST) return
  setTimeout(() => {
    if (save.loginAsk || busy || tut.step || platform.adOpen || !$('modal').classList.contains('hide')) return
    save.loginAsk = 1; writeSave(); platform.track('login_ask', { best: save.best })
    openModal(t('saveLogin'), el('p', 'msg', t('saveAsk')), [
      { label: t('later'), fn: closeModal },
      { label: t('login'), fn: async () => { closeModal(); if (await account.login()) toast(t('saveSafe')) } },
    ])
  }, 1500)
}
// one event per start so the dashboard shows how many returning players lost their save
function trackLoad() {
  let ok = false
  try { localStorage.setItem('su_probe', '1'); ok = localStorage.getItem('su_probe') === '1'; localStorage.removeItem('su_probe') } catch {}
  const t = now(), day = 86400000
  platform.track('save_load', {
    source: loadFrom, boots: save.boots, best: save.best, tries: save.tries,
    days_since_first: save.firstAt ? Math.floor((t - save.firstAt) / day) : -1,
    days_since_last: save.lastAt ? Math.floor((t - save.lastAt) / day) : -1,
    storage_ok: ok, login: account.on(), ios_frame: IOS_FRAME, safari: /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent), in_frame: window.top !== window
  })
  save.boots++; if (!save.firstAt) save.firstAt = t; save.lastAt = t; writeSave()
}

// ---------------------------------------------------------------- platform (Playgama Bridge)
const BOARD = 'best_level', BOARD_DUMMY = 'dummy_damage' // most damage in one dummy run (dummy_best is an older board: dummies broken)
const platform = {
  ready: false, shown: false, audioOn: true, paused: false, adOpen: false, lastAd: 0, actions: 0,
  message(name) { try { window.bridge?.platform?.sendMessage(name) } catch {} },
  // product events (Playgama telemetry guide: stable names, bounded fields)
  track(name, data = {}) { if (!this.ready || TEST) return; try { window.bridge.analytics?.send(name, { build: BUILD, ...data }) } catch {} },
  boardType() {
    if (Q.get('board') === 'fake' || Q.get('board') === 'empty') return 'in_game'
    try { return this.ready ? window.bridge.leaderboards?.type || 'not_available' : 'not_available' } catch { return 'not_available' }
  },
  setScore(score, board = BOARD) { if (this.boardType() === 'not_available' || TEST) return; try { window.bridge.leaderboards.setScore(board, score)?.catch?.(() => {}) } catch {} },
  async init() {
    const bridge = window.bridge
    if (!bridge || window.__noBridge) return
    try {
      bridge.engine = 'javascript'
      const setup = () => {
        this.ready = true
        this.audioOn = bridge.platform.isAudioEnabled !== false
        const ev = bridge.EVENT_NAME
        bridge.platform.on(ev.AUDIO_STATE_CHANGED, (on) => { this.audioOn = on; applyVolume() })
        bridge.platform.on(ev.PAUSE_STATE_CHANGED, (on) => { this.paused = on; applyVolume() })
        bridge.advertisement.on(ev.INTERSTITIAL_STATE_CHANGED, (s) => this.onAd(s))
        bridge.advertisement.on(ev.REWARDED_STATE_CHANGED, (s) => this.onReward(s))
        // Bridge answered after the game was already showing: tell the platform now
        if (this.shown) { this.message('game_ready'); this.message('gameplay_started') }
      }
      // the game starts without Bridge after 8 s and picks it up when it answers (ads, saves, boards from then on)
      await within(bridge.initialize().then(setup).catch((e) => console.warn('bridge', e)), 8000)
    } catch (error) { console.warn('bridge', error) }
  },
  afterAd: null,
  onAd(state) {
    if (state === 'opened') { this.adOpen = true; applyVolume() }
    if (state === 'closed' || state === 'failed') { this.adOpen = false; this.paused = false; applyVolume(); const n = this.afterAd; this.afterAd = null; n?.() }
  },
  rewardDone: null, rewarded: false, rewardClosed: false, rewardWait: 0,
  onReward(state) {
    if (state === 'opened') { this.adOpen = true; applyVolume() }
    // some hosts (Playgama QA tool) send 'rewarded' after 'closed': wait 500 ms after closing before calling it a miss
    const finish = (why) => { const done = this.rewardDone; this.rewardDone = null; clearTimeout(this.rewardWait); done?.(this.rewarded, why); this.rewarded = false }
    if (state === 'rewarded') { this.rewarded = true; if (this.rewardClosed) finish('rewarded') }
    if (state === 'closed' || state === 'failed') {
      this.adOpen = false; this.paused = false; applyVolume() // 11-28: the portal may never lift the pause it sent for the ad (idle gold and sound stayed off)
      if (this.rewarded || state === 'failed') { finish(state); return }
      this.rewardClosed = true; clearTimeout(this.rewardWait); this.rewardWait = setTimeout(() => finish(state), 500)
    }
  },
  // Full-screen ad only after a sell or a scarecrow run is closed, never for the first action of a session, at most one per 3 minutes
  // (a rewarded ad the player chose also resets the clock). next() runs after it closes.
  interstitial(next) {
    this.actions++
    if (!this.ready || this.actions < 2 || now() - this.lastAd < 180000) { next(); return }
    this.lastAd = now(); this.afterAd = next
    try { window.bridge.advertisement.showInterstitial() } catch { this.afterAd = null; next() }
    // a portal that never answers must not leave the game waiting: carry on after 15 s if the ad never opened
    setTimeout(() => { if (this.afterAd === next && !this.adOpen) { this.afterAd = null; next() } }, 15000)
  },
  rewardedAd(done) {
    if (DEV && Q.get('ad') === 'ok') { setTimeout(() => done(true), 300); return }
    if (!this.ready) { setTimeout(() => done(false, 'none'), 250); return }
    this.rewardDone = done; this.rewarded = false; this.rewardClosed = false; this.lastAd = now()
    try { window.bridge.advertisement.showRewarded() } catch { this.rewardDone = null; done(false, 'error') }
    // some portals never answer when no ad is filled: give the button back after 12 s
    setTimeout(() => { if (this.rewardDone === done && !this.adOpen) { this.rewardDone = null; done(false, 'timeout') } }, 12000)
  },
}

// ---------------------------------------------------------------- sound (files only)
const audio = {
  ctx: null, buffers: {}, music: null, sfxGain: null, musicGain: null, master: null, src: null, cur: '', want: 'forge',
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    this.ctx = new Ctx()
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination)
    this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.master)
    this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master)
    applyVolume()
    for (const n of ['click', 'coin', 'deny', 'levelup', 'rare', 'win', 'buy', 'thud', 'whoosh', 'blade', 'metal', 'punch1', 'punch2', 'soft', 'shatter', 'charge', 'success', 'shield']) this.load(n)
    for (const n of ['forge', 'dummy']) this.load(n).then(() => this.playMusic(this.want))
  },
  async load(name) { try { this.buffers[name] = await this.ctx.decodeAudioData(await (await fetch(`audio/${name}.ogg`)).arrayBuffer()) } catch (e) { console.warn('sound', name) } },
  play(name, vol = 1, rate = 1) {
    if (!this.ctx || !this.buffers[name]) return
    const s = this.ctx.createBufferSource(); s.buffer = this.buffers[name]; s.playbackRate.value = rate
    const g = this.ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(this.sfxGain); s.start()
  },
  playMusic(name) {
    this.want = name
    if (this.cur === name && this.src) return
    if (!this.ctx || !this.buffers[name]) return
    this.src?.stop()
    const s = this.ctx.createBufferSource(); s.buffer = this.buffers[name]; s.loop = true; s.connect(this.musicGain); s.start(); this.src = s; this.cur = name
  },
}
function applyVolume() {
  if (!audio.ctx) return
  const silent = !platform.audioOn || platform.adOpen || platform.paused || document.hidden
  audio.master.gain.value = silent ? 0 : 1
  audio.musicGain.gain.value = save.music * 0.45
  audio.sfxGain.gain.value = save.sfx * 0.9
}
document.addEventListener('visibilitychange', () => { applyVolume(); if (document.hidden) perf.reset() })
const buzz = (p) => { if (save.vib && navigator.userActivation?.hasBeenActive) try { navigator.vibrate?.(p) } catch {} }

// ---------------------------------------------------------------- stage (main screen canvas)
const cv = $('stage'), X = cv.getContext('2d')
let W = 0, H = 0, DPR = 1
// slow devices: under 40 fps for 3 s lowers the canvas pixel ratio 2 -> 1.5 -> 1, never back up in the same session
const QUALITY_CAP = [2, 1.5, 1]
const quality = {
  level: 0, sum: 0, n: 0, wait: 0,
  frame(raw) {
    if (document.hidden || this.level >= 2 || !(raw > 0) || raw > 1000) return
    this.sum += raw; this.n++
    if (this.sum < 3000) return
    const fps = this.n / (this.sum / 1000); this.sum = 0; this.n = 0
    if (this.wait > 0) { this.wait--; return }
    if (fps >= 40) return
    this.level++; this.wait = 1; resize()
  },
}
function fit(c, ctx) {
  const r = c.getBoundingClientRect(); DPR = Math.min(QUALITY_CAP[quality.level], window.devicePixelRatio || 1)
  c.width = Math.max(1, Math.round(r.width * DPR)); c.height = Math.max(1, Math.round(r.height * DPR))
  return [r.width, r.height]
}
function resize() { [W, H] = fit(cv, X); fitAll(); if (!$('dummy').classList.contains('hide')) dm.resize(); if (tut.step) tut.place(); else hand.place() }
new ResizeObserver(resize).observe($('stageWrap'))
addEventListener('resize', () => { resize(); placeRank() })

const fx = [] // particles
let shardHold = 0 // shards still flying to the forge button (its count waits for them)
const view = { shake: 0, flash: 0, flashCol: '#fff', stop: 0, banner: null, showLevel: 0, pop: 0, charge: 0, showcaseGone: 0, reform: 0, bubble: 0, gag: null, rip: null, namePop: 0 }
function layout() {
  const portrait = H > W * 0.62
  const sx = W * (portrait ? 0.28 : 0.3), floor = H * 0.9
  const s1 = Math.min(H * 0.7 / 215, W * 0.55 / 70)
  const k = Math.min(H * 0.66 / 165, W * 0.3 / 70)
  return { sx, sy: H * 0.58, s1, bx: W * (portrait ? 0.74 : 0.72), floor, k, numY: Math.max(26, H * 0.04), numSize: clamp(H * 0.13, 30, 76) }
}

// ---------------------------------------------------------------- Baekho actor
const actor = { flip: false, pose: { ...POSES.guard }, from: null, seg: null, segT: 0, queue: [], sword: 0, base: 'guard', idleT: 2.5, trail: [], face2: null, faceT: 0, blinkT: 3, swordAlpha: 1, flourish: 0 }
function act(segs, base) { actor.queue = segs.slice(); actor.seg = null; if (base) actor.base = base; nextSeg(actor) }
function nextSeg(a) {
  a.seg = a.queue.shift() || null; a.segT = 0; a.from = { ...a.pose }
  if (a.seg?.start) a.seg.start()
}
const EASE = { snap: (k) => 1 - Math.pow(1 - k, 4), inout: (k) => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, out: (k) => 1 - (1 - k) * (1 - k), lin: (k) => k }
function stepActor(a, dt, T, stopRef) {
  if (a.faceT > 0) { a.faceT -= dt; if (a.faceT <= 0) a.face2 = null }
  a.blinkT -= dt; if (a.blinkT < -0.12) a.blinkT = rnd(2, 4.5)
  if (a.seg) {
    a.segT += dt
    const k = clamp(a.segT / a.seg.d, 0, 1)
    a.pose = lerpPose(a.from, POSES[a.seg.to], (EASE[a.seg.ease] || EASE.inout)(k))
    if (k >= 1) { const s = a.seg; s.end?.(); if (s.stop) stopRef.stop = Math.max(stopRef.stop, s.stop); if (a.seg === s) nextSeg(a) }
  } else {
    const base = POSES[a.base] || POSES.guard
    const b = a.base === 'guard' ? lerpPose(base, POSES.breathe, (Math.sin(T * 2.2) + 1) / 2) : { ...base, hy: base.hy + Math.sin(T * 2.6) * 1.2 }
    a.pose = lerpPose(a.pose, b, Math.min(1, dt * 8))
  }
}
function idleFlourish() {
  if (actor.seg || actor.base !== 'guard' || busy) return
  const n = actor.flourish++ % 3
  if (n === 0) act([{ to: 'high', d: 0.4 }, { to: 'slash', d: 0.11, ease: 'snap', fast: 1, start: () => audio.play('whoosh', 0.18, 1.1) }, { to: 'slash', d: 0.22 }, { to: 'guard', d: 0.5 }])
  else if (n === 1) act([{ to: 'pull', d: 0.35 }, { to: 'thrust', d: 0.1, ease: 'snap', fast: 1, start: () => audio.play('whoosh', 0.15, 1.3) }, { to: 'thrust', d: 0.2 }, { to: 'guard', d: 0.45 }])
  else act([{ to: 'low', d: 0.45 }, { to: 'high', d: 0.5 }, { to: 'guard', d: 0.45 }])
}

// ---------------------------------------------------------------- particles
function burst(x, y, n, col, speed = 260, life = 0.7, size = 4) { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(0.3, 1) * speed; fx.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, life, t: 0, col, size: rnd(0.6, 1.4) * size }) } }
function ring(x, y, col, r = 60, life = 0.45) { fx.push({ k: 'ring', x, y, r, life, t: 0, col }) }
function shards(x0, y0, x1, y1, col, n = 14) {
  for (let i = 0; i < n; i++) { const u = Math.random(), x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; fx.push({ k: 'shard', x, y, vx: rnd(-220, 220), vy: rnd(-380, -60), rot: rnd(0, 6), vr: rnd(-14, 14), life: rnd(0.8, 1.3), t: 0, col, w: rnd(5, 12), h: rnd(3, 6) }) }
}
function stepFx(list, dt) {
  for (const p of list) { p.t += dt; if (p.k === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt } else if (p.k === 'spark' || p.k === 'shard') { p.vy += 900 * dt * (p.k === 'shard' ? 1 : 0.5); p.x += p.vx * dt; p.y += p.vy * dt; if (p.rot !== undefined) p.rot += p.vr * dt } }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].t >= list[i].life) list.splice(i, 1)
}
function drawFx(C, list) {
  for (const p of list) {
    const k = p.t / p.life
    if (p.k === 'spark') { C.globalAlpha = 1 - k; C.fillStyle = p.col; C.beginPath(); C.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, 7); C.fill() }
    if (p.k === 'shard') { C.save(); C.translate(p.x, p.y); C.rotate(p.rot); C.globalAlpha = 1 - k * k; C.fillStyle = p.col; C.strokeStyle = INK; C.lineWidth = 2; C.beginPath(); C.moveTo(-p.w / 2, -p.h / 2); C.lineTo(p.w / 2, 0); C.lineTo(-p.w / 2, p.h / 2); C.closePath(); C.fill(); C.stroke(); C.restore() }
    if (p.k === 'puff') { C.globalAlpha = 0.75 * (1 - k); C.fillStyle = '#e6e3f0'; C.strokeStyle = INK; C.lineWidth = 2; C.beginPath(); C.arc(p.x, p.y, p.size * (1 + k * 1.2), 0, 7); C.fill(); C.stroke() }
    if (p.k === 'ring') { C.globalAlpha = 1 - k; C.strokeStyle = p.col; C.lineWidth = 8 * (1 - k) + 1; C.beginPath(); C.arc(p.x, p.y, p.r * (0.3 + k * 1.2), 0, 7); C.stroke() }
  }
  C.globalAlpha = 1
}
// the online chip sits over the stage's lower left: fade it while a banner shows (11-21: it hid the ZER of ZERBROCHEN!)
let bannerDim = 0
function banner(text, col, big = 1) { view.banner = { text, col, t: 0, big }; const c = $('onChip'); c.classList.add('dim'); clearTimeout(bannerDim); bannerDim = setTimeout(() => c.classList.remove('dim'), 1150) }
function drawBanner(C, b, cx, cy, size) {
  if (!b) return
  const life = 1.15; if (b.t > life) return
  const k = b.t < 0.12 ? b.t / 0.12 : 1, s = (b.t < 0.12 ? 0.4 + k * 0.75 : 1.15 - Math.min(0.15, (b.t - 0.12) * 0.6)) * b.big
  C.save(); C.translate(cx, cy - Math.max(0, b.t - 0.8) * 60); C.scale(s, s); C.rotate(-0.04)
  C.globalAlpha = b.t > life - 0.25 ? (life - b.t) / 0.25 : 1
  C.font = `900 ${size}px ${getComputedStyle(document.body).fontFamily}`; C.textAlign = 'center'; C.textBaseline = 'middle'
  if (!b.tw) b.tw = C.measureText(b.text).width
  const m = 1.15 * b.big, bw = (b.tw + size * 0.22) * m, bh = size * 1.2 * m, by = cy - Math.max(0, b.t - 0.8) * 60 // 12-10: onlookers step out from under it
  b.box = { x: cx - bw / 2, y: by - bh / 2, w: bw, h: bh }
  C.lineJoin = 'round'; C.lineWidth = size * 0.22; C.strokeStyle = INK; C.strokeText(b.text, 0, 0)
  C.fillStyle = b.col; C.fillText(b.text, 0, 0)
  C.restore()
}

// ---------------------------------------------------------------- break gags (11-26 user "예")
// A sword breaks → Baekho blames something, a different gag each time (a shuffled bag, never the same twice in a row):
// an excuse bubble, a fall, the blade landing in a scarecrow or in the crowd, a hammer that bounces back, the laughing imp.
// All of it is over in 1.5 s and the next tap cuts it short. No number changes here.
const GAGS = ['slip', 'forge', 'fall', 'aim', 'fans', 'hammer', 'imp', 'cry', 'sulk', 'warm', 'combo']
const GAG_SAY = { slip: 'gagSlip', forge: 'gagForge', fall: 'gagFloor', aim: 'gagAim', fans: 'gagFans', imp: 'gagImp', cry: 'gagCry', sulk: 'gagNext', warm: 'gagWarm' }
let gagBag = [], gagLast = ''
function gagPick() {
  if (DEV && GAGS.includes(Q.get('gag'))) return Q.get('gag')
  if (!gagBag.length) { gagBag = GAGS.slice().sort(() => Math.random() - 0.5); if (gagBag[0] === gagLast) gagBag.push(gagBag.shift()) }
  return (gagLast = gagBag.shift())
}
function endGag() { view.gag = null; actor.flip = false }
function startGag(L, col, k = gagPick()) {
  const g = view.gag = { k, t: 0, L, col, say: GAG_SAY[k] ? t(GAG_SAY[k]) : '', sayAt: 0.2, end: 1.5, hit: 0 }
  const face = (f, s = 1) => () => { actor.face2 = f; actor.faceT = s }
  const snd = (n, v, r) => () => audio.play(n, v, r)
  const fin = [{ to: 'grab', d: 0.2, end: () => { actor.flip = false; actor.sword = save.level; actor.swordAlpha = 0; view.reform = 1; const l = layout(); burst(l.sx, l.sy, 14, '#ffffff', 160) } }, { to: 'guard', d: 0.3 }]
  const hit = (n) => () => { audio.play(n % 2 ? 'punch1' : 'punch2', 0.55, 1.05); view.shake = Math.max(view.shake, 0.25) }
  const seq = {
    slip: [{ to: 'shrug', d: 0.2, start: face('shock', 0.35) }, { to: 'shrug', d: 0.75, start: face('happy', 0.8) }],
    forge: [{ to: 'point', d: 0.16, ease: 'snap', start: face('fierce', 1) }, { to: 'point', d: 0.74 }],
    fall: [{ to: 'trip', d: 0.12, ease: 'snap', start: face('shock', 1.2) }, { to: 'fallen', d: 0.16, ease: 'snap', end: () => { view.shake = Math.max(view.shake, 0.5); audio.play('thud', 0.7, 0.8) } }, { to: 'fallen', d: 0.42 }, { to: 'stagger', d: 0.16 }],
    aim: [{ to: 'stagger', d: 0.14, start: face('shock', 0.5) }, { to: 'point', d: 0.2, start: face('happy', 0.9) }, { to: 'point', d: 0.56 }],
    fans: [{ to: 'stagger', d: 0.14, start: face('shock', 0.5) }, { to: 'shrug', d: 0.2, start: face('happy', 0.9) }, { to: 'shrug', d: 0.56 }],
    hammer: [{ to: 'throwBack', d: 0.18, start: face('fierce', 0.7) }, { to: 'throwFwd', d: 0.1, ease: 'snap', start: snd('whoosh', 0.4, 0.8) }, { to: 'throwFwd', d: 0.55 }, { to: 'facepalm', d: 0.14, ease: 'snap', start: face('shock', 0.6) }],
    imp: [{ to: 'stompL', d: 0.1, start: face('fierce', 1.1) }, { to: 'stompR', d: 0.1 }, { to: 'point', d: 0.14, ease: 'snap' }, { to: 'point', d: 0.62 }],
    cry: [{ to: 'cry', d: 0.18, start: face('shock', 1) }, { to: 'cry', d: 0.78 }],
    sulk: [{ to: 'sit', d: 0.2, start: () => { actor.flip = true } }, { to: 'sit', d: 0.76 }],
    warm: [{ to: 'stompL', d: 0.11, start: face('fierce', 1), end: hit(1) }, { to: 'stompR', d: 0.11, end: hit(2) }, { to: 'stompL', d: 0.11, end: hit(1) }, { to: 'stompR', d: 0.11, end: hit(2) }, { to: 'shrug', d: 0.18, start: face('happy', 0.6) }, { to: 'shrug', d: 0.32 }],
    combo: [{ to: 'fists', d: 0.14 }, { to: 'jabL', d: 0.08, ease: 'snap', end: hit(1), start: face('fierce', 1.3) }, { to: 'fists', d: 0.1 }, { to: 'jabR', d: 0.08, ease: 'snap', end: hit(2) }, { to: 'fists', d: 0.1 },
      { to: 'kickPrep', d: 0.1 }, { to: 'kick', d: 0.09, ease: 'snap', end: hit(3), stop: 0.05 }, { to: 'kick', d: 0.14 }],
  }[k]
  act([...seq, ...fin], 'guard')
}
const gagEase = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3)
const lerp = (a, b, u) => a + (b - a) * u
// a jagged piece of the broken blade
function drawChunk(C, x, y, rot, s, col) {
  C.save(); C.translate(x, y); C.rotate(rot); C.scale(s, s)
  C.fillStyle = col; C.strokeStyle = INK; C.lineWidth = 3; C.lineJoin = 'round'
  C.beginPath(); C.moveTo(-20, -6); C.lineTo(-13, -1); C.lineTo(-22, 2); C.lineTo(-15, 6); C.lineTo(18, 6); C.lineTo(32, 0); C.lineTo(18, -6); C.closePath(); C.fill(); C.stroke()
  C.strokeStyle = 'rgba(255,255,255,0.8)'; C.lineWidth = 2; C.beginPath(); C.moveTo(-10, -2.5); C.lineTo(20, -2.5); C.stroke()
  C.restore()
}
function drawHammer(C, x, y, rot, s) {
  C.save(); C.translate(x, y); C.rotate(rot); C.scale(s, s); C.strokeStyle = INK; C.lineWidth = 3; C.lineJoin = 'round'
  C.fillStyle = '#a0632e'; C.beginPath(); C.rect(-3.5, -6, 7, 40); C.fill(); C.stroke()
  C.fillStyle = '#aeb6c6'; C.beginPath(); C.rect(-15, -18, 30, 15); C.fill(); C.stroke()
  C.fillStyle = 'rgba(255,255,255,0.6)'; C.fillRect(-12, -15, 24, 3)
  C.restore()
}
function drawStars(C, x, y, s, t) {
  for (let i = 0; i < 3; i++) {
    const a = t * 9 + i * 2.1, px = x + Math.cos(a) * 24 * s, py = y + Math.sin(a) * 7 * s
    C.save(); C.translate(px, py); C.rotate(a); C.fillStyle = '#ffd23f'; C.strokeStyle = INK; C.lineWidth = 2; C.beginPath()
    for (let j = 0; j < 10; j++) { const r = (j % 2 ? 3.2 : 7.5) * s, b = j * Math.PI / 5 - Math.PI / 2; C.lineTo(Math.cos(b) * r, Math.sin(b) * r) }
    C.closePath(); C.fill(); C.stroke(); C.restore()
  }
}
// the imp who laughs at every break (the player gets someone to blame)
function drawImp(C, x, y, s, t) {
  C.save(); C.translate(x, y + Math.abs(Math.sin(t * 22)) * -5 * s); C.scale(s, s); C.strokeStyle = INK; C.lineWidth = 3.5; C.lineJoin = 'round'
  C.fillStyle = '#ff8a3a'; for (const d of [-1, 1]) { C.beginPath(); C.moveTo(d * 8, -30); C.quadraticCurveTo(d * 16, -46, d * 20, -44); C.quadraticCurveTo(d * 17, -34, d * 15, -26); C.closePath(); C.fill(); C.stroke() }
  C.fillStyle = '#a77bff'; C.beginPath(); C.ellipse(0, -18, 21, 19, 0, 0, 7); C.fill(); C.stroke()
  C.lineWidth = 3; for (const d of [-1, 1]) { C.beginPath(); C.arc(d * 8, -22, 4, Math.PI + 0.4, -0.4); C.stroke() } // laughing eyes
  C.fillStyle = '#fff'; C.beginPath(); C.moveTo(-11, -12); C.quadraticCurveTo(0, -2, 11, -12); C.closePath(); C.fill(); C.stroke()
  C.fillStyle = '#ff6b8a'; C.beginPath(); C.ellipse(3, -7, 4, 5, 0.2, 0, 7); C.fill(); C.stroke() // tongue
  C.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.6; C.beginPath(); C.moveTo(-26 * Math.cos(a), -18 + 26 * Math.sin(a)); C.lineTo(-33 * Math.cos(a), -18 + 33 * Math.sin(a)); C.stroke() }
  C.restore()
}
function drawFan(C, x, y, s, col, jump) {
  C.save(); C.translate(x, y - jump); C.scale(s, s); C.strokeStyle = INK; C.lineWidth = 3.5; C.fillStyle = col
  for (const d of [-1, 1]) { C.beginPath(); C.arc(d * 11, -26, 6, 0, 7); C.fill(); C.stroke() }
  C.beginPath(); C.arc(0, -12, 18, 0, 7); C.fill(); C.stroke()
  C.fillStyle = INK; for (const d of [-1, 1]) { C.beginPath(); C.arc(d * 6, -14, 2.6, 0, 7); C.fill() }
  C.restore()
}
// one frame of the gag props (inside the stage shake), the excuse bubble comes later on top
function drawGag(C, Ly, back) {
  const g = view.gag; if (!g || back !== (g.k === 'aim')) return // the scarecrow stands behind Baekho, the rest in front
  const u = g.t, k = Ly.k, j = joints(actor.pose), fd = actor.flip ? 1 : -1
  const head = [Ly.bx + fd * j.head[0] * k, Ly.floor + j.head[1] * k], hand = [Ly.bx + fd * j.rh[0] * k, Ly.floor + j.rh[1] * k]
  const out = clamp((g.end - 0.3 - u) / 0.3, 0, 1), pop = gagEase(u / 0.22) * out // props come in fast and leave in the last 0.3 s
  const mid = lerp(Ly.sx, Ly.bx, 0.44)
  const fly = (a, b, u0, u1, hgt) => { const v = clamp((u - u0) / (u1 - u0), 0, 1); return [lerp(a[0], b[0], v), lerp(a[1], b[1], v) - Math.sin(Math.PI * v) * hgt, v] }
  if (g.k === 'aim' || g.k === 'fans') {
    const from = [Ly.sx, Ly.sy - 10 * k]
    let to, s = k * 0.72
    if (g.k === 'aim') {
      const wob = g.hit ? Math.sin((u - g.hit) * 30) * Math.exp(-(u - g.hit) * 5) * 0.18 : 0
      C.save(); C.beginPath(); C.rect(-20, -20, W + 40, Ly.floor + 20); C.clip()
      drawDummy(C, mid, Ly.floor + (1 - pop) * 175 * s, s, wob, 0); C.restore()
      to = [mid + Math.sin(wob) * 60 * s, Ly.floor + (1 - pop) * 175 * s - 64 * s]
    } else {
      const fans = [[mid - 52 * k, '#f2b56b'], [mid, '#8fd1ff'], [mid + 52 * k, '#ff9ec7']]
      const base = H + 4 * k - pop * 30 * k
      fans.forEach(([x, col], i) => drawFan(C, x, base, k * 1.05, col, g.hit && i !== 1 ? Math.abs(Math.sin((u - g.hit) * 14 + i)) * 10 * k * out : 0))
      // the middle fan holds up a sign: the blade lands in it
      const sy = base - 70 * k
      C.save(); C.strokeStyle = INK; C.lineWidth = 3.5; C.fillStyle = '#a0632e'; C.beginPath(); C.rect(mid - 3 * k, sy, 6 * k, 50 * k); C.fill(); C.stroke()
      C.fillStyle = '#fff6dc'; roundRect(C, mid - 30 * k, sy - 30 * k, 60 * k, 34 * k, 6 * k); C.fill(); C.stroke(); C.restore()
      to = [mid, sy - 13 * k]
    }
    const [x, y, v] = fly(from, to, 0.08, 0.42, 90 * k)
    if (v >= 1 && !g.hit) { g.hit = u; audio.play('metal', 0.6, 0.8); audio.play('thud', 0.5, 1.2); burst(to[0], to[1], 10, '#f0c56a', 160) }
    const rot = v < 1 ? u * 22 : Math.atan2(to[1] - from[1], to[0] - from[0]) + 0.5
    C.save(); C.globalAlpha = out; drawChunk(C, v < 1 ? x : to[0] - Math.cos(rot) * 10 * k, v < 1 ? y : to[1] - Math.sin(rot) * 10 * k, rot, k * 1.1, g.col); C.restore()
  } else if (g.k === 'hammer') {
    const anvil = [Ly.sx + 20 * Ly.s1, Ly.floor - 47 * Ly.s1]
    if (u < 0.28) drawHammer(C, hand[0], hand[1], -2.6 + u * 4, k * 0.9)
    else {
      const [x, y] = u < 0.55 ? fly(hand, anvil, 0.28, 0.55, 60 * k) : fly(anvil, head, 0.55, 0.84, 110 * k)
      if (u >= 0.55 && g.hit < 1) { g.hit = 1; audio.play('metal', 0.8, 1.1); burst(anvil[0], anvil[1], 14, '#ffd23f', 240) }
      if (u >= 0.84 && g.hit < 2) { g.hit = 2; audio.play('punch2', 0.7, 0.8); view.shake = Math.max(view.shake, 0.4) }
      if (g.hit < 2) drawHammer(C, x, y, u * 26, k * 0.9)
      else { C.save(); C.globalAlpha = out; drawStars(C, head[0], head[1] - 26 * k, k, u); C.restore() }
    }
  } else if (g.k === 'fall') {
    if (u > 0.28) { C.save(); C.globalAlpha = out; drawStars(C, head[0], head[1] - 20 * k, k, u); C.restore() }
  } else if (g.k === 'imp') {
    const top = Ly.floor - 45 * Ly.s1 // it pops up out of the anvil, where the sword just was
    C.save(); C.beginPath(); C.rect(-20, -20, W + 40, top + 20); C.clip(); drawImp(C, Ly.sx + 6 * Ly.s1, top + (1 - pop) * 70 * k, k * 1.3, u); C.restore()
  } else if (g.k === 'forge') {
    if (u > 0.25 && u < 0.9 && Math.random() < 0.5) fx.push({ k: 'puff', x: Ly.sx + rnd(-20, 20) * Ly.s1, y: Ly.floor - 46 * Ly.s1, vx: rnd(-20, 20), vy: rnd(-90, -50), life: 0.7, t: 0, size: rnd(6, 10) * k })
  } else if (g.k === 'warm') {
    if (u > 0.1 && u < 1.0 && Math.random() < 0.45) for (const d of [-1, 1]) fx.push({ k: 'puff', x: head[0] + d * 16 * k, y: head[1] - 18 * k, vx: d * rnd(20, 50), vy: rnd(-120, -70), life: 0.55, t: 0, size: rnd(5, 8) * k })
  } else if (g.k === 'cry') {
    if (u > 0.16 && u < 1.0) for (const d of [-1, 1]) fx.push({ k: 'spark', x: head[0] + d * 7 * k, y: head[1] + 2 * k, vx: d * rnd(110, 190), vy: rnd(-230, -150), life: 0.5, t: 0, col: '#7fd8ff', size: rnd(2.5, 4) * k })
  } else if (g.k === 'sulk') {
    const cx = head[0], cy = head[1] - 46 * k
    C.save(); C.globalAlpha = pop; C.strokeStyle = '#7fd8ff'; C.lineWidth = 2.5 * k
    for (let i = 0; i < 4; i++) { const ox = (i - 1.5) * 9 * k, oy = ((u * 160 + i * 23) % 40) * k; C.beginPath(); C.moveTo(cx + ox, cy + 8 * k + oy); C.lineTo(cx + ox - 2 * k, cy + 15 * k + oy); C.stroke() }
    C.fillStyle = '#6a7088'; C.strokeStyle = INK; C.lineWidth = 3
    C.beginPath(); C.arc(cx - 14 * k, cy, 10 * k, 0, 7); C.arc(cx, cy - 6 * k, 13 * k, 0, 7); C.arc(cx + 14 * k, cy, 10 * k, 0, 7); C.fill()
    C.restore()
  }
}
// the excuse bubble over Baekho's head, sized to fit any language (gag_check.mjs reads view.gag.box)
function drawSay(C, Ly) {
  const g = view.gag; if (!g?.say || g.t < g.sayAt) return
  const k = Ly.k, j = joints(actor.pose), fd = actor.flip ? 1 : -1
  const hx = Ly.bx + fd * j.head[0] * k, hy = Ly.floor + j.head[1] * k
  let fs = clamp(H * 0.045, 14, 24)
  C.save(); C.font = `900 ${fs}px ${FONT}`
  let tw = C.measureText(g.say).width; const maxW = Math.min(W * 0.5, 340) - 24
  if (tw > maxW) { fs = Math.max(10, fs * maxW / tw); C.font = `900 ${fs}px ${FONT}`; tw = C.measureText(g.say).width }
  const bw = tw + 24, bh = fs + 18, s = 0.6 + 0.4 * gagEase((g.t - g.sayAt) / 0.12)
  let bx = clamp(hx, bw / 2 + 6, W - bw / 2 - 6), by = Math.max(6 + bh / 2, hy - 34 * k - bh / 2 - 12)
  // 12-18 never under a stage button (phone portrait: the first-goal chip top right); beside or below it, covering as little of
  // the level, its name pill and the next-sword card as it can, near his head
  const chips = rvChips()
  const ov = (x, y, b) => Math.max(0, Math.min(x + bw / 2, b.x + b.w) - Math.max(x - bw / 2, b.x)) * Math.max(0, Math.min(y + bh / 2, b.y + b.h) - Math.max(y - bh / 2, b.y))
  if (chips.some((c) => ov(bx, by, c))) {
    const ch = clamp(H * 0.26, 58, 120), cw = ch * 0.66, soft = [{ x: W * 0.59 - cw / 2 - 6, y: 0, w: cw + 12, h: Math.max(8, H * 0.04) + ch + 10 }]
    if (view.pillBox) soft.push(view.pillBox)
    const cand = []; for (let n = 0; n < 8; n++) { const y = by + n * bh * 0.5; cand.push([bx, y]); for (const c of chips) cand.push([c.x - bw / 2 - 2, y], [c.x + c.w + bw / 2 + 2, y]) }
    for (const c of chips) cand.push([bx, c.y + c.h + bh / 2 + 2])
    let best = null, bs = 1e18
    for (let [x, y] of cand) {
      x = clamp(x, bw / 2 + 6, W - bw / 2 - 6); y = clamp(y, bh / 2 + 6, H - bh / 2 - 6)
      const sc = chips.reduce((n, c) => n + ov(x, y, c), 0) * 1e5 + soft.reduce((n, c) => n + ov(x, y, c), 0) + Math.hypot(x - hx, y - by) * 2
      if (sc < bs) { bs = sc; best = [x, y] }
    }
    ;[bx, by] = best
  }
  g.box = { x: bx - bw / 2, y: by - bh / 2, w: bw, h: bh, fs, W, H }
  C.globalAlpha = clamp((g.end - 0.15 - g.t) / 0.2, 0, 1)
  C.translate(bx, by); C.scale(s, s)
  C.fillStyle = '#ffffff'; C.strokeStyle = INK; C.lineWidth = 3.5; C.lineJoin = 'round'
  const tx = clamp(hx - bx, -bw / 2 + 14, bw / 2 - 14)
  roundRect(C, -bw / 2, -bh / 2, bw, bh, bh / 2); C.fill(); C.stroke()
  C.beginPath(); C.moveTo(tx - 8, bh / 2 - 2); C.lineTo(tx + 2, bh / 2 + 12); C.lineTo(tx + 8, bh / 2 - 2); C.closePath(); C.fill(); C.stroke()
  C.fillStyle = '#ffffff'; C.fillRect(tx - 7, bh / 2 - 4, 14, 4)
  C.fillStyle = INK; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillText(g.say, 0, 1)
  C.restore()
}

// ---------------------------------------------------------------- 12-10 onlookers (user 12-10, a scene for videos)
// One more onlooker per D.CROWD_STEP levels of the sword in hand, up to D.CROWD_MAX, only where the stage has room: never over
// the sword, its number, Baekho, the next-sword card or a stage button. Three kinds of places: 'back' stands on the floor behind
// the sword and Baekho (drawn behind them), 'front' peeks up from the bottom edge, 'side' peeks in from the left or right edge.
// A success makes them hop and clap (higher levels: higher, more hops, arms up, confetti), a guarded fail makes them flinch,
// a break makes them cover their mouths; then the ones the new level no longer earns shake their heads and leave, and a fall to
// a level that earns nobody sends everyone running. tools/crowd_check.mjs reads crowd.check().
const CROWD_COL = ['#f2b56b', '#8fd1ff', '#ff9ec7', '#a5e887', '#c9a7ff', '#ffd86b', '#7fe0d0', '#ff9f80']
const crowd = { list: [], slots: [], key: '', scanT: 0, hold: 0, joinT: 0, n: 0, mood: '', moodT: 0 }
const crowdWant = () => Math.min(D.CROWD_MAX, Math.floor(view.showLevel / D.CROWD_STEP))
const crowdS = (Ly) => clamp(Ly.k * 0.62, 0.45, 1.25)
const crowdBox = (kind, x, y, s) => kind === 'back' ? { x: x - 18 * s, y: y - 64 * s, w: 36 * s, h: 64 * s } : kind === 'front' ? { x: x - 18 * s, y: y - 40 * s, w: 36 * s, h: 40 * s } : { x: x < 1 ? 0 : x - 34 * s, y: y - 24 * s, w: 34 * s, h: 46 * s }
const hitAny = (b, list) => list.some((k) => b.x < k.x + k.w && b.x + b.w > k.x && b.y < k.y + k.h && b.y + b.h > k.y)
// what the onlookers must leave in view (canvas px): stage buttons and chips, the sword column with its number, Baekho, the next card
function stageKeepOut(Ly) {
  const r = cv.getBoundingClientRect(), out = []
  for (const id of ['jumpBtn', 'firstChip', 'dgBand', 'onChip']) {
    const e = $(id); if (!e || e.classList.contains('hide')) continue
    const b = e.getBoundingClientRect(); if (b.width && b.height) out.push({ x: b.left - r.left - 6, y: b.top - r.top - 6, w: b.width + 12, h: b.height + 12, id })
  }
  const sw = Math.max(52 * Ly.s1, Ly.numSize * 1.25)
  out.push({ x: Ly.sx - sw, y: 0, w: sw * 2, h: Ly.floor - 3, id: 'sword' })
  out.push({ x: Ly.bx - 84 * Ly.k, y: Ly.floor - 180 * Ly.k, w: 122 * Ly.k, h: 180 * Ly.k - 3, id: 'baekho' })
  const ch = clamp(H * 0.26, 58, 120), cw = ch * 0.66
  out.push({ x: W * 0.59 - cw / 2 - 6, y: 0, w: cw + 12, h: Math.max(8, H * 0.04) + ch + 10, id: 'next' })
  if (!rivalLay(Ly).hide) out.push(rivalBox(Ly))
  if (grave.box) out.push({ ...grave.box, id: 'grave' }) // 12-18 the tombstone stays readable
  return out
}
function crowdSlots(Ly) {
  const s = crowdS(Ly), keep = stageKeepOut(Ly), mid = (Ly.sx + Ly.bx) / 2, got = []
  const add = (kind, x, y, rank) => { const b = crowdBox(kind, x, y, s); if (b.x >= 0 && b.x + b.w <= W + 0.5 && b.y >= 0 && b.y + b.h <= H + 0.5 && !hitAny(b, keep)) got.push({ kind, x, y, rank }) }
  for (let x = 20 * s; x <= W - 20 * s; x += 38 * s) add('back', x, Ly.floor, Math.abs(x - mid))
  for (let x = 20 * s; x <= W - 20 * s; x += 40 * s) add('front', x, H, 1e4 + Math.abs(x - mid))
  for (const x of [0, W]) for (let y = Ly.floor - 30 * s; y >= 30 * s; y -= 56 * s) add('side', x, y, 2e4 + Math.abs(y - H * 0.55))
  got.sort((a, b) => a.rank - b.rank)
  const per = { 0: 0, [W]: 0 } // at most three heads peek in at each edge (a taller stack reads as a totem pole)
  return got.filter((sl) => sl.kind !== 'side' || ++per[sl.x] <= 3)
}
// where a person comes from and goes to: the nearest side for the floor, below for the front row, beyond its edge for the side
function crowdOff(p, s) { const sl = p.slot; return sl.kind === 'back' ? [p.x < W / 2 ? -30 * s : W + 30 * s, sl.y] : sl.kind === 'front' ? [sl.x, H + 60 * s] : [sl.x < 1 ? -46 * s : W + 46 * s, sl.y] }
function crowdJoin(slot, s) {
  const p = { id: crowd.n, col: CROWD_COL[crowd.n++ % CROWD_COL.length], slot, st: 'in', x: slot.x, y: slot.y, jd: 0, jt: 9, jn: 0, jh: 0, clap: 0, up: false, shock: 0, shake: 0, happy: 0, blink: rnd(1, 4), seed: Math.random() }
  ;[p.x, p.y] = crowdOff(p, s)
  crowd.list.push(p)
}
function crowdLeave(p, how) { if (p.st === 'out') return; p.st = 'out'; p.how = how; if (how === 'shake') p.shake = 0.75; p.clap = 0; p.up = false; p.happy = 0; p.shock = how === 'run' ? 9 : 0 }
// success: everybody hops and claps, a new best or a high level hops higher and longer with arms up and confetti
function crowdCheer(L, best) {
  const big = clamp((L - 5) / 35, 0, 1)
  for (const p of crowd.list) if (p.st !== 'out') Object.assign(p, { jd: rnd(0, 0.16), jt: 0, jn: 1 + (L >= 20) + (L >= 40 || best), jh: 8 + 26 * big + (best ? 6 : 0), clap: 0.8 + big * 1.2, up: L >= 15 || best, happy: 1.2 + big, shock: 0 })
  if (L >= 30 || (best && L >= 10)) { const Ly = layout(), s = crowdS(Ly); setTimeout(() => { for (const p of crowd.list) if (p.st !== 'out') burst(p.x, p.y - 58 * s, 7, p.col, 200, 0.8, 3.5) }, 200) }
}
// a fail: a flinch (guarded) or hands over the mouth (broken); nobody leaves until the gasp is over
function crowdGasp(broken) {
  for (const p of crowd.list) if (p.st !== 'out') Object.assign(p, { jd: rnd(0, 0.08), jt: 0, jn: 1, jh: 6, clap: 0, up: false, happy: 0, shock: broken ? 1.0 + rnd(0, 0.3) : 0.6 })
  if (broken) { crowd.hold = 0.95; crowd.mood = 'break'; crowd.moodT = 3 }
}
// 12-10 (총괄 photo check: the break banner sat right on an onlooker): while a banner is up, the back / front-row onlookers
// under it step to its nearer side and come back when it is gone
function crowdDodge(s) {
  const b = view.banner, m = new Map()
  if (!b?.box || b.t > 1.15) return m
  const k = b.box, c = k.x + k.w / 2, L = [], R = []
  for (const p of crowd.list) if (p.st !== 'out' && p.slot.kind !== 'side' && hitAny(crowdBox(p.slot.kind, p.slot.x, p.slot.y, s), [k])) (p.slot.x < c ? L : R).push(p)
  L.sort((a, b) => b.slot.x - a.slot.x); R.sort((a, b) => a.slot.x - b.slot.x)
  L.forEach((p, i) => m.set(p, [Math.max(20 * s, k.x - 20 * s - i * 30 * s), p.slot.y]))
  R.forEach((p, i) => m.set(p, [Math.min(W - 20 * s, k.x + k.w + 20 * s + i * 30 * s), p.slot.y]))
  return m
}
function stepCrowd(dt, Ly) {
  const s = crowdS(Ly), key = `${Math.round(W)}x${Math.round(H)}`
  crowd.scanT -= dt
  if (key !== crowd.key || crowd.scanT <= 0) {
    const snap = key !== crowd.key; crowd.key = key; crowd.scanT = 0.5; crowd.slots = crowdSlots(Ly)
    // a person keeps a place that is still free; one whose place is gone moves to the best free one (or leaves when there is none)
    const free = crowd.slots.slice()
    for (const p of crowd.list) { if (p.st === 'out') continue; const i = free.findIndex((f) => f.kind === p.slot.kind && Math.abs(f.x - p.slot.x) < 2 && Math.abs(f.y - p.slot.y) < 2); p.keep = i >= 0; if (i >= 0) { p.slot = free[i]; free.splice(i, 1) } }
    for (const p of crowd.list) { if (p.st === 'out' || p.keep) continue; if (free.length) { p.slot = free.shift(); if (snap) [p.x, p.y] = [p.slot.x, p.slot.y] } else crowdLeave(p, 'walk') }
  }
  if (crowd.hold > 0) crowd.hold -= dt
  if (crowd.moodT > 0) { crowd.moodT -= dt; if (crowd.moodT <= 0) crowd.mood = '' }
  const here = crowd.list.filter((p) => p.st !== 'out'), want = Math.min(crowdWant(), crowd.slots.length)
  if (crowd.hold <= 0 && !busy) {
    if (here.length > want) { const run = want === 0 && crowd.mood === 'break'; for (const p of here.slice(want)) crowdLeave(p, run ? (p.id % 3 === 0 ? 'shake' : 'run') : crowd.mood === 'break' && p.id % 3 !== 2 ? 'shake' : 'walk') }
    else if (here.length < want) {
      crowd.joinT -= dt
      if (crowd.joinT <= 0) { const used = here.map((p) => p.slot), f = crowd.slots.find((sl) => !used.includes(sl)); if (f) { crowd.joinT = 0.28; crowdJoin(f, s) } }
    }
  }
  const walk = H * (0.75 + 0.25 * s), runV = H * 0.6, dodge = crowdDodge(s)
  for (const p of crowd.list) {
    p.blink -= dt; if (p.blink < -0.12) p.blink = rnd(1.5, 4.5)
    if (p.jt < 9) p.jt += dt
    p.clap = Math.max(0, p.clap - dt); p.happy = Math.max(0, p.happy - dt); p.shock = Math.max(0, p.shock - dt)
    if (p.shake > 0) { p.shake -= dt; continue } // shaking the head first, then off
    const [tx, ty] = p.st === 'out' ? crowdOff(p, s) : dodge.get(p) || [p.slot.x, p.slot.y], v = (p.st === 'out' && p.how === 'run' ? runV : walk) * dt
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy)
    p.moving = d > 0.5
    if (d <= v) { p.x = tx; p.y = ty; if (p.st === 'out') p.gone = true; else p.st = 'here' } else { p.x += dx / d * v; p.y += dy / d * v; p.face = dx < -0.5 ? -1 : dx > 0.5 ? 1 : p.face }
  }
  crowd.list = crowd.list.filter((p) => !p.gone)
}
// one onlooker (round head and ears like the fans in the break gag), feet at 0, facing f (1 right, -1 left)
function drawPerson(C, x, y, s, p, f) {
  const away = p.st === 'out' && p.how !== 'run' && !p.shake, panic = p.st === 'out' && p.how === 'run' // walking off: the back of the head; running off: arms up
  const k = clamp(p.jt - p.jd, 0, 9), hops = p.jn, hop = k > 0 && k < hops * 0.34 ? Math.abs(Math.sin(k / 0.34 * Math.PI)) * p.jh * (1 - 0.25 * Math.floor(k / 0.34)) : 0
  const bob = p.moving ? Math.abs(Math.sin(T * 14 + p.seed * 6)) * 4 : Math.sin(T * 2 + p.seed * 9) * 0.8
  C.save(); C.translate(x, y - (hop + bob) * s); C.scale(s * f, s); C.lineJoin = 'round'; C.lineCap = 'round'; C.strokeStyle = INK
  C.fillStyle = INK; for (const d of [-1, 1]) { C.beginPath(); C.ellipse(d * 6, -2, 5.5, 3.2, 0, 0, 7); C.fill() }
  C.lineWidth = 3; C.fillStyle = p.col; C.beginPath(); C.ellipse(0, -18, 12.5, 14, 0, 0, 7); C.fill(); C.stroke()
  C.fillStyle = 'rgba(255,255,255,0.35)'; C.beginPath(); C.ellipse(2.5, -16, 7, 8.5, 0, 0, 7); C.fill()
  // head (shakes no while leaving after a break)
  C.save(); C.translate(0, -30); if (p.shake > 0) C.rotate(Math.sin(p.shake * 28) * 0.32)
  C.fillStyle = p.col; for (const d of [-1, 1]) { C.beginPath(); C.arc(d * 10, -22, 5.5, 0, 7); C.fill(); C.stroke() }
  C.beginPath(); C.arc(0, -11, 14.5, 0, 7); C.fill(); C.stroke()
  if (!away) {
    C.fillStyle = INK; C.strokeStyle = INK
    if (p.shock > 0) { for (const d of [-1, 1]) { C.fillStyle = '#fff'; C.beginPath(); C.arc(3 + d * 5.5, -13, 3.6, 0, 7); C.fill(); C.lineWidth = 1.8; C.stroke(); C.fillStyle = INK; C.beginPath(); C.arc(3 + d * 5.5, -13, 1.6, 0, 7); C.fill() } }
    else if (p.happy > 0) { C.lineWidth = 2.4; for (const d of [-1, 1]) { C.beginPath(); C.arc(3 + d * 5.5, -11, 3, Math.PI + 0.35, -0.35); C.stroke() } C.fillStyle = '#7a2235'; C.beginPath(); C.arc(4, -4, 4, 0, Math.PI); C.closePath(); C.fill(); C.lineWidth = 1.8; C.stroke() }
    else { const bl = p.blink < 0 ? 0.25 : 1; for (const d of [-1, 1]) { C.beginPath(); C.ellipse(3 + d * 5.5, -12, 2.3, 2.3 * bl, 0, 0, 7); C.fill() } }
  }
  C.restore()
  // arms: hanging, clapping in front, up and waving, or both hands over the mouth
  const sh = [[-8, -26], [8, -26]]
  let hands
  if (panic) { const w = Math.sin(T * 22 + p.seed * 5) * 6; hands = [[-16 + w, -58], [16 + w, -54]] }
  else if (p.shock > 0 && !p.happy) hands = [[0.5, -40], [6, -40]]
  else if (p.clap > 0 && p.up) { const w = Math.sin(T * 16 + p.seed * 5) * 4; hands = [[-15 + w, -56], [15 - w, -56]] }
  else if (p.clap > 0) { const o = Math.abs(Math.sin(T * 17 + p.seed * 4)) * 7; hands = [[-2 - o, -30], [2 + o, -30]] }
  else hands = [[-13, -11 + Math.sin(T * 2 + p.seed) * 1], [13, -11]]
  C.lineWidth = 3.4
  for (let i = 0; i < 2; i++) { C.strokeStyle = INK; C.beginPath(); C.moveTo(sh[i][0], sh[i][1]); C.lineTo(hands[i][0], hands[i][1]); C.stroke(); C.fillStyle = p.col; C.lineWidth = 2; C.beginPath(); C.arc(hands[i][0], hands[i][1], 3.6, 0, 7); C.fill(); C.stroke(); C.lineWidth = 3.4 }
  if (p.clap > 0 && !p.up && Math.abs(Math.sin(T * 17 + p.seed * 4)) < 0.25) { C.strokeStyle = '#fff2b0'; C.lineWidth = 2; for (const a of [-0.6, 0, 0.6]) { C.beginPath(); C.moveTo(Math.sin(a) * 9, -30 - Math.cos(a) * 9); C.lineTo(Math.sin(a) * 15, -30 - Math.cos(a) * 15); C.stroke() } }
  C.restore()
}
function drawCrowd(C, Ly, kinds) {
  const s = crowdS(Ly), mid = (Ly.sx + Ly.bx) / 2
  for (const p of crowd.list) {
    if (!kinds.includes(p.slot.kind)) continue
    const f = p.moving && p.st === 'out' ? (p.face || 1) : p.moving ? (p.face || 1) : p.slot.kind === 'side' ? -1 : p.x < mid ? 1 : -1
    if (p.slot.kind === 'back') { C.fillStyle = 'rgba(0,0,0,0.3)'; C.beginPath(); C.ellipse(p.x, Ly.floor + 2, 15 * s, 4 * s, 0, 0, 7); C.fill(); drawPerson(C, p.x, p.y, s, p, f) }
    else if (p.slot.kind === 'front') drawPerson(C, p.x, p.y + 22 * s, s, p, f)
    else { const e = p.slot.x < 1 ? 1 : -1; C.save(); C.translate(p.x + e * 14 * s, p.y); C.rotate(e * 0.38); drawPerson(C, 0, 44 * s, s, p, e); C.restore() }
  }
}
// for crowd_check.mjs: each standing onlooker's box against the canvas and every keep-out box
function crowdCheck() {
  const Ly = layout(), s = crowdS(Ly), keep = stageKeepOut(Ly), bad = []
  const here = crowd.list.filter((p) => p.st === 'here')
  for (const p of here) {
    const b = crowdBox(p.slot.kind, p.slot.x, p.slot.y, s)
    if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > W + 0.5 || b.y + b.h > H + 0.5) bad.push(`#${p.id} ${p.slot.kind} off stage`)
    for (const k of keep) if (hitAny(b, [k])) bad.push(`#${p.id} ${p.slot.kind} over ${k.id}`)
  }
  const bn = view.banner
  if (bn?.box && bn.t <= 1.15) for (const p of crowd.list) if (p.st !== 'out' && !p.moving && p.slot.kind !== 'side' && hitAny(crowdBox(p.slot.kind, p.x, p.y, s), [bn.box])) bad.push(`#${p.id} ${p.slot.kind} under the banner "${bn.text}"`)
  return { n: here.length, want: crowdWant(), slots: crowd.slots.length, kinds: here.map((p) => p.slot.kind).join(','), bad }
}

// ---------------------------------------------------------------- 12-18 sword names (user 12-18 "다 개발해서 올려")
// A sword that reaches D.NAME_AT gets a silly name (text.js nameA + nameB, the same index in every language, so it reads right
// after a language change). It shows in the pill under the level. When it breaks without a guard, "<name>, here lies" shows on
// a stone plate where the sword stood, clear of Baekho's excuse, the rival's bubble and the BROKEN! banner (view.rip.box).
const swordName = (n) => n ? t('nameFmt').replace('{a}', t('nameA')[n[0]] ?? '').replace('{b}', t('nameB')[n[1]] ?? '') : ''
function nameCheck() {
  if (save.level < D.NAME_AT) { save.sname = null; return }
  if (!save.sname) { save.sname = [Math.floor(Math.random() * TEXT.en.nameA.length), Math.floor(Math.random() * TEXT.en.nameB.length)]; view.namePop = 1 }
}
function drawRip(C, Ly, dt) {
  const r = view.rip; if (!r) return
  r.t += dt; if (r.t > 2.6) { view.rip = null; return }
  if (r.t < 0.25) return
  const text = t('ripName').replace('{name}', swordName(r.n))
  let fs = clamp(H * 0.042, 13, 20)
  C.save(); C.font = `900 ${fs}px ${FONT}`
  const maxW = Math.min(W * 0.46, 300) - 20
  let lines = [text]
  if (C.measureText(text).width > maxW) lines = rvWrap(C, text, 2)
  let tw = Math.max(...lines.map((l) => C.measureText(l).width))
  if (tw > maxW) { fs = Math.max(11, fs * maxW / tw); C.font = `900 ${fs}px ${FONT}`; tw = Math.max(...lines.map((l) => C.measureText(l).width)) }
  const lh = fs * 1.2, bw = tw + 22, bh = lh * lines.length + 14
  const x0 = clamp(Ly.sx, bw / 2 + 6, W - bw / 2 - 6)
  if (!r.box || r.box.W !== W || r.box.H !== H) { // placed once (it does not jump around while the banner shrinks)
    const avoid = []
    if (view.gag?.box && view.gag.say) avoid.push({ ...view.gag.box, hard: 1 })
    if (rv.say?.box) avoid.push({ ...rv.say.box, hard: 1 })
    if (grave.box) avoid.push({ x: grave.box.x - 6, y: grave.box.y - 6, w: grave.box.w + 12, h: grave.box.h + 12, hard: 1 }) // 12-18 the tombstone, never over it
    avoid.push({ x: Ly.bx - 60 * Ly.k, y: Ly.floor - 150 * Ly.k, w: 100 * Ly.k, h: 150 * Ly.k }) // 12-18 Baekho, then the rival: rather not over them
    if (!rivalLay(Ly).hide) avoid.push(rivalBox(Ly))
    const bb = view.banner?.box; if (bb && view.banner.t < 1.15) avoid.push({ x: bb.x - 4, y: bb.y - 4, w: bb.w + 8, h: bb.h + 8 })
    // first choice: on the anvil where the sword stood (the shard count floats up from the sword's middle)
    if ($('forgeBtn').classList.contains('hide')) avoid.push({ x: Ly.sx - 60, y: Ly.sy - 80, w: 120, h: 100 }) // the shard +N floats up here
    const spots = [Ly.floor - 46 * Ly.s1 * 1.1 - bh - 6, bb ? bb.y - bh - 10 : Ly.sy, Ly.sy - bh / 2, Ly.sy - H * 0.16 - bh / 2, Ly.numY + Ly.numSize * 1.6]
    const over = (b) => avoid.reduce((n, k) => n + Math.max(0, Math.min(b.x + b.w, k.x + k.w) - Math.max(b.x, k.x)) * Math.max(0, Math.min(b.y + b.h, k.y + k.h) - Math.max(b.y, k.y)) * (k.hard ? 1000 : 1), 0) // never over a bubble
    // the first clear spot over the anvil; else beside what is in the way (12-18: a phone held upright), else the least covered
    const xs = [x0, ...avoid.flatMap((k) => [k.x - bw / 2 - 2, k.x + k.w + bw / 2 + 2])].map((v) => clamp(v, bw / 2 + 6, W - bw / 2 - 6)).sort((a, b) => Math.abs(a - x0) - Math.abs(b - x0))
    const ys = []; for (let v = 6; v <= H - bh - 6; v += 4) ys.push(v)
    const cand = [...spots.map((cy) => [x0, cy]), ...spots.flatMap((cy) => xs.map((cx) => [cx, cy])), ...ys.flatMap((cy) => xs.map((cx) => [cx, cy]))]
    let pick = cand[0], least = 1e12
    for (const [cx, cy] of cand) { const b = { x: cx - bw / 2, y: clamp(cy, 6, H - bh - 6), w: bw, h: bh }, o = over(b); if (o < least) { least = o; pick = [cx, b.y] } if (!o) break }
    r.box = { x: pick[0] - bw / 2, y: clamp(pick[1], 6, H - bh - 6), w: bw, h: bh, fs, W, H }
  }
  const y = r.box.y, x = r.box.x + bw / 2
  const a = clamp((r.t - 0.25) / 0.2, 0, 1) * clamp((2.6 - r.t) / 0.3, 0, 1)
  C.globalAlpha = a
  C.fillStyle = '#4b4660'; C.strokeStyle = INK; C.lineWidth = 3.5; C.lineJoin = 'round'
  roundRect(C, x - bw / 2, y, bw, bh, 10); C.fill(); C.stroke()
  C.fillStyle = 'rgba(255,255,255,0.12)'; C.fillRect(x - bw / 2 + 8, y + 4, bw - 16, 2)
  C.fillStyle = '#eceaf6'; C.textAlign = 'center'; C.textBaseline = 'middle'
  lines.forEach((l, i) => C.fillText(l, x, y + 7 + lh * (i + 0.5)))
  C.restore()
}

// ---------------------------------------------------------------- 12-18 cursed sword (user 12-18 "다 개발해서 올려")
// Each sword rolls once when it reaches D.CURSE_AT (or is picked up there or higher): 1 in D.CURSE_ODDS, never before the first
// +11. Cursed: dark purple aura, a small tag by the level, success +D.CURSE_UP points, an unguarded fail falls D.CURSE_DROP levels
// instead of breaking (the curse lifts), guards work as always, selling pays D.CURSE_SELL x. Baekho says one line when it appears.
const rateNow = (L) => { const r = D.rateWith(L, save.hone); return save.curse && L === save.level ? D.curseRate(r) : r }
const sellNow = (L) => save.curse && L === save.level ? D.curseSell(L) : D.sellPrice(L)
function curseNew(L) { save.curse = 0; save.cRoll = 0; curseRoll(L) }
function curseRoll(L) {
  if (save.cRoll || L < D.CURSE_AT) return
  save.cRoll = 1
  const force = DEV && Q.has('curse')
  if (!force && (save.best < D.FIRST_GOAL || tut.step || BOT || Math.random() * D.CURSE_ODDS >= 1)) return
  save.curse = 1
  if (view.gag) endGag()
  view.gag = { k: 'curse', t: 0, L, say: t('curseSay'), sayAt: 0.35, end: 2.6, hit: 0 }
  actor.face2 = 'shock'; actor.faceT = 1.3
  audio.play('soft', 0.6, 0.55)
  platform.track('sword_cursed', { step_index: L })
}
function drawCurseAura(C, Ly, len) {
  const s = Ly.s1, h = len * s * 0.62, w = 46 * s * 1.6, pulse = 0.85 + Math.sin(T * 3) * 0.15
  C.save()
  const g = C.createRadialGradient(Ly.sx, Ly.sy, 4, Ly.sx, Ly.sy, Math.max(w, h))
  g.addColorStop(0, `rgba(130,40,210,${0.8 * pulse})`); g.addColorStop(0.5, `rgba(80,15,140,${0.5 * pulse})`); g.addColorStop(1, 'rgba(40,0,70,0)')
  C.fillStyle = g; C.beginPath(); C.ellipse(Ly.sx, Ly.sy, w, h, 0, 0, 7); C.fill()
  for (let i = 0; i < 7; i++) { // wisps of dark smoke rising along the blade
    const u = (T * 0.45 + i / 7) % 1, x = Ly.sx + Math.sin(i * 2.3 + T * 1.7) * 16 * s * (1 - u * 0.4), y = Ly.sy + h * 0.8 - u * h * 1.8
    C.globalAlpha = Math.sin(Math.PI * u) * 0.85; C.fillStyle = i % 2 ? '#5a1d8c' : '#9b4dff'
    C.beginPath(); C.arc(x, y, (5 + u * 12) * s, 0, 7); C.fill()
  }
  C.restore()
}
// the small tag: left of the level number if it fits, else right of it, else under the name pill (curse_check.mjs reads view.curseBox)
function drawCurseTag(C, Ly, numW, ns, pill) {
  const txt = t('curseTag'), fs = clamp(H * 0.038, 11, 15)
  C.font = `900 ${fs}px ${FONT}`
  const w = C.measureText(txt).width + 14, h = fs + 8, cy = Ly.numY + ns * 0.5 - h / 2
  const ch = clamp(H * 0.26, 58, 120), card = W * 0.59 - ch * 0.33 - 8
  let b = { x: Ly.sx - numW / 2 - w - 6, y: cy, w, h }
  if (b.x < 4) b = { x: Ly.sx + numW / 2 + 6, y: cy, w, h }
  if (b.x + w > card) b = { x: clamp(Ly.sx - w / 2, 4, W - w - 4), y: pill.y + pill.h + 4, w, h }
  view.curseBox = { ...b, fs, W, H }
  C.fillStyle = '#5b1d8f'; C.strokeStyle = INK; C.lineWidth = 2.5; C.lineJoin = 'round'
  roundRect(C, b.x, b.y, w, h, h / 2); C.fill(); C.stroke()
  C.fillStyle = '#efd9ff'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillText(txt, b.x + w / 2, b.y + h / 2 + 1)
}

// ---------------------------------------------------------------- 12-18 graveyard (user 12-18 "다 개발해서 올려")
// Every named sword (+10 and up) that breaks without a guard is stuck in the floor by the forge (save.grave, the newest
// D.GRAVE_MAX are drawn, behind the onlookers and Baekho). The priciest one ever broken (save.graveTop) gets a tombstone with its
// name and level, placed on the floor where nothing covers it: not under the anvil, the showcase sword, its number, Baekho (in
// every pose he swings in), the next-sword card, the rival or a stage chip; nearest the forge. No room → no tombstone, swords only.
// The onlookers keep off the tombstone (stageKeepOut). Nothing to tap, nothing is paid. tools/grave_check.mjs reads graveCheck().
const grave = { box: null, at: -9, key: '', lines: null, fs: 12, x: 0 }
function graveAdd(L, n) {
  save.grave = (save.grave || []).concat([[L, n[0], n[1]]]).slice(-D.GRAVE_MAX)
  if (!save.graveTop || L >= save.graveTop[0]) save.graveTop = [L, n[0], n[1]]
  grave.at = -9
}
function graveAvoid(Ly) {
  const out = [], s = Ly.s1 * 1.1, f = actor.flip ? 1 : -1
  out.push({ x: Ly.sx - 54 * s, y: Ly.floor - 44 * s, w: 100 * s, h: 44 * s, id: 'anvil' })
  const sl = swordLength(Math.max(view.showLevel, save.level)), len = (sl + 37) * Ly.s1 * 1.25, gy = Ly.sy + (sl - 37) / 2 * Ly.s1 // blade, then its guard
  out.push({ x: Ly.sx - 20 * Ly.s1, y: Ly.sy - len / 2 - 10, w: 40 * Ly.s1, h: len + 20, id: 'sword' })
  out.push({ x: Ly.sx - 56 * Ly.s1, y: gy - 16 * Ly.s1, w: 112 * Ly.s1, h: 32 * Ly.s1, id: 'sword' })
  const sw = Math.max(52 * Ly.s1, Ly.numSize * 1.25); out.push({ x: Ly.sx - sw, y: 0, w: sw * 2, h: Ly.numY + Ly.numSize * 1.7, id: 'number' })
  for (const p of [POSES.guard, POSES.breathe, POSES.high, POSES.windup, POSES.slash]) figBoxes(out, p, Ly.bx, Ly.floor, f, Ly.k, actor.sword ?? save.level, 'baekho')
  const ch = clamp(H * 0.26, 58, 120), cw = ch * 0.66; out.push({ x: W * 0.59 - cw / 2 - 6, y: 0, w: cw + 12, h: Math.max(8, H * 0.04) + ch + 10, id: 'next' })
  const R = rivalLay(Ly); if (!R.hide) out.push(rivalBox(Ly))
  for (const c of rvChips()) out.push(c)
  const rb = view.rip?.box; if (rb) out.push({ x: rb.x - 6, y: rb.y - 6, w: rb.w + 12, h: rb.h + 12, id: 'rip' }) // 12-18 the new tombstone waits beside "here lies"
  return out
}
function gravePlace(Ly) {
  grave.box = null; grave.lines = null
  const top = save.graveTop; if (!top) return
  const C = X, name = swordName([top[1], top[2]]), lv = `+${top[0]}`, avoid = graveAvoid(Ly), fx = (Ly.sx + Ly.bx) / 2
  C.save()
  const tries = []; for (const fs of [15, 13, 12, 11]) for (const n of [1, 2]) tries.push([fs, n, 1])
  tries.push([11, 2, 0.85], [11, 2, 0.75]) // last: letters a little narrower (a long English or German name on a phone held upright)
  for (const hill of [false, true]) for (const [fs, n, sq] of tries) {
    C.font = `900 ${fs}px ${FONT}`
    const lines = n === 1 ? [name] : rvWrap(C, name, 2)
    if (n === 2 && lines.length < 2) continue
    const tw = Math.max(C.measureText(lv).width, ...lines.map((l) => C.measureText(l).width * sq))
    const w = tw + 16, h = fs * 1.15 * (lines.length + 1) + w * 0.3 + 8
    let best = null, bs = 1e9
    // on the floor if it can, else on a little grave hill (a phone held upright has no free floor)
    for (let raise = hill ? Math.max(4, H * 0.02) : 0; raise <= (hill ? H * 0.36 : 0); raise += Math.max(4, H * 0.02)) for (let x = w / 2 + 4; x <= W - w / 2 - 4; x += 3) {
      const y = Ly.floor + 3 - h - raise, b = { x: x - w / 2, y, w, h }, sc = raise * 4 + Math.abs(x - fx)
      if (sc >= bs || y < 4 || hitAny(b, avoid)) continue
      best = b; bs = sc
    }
    if (best) { grave.box = best; grave.lines = lines; grave.fs = fs; grave.sq = sq; grave.lv = lv; C.restore(); return }
  }
  C.restore()
}
function drawGrave(C, Ly, dt) {
  const list = save.grave || []; if (!list.length && !save.graveTop) return
  const key = `${W},${H},${save.graveTop},${lang},${actor.sword},${!!view.rip?.box}`
  if (T - grave.at > 0.5 || key !== grave.key) { grave.at = T; grave.key = key; gravePlace(Ly) }
  const u = clamp(Ly.k * 0.5, 0.45, 1.1), b = grave.box
  const cx = b ? b.x + b.w / 2 : (Ly.sx + Ly.bx) / 2, half = Math.max(b ? b.w / 2 : 0, 0) + 8 * u
  const n = list.length, span = half + Math.ceil(n / 2) * 16 * u + 8 * u
  const base = b ? Math.min(Ly.floor, b.y + b.h - 3) : Ly.floor, rise = Ly.floor - base
  const hw = Math.max(span, rise * 1.3), ground = (x) => rise > 2 ? base + rise * Math.min(1, ((x - cx) / hw) ** 2) : Ly.floor
  // the swords: newest nearest the tombstone, alternating left and right; the ground drawn after them hides the buried half
  C.save(); C.beginPath(); C.rect(-10, -10, W + 20, Ly.floor + 2); C.clip()
  for (let i = n - 1, j = 0; i >= 0; i--, j++) {
    const [L] = list[i], side = j % 2 ? 1 : -1, d = half + (Math.floor(j / 2) + 0.5) * 16 * u
    const x = cx + side * d, len = swordLength(L), k = 36 * u / (len * 0.45 + 37)
    if (x < -10 || x > W + 10) continue
    C.save(); C.translate(x, ground(x) + 2); C.rotate(Math.PI / 2 + side * (0.12 + (i % 3) * 0.06)); C.scale(k, k); C.translate(-len * 0.45, 0)
    drawSword(C, L, T, { fx: false }); C.restore()
  }
  // the ground: a low mound on the floor, or a grave hill when the tombstone had to stand higher
  C.fillStyle = '#2a2034'; C.strokeStyle = '#17111f'; C.lineWidth = 2
  if (rise > 2) { C.beginPath(); C.moveTo(cx - hw, Ly.floor + 2); for (let i = 0; i <= 24; i++) { const x = cx - hw + (hw * 2 * i) / 24; C.lineTo(x, ground(x)) } C.lineTo(cx + hw, Ly.floor + 2); C.closePath(); C.fill(); C.stroke() }
  else { C.beginPath(); C.ellipse(cx, Ly.floor + 2, span, 7 * u, 0, Math.PI, 0); C.fill(); C.stroke() }
  C.restore()
  if (!b) return
  // the tombstone: grey stone with a round top, name and level cut in it
  const r = b.w / 2, fs = grave.fs, lh = fs * 1.15
  C.save(); C.lineJoin = 'round'
  C.fillStyle = '#8d8aa3'; C.strokeStyle = INK; C.lineWidth = 3
  C.beginPath(); C.moveTo(b.x, b.y + b.h); C.lineTo(b.x, b.y + r * 0.6); C.quadraticCurveTo(b.x, b.y, b.x + r, b.y); C.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + r * 0.6); C.lineTo(b.x + b.w, b.y + b.h); C.closePath(); C.fill(); C.stroke()
  C.fillStyle = 'rgba(255,255,255,0.22)'; C.fillRect(b.x + 4, b.y + r * 0.45, 3, b.h - r * 0.45 - 6)
  C.textAlign = 'center'; C.textBaseline = 'middle'; C.font = `900 ${fs}px ${FONT}`
  const ty = b.y + b.w * 0.3 + 4
  C.fillStyle = '#2a2638'; grave.lines.forEach((l, i) => { C.save(); C.translate(cx, ty + lh * (i + 0.5)); C.scale(grave.sq, 1); C.fillText(l, 0, 0); C.restore() })
  C.fillStyle = D.TIERS[D.tierOf(save.graveTop[0])].row || '#ffd23f'; C.strokeStyle = INK; C.lineWidth = 3
  const ly = ty + lh * (grave.lines.length + 0.5); C.strokeText(grave.lv, cx, ly); C.fillText(grave.lv, cx, ly)
  C.restore()
}
function graveCheck() {
  const Ly = layout(); gravePlace(Ly); const b = grave.box
  return { n: (save.grave || []).length, top: save.graveTop, box: b, hits: b ? graveAvoid(Ly).filter((k) => hitAny(b, [k])).map((k) => k.id) : [], fs: grave.fs, W, H }
}

// ---------------------------------------------------------------- 12-10 rival smith (user 12-10, a scene for videos)
// A black panther with a red headband stands at his own small furnace on the right edge (behind Baekho) with his sword and its
// level over his head. He starts a little above the player's best (save.rival, kept in the save). Now and then he taunts.
// When the player's sword passes his, he jumps in shock, and a few seconds later he hammers his own sword past the player's
// again (D.RIVAL_LEAD_MAX levels at most). Sometimes his sword breaks on the way (D.RIVAL_BREAK) and he is back at +0.
// He laughs at the player's breaks. Bubbles never overlap Baekho's excuse bubble. tools/rival_check.mjs reads rvCheck().
const rv = { pose: { ...POSES.guard }, from: null, seg: null, segT: 0, queue: [], base: 'guard', face2: null, faceT: 0, blinkT: 2, flip: false,
  say: null, sayQ: null, tauntT: 14, state: 'idle', wait: 0, climb: null, bare: 0, pop: 0, ped: 0, laughT: 0 }
const rvStop = { stop: 0 }
const rivalStart = (best) => Math.min(D.MAX, Math.max(D.RIVAL_MIN, best + D.RIVAL_LEAD + Math.floor(best * 0.1)))
function rvAct(segs, base) { rv.queue = segs.slice(); rv.seg = null; if (base) rv.base = base; nextSeg(rv) }
// where he stands: right edge, feet on the floor or on a brick step above the dungeon band; scale half of Baekho's
// where he stands: right edge, feet on the floor or on a brick step above the dungeon band, between the top-right chips
// (jump button, first goal) and the band; scale half of Baekho's, smaller when that gap is short (eased, no jumps)
let rvChipsAt = -9, rvChipsV = []
const rvChips = () => { if (Math.abs(T - rvChipsAt) < 0.25) return rvChipsV; rvChipsAt = T; const r = cv.getBoundingClientRect(), o = rvChipsV = []; for (const id of ['jumpBtn', 'firstChip', 'dgBand', 'onChip']) { const e = $(id); if (!e || e.classList.contains('hide')) continue; const b = e.getBoundingClientRect(); if (b.width && b.height) o.push({ x: b.left - r.left - 6, y: b.top - r.top - 6, w: b.width + 12, h: b.height + 12, id }) } return o }
let rvLayKey = '', rvLayV = null
function rivalLay(Ly) {
  const key = `${T},${W},${H},${rv.rk},${rv.ped}`; if (key === rvLayKey && rvLayV) return rvLayV
  const fs = clamp(H * 0.05, 12, 20), rk0 = Ly.k * 0.5, x0 = W - 42 * rk0 - 6, chips = rvChips()
  let top = Ly.floor, roof = 4
  for (const c of chips) {
    if (c.x + c.w < x0 - 40 * rk0) continue
    if (c.id === 'dgBand' || c.id === 'onChip') top = Math.min(top, c.y - 3)
    else roof = Math.max(roof, c.y + c.h + 2)
  }
  const fitK = (top - roof - fs - 22) / 172, hide = fitK < Ly.k * 0.22 // no room (a phone on its side with the first-goal chip): he waits off stage
  const rkT = clamp(Math.min(rk0, fitK), Ly.k * 0.22, rk0)
  if (!rv.rk) { rv.rk = rkT; rv.ped = top }
  rvLayKey = `${T},${W},${H},${rv.rk},${rv.ped}`
  return (rvLayV = { x: W - 42 * rv.rk - 6, rk: rv.rk, ped: rv.ped, top, rkT, fs, chips, hide })
}
// his box (figure + badge) for the crowd's keep-out list and the check
function rivalBox(Ly) {
  const R = rivalLay(Ly), rk = R.rk, y = R.ped - 172 * rk - R.fs - 14
  return { x: R.x - 34 * rk, y, w: W - (R.x - 34 * rk), h: R.ped + 2 - y, id: 'rival' }
}
function rvSay(key) {
  const text = t(key).replace('{n}', save.level).replace('{r}', save.rival)
  if (view.gag?.say) { rv.sayQ = key; return } // Baekho's excuse first
  rv.say = { key, text, t: 0, end: D.RIVAL_SAY_S }; rv.sayQ = null
}
// results of the player's upgrade
function rivalAfter(kind) {
  if (kind === 'ok' && rv.state === 'idle' && save.level > save.rival) rivalBeaten()
  else if (kind === 'break' && rv.state === 'idle' && Math.random() < D.RIVAL_LAUGH) rv.laughT = 1.7 // after Baekho's gag
}
function rivalBeaten() {
  rv.state = 'beaten'; rv.wait = rnd(D.RIVAL_WAIT[0], D.RIVAL_WAIT[1])
  rv.face2 = 'shock'; rv.faceT = 1.6
  rvAct([{ to: 'stagger', d: 0.12, ease: 'snap' }, { to: 'stagger', d: 0.6 }, { to: 'guard', d: 0.4 }], 'guard')
  rvSay('rvShock'); audio.play('soft', 0.35, 1.4)
}
// he hammers his sword up one level at a time to a little past the player's, or breaks it on the way
function rivalForge(forceBreak) {
  const target = Math.min(D.MAX, save.level + 1 + Math.floor(Math.random() * D.RIVAL_LEAD_MAX))
  if (target <= save.rival) { rv.state = 'idle'; return }
  const steps = target - save.rival
  const breakAt = forceBreak === true || (forceBreak !== 'safe' && Math.random() < D.RIVAL_BREAK) ? 1 + Math.floor(Math.random() * steps) : 0
  rv.climb = { target, breakAt, n: 0, at: 0.35, step: clamp(1.8 / steps, 0.07, 0.24) }
  rv.state = 'forge'; rv.face2 = 'fierce'; rv.faceT = 9
  rvAct([{ to: 'high', d: 0.3 }], 'high')
}
function stepRival(dt, Ly) {
  stepActor(rv, dt, T, rvStop)
  const R = rivalLay(Ly), ez = Math.min(1, dt * 6); rv.ped += (R.top - rv.ped) * ez; rv.rk += (R.rkT - rv.rk) * ez
  rv.pop = Math.max(0, rv.pop - dt * 3); if (rv.bare > 0) rv.bare -= dt
  if (rv.say) { rv.say.t += dt; if (rv.say.t > rv.say.end) rv.say = null }
  if (!rv.say && rv.sayQ && !view.gag?.say) rvSay(rv.sayQ)
  if (rv.laughT > 0) { rv.laughT -= dt; if (rv.laughT <= 0 && rv.state === 'idle') { rv.face2 = 'happy'; rv.faceT = 1.6; rvAct([{ to: 'shrug', d: 0.2 }, { to: 'shrug', d: 1.0 }, { to: 'guard', d: 0.4 }], 'guard'); rvSay('rvLaugh') } }
  if (rv.state === 'idle' && save.level > save.rival && !busy) rivalBeaten() // passed by a jump, a spare sword or the bonus sword
  if (rv.state === 'beaten') { rv.wait -= dt; if (rv.wait <= 0 && !busy && !rv.say) rivalForge() }
  else if (rv.state === 'forge') {
    const c = rv.climb; c.at -= dt
    if (c.at <= 0) {
      c.at = c.step; c.n++
      const [, tip] = swordLine(rv.pose, R.x, rv.ped, -1, R.rk, save.rival)
      rvAct([{ to: 'slash', d: Math.min(0.08, c.step * 0.4), ease: 'snap' }, { to: 'high', d: Math.min(0.16, c.step * 0.6) }], 'high')
      if (c.n === c.breakAt) { // his sword breaks: back to +0, he cries
        const col = D.TIERS[D.tierOf(save.rival)].blade
        const [b2, t2] = swordLine(POSES.high, R.x, rv.ped, -1, R.rk, save.rival); shards(b2[0], b2[1], t2[0], t2[1], col, 12)
        audio.play('shatter', 0.45, 1.25)
        save.rival = 0; rv.bare = 1.3; rv.pop = 1; rv.climb = null; writeSave()
        rv.face2 = 'shock'; rv.faceT = 1.8
        rvAct([{ to: 'cry', d: 0.18 }, { to: 'cry', d: 1.3 }, { to: 'guard', d: 0.4 }], 'guard')
        rvSay('rvBroke')
        rv.state = 'beaten'; rv.wait = rnd(D.RIVAL_WAIT[0], D.RIVAL_WAIT[1]) * 1.5
        return
      }
      save.rival++; rv.pop = 1
      burst(tip[0], tip[1], 5, D.TIERS[D.tierOf(save.rival)].glow || '#ffd23f', 120, 0.4, 2.5)
      audio.play('metal', 0.18, 1.3 + Math.random() * 0.2)
      if (save.rival >= c.target) {
        rv.climb = null; rv.state = 'idle'; writeSave()
        rv.face2 = 'happy'; rv.faceT = 1.8
        rvAct([{ to: 'point', d: 0.2, ease: 'snap' }, { to: 'point', d: 1.0 }, { to: 'guard', d: 0.4 }], 'guard')
        rvSay('rvAhead'); rv.tauntT = rnd(D.RIVAL_TAUNT_S[0], D.RIVAL_TAUNT_S[1])
      }
    }
  }
  if (rv.state === 'idle' && !busy && !rv.say && !tut.step && $('modal').classList.contains('hide')) {
    rv.tauntT -= dt
    if (rv.tauntT <= 0) { rv.tauntT = rnd(D.RIVAL_TAUNT_S[0], D.RIVAL_TAUNT_S[1]); rv.face2 = 'happy'; rv.faceT = 1.4; rvAct([{ to: 'point', d: 0.2 }, { to: 'point', d: 0.9 }, { to: 'guard', d: 0.4 }], 'guard'); rvSay('rvT' + (1 + Math.floor(Math.random() * 4))) }
  }
}
// his furnace, the brick step (when the dungeon band lifts him) and the rival himself, behind Baekho
function drawRival(C, Ly) {
  const R = rivalLay(Ly), rk = R.rk, y = rv.ped, u = rk
  if (R.hide) { rv.badge = null; rv.say = null; return }
  const fl = 0.8 + Math.sin(T * 10 + 1) * 0.12 + Math.sin(T * 27) * 0.08
  // small furnace just behind him at the edge
  const fx0 = W - 6 * u, fw = 20 * u, fh = 44 * u
  const g = C.createRadialGradient(fx0, y - fh * 0.3, 2, fx0, y - fh * 0.3, 70 * u); g.addColorStop(0, `rgba(255,120,60,${0.28 * fl})`); g.addColorStop(1, 'rgba(255,120,60,0)'); C.fillStyle = g; C.fillRect(fx0 - 70 * u, y - fh - 70 * u, 140 * u, fh + 140 * u)
  if (y < Ly.floor - 2) { C.fillStyle = '#3b2c40'; C.strokeStyle = '#17111f'; C.lineWidth = Math.max(2, 3 * u); C.fillRect(R.x - 36 * u, y, W - R.x + 40 * u, Ly.floor - y); C.strokeRect(R.x - 36 * u, y, W - R.x + 40 * u, Ly.floor - y) }
  C.save(); C.fillStyle = '#4a2f3a'; C.strokeStyle = '#17111f'; C.lineWidth = Math.max(2, 3 * u)
  C.beginPath(); C.moveTo(fx0 - fw, y); C.lineTo(fx0 - fw, y - fh * 0.55); C.quadraticCurveTo(fx0 - fw, y - fh, fx0, y - fh); C.lineTo(fx0 + fw, y - fh); C.lineTo(fx0 + fw, y); C.closePath(); C.fill(); C.stroke()
  const fg = C.createRadialGradient(fx0 - fw * 0.3, y, 1, fx0 - fw * 0.3, y - fh * 0.2, fh * 0.5); fg.addColorStop(0, `rgba(255,236,150,${fl})`); fg.addColorStop(0.5, `rgba(255,110,40,${0.85 * fl})`); fg.addColorStop(1, 'rgba(255,70,20,0)'); C.fillStyle = fg
  C.beginPath(); C.moveTo(fx0 - fw * 0.75, y); C.lineTo(fx0 - fw * 0.75, y - fh * 0.35); C.quadraticCurveTo(fx0 - fw * 0.75, y - fh * 0.6, fx0 - fw * 0.1, y - fh * 0.6); C.lineTo(fx0 + fw, y - fh * 0.6); C.lineTo(fx0 + fw, y); C.closePath(); C.fill()
  C.restore()
  C.fillStyle = 'rgba(0,0,0,0.35)'; C.beginPath(); C.ellipse(R.x, y + 2, 30 * u, 6 * u, 0, 0, 7); C.fill()
  drawFigure(C, R.x, y, rv.pose, { face: -1, scale: rk, sword: rv.bare > 0 ? null : save.rival, t: T, face2: rv.face2, blink: rv.blinkT < 0, look: 'rival' })
  // his level over his head
  const j = joints(rv.pose), hx = R.x - j.head[0] * rk, hy = y + j.head[1] * rk
  const txt = `+${save.rival}`, fs = R.fs * (1 + rv.pop * 0.3)
  C.save(); C.font = `900 ${fs}px ${FONT}`; const bw = C.measureText(txt).width + 16, bh = fs + 8
  const bx = clamp(hx, bw / 2 + 4, W - bw / 2 - 4), by = Math.max(4, hy - 34 * rk - bh)
  C.fillStyle = 'rgba(14,10,26,0.88)'; C.strokeStyle = '#ff5a74'; C.lineWidth = 2.5; roundRect(C, bx - bw / 2, by, bw, bh, bh / 2); C.fill(); C.stroke()
  C.fillStyle = '#ffd6dd'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillText(txt, bx, by + bh / 2 + 1)
  rv.badge = { x: bx - bw / 2, y: by, w: bw, h: bh }
  C.restore()
}
// 12-10 (총괄 photo check: on a phone held upright his bubble sat on Baekho's body, face and sword tip and touched his badge):
// what his bubble must never cover. Baekho and his sword in his standing and swing poses, the showcase sword column, the rival
// and his sword, the next-sword card and the stage chips; 8 px clear of his +n badge. rvCheck() fails when it does.
function figBoxes(out, p, x, y, f, k, sword, id) {
  const j = joints(p); let x0 = j.head[0] - 32, x1 = j.head[0] + 32, y0 = j.head[1] - 36, y1 = 0
  for (const v of Object.values(j)) if (Array.isArray(v)) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]) }
  const xa = x + x0 * k * f, xb = x + x1 * k * f
  out.push({ x: Math.min(xa, xb) - 4 * k, y: y + y0 * k - 4 * k, w: Math.abs(xb - xa) + 8 * k, h: (y1 - y0) * k + 8 * k, id })
  if (sword == null) return
  const [s0, s1] = swordLine(p, x, y, f, k, sword), d = 10 * k
  out.push({ x: Math.min(s0[0], s1[0]) - d, y: Math.min(s0[1], s1[1]) - d, w: Math.abs(s1[0] - s0[0]) + d * 2, h: Math.abs(s1[1] - s0[1]) + d * 2, id: id + ' sword' })
}
function rvSayAvoid(Ly) {
  const out = [], R = rivalLay(Ly), f = actor.flip ? 1 : -1
  for (const p of [actor.pose, POSES.guard, POSES.breathe, POSES.high, POSES.windup, POSES.slash]) figBoxes(out, p, Ly.bx, Ly.floor, f, Ly.k, actor.sword, 'baekho')
  for (const p of [rv.pose, POSES.guard]) figBoxes(out, p, R.x, rv.ped, -1, R.rk, rv.bare > 0 ? null : save.rival, 'rival')
  for (const k of stageKeepOut(Ly)) if (k.id !== 'baekho' && k.id !== 'rival') out.push(k)
  const a = rv.badge; if (a) out.push({ x: a.x - 8, y: a.y - 8, w: a.w + 16, h: a.h + 16, id: 'badge' })
  if (view.rip?.box) out.push({ ...view.rip.box, id: 'rip' }) // 12-18 the broken sword's name
  return out
}
const rvSayHits = (b, avoid) => avoid.filter((k) => hitAny(b, [k])).map((k) => k.id)
// a line broken into n lines at spaces (or between letters for languages written without spaces), as even as it goes
function rvWrap(C, text, n) {
  if (n === 1) return [text]
  const sp = /\s/.test(text), parts = sp ? text.split(/\s+/) : [...text], gap = sp ? ' ' : ''
  const wrap = (mw) => { const o = []; let cur = ''; for (const w of parts) { const nx = cur ? cur + gap + w : w; if (cur && C.measureText(nx).width > mw) { o.push(cur); cur = w } else cur = nx } if (cur) o.push(cur); return o }
  let lo = 0, hi = C.measureText(text).width + 1
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (wrap(m).length <= n) hi = m; else lo = m }
  return wrap(hi)
}
// his bubble near him, kept inside the stage (rival_check.mjs reads rv.say.box): over the badge or left of his head when that is
// clear, otherwise the nearest clear place (on a phone held upright: the empty top right), in two or three lines when needed
function drawRivalSay(C, Ly) {
  const s = rv.say; if (!s || !rv.badge) return
  const R = rivalLay(Ly), rk = R.rk, j = joints(rv.pose), hx = R.x - j.head[0] * rk, hy = R.ped + j.head[1] * rk
  const fs0 = clamp(H * 0.045, 13, 22), maxW = Math.min(W * 0.62, 360) - 24
  C.save()
  if (!s.at) { // the place is chosen once per line
    const avoid = rvSayAvoid(Ly), a = rv.badge, chips = R.chips
    const ov = (b, k) => k ? Math.max(0, Math.min(b.x + b.w, k.x + k.w) - Math.max(b.x, k.x)) * Math.max(0, Math.min(b.y + b.h, k.y + k.h) - Math.max(b.y, k.y)) : 0
    const cs = crowdS(Ly), folk = crowd.list.filter((p) => p.st !== 'out').map((p) => crowdBox(p.slot.kind, p.slot.x, p.slot.y, cs))
    const shape = (fs, n) => { C.font = `900 ${fs}px ${FONT}`; const lines = rvWrap(C, s.text, n), tw = Math.max(...lines.map((l) => C.measureText(l).width)); return { fs, lines, bw: tw + 24, bh: lines.length * fs * 1.15 + 16 - fs * 0.15 } }
    const fit = (sh, cx, cy) => ({ x: clamp(cx, sh.bw / 2 + 4, W - sh.bw / 2 - 4) - sh.bw / 2, y: clamp(cy, sh.bh / 2 + 4, H - sh.bh / 2 - 4) - sh.bh / 2, w: sh.bw, h: sh.bh })
    let one = shape(fs0, 1); if (one.bw - 24 > maxW) one = shape(Math.max(11, fs0 * maxW / (one.bw - 24)), 1)
    // 1) the old places (landscape, PC): over the badge, or left of his head / badge, tail toward him
    const left = hx - 16 * rk - 10 - one.bw / 2
    let pick = null, bs = Infinity
    for (const b of [fit(one, a.x + a.w / 2, a.y - 12 - one.bh / 2), fit(one, left, a.y + a.h / 2), fit(one, left, hy), fit(one, left, hy + 40 * rk)]) {
      if (rvSayHits(b, avoid).length) continue
      const sc = folk.reduce((v, k) => v + ov(b, k), 0); if (sc < bs - 0.5) { bs = sc; pick = { b, sh: one } }
    }
    // 2) the nearest clear place anywhere on the stage, bigger letters and fewer lines first
    if (!pick) for (const [n, fs] of [[1, one.fs], [2, fs0], [2, fs0 * 0.85], [3, fs0 * 0.85], [2, 11], [3, 11], [4, 11]]) {
      const sh = shape(Math.max(11, fs), n); if (sh.bw > W - 8 || sh.bh > H - 8) continue
      bs = Infinity
      for (let y = 4; y + sh.bh <= H - 4; y += 4) for (let x = 4; x + sh.bw <= W - 4; x += 4) {
        const b = { x, y, w: sh.bw, h: sh.bh }; if (rvSayHits(b, avoid).length) continue
        const sc = Math.hypot(x + sh.bw / 2 - hx, y + sh.bh / 2 - (hy - 20 * rk)) + folk.reduce((v, k) => v + ov(b, k), 0) * 0.05
        if (sc < bs) { bs = sc; pick = { b, sh } }
      }
      if (pick) break
    }
    // 3) nowhere clear (a new player's phone held upright with every stage chip on): he keeps the line to himself
    if (!pick) s.at = { none: true }
    else s.at = { ...pick.b, w: pick.sh.bw, h: pick.sh.bh, fs: pick.sh.fs, lines: pick.sh.lines, hit: rvSayHits(pick.b, avoid) }
  }
  if (s.at.none) { s.box = null; C.restore(); return }
  const b = s.at, bw = b.w, bh = b.h, fs = b.fs, bx = b.x + bw / 2, by = b.y + bh / 2
  s.box = { x: b.x, y: b.y, w: bw, h: bh, fs, W, H, lines: b.lines.length, hit: b.hit }
  C.font = `900 ${fs}px ${FONT}`
  const sc = 0.6 + 0.4 * gagEase(s.t / 0.12)
  C.globalAlpha = clamp((s.end - s.t) / 0.2, 0, 1)
  C.translate(bx, by); C.scale(sc, sc)
  C.fillStyle = '#ffffff'; C.strokeStyle = '#c2304a'; C.lineWidth = 3.5; C.lineJoin = 'round'
  roundRect(C, -bw / 2, -bh / 2, bw, bh, Math.min(bh / 2, fs + 8)); C.fill(); C.stroke()
  // tail toward his head: under the bubble when it sits above him, on its right side when it sits to his left
  const ax = hx - bx, ay = hy - 20 * rk - by
  C.beginPath()
  if (b.y + bh <= hy - 20 * rk && Math.abs(ax) < bw / 2 + 4) { const tx = clamp(ax, -bw / 2 + 14, bw / 2 - 14); C.moveTo(tx - 7, bh / 2 - 2); C.lineTo(tx + 1, bh / 2 + 9); C.lineTo(tx + 7, bh / 2 - 2) }
  else { const ty = clamp(ay, -bh / 2 + 8, bh / 2 - 8); C.moveTo(bw / 2 - 12, ty - 6); C.lineTo(bw / 2 + 8, ty + 1); C.lineTo(bw / 2 - 12, ty + 6) }
  C.closePath(); C.fill(); C.stroke()
  C.fillStyle = INK; C.textAlign = 'center'; C.textBaseline = 'middle'
  b.lines.forEach((l, i) => C.fillText(l, 0, 1 + (i - (b.lines.length - 1) / 2) * fs * 1.15))
  C.restore()
}
function rvCheck() {
  if (rivalLay(layout()).hide) return { lv: save.rival, state: rv.state, bad: [], hidden: true }
  const Ly = layout(), keep = stageKeepOut(Ly).filter((k) => k.id !== 'rival' && k.id !== 'baekho'), b = rivalBox(Ly), bad = []
  if (b.x < 0 || b.y < 0 || b.x + b.w > W + 0.5 || b.y + b.h > H + 0.5) bad.push('rival off stage ' + JSON.stringify(b))
  for (const k of keep) if (hitAny(b, [k])) bad.push('rival over ' + k.id)
  const sb = rv.say?.box; if (sb) for (const id of rvSayHits(sb, rvSayAvoid(Ly))) bad.push('bubble over ' + id) // Baekho, swords, badge, chips
  return { lv: save.rival, state: rv.state, bad, box: b, badge: rv.badge }
}

// ---------------------------------------------------------------- the main screen picture
let T = 0, last = 0, busy = false, boardTimer = 0, uiTimer = 0
const dust = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(0.5, 1.8), v: rnd(0.01, 0.04) }))
function drawStage(dt) {
  const L = layout(), C = X
  C.setTransform(DPR, 0, 0, DPR, 0, 0)
  const tier = D.tierOf(view.showLevel), tc = D.TIERS[tier]
  // background: back wall (the forge on it grows with the forge steps), floor, light behind the showcase
  const bg = C.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#221b44'); bg.addColorStop(1, '#130f27'); C.fillStyle = bg; C.fillRect(0, 0, W, H)
  C.fillStyle = 'rgba(255,255,255,0.035)'
  for (let y = 0, r = 0; y < L.floor; y += 26, r++) for (let x = (r % 2) * -24; x < W; x += 48) C.fillRect(x + 2, y + 2, 44, 22)
  drawForgeBack(C, L, save.forge, dt)
  const sh = view.shake > 0 ? view.shake * 9 : 0
  C.save(); if (sh && save.shake) C.translate(rnd(-sh, sh), rnd(-sh, sh))
  const glowCol = tc.glow || SUB[subLook(view.showLevel)]?.glow || '#9aa3b4'
  const rg = C.createRadialGradient(L.sx, L.sy, 4, L.sx, L.sy, H * 0.55); rg.addColorStop(0, hexA(glowCol, 0.38 + view.charge * 0.3)); rg.addColorStop(1, hexA(glowCol, 0)); C.fillStyle = rg; C.fillRect(0, 0, W, H)
  // light rays (tier 2+)
  if (tier >= 2) { C.save(); C.translate(L.sx, L.sy); C.rotate(T * 0.25); C.fillStyle = hexA(glowCol, 0.1); for (let i = 0; i < 10; i++) { C.rotate(Math.PI / 5); C.beginPath(); C.moveTo(0, 0); C.lineTo(H * 0.6, -H * 0.07); C.lineTo(H * 0.6, H * 0.07); C.closePath(); C.fill() } C.restore() }
  // floor
  C.fillStyle = '#0d0a1c'; C.fillRect(-20, L.floor, W + 40, H - L.floor + 20)
  C.fillStyle = save.forge >= 5 ? 'rgba(255,210,63,0.4)' : 'rgba(255,255,255,0.08)'; C.fillRect(-20, L.floor, W + 40, 3)
  // dust
  C.fillStyle = 'rgba(255,255,255,0.25)'
  for (const d of dust) { d.y -= d.v * dt; if (d.y < 0) { d.y = 1; d.x = Math.random() } C.beginPath(); C.arc(d.x * W, d.y * L.floor, d.s, 0, 7); C.fill() }
  drawGrave(C, L, dt) // 12-18 broken named swords stuck in the floor by the forge, the priciest under a tombstone
  stepCrowd(dt, L); drawCrowd(C, L, ['back']) // 12-10 onlookers on the floor stand behind the sword and Baekho
  stepRival(dt, L); drawRival(C, L) // 12-10 the rival at his furnace on the right edge, behind Baekho
  // anvil under the showcase
  drawAnvil(C, L.sx, L.floor, L.s1 * 1.1)
  // showcase sword, vertical, floating
  const len = swordLength(view.showLevel), mid = (len - 37) / 2
  if (view.showcaseGone <= 0 && save.curse && view.showLevel === save.level) drawCurseAura(C, L, len)
  if (view.showcaseGone <= 0) {
    const tremble = view.charge > 0 ? rnd(-1, 1) * 3 * view.charge : 0
    const ps = 1 + view.pop * 0.25, re = view.reform > 0 ? 1 - view.reform : 1
    C.save(); C.translate(L.sx + tremble, L.sy + Math.sin(T * 1.6) * 4); C.rotate(-Math.PI / 2 + Math.sin(T * 0.9) * 0.04); C.scale(L.s1 * ps * re, L.s1 * ps * re); C.translate(-mid, 0)
    C.globalAlpha = re
    drawSword(C, view.showLevel, T, { glowScale: 1.6 })
    C.restore()
    // orbiting sparks, one per level inside the tier
    const sub = view.showLevel % 10
    for (let i = 0; i < sub + (tier ? 2 : 0); i++) { const a = T * 1.2 + i * (Math.PI * 2 / (sub + (tier ? 2 : 0))); C.fillStyle = hexA(tc.glow || '#ffffff', 0.85); C.beginPath(); C.arc(L.sx + Math.cos(a) * 34 * L.s1 * 1.6, L.sy + Math.sin(a) * len * 0.5 * L.s1, 2.5, 0, 7); C.fill() }
  }
  if (view.bubble > 0) { C.strokeStyle = hexA('#4fc3ff', view.bubble); C.lineWidth = 6; C.fillStyle = hexA('#4fc3ff', view.bubble * 0.18); C.beginPath(); C.ellipse(L.sx, L.sy, 40 * L.s1 * 1.6, len * 0.62 * L.s1, 0, 0, 7); C.fill(); C.stroke() }
  // Baekho
  C.fillStyle = 'rgba(0,0,0,0.35)'; C.beginPath(); C.ellipse(L.bx, L.floor + 2, 36 * L.k, 7 * L.k, 0, 0, 7); C.fill()
  const p = actor.pose, k = L.k
  if (actor.seg?.fast && actor.sword !== null) { const [b, tip] = swordLine(p, L.bx, L.floor, -1, k, actor.sword); actor.trail.push({ b, tip, t: 0 }) }
  for (const s of actor.trail) s.t += dt
  actor.trail = actor.trail.filter((s) => s.t < 0.16)
  drawTrail(C, actor.trail, D.TIERS[D.tierOf(actor.sword ?? 0)].glow || '#ffffff')
  drawGag(C, L, true)
  drawFigure(C, L.bx, L.floor, p, { face: actor.flip ? 1 : -1, scale: k, sword: actor.sword, t: T, face2: actor.face2, blink: actor.blinkT < 0, swordAlpha: actor.swordAlpha })
  drawGag(C, L, false)
  drawFx(C, fx)
  C.restore()
  drawCrowd(C, L, ['front', 'side'])
  // level number over the showcase
  const lv = `+${view.showLevel}`, ns = L.numSize * (1 + view.pop * 0.35)
  C.save(); C.font = `900 ${ns}px ${FONT}`; C.textAlign = 'center'; C.textBaseline = 'top'; C.lineJoin = 'round'
  C.lineWidth = ns * 0.2; C.strokeStyle = INK; C.strokeText(lv, L.sx, L.numY)
  const ng = C.createLinearGradient(0, L.numY, 0, L.numY + ns); ng.addColorStop(0, '#ffffff'); ng.addColorStop(1, tier ? tc.row : '#d9dee6'); C.fillStyle = ng; C.fillText(lv, L.sx, L.numY)
  // sword name pill under the number
  const named = save.sname && view.showLevel >= D.NAME_AT && view.showLevel === save.level
  const nm = named ? swordName(save.sname) : t('swords')[tier]; let fs = clamp(H * 0.05, 12, 18) * (named ? 1 + view.namePop * 0.25 : 1)
  C.font = `800 ${fs}px ${FONT}`
  if (named) { // a long name shrinks to stay clear of the next-sword card and the left edge
    const ch = clamp(H * 0.26, 58, 120), room = 2 * Math.min(L.sx - 4, W * 0.59 - ch * 0.33 - 8 - L.sx) - 18, w0 = C.measureText(nm).width
    if (w0 > room) { fs = Math.max(11, fs * room / w0); C.font = `800 ${fs}px ${FONT}` }
  }
  const tw = C.measureText(nm).width + 18, ny = L.numY + ns * 0.98
  C.fillStyle = 'rgba(10,8,22,0.8)'; roundRect(C, L.sx - tw / 2, ny, tw, fs + 10, (fs + 10) / 2); C.fill()
  const pw = Math.max(tw, ns * 1.6); view.pillBox = { x: L.sx - pw / 2 - 4, y: L.numY, w: pw + 8, h: ny + fs + 14 - L.numY } // the level and its pill (Baekho's bubble keeps off)
  C.fillStyle = tier ? tc.row : '#c9cfda'; C.fillText(nm, L.sx, ny + 5)
  view.curseBox = null
  if (save.curse && view.showLevel === save.level) { C.font = `900 ${ns}px ${FONT}`; drawCurseTag(C, L, C.measureText(lv).width, ns, { x: L.sx - tw / 2, y: ny, w: tw, h: fs + 10 }) }
  C.restore()
  drawNext(C, L)
  if (view.flash > 0) { C.fillStyle = hexA(view.flashCol, view.flash * 0.55); C.fillRect(0, 0, W, H) }
  drawBanner(C, view.banner, W * 0.5, H * 0.8, clamp(H * 0.12, 26, 60))
  drawSay(C, L)
  drawRivalSay(C, L)
  drawRip(C, L, dt)
}
// 11-16: the forge on the back wall, one more thing a forge step: 1 furnace, 2 its light on the wall, 3 wall torches, 4 embers,
// 5 pennants and a gold floor line, 6 gilded bricks and stars. All behind the sword and Baekho, all dim.
let hearthBurst = -9 // 11-21: step-0 hearth throws one burst of sparks on a success
const embers = Array.from({ length: 9 }, () => ({ x: rnd(-1, 1), y: Math.random(), v: rnd(0.25, 0.6) }))
function drawForgeBack(C, L, f, dt) {
  const u = Math.min(W, H * 1.6) / 100, x = (L.sx + L.bx) / 2 + u, y = L.floor, fw = u * 8.5, fh = u * 13
  const fl = 0.78 + Math.sin(T * 9) * 0.12 + Math.sin(T * 23) * 0.08
  if (!f) { // 11-21: step 0 is not bare bricks: one small hearth fire on the floor, warm light on the wall (step 1 builds the furnace around it)
    const g = C.createRadialGradient(x, y, 2, x, y, u * 24); g.addColorStop(0, `rgba(255,140,50,${0.2 * fl})`); g.addColorStop(1, 'rgba(255,140,50,0)'); C.fillStyle = g; C.fillRect(0, 0, W, L.floor)
    C.fillStyle = '#2a2030'; C.strokeStyle = '#17111f'; C.lineWidth = Math.max(2, u * 0.5); C.beginPath(); C.ellipse(x, y, fw * 0.62, u * 1.6, 0, 0, 7); C.fill(); C.stroke()
    const fg = C.createRadialGradient(x, y, 1, x, y - u * 2, u * 5.5); fg.addColorStop(0, `rgba(255,236,150,${fl})`); fg.addColorStop(0.5, `rgba(255,120,40,${0.8 * fl})`); fg.addColorStop(1, 'rgba(255,70,20,0)'); C.fillStyle = fg
    C.beginPath(); C.moveTo(x - fw * 0.45, y); C.quadraticCurveTo(x - fw * 0.3, y - u * 4 * fl, x, y - u * 6 * fl); C.quadraticCurveTo(x + fw * 0.3, y - u * 4 * fl, x + fw * 0.45, y); C.closePath(); C.fill()
    const b = T - hearthBurst
    if (b >= 0 && b < 0.9) for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + (i / 11 - 0.5) * 2.2, d = u * (3 + 22 * b) * (0.7 + (i % 3) * 0.2), k = 1 - b / 0.9; C.fillStyle = `rgba(255,${200 + (i % 3) * 20},90,${k})`; C.beginPath(); C.arc(x + Math.cos(a) * d, y - u * 3 + Math.sin(a) * d + 30 * u * b * b, Math.max(1.5, u * 0.55 * k + 1), 0, 7); C.fill() }
    return
  }
  const arch = (w, h) => { C.beginPath(); C.moveTo(x - w, y); C.lineTo(x - w, y - h * 0.55); C.quadraticCurveTo(x - w, y - h, x, y - h); C.quadraticCurveTo(x + w, y - h, x + w, y - h * 0.55); C.lineTo(x + w, y); C.closePath() }
  if (f >= 6) {
    C.fillStyle = 'rgba(255,200,90,0.06)'; C.fillRect(0, 0, W, L.floor)
    for (let i = 0; i < 7; i++) { const a = 0.25 + 0.25 * Math.sin(T * 1.7 + i * 2.1), px = W * ((i * 0.171 + 0.07) % 1), py = L.floor * (0.12 + ((i * 0.37) % 0.5)); C.fillStyle = `rgba(255,226,140,${a})`; C.beginPath(); C.moveTo(px, py - 5); C.lineTo(px + 1.5, py - 1.5); C.lineTo(px + 5, py); C.lineTo(px + 1.5, py + 1.5); C.lineTo(px, py + 5); C.lineTo(px - 1.5, py + 1.5); C.lineTo(px - 5, py); C.lineTo(px - 1.5, py - 1.5); C.closePath(); C.fill() }
  }
  if (f >= 2) { const g = C.createRadialGradient(x, y, 2, x, y, u * 36); g.addColorStop(0, `rgba(255,140,50,${0.22 * fl})`); g.addColorStop(1, 'rgba(255,140,50,0)'); C.fillStyle = g; C.fillRect(0, 0, W, L.floor) }
  if (f >= 5) for (const [px, col] of [[0.035, '#b3202f'], [0.095, '#c9982e'], [0.905, '#c9982e'], [0.965, '#b3202f']]) { C.fillStyle = col; C.globalAlpha = 0.6; C.beginPath(); C.moveTo(W * px - u * 2.4, 0); C.lineTo(W * px + u * 2.4, 0); C.lineTo(W * px + u * 2.4, u * 8); C.lineTo(W * px, u * 11 + Math.sin(T * 2 + px * 40) * u * 0.5); C.lineTo(W * px - u * 2.4, u * 8); C.closePath(); C.fill(); C.globalAlpha = 1 }
  if (f >= 3) for (const px of [0.05, 0.95]) {
    const tx = W * px, ty = L.floor * 0.52, k = 0.8 + Math.sin(T * 11 + px * 30) * 0.2
    const g = C.createRadialGradient(tx, ty, 1, tx, ty, u * 13); g.addColorStop(0, `rgba(255,170,70,${0.3 * k})`); g.addColorStop(1, 'rgba(255,170,70,0)'); C.fillStyle = g; C.fillRect(tx - u * 13, ty - u * 13, u * 26, u * 26)
    C.fillStyle = '#4a3a2e'; C.fillRect(tx - u * 0.6, ty, u * 1.2, u * 5)
    C.fillStyle = `rgba(255,150,50,${0.85})`; C.beginPath(); C.ellipse(tx, ty - u * 1.2 * k, u * 1.3, u * 2.2 * k, 0, 0, 7); C.fill()
    C.fillStyle = 'rgba(255,236,160,0.9)'; C.beginPath(); C.ellipse(tx, ty - u * 0.6, u * 0.6, u * 1.1 * k, 0, 0, 7); C.fill()
  }
  // furnace: a brick arch with the fire in its mouth
  C.fillStyle = '#3b2c40'; C.strokeStyle = f >= 6 ? '#c9982e' : '#17111f'; C.lineWidth = Math.max(2, u * 0.6); arch(fw, fh); C.fill(); C.stroke()
  C.fillStyle = '#120a14'; arch(fw * 0.62, fh * 0.6); C.fill()
  const fg = C.createRadialGradient(x, y, 1, x, y - fh * 0.15, fh * 0.6); fg.addColorStop(0, `rgba(255,236,150,${fl})`); fg.addColorStop(0.45, `rgba(255,120,40,${0.85 * fl})`); fg.addColorStop(1, 'rgba(255,70,20,0)'); C.fillStyle = fg; arch(fw * 0.62, fh * 0.6); C.fill()
  if (f >= 4) for (const e of embers) { e.y += e.v * dt; if (e.y > 1) { e.y = 0; e.x = rnd(-1, 1) } C.fillStyle = `rgba(255,${150 + Math.floor(80 * (1 - e.y))},60,${0.8 * (1 - e.y)})`; C.beginPath(); C.arc(x + e.x * fw * (0.5 + e.y) + Math.sin(T * 3 + e.v * 20) * u, y - fh * 0.4 - e.y * u * 30, Math.max(1, u * 0.35), 0, 7); C.fill() }
}
// 11-16: the shadow of the next look ("???" + its level) between the sword and Baekho: something to push for from the first second
function drawNext(C, L) {
  const n = nextLook(view.showLevel); if (n > D.MAX || view.showLevel >= D.MAX) return
  const ch = clamp(H * 0.26, 58, 120), cw = ch * 0.66, x = W * 0.59, y = Math.max(8, H * 0.04) + Math.sin(T * 1.3) * 2
  const col = D.TIERS[D.tierOf(n)].glow || SUB[subLook(n)]?.glow || '#ffffff'
  C.save()
  C.fillStyle = 'rgba(10,8,22,0.72)'; C.strokeStyle = hexA(col, 0.9); C.lineWidth = 2; roundRect(C, x - cw / 2, y, cw, ch, 12); C.fill(); C.stroke()
  const g = C.createRadialGradient(x, y + ch * 0.42, 2, x, y + ch * 0.42, ch * 0.42); g.addColorStop(0, hexA(col, 0.55 + Math.sin(T * 3) * 0.15)); g.addColorStop(1, hexA(col, 0)); C.fillStyle = g; C.fillRect(x - cw / 2, y, cw, ch * 0.84)
  const len = swordLength(n), s = ch * 0.62 / (len + 20)
  C.save(); C.translate(x, y + ch * 0.42); C.rotate(-Math.PI / 2); C.scale(s, s); C.translate(-(len - 37) / 2, 0); drawSword(C, n, T, { silhouette: true, fx: false }); C.restore()
  const fs = clamp(ch * 0.17, 10, 18); C.font = `900 ${fs}px ${FONT}`; C.textAlign = 'center'; C.textBaseline = 'alphabetic'
  C.fillStyle = '#ffd34d'; C.fillText('???', x, y + ch * 0.42 + fs * 0.35)
  C.fillStyle = '#ffffff'; C.fillText('+' + n, x, y + ch - 6)
  C.restore()
}
const FONT = getComputedStyle(document.documentElement).getPropertyValue('--font') || 'system-ui'
function drawAnvil(C, x, y, s) {
  C.save(); C.translate(x, y); C.scale(s, s)
  C.fillStyle = '#3a3550'; C.strokeStyle = INK; C.lineWidth = 4; C.lineJoin = 'round'
  C.beginPath(); C.moveTo(-30, 0); C.lineTo(-22, -14); C.lineTo(22, -14); C.lineTo(30, 0); C.closePath(); C.fill(); C.stroke()
  C.beginPath(); C.moveTo(-14, -14); C.lineTo(-10, -30); C.lineTo(10, -30); C.lineTo(14, -14); C.closePath(); C.fill(); C.stroke()
  C.fillStyle = '#4c4668'; C.beginPath(); C.moveTo(-52, -30); C.quadraticCurveTo(-40, -40, -26, -42); C.lineTo(40, -42); C.lineTo(44, -30); C.closePath(); C.fill(); C.stroke()
  C.fillStyle = 'rgba(255,255,255,0.18)'; C.fillRect(-24, -40, 60, 3)
  C.restore()
}
function drawTrail(C, list, col) {
  if (list.length < 2) return
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i], k = 1 - b.t / 0.16
    C.fillStyle = hexA(col, 0.5 * k)
    C.beginPath(); C.moveTo(a.b[0], a.b[1]); C.lineTo(a.tip[0], a.tip[1]); C.lineTo(b.tip[0], b.tip[1]); C.lineTo(b.b[0], b.b[1]); C.closePath(); C.fill()
  }
}
function roundRect(C, x, y, w, h, r) { C.beginPath(); C.moveTo(x + r, y); C.arcTo(x + w, y, x + w, y + h, r); C.arcTo(x + w, y + h, x, y + h, r); C.arcTo(x, y + h, x, y, r); C.arcTo(x, y, x + w, y, r); C.closePath() }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${clamp(a, 0, 1)})` }

// ---------------------------------------------------------------- upgrade / sell
function upgrade() {
  if (busy || save.level >= D.MAX) return
  if (tut.block('upBtn')) return
  const L = save.level, c = D.cost(L)
  if (save.gold < c) { poor(); return }
  busy = true
  if (view.gag) endGag() // the next tap never waits for a break gag
  save.gold -= c; save.tries++
  goalAdd('tries', 1)
  if (c) floatNum($('goldChip'), `-${fmt(c)}`, '#ff8aa0', 18)
  if (L === save.start) platform.track('progression_started', { step_id: 'climb', step_index: 0 })
  if (actor.sword === null) actor.sword = L
  audio.play('charge', 0.7, 1 + L * 0.006)
  view.charge = 1
  act([{ to: 'windup', d: 0.4, ease: 'inout' }], 'guard')
  const ok = Math.random() * 100 < rateNow(L)
  setTimeout(() => resolve(L, ok), 420)
  sync()
}
function resolve(L, ok, rescued = false, asked = false) {
  // once a day, a break from +5 or higher can be saved by an ad; the player chooses (user 11-11)
  if (!ok && !rescued && !asked && !save.curse && !(save.guardOn && save.guards > 0) && L >= 5 && save.rescueDay !== dayIndex() && veteran()) { askRescue(L); return }
  view.charge = 0
  const Ly = layout()
  if (ok) {
    const newBest = L + 1 > save.best
    save.level = L + 1
    const first = !save.seen[D.tierOf(save.level)]
    if (save.level > save.best) { save.best = save.level; platform.setScore(save.best); if (save.best >= 3) setTimeout(() => banner(t('newBest'), '#ffd23f', 0.8), 700); askLogin() }
    view.showLevel = save.level; view.pop = 1; crowdCheer(save.level, newBest); rivalAfter('ok')
    actor.sword = save.level; actor.face2 = 'happy'; actor.faceT = 1.2
    act([{ to: 'slash', d: 0.08, ease: 'snap', fast: 1, stop: 0.07, start: () => audio.play('blade', 0.7), end: () => { view.shake = 0.5; audio.play('metal', 0.5, 1.3) } }, { to: 'slash', d: 0.3 }, { to: 'guard', d: 0.45 }], 'guard')
    const col = D.TIERS[D.tierOf(save.level)].glow || '#ffffff'
    burst(Ly.sx, Ly.sy, 26 + save.level, col, 320); burst(Ly.sx, Ly.sy, 12, '#ffffff', 220); ring(Ly.sx, Ly.sy, col, 70 * Ly.s1 * 2)
    view.flash = 0.6; view.flashCol = col
    banner(t('success'), '#7dff9c'); hearthBurst = T
    audio.play('success', 0.8, 1 + Math.min(0.4, L * 0.01)); buzz(25)
    platform.track('progression_completed', { step_id: 'level', step_index: save.level })
    goalAdd('reach', save.level)
    if (!save.first10 && save.level >= D.FIRST_GOAL) firstGoalDone()
    if (first) {
      save.seen[D.tierOf(save.level)] = true; save.cxNew = true
      platform.track('sword_unlock', { step_index: D.tierOf(save.level) })
      setTimeout(() => newSwordCard(save.level), 900)
    }
    curseRoll(save.level) // 12-18 one roll per sword when it reaches D.CURSE_AT
    setTimeout(() => { busy = false; sync(); handHint() }, 380)
  } else if (rescued || (save.guardOn && save.guards > 0 && L > 0)) {
    if (!rescued) { save.guards--; if (!save.guards) save.guardOn = false }
    view.bubble = 1; view.shake = 0.35; crowdGasp(false)
    actor.face2 = 'shock'; actor.faceT = 0.8
    act([{ to: 'stagger', d: 0.12, ease: 'snap' }, { to: 'stagger', d: 0.25 }, { to: 'guard', d: 0.4 }], 'guard')
    banner(t('saved'), '#7fd8ff')
    if (!rescued) floatNum($('guardChip'), '-1', '#7fd8ff', 18)
    audio.play('shield', 0.9); audio.play('soft', 0.4); buzz(30)
    platform.track('progression_failed', { step_id: 'level', step_index: L, guarded: true, rescued })
    setTimeout(() => { busy = false; sync() }, 420)
  } else if (save.curse) {
    // 12-18 cursed and no guard: it does not break, it falls D.CURSE_DROP levels and the curse lifts
    const to = Math.max(save.start, L - D.CURSE_DROP)
    save.curse = 0; save.level = to; view.showLevel = to; view.pop = 1; actor.sword = to
    view.shake = 0.6; view.flash = 0.45; view.flashCol = '#7b2fd0'; crowdGasp(false)
    actor.face2 = 'shock'; actor.faceT = 0.9
    act([{ to: 'stagger', d: 0.12, ease: 'snap' }, { to: 'stagger', d: 0.25 }, { to: 'guard', d: 0.4 }], 'guard')
    burst(Ly.sx, Ly.sy, 24, '#a05cff', 260); ring(Ly.sx, Ly.sy, '#a05cff', 110 * Ly.s1)
    banner(to < L ? `-${L - to}` : `+${to}`, '#c58cff', 1)
    audio.play('thud', 0.7, 0.8); audio.play('soft', 0.4, 0.7); buzz([40, 30, 40])
    platform.track('progression_failed', { step_id: 'level', step_index: L, guarded: false, cursed: true })
    setTimeout(() => { busy = false; sync() }, 420)
  } else {
    // broken: shards from the showcase and from Baekho's hand, a bare-hand combo, then a new +0
    const col = D.TIERS[D.tierOf(L)].blade
    const len = swordLength(L) * Ly.s1
    shards(Ly.sx, Ly.sy + len / 2, Ly.sx, Ly.sy - len / 2, col, 22)
    const [b, tip] = swordLine(actor.pose, Ly.bx, Ly.floor, -1, Ly.k, L); shards(b[0], b[1], tip[0], tip[1], col, 10)
    burst(Ly.sx, Ly.sy, 20, '#ff4f6d', 300)
    const dead = L >= D.NAME_AT && save.sname ? save.sname : null; save.sname = null
    if (dead) { view.rip = { n: dead, L, t: 0 }; graveAdd(L, dead) } // 12-18 "<name>, here lies" next to Baekho's excuse, then the graveyard
    save.level = save.start; curseNew(save.start); view.showLevel = save.level; view.showcaseGone = 1.7; crowdGasp(true); rv.say = null; rivalAfter('break')
    // shards stay (only a break with no guard pays them)
    const got = D.shardsFor(L, save.forge)
    if (got) { save.shards += got; shardHold += got; setTimeout(() => shardsFly(stageX(Ly.sx), stageY(Ly.sy), got), 60) }
    actor.sword = null; actor.face2 = 'shock'; actor.faceT = 0.6
    view.shake = 1; view.flash = 0.7; view.flashCol = '#ff2a4a'
    banner(t('broken'), '#ff5a74', 1.1)
    audio.play('shatter', 1); audio.play('thud', 0.6, 0.7); buzz([60, 40, 90])
    platform.track('progression_failed', { step_id: 'level', step_index: L, guarded: false })
    startGag(L, col) // 11-26: a different silly reaction each break (excuse, fall, blade in the scarecrow, hammer, imp ...)
    setTimeout(() => { busy = false; sync() }, 650)
    // 11-18 user "깨지면 내가 가진 최고강 칼로 계속 쓰게": after the fists the best spare is picked up (switch in the spares window)
    if (save.spareAuto !== 0 && save.spares?.length && save.spares[0] > save.start) setTimeout(() => { if (save.level === save.start && save.spares.length && !dm.on) { takeSpare(save.spares[0], true); writeSave(); sync() } }, 2300)
    // 11-17 user "31강까지 간 사람이 깨졌어 다시 오겠어?": after a big break the 'half your best' jump button calls for a few seconds
    if (L >= 20 && jumpReady()) setTimeout(() => { const b = $('jumpBtn'); b.classList.add('call'); setTimeout(() => b.classList.remove('call'), 6000) }, 1400)
  }
  writeSave(); sync()
  tut.after('up')
}
// sword shop: buy back a sword you have already reached (up to best - SHOP_GAP); bought swords never raise the best
const shopTop = () => save.best - D.SHOP_GAP
function openShop() {
  if (tut.step || busy) return
  const list = el('div', 'shop')
  for (let L = shopTop(); L >= 1; L--) {
    const row = el('div', 'srow' + (L <= save.level ? ' have' : ''))
    row.style.setProperty('--tc', D.TIERS[D.tierOf(L)].row)
    row.appendChild(swordCanvas(L, 56, 44)); row.appendChild(el('b', 'lv', `+${L}`))
    const price = D.shopPrice(L), btn = el('button', 'btn buyb'); btn.innerHTML = '<i class="coin"></i><b></b>'; btn.querySelector('b').textContent = fmt(price)
    btn.disabled = L <= save.level || save.gold < price
    btn.onclick = () => buySword(L)
    row.appendChild(btn); list.appendChild(row)
  }
  openModal(t('shop'), list, [{ label: t('close'), fn: closeModal }])
}
function buySword(L) {
  const price = D.shopPrice(L)
  if (busy || L <= save.level || save.gold < price || L > shopTop()) return
  closeModal()
  save.gold -= price; save.level = L; save.sname = null; curseNew(L)
  const Ly = layout(), col = D.TIERS[D.tierOf(L)].glow || '#ffffff'
  view.showLevel = L; view.pop = 1; actor.sword = L; actor.face2 = 'happy'; actor.faceT = 1.2
  burst(Ly.sx, Ly.sy, 30, col, 300); ring(Ly.sx, Ly.sy, col, 120 * Ly.s1)
  audio.play('buy', 0.8); audio.play('levelup', 0.5)
  banner(`+${L}`, '#ffd23f')
  platform.track('shop_buy', { step_index: L })
  writeSave(); sync()
}
// auto upgrade (user 11-11, 11-15): presses at a person's pace up to a target; a break does not stop it (it climbs again while gold lasts).
// stops at the target, when gold runs out, or on a tap. 11-18 user "자동강화는 그냥 풀어줘": any target up to +99 (odds unchanged).
// 11-18 user "몇강이상에서 방지를 쓴다 방지 없으면 멈춘다": from the chosen level up the guard switch is on by itself, below it off;
// with no guards left at that level the auto run stops. 0 = guard row off (the player's own switch is left alone).
const autoMax = () => D.MAX
const auto = { on: false, target: 0, at: 0, last: 0, guardFrom: 0 }
function startAuto(target, guardFrom) { Object.assign(auto, { on: true, target, at: 0, last: save.level, guardFrom }); save.autoGuard = guardFrom; writeSave(); platform.track('auto_start', { step_index: target, guard_from: guardFrom }); sync() }
function stopAuto() { if (!auto.on) return; auto.on = false; sync() }
function stepRow(label, get, set, text) {
  const row = el('div', 'autobox'), num = el('b', 'big', ''), show = () => { num.textContent = text(get()) }
  const minus = el('button', 'btn step', '−'), plus = el('button', 'btn step', '+')
  minus.onclick = () => { set(-1); show(); audio.play('click', 0.4) }
  plus.onclick = () => { set(1); show(); audio.play('click', 0.4) }
  row.append(minus, num, plus); show()
  const wrap = el('div', 'autorow'); if (label) wrap.appendChild(el('span', 'autolab', label)); wrap.appendChild(row)
  return { wrap, show }
}
// boss tower list (11-18): pick any cleared floor or the next one; shows the floor's sword and the first-clear reward
function openTower() {
  if (tut.step || dm.on) return
  let f = save.tower >= D.TOWER_FLOORS ? D.TOWER_FLOORS : save.tower + 1
  const box = el('div', 'autoboxes'), info = el('div', 'twinfo')
  const paint = () => {
    info.textContent = ''
    const row = (a, b, col) => { const r = el('div', 'stat'); r.appendChild(el('span', '', a)); const v = el('b', '', b); if (col) v.style.color = col; r.appendChild(v); info.appendChild(r) }
    row(t('twMap' + D.towerMap(f)), `${Math.min(save.tower, D.TOWER_FLOORS)} / ${D.TOWER_FLOORS}`)
    row(t('twRec'), `+${D.towerLevel(f)}  (${t('me')} +${D.dummyLevel(save.best)})`, D.dummyLevel(save.best) >= D.towerLevel(f) ? '#7dff9c' : '#ff9a7a')
    if (f > save.tower) row(t('twReward'), `+${fmt(D.towerGold(f))}`, '#ffd23f')
    if (save.tower > 0) row(`${t('twDaily')} · ${t('twFloor').replace('{n}', save.tower)}`, save.towerDay === dayIndex() ? '✓' : `+${fmt(D.towerDaily(save.tower))}`, '#ffd23f')
  }
  const fr = stepRow('', () => f, (d) => { f = Math.max(1, Math.min(Math.min(D.TOWER_FLOORS, save.tower + 1), f + d)); paint() }, (v) => t('twFloor').replace('{n}', v))
  box.append(fr.wrap, info); paint()
  openModal(t('twTitle'), box, [{ label: t('twGo'), cls: 'adbtn', fn: () => { closeModal(); dm.start(f) } }, { label: t('close'), cls: 'quiet', fn: closeModal }])
}
function openAuto() {
  if (tut.step) return
  if (auto.on) { stopAuto(); return }
  if (save.level >= autoMax()) return
  let target = Math.min(autoMax(), Math.max(save.level + 1, save.best))
  let gf = Math.min(save.autoGuard || 0, target)
  const box = el('div', 'autoboxes')
  const g = stepRow(t('autoGuard'), () => gf, (d) => { gf = Math.max(0, Math.min(target, gf + d)) }, (v) => v ? `+${v}` : t('off'))
  const tg = stepRow('', () => target, (d) => { target = Math.max(save.level + 1, Math.min(autoMax(), target + d)); if (gf > target) { gf = target; g.show() } }, (v) => `+${v}`)
  box.append(tg.wrap, g.wrap)
  openModal(t('autoTitle'), box, [{ label: t('autoGo'), cls: 'adbtn', fn: () => { closeModal(); startAuto(target, gf) } }, { label: t('close'), cls: 'quiet', fn: closeModal }])
}
setInterval(() => {
  if (!auto.on) return
  if (busy || platform.adOpen || !$('modal').classList.contains('hide') || document.hidden || tut.step) return
  if (save.level >= auto.target || save.level >= D.MAX) { stopAuto(); return }
  if (save.gold < D.cost(save.level)) { stopAuto(); poor(); return }
  if (auto.guardFrom) {
    const want = save.level >= auto.guardFrom
    if (want && save.guards <= 0) { stopAuto(); toast(`${t('protect')} 0`); audio.play('deny', 0.6); return }
    if (save.guardOn !== want) { save.guardOn = want; sync() }
  }
  if (performance.now() - auto.at < 650) return
  auto.at = performance.now(); upgrade()
}, 120)
function askRescue(L) {
  const box = el('div', 'rescue'); box.appendChild(swordCanvas(L, 150, 150)); box.appendChild(el('b', 'big', `+${L}`))
  audio.play('charge', 0.5)
  let done = false
  const finish = (saved) => { if (done) return; done = true; closeModal(); save.rescueDay = dayIndex(); resolve(L, false, saved, true) }
  openModal(t('rescueTitle'), box, [
    { label: t('rescueAd'), ad: true, cls: 'adbtn', fn: () => { platform.track('ad_click', { kind: 'rescue' }); platform.rewardedAd((ok) => { platform.track(ok ? 'ad_done' : 'ad_fail', { kind: 'rescue' }); if (!ok) toast(t('noAd')); finish(ok) }) } },
    { label: t('letBreak'), cls: 'quiet', fn: () => finish(false) },
  ], { onClose: () => finish(false) })
}
function poor() {
  audio.play('deny', 0.7); buzz(20)
  const g = $('goldChip'); g.classList.remove('shakeX'); void g.offsetWidth; g.classList.add('shakeX')
  const b = $('adGold'); b.classList.add('call'); setTimeout(() => b.classList.remove('call'), 2400)
}
// a sword of +10 or more asks once before it is sold (user 11-16: sold one by a wrong tap). The big button is Cancel and
// the sell button ignores the first 0.6 s, so a run of fast taps never goes through.
function sellAsk() {
  if (busy || save.level <= save.start) return
  if (save.level < D.AUTO_MAX || tut.step) return sell()
  const L = save.level, at = performance.now(), box = el('div', 'sellask')
  box.appendChild(swordCanvas(L, 150, 150)); box.appendChild(el('b', '', '+' + L))
  const p = el('span'); p.innerHTML = '<i class="coin"></i>'; p.appendChild(el('em', '', '+' + fmt(sellNow(L)))); box.appendChild(p)
  audio.play('click', 0.5)
  openModal(t('sell'), box, [{ label: t('cancel'), fn: closeModal }, { label: t('sell'), cls: 'quiet', fn: () => { if (performance.now() - at < 600) return; closeModal(); sell() } }], { col: true })
}
function sell() {
  if (busy || save.level <= save.start) return
  if (tut.block('sellBtn')) return
  busy = true
  const L = save.level, price = sellNow(L), Ly = layout()
  save.gold += price; save.sells++; save.level = save.start; curseNew(save.start)
  goalAdd('sell', L)
  platform.track('sell', { step_index: L })
  audio.play('coin', 0.9); audio.play('buy', 0.6)
  burst(Ly.sx, Ly.sy, 30, '#ffd23f', 300)
  view.showcaseGone = 0.9; view.showLevel = save.level
  actor.sword = null
  act([{ to: 'rest', d: 0.2 }, { to: 'grab', d: 0.35, end: () => { actor.sword = save.level; actor.swordAlpha = 0; view.reform = 1 } }, { to: 'guard', d: 0.4 }], 'guard')
  coinsFly(Ly.sx, Ly.sy, 10)
  floatNumAt(stageX(Ly.sx), stageY(Ly.sy) - 30, `+${fmt(price)}`, '#ffd23f', 34)
  banner(t('sold'), '#ffd23f')
  writeSave(); sync()
  setTimeout(() => { busy = false; sync(); platform.interstitial(() => {}) }, 700)
  tut.after('sell')
}
const stageX = (x) => cv.getBoundingClientRect().left + x
const stageY = (y) => cv.getBoundingClientRect().top + y
function coinsFly(x, y, n) {
  const to = $('goldChip').querySelector('.coin').getBoundingClientRect(), tx = to.left + to.width / 2, ty = to.top + to.height / 2
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div'); c.className = 'c coin'; $('fly').appendChild(c)
    const sx = stageX(x) + rnd(-30, 30), sy = stageY(y) + rnd(-30, 30)
    const anim = c.animate([{ left: sx + 'px', top: sy + 'px', transform: 'scale(1)' }, { left: (sx + tx) / 2 + rnd(-60, 60) + 'px', top: Math.min(sy, ty) - 40 + 'px', transform: 'scale(1.2)', offset: 0.45 }, { left: tx + 'px', top: ty + 'px', transform: 'scale(.6)' }], { duration: 650 + i * 40, easing: 'ease-in', fill: 'forwards' })
    anim.onfinish = () => { c.remove(); if (i % 3 === 0) audio.play('coin', 0.25, 1.4) }
  }
}
function floatNum(el, text, col, size) { const r = el.getBoundingClientRect(); floatNumAt(r.left + r.width / 2, r.bottom + 14, text, col, size) }
function floatNumAt(x, y, text, col, size = 26) {
  const n = document.createElement('div'); n.className = 'n'; n.textContent = text; n.style.left = x + 'px'; n.style.top = y + 'px'; n.style.color = col; n.style.fontSize = size + 'px'
  $('fly').appendChild(n); setTimeout(() => n.remove(), 1150)
}
const SHARD_ICO = '<svg class="ico"><use href="#i-shard"/></svg>'
function floatShard(x, y, n) {
  const e = document.createElement('div'); e.className = 'n shardn'; e.innerHTML = SHARD_ICO; e.append(`+${fmt(n)}`); e.style.left = x + 'px'; e.style.top = y + 'px'
  $('fly').appendChild(e); setTimeout(() => e.remove(), 1500); audio.play('coin', 0.5, 1.6); sync()
}
// 11-26: a break that pays shards throws them out big, then they fly into the forge button, which takes them in with +N
// (the button's count waits for them: shardHold). No forge button yet → the old +N over the stage.
function shardsFly(x, y, n) {
  const b = $('forgeBtn'), r = b.getBoundingClientRect(), ico = b.querySelector('.ico')?.getBoundingClientRect()
  if (b.classList.contains('hide') || !r.width || !ico) { shardHold = 0; floatShard(x, y + 8, n); return }
  const tx = ico.left + ico.width / 2, ty = ico.top + ico.height / 2, m = Math.min(9, 3 + n)
  for (let i = 0; i < m; i++) {
    const e = document.createElement('div'); e.className = 'sh'; e.innerHTML = SHARD_ICO; $('fly').appendChild(e)
    const a = -Math.PI / 2 + rnd(-1.4, 1.4), d = rnd(60, 120), ox = x + Math.cos(a) * d, oy = y + Math.sin(a) * d * 0.8, rot = rnd(-260, 260)
    const anim = e.animate([
      { left: x + 'px', top: y + 'px', transform: 'scale(.3) rotate(0deg)' },
      { left: ox + 'px', top: oy + 'px', transform: `scale(2.1) rotate(${rot}deg)`, offset: 0.3 },
      { left: ox + 'px', top: oy + 10 + 'px', transform: `scale(1.9) rotate(${rot * 1.2}deg)`, offset: 0.45 },
      { left: tx + 'px', top: ty + 'px', transform: `scale(.6) rotate(${rot * 2}deg)` },
    ], { duration: 950 + i * 50, easing: 'cubic-bezier(.35,0,.65,1)', fill: 'forwards' })
    anim.onfinish = () => {
      e.remove(); b.classList.remove('gulp'); void b.offsetWidth; b.classList.add('gulp')
      if (i === m - 1) { shardHold = 0; floatShard(r.left + r.width / 2, r.top - 18, n) } else if (i % 2 === 0) audio.play('coin', 0.2, 1.8)
    }
  }
}
function toast(text) { const e = $('toast'); e.textContent = text; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800) }

// ---------------------------------------------------------------- timers: gold refill and supply box
function tick() {
  const n = now()
  rollGoals()
  if (save.gold < D.BASE) { if (!save.refillAt) save.refillAt = n + D.REFILL_MS; else if (n >= save.refillAt) { const add = D.BASE - save.gold; save.gold = D.BASE; save.refillAt = 0; floatNum($('goldChip'), `+${add}`, '#ffd23f', 18); audio.play('coin', 0.5); writeSave() } }
  else if (save.refillAt) save.refillAt = 0
}
const boxReady = () => now() >= save.boxAt

// ---------------------------------------------------------------- the screen around the stage
let shownGold = 0
function sync() {
  nameCheck()
  firstGoalUi()
  $('autoBtn').classList.toggle('hide', save.level >= autoMax() && !auto.on)
  $('autoBtn').classList.toggle('running', auto.on); $('autoLabel').textContent = auto.on ? `${t('autoStop')} +${auto.target}` : t('auto')
  const L = save.level, c = D.cost(L), max = L >= D.MAX
  $('upLabel').textContent = max ? t('max') : t('upgrade')
  $('upCost').textContent = max ? '—' : c ? fmt(c) : t('free')
  $('upBtn').disabled = max
  $('upBtn').classList.toggle('poor', !max && save.gold < c)
  $('upBtn').classList.toggle('glow', !max && save.gold >= c && !busy)
  $('sellLabel').textContent = t('sell')
  $('sellPrice').textContent = fmt(sellNow(L))
  $('sellBtn').disabled = L <= save.start // a new sword (it may start above +0) cannot be sold as it is
  const gb = $('guardBtn'); gb.classList.toggle('on', save.guardOn && save.guards > 0); gb.setAttribute('aria-pressed', String(save.guardOn)); $('guardLabel').textContent = `${t('protect')} ${save.guards}`
  $('guardText').textContent = save.guards
  if (!$('adGold').classList.contains('busy') && !$('adGold').classList.contains('dead')) $('adGoldText').textContent = `+${fmt(D.adGold(Math.max(L, save.best)))}`
  $('dummyLabel').textContent = t('scarecrow'); $('towerLabel').textContent = t('dgBtn'); $('towerDot').classList.toggle('hide', !dgOpen() || !!tut.step); dgBandUi(); $('bagLabel').textContent = t('bag'); $('forgeLabel').textContent = t('forge')
  forgeUi()
  goalUi()
  renderTable()
  uiTick(true)
  fitAll()
}
// long words (German, Russian) shrink to fit their button instead of spilling out
function fitText(e, min = 10) {
  e.style.fontSize = ''
  let size = parseFloat(getComputedStyle(e).fontSize)
  // scrollWidth rounds: text over by under 1 px still gets the ellipsis (11-21 German VERBESSE... at 360 px), so measure the text itself
  if (!e.clientWidth) return // hidden or inline: nothing to measure against
  const cs = getComputedStyle(e), room = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), r = document.createRange()
  const wide = () => { r.selectNodeContents(e); return e.scrollWidth > e.clientWidth + 1 || r.getBoundingClientRect().width > room - 0.5 } // 11-23 Russian 'Подземелье' 77.8 of 78 px still drew '…'
  while (wide() && size > min) { size -= 1; e.style.fontSize = size + 'px' }
}
function fitAll() { for (const e of document.querySelectorAll('#controls .btn b, #controls .btn small, .rhead b, .thead span, .mfoot .btn b, .bagtile b')) fitText(e) }
function uiTick(force) {
  const n = now()
  shownGold = force && Math.abs(shownGold - save.gold) < 1 ? save.gold : shownGold + (save.gold - shownGold) * 0.25
  if (Math.abs(shownGold - save.gold) < 1) shownGold = save.gold
  $('goldText').textContent = fmt(shownGold)
  $('refillText').textContent = save.gold < D.BASE && save.refillAt ? `${D.BASE} · ${clock(save.refillAt - n)}` : ''
  bagUi(n)
  adsUi()
}
// rewarded-ad buttons show from the first minute, each only when it helps now (user 11-21 "그냥 켜라 알아서 누르게"; the 11-11 newcomer 10-minute wait is gone)
const veteran = () => true
function adsUi() {
  const vet = veteran(), L = save.level
  const show = (id, on) => { const b = $(id); if (!b.classList.contains('busy') && !b.classList.contains('dead')) b.classList.toggle('hide', !on) }
  show('adGold', vet && L < D.MAX && save.gold < D.cost(L))
  show('adGuard', true) // always on from the first screen, no daily limit (user 11-21 "액티브 광고 하나씩 해놔"): shields past the cap turn into gold
  show('jumpBtn', vet && jumpReady())
  $('jumpText').textContent = `+${jumpTo()}`
}
// one Bag button holds the shop, the sword collection, today's goals and the supply box (user 11-11: fewer buttons)
const goalsNew = () => !!save.goals && (save.goalsSeen !== save.goals.day || save.goals.list.filter((g) => g.done).length > save.goalsDoneSeen)
function bagUi(n = now()) {
  const ready = boxReady(), dot = ready || save.cxNew || goalsNew()
  $('bagBtn').classList.toggle('ready', ready)
  $('bagDot').classList.toggle('hide', !dot)
  $('bagTime').classList.toggle('hide', ready); if (!ready) $('bagTime').textContent = clock(save.boxAt - n)
  if (!$('modal').classList.contains('hide') && $('mbody').firstChild?.classList?.contains('bagsheet')) bag.paint(n)
}
const bag = { paint() {} }
function openBag() {
  if (tut.step) return
  const grid = el('div', 'bagsheet'), tiles = {}
  const tile = (k, icon, label, fn) => {
    const b = el('button', 'btn bagtile'); b.innerHTML = `<svg class="ico"><use href="#${icon}"/></svg><b></b><small></small><i class="dot hide"></i>`
    b.dataset.k = k; b.querySelector('b').textContent = label; b.onclick = () => { audio.play('click', 0.5); fn(b) }; grid.appendChild(b); tiles[k] = b
  }
  tile('box', 'i-box', t('boxTitle'), (b) => { if (!boxReady()) { audio.play('deny', 0.4); b.classList.remove('shakeX'); void b.offsetWidth; b.classList.add('shakeX'); return } closeModal(); openBox() })
  tile('goals', 'i-goal', t('goals'), () => { closeModal(); openGoals() })
  tile('codex', 'i-book', t('codex'), () => { closeModal(); openCodex() })
  if (shopTop() >= 1) tile('shop', 'i-cart', t('shop'), () => { closeModal(); openShop() })
  if (save.spares?.length) tile('spares', 'i-spare', t('spTitle'), () => { closeModal(); openSpares() })
  grid.classList.toggle('odd', Object.keys(tiles).length % 2 === 1)
  bag.paint = (n = now()) => {
    const ready = boxReady(), list = save.goals?.list || []
    tiles.box.classList.toggle('ready', ready); tiles.box.querySelector('small').textContent = ready ? t('open') : clock(save.boxAt - n); tiles.box.querySelector('.dot').classList.toggle('hide', !ready)
    tiles.goals.querySelector('small').textContent = `${list.filter((g) => g.done).length}/${list.length || D.GOALS_PER_DAY}`; tiles.goals.querySelector('.dot').classList.toggle('hide', !goalsNew())
    tiles.codex.querySelector('small').textContent = `${save.seen.filter(Boolean).length}/${D.TIERS.length}`; tiles.codex.querySelector('.dot').classList.toggle('hide', !save.cxNew)
    if (tiles.shop) tiles.shop.querySelector('small').textContent = `+1 ~ +${shopTop()}`
    if (tiles.spares) tiles.spares.querySelector('small').textContent = `${save.spares.length}/${D.SPARE_MAX}`
  }
  bag.paint()
  openModal(t('bag'), grid, [{ label: t('close'), fn: closeModal }], { wide: true })
  fitAll()
}
// Forge window (11-16): gold buys the six forge steps (gold while open, shards, away cap; the stage behind grows with them);
// shards buy a better success chance (x1.02 a step, ten steps) and a higher start for new swords (+1..+5)
const pct = (v) => `+${Math.round((v - 1) * 100)}%`
const FORGE_ROWS = [
  { k: 'forge', cur: 'gold', name: () => t('forge'), max: D.FORGE_PRICE.length, price: (n) => D.FORGE_PRICE[n],
    effs: [['<i class="coin"></i>', () => t('fIdle'), (n) => `×${D.forgeIdle(n).toFixed(1)}`], [SHARD_ICO, () => t('fShard'), (n) => pct(D.forgeShard(n))], ['<svg class="ico"><use href="#i-clock"/></svg>', () => t('fAway'), (n) => `${D.awayCapMin(n) / 60}h`]] },
  { k: 'hone', cur: 'shards', name: () => t('honeName'), max: D.HONE_STEPS, pre: () => `+${honeLv()}  `, eff: (n) => `${D.rateWith(honeLv(), n)}%`, price: (n) => D.honeCost(n + 1) },
  { k: 'start', cur: 'shards', name: () => t('startLv'), max: D.START_COST.length, eff: (n) => `+${n}`, price: (n) => D.START_COST[n] },
]
// the success row shows real odds: this sword's level, or the first level that can fail
const honeLv = () => { let L = save.level; while (L < D.MAX - 1 && D.rate(L) >= 100) L++; return L }
const forgeCan = () => !!save.tut && FORGE_ROWS.some((r) => save[r.k] < r.max && save[r.cur] >= r.price(save[r.k]))
function forgeUi() {
  // the button comes with the first shard (or +10), and never in a newcomer's first minute of play
  const used = save.hone || save.start || save.forge
  $('forgeBtn').classList.toggle('hide', !(used || ((save.shards > 0 || save.best >= 10) && save.playS >= D.FORGE_SHOW_S)) || !!tut.step)
  $('shardText').innerHTML = SHARD_ICO; $('shardText').append(fmt(Math.max(0, save.shards - shardHold)))
  $('forgeDot').classList.toggle('hide', !forgeCan())
}
function openForge() {
  if (tut.step || busy) return
  const box = el('div', 'forge'), have = el('div', 'fhave'), paints = []
  for (const r of FORGE_ROWS) {
    const row = el('div', 'frow' + (r.effs ? ' tall' : '')), btn = el('button', 'btn buyb' + (r.cur === 'shards' ? ' shardb' : ''))
    row.innerHTML = '<span class="fn"><b></b><small></small><em></em></span>'; row.appendChild(btn); if (r.cur === 'shards' && !have.parentNode) box.appendChild(have); box.appendChild(row)
    btn.onclick = () => {
      const n = save[r.k]
      if (n >= r.max || save[r.cur] < r.price(n)) { audio.play('deny', 0.4); return }
      save[r.cur] -= r.price(n); save[r.k] = n + 1
      audio.play('buy', 0.8); audio.play('levelup', 0.4)
      platform.track(r.cur === 'shards' ? 'shard_spend' : 'forge_buy', r.cur === 'shards' ? { kind: r.k, step_index: n + 1 } : { step_index: n + 1 })
      // a sword below the new start is raised to it (the best record stays)
      if (r.k === 'start' && !busy && save.level < save.start) { save.level = save.start; view.showLevel = save.level; view.pop = 1; if (actor.sword !== null) actor.sword = save.level }
      writeSave(); sync(); paint()
    }
    paints.push(() => {
      const n = save[r.k], full = n >= r.max
      row.querySelector('b').textContent = r.name(); row.querySelector('small').textContent = r.cur === 'gold' ? `${n}/${r.max}` : ''
      const line = (f) => (full ? f(n) : `${f(n)} → ${f(n + 1)}`)
      if (r.effs) row.querySelector('em').innerHTML = r.effs.map(([ico, w, f]) => `<span>${ico}<u>${w()}</u>${line(f)}</span>`).join(''); else row.querySelector('em').textContent = (r.pre ? r.pre() : '') + line(r.eff)
      btn.innerHTML = full ? '<b></b>' : (r.cur === 'shards' ? SHARD_ICO : '<i class="coin"></i>') + '<b></b>'
      btn.querySelector('b').textContent = full ? t('max') : fmt(r.price(n)); btn.disabled = full || save[r.cur] < r.price(n)
      const lack = full ? 0 : r.price(n) - save[r.cur]; btn.classList.toggle('short', lack > 0)
      if (lack > 0) { const m = el('small', '', '−' + fmt(Math.ceil(lack))); btn.appendChild(m) } // what is still missing
    })
  }
  const paint = () => { have.innerHTML = '<svg class="ico src"><use href="#i-broken"/></svg><i>→</i>' + SHARD_ICO + '<b></b>'; have.querySelector('b').textContent = fmt(save.shards); paints.forEach((f) => f()) }
  paint()
  openModal(t('forge'), box, [{ label: t('close'), fn: closeModal }], { wide: flat() })
}
// probability table: every level, never folded; the current row lit and kept in view
let tableKey = ''
function renderTable() {
  const key = `${save.level}|${save.guardOn && save.guards > 0}|${lang}|${save.hone}|${save.curse ? 1 : 0}`
  if (key === tableKey) return
  tableKey = key
  const body = $('tbody'), guarded = save.guardOn && save.guards > 0
  const frag = document.createDocumentFragment()
  const shield = '<svg><use href="#i-shield"/></svg>', broken = '<svg><use href="#i-broken"/></svg>'
  for (let L = 0; L <= D.MAX; L++) {
    const r = document.createElement('div'), tier = D.tierOf(L)
    r.className = 'tr' + (L === save.level ? ' cur' : L < save.level ? ' done' : '')
    r.style.setProperty('--tc', D.TIERS[tier].row)
    // 11-21 (총괄, text contrast): three columns Lv · Success · Cost; the % sits beside the bar on the dark panel, never white on a light bar.
    // Fail and sell only under the current row (the one that matters now).
    const sellH = `<span class="sp">${t('sellCol')} <span class="coin sm"></span>${fmt(L === save.level ? sellNow(L) : D.sellPrice(L))}</span>`
    if (L === D.MAX) { r.innerHTML = `<span class="lv">+${L}</span><span class="rt"><span class="bar"><i style="width:100%"></i></span><em>${t('max')}</em></span><span></span>` + (L === save.level ? `<span class="ex">${sellH}</span>` : ''); frag.appendChild(r); continue }
    const p = L === save.level ? rateNow(L) : D.rateWith(L, save.hone)
    const fail = L === 0 ? '' : guarded ? `<span class="fl g">${t('fail')} ${shield}${t('keep')}</span>` : save.curse && L === save.level ? `<span class="fl c">${t('fail')} +${Math.max(save.start, L - D.CURSE_DROP)}</span>` : `<span class="fl">${t('fail')} ${broken}+0</span>`
    r.innerHTML = `<span class="lv">+${L}<i>›${L + 1}</i></span><span class="rt"><span class="bar"><i style="width:${p}%"></i></span><em>${p}%</em></span><span class="cs">${L ? `<span class="coin sm"></span>${fmt(D.cost(L))}` : t('free')}</span>` + (L === save.level && L ? `<span class="ex">${fail}${sellH}</span>` : '')
    frag.appendChild(r)
  }
  body.replaceChildren(frag)
  const cur = body.children[save.level]
  requestAnimationFrame(() => { body.scrollTo({ top: Math.max(0, cur.offsetTop - body.clientHeight / 2 + cur.offsetHeight / 2), behavior: tableKey.startsWith('init') ? 'auto' : 'smooth' }) })
}
function applyText() {
  document.documentElement.lang = lang
  $('thLv').textContent = t('lv'); $('thRate').textContent = t('rate'); $('thCost').textContent = t('cost')
  $('rankTitle').textContent = board === BOARD ? t('upgrade') : t('scarecrow'); $('rankMore').textContent = $('rank').classList.contains('open') ? t('less') : t('more')
  $('tutSkip').textContent = t('skip')
  tableKey = ''; sync(); renderRank()
}

// ---------------------------------------------------------------- ranking (always open on the main screen)
const FAKE = [['Kai', 31], ['Mina', 27], ['Leo', 24], ['Yuna', 22], ['Maximilian', 19], ['Sora', 17], ['Ivan', 15], ['Lena', 14], ['Tom', 12], ['Aya', 11]]
let board = BOARD
const boardAsk = {}, boardAt = {}
const boardScore = (n) => board === BOARD ? `+${+n || 0}` : fmt(+n || 0), boardMine = () => board === BOARD ? save.best || 0 : save.dmBest || 0
function boardRows() {
  if (Q.get('board') === 'empty') return Promise.resolve([])
  if (Q.get('board') === 'fake') return Promise.resolve(FAKE.map(([name, score], i) => ({ rank: i + 1, name, score: board === BOARD ? score : score * 4321, id: 'f' + i })))
  const b = board
  if (boardAsk[b] && performance.now() - boardAt[b] < 60000) return boardAsk[b]
  boardAt[b] = performance.now()
  try { boardAsk[b] = Promise.resolve(window.bridge.leaderboards.getEntries(b)) } catch { boardAsk[b] = Promise.reject(new Error('no board')) }
  boardAsk[b].catch(() => { boardAsk[b] = null })
  return boardAsk[b]
}
const line = (rank, name, score, me) => { const li = document.createElement('li'); if (me) li.className = 'mine'; li.innerHTML = '<i></i><span></span><b></b>'; li.children[0].textContent = rank; li.children[1].textContent = name; li.children[2].textContent = score; return li }
function renderRank() {
  const type = platform.boardType()
  $('rank').classList.toggle('hide', type !== 'in_game'); $('cupBtn').classList.toggle('hide', type !== 'native_popup')
  $('app').classList.toggle('noRank', type !== 'in_game')
  if (type !== 'in_game') return
  const list = $('rankList'), mine = $('rankMe')
  if (!list.children.length) { const w = document.createElement('li'); w.className = 'wait'; w.textContent = '…'; list.replaceChildren(w) }
  let pid = null; try { pid = Q.get('board') === 'fake' ? 'f2' : window.bridge?.player?.id ?? null } catch {}
  const isMe = (r) => pid != null && String(r.id) === String(pid)
  const meLine = (all) => {
    const me = (all || []).find(isMe)
    const best = Math.max(boardMine(), +me?.score || 0)
    mine.classList.toggle('hide', !best)
    return line(me?.rank ?? '—', t('me'), boardScore(best), true)
  }
  const empty = () => { const w = line('', t('noRec'), ''); w.className = 'wait'; return w }
  mine.replaceChildren(meLine([]))
  const asked = board
  boardRows().then((all) => {
    if (asked !== board) return
    const rows = (all || []).slice(0, 10)
    list.replaceChildren(...(rows.length ? rows.map((r) => isMe(r) ? line(r.rank ?? '', `${r.name || '?'} (${t('me')})`, boardScore(r.score), true) : line(r.rank ?? '', r.name || '?', boardScore(r.score))) : [empty()]))
    mine.replaceChildren(meLine(all))
    if (rows.some(isMe)) mine.classList.add('hide')
    // how far to #1 (hidden on an empty board)
    const gap = $('rankGap'), my = Math.max(boardMine(), +(all || []).find(isMe)?.score || 0)
    gap.classList.toggle('hide', !rows.length)
    if (rows.length) gap.textContent = isMe(rows[0]) || my >= (+rows[0].score || 0) ? t('lead') : t('gap').replace('{n}', board === BOARD ? (+rows[0].score || 0) - my : fmt((+rows[0].score || 0) - my))
    fitAll()
  }).catch(() => { if (asked !== board) return; list.replaceChildren(empty()); $('rankGap').classList.add('hide') })
}
function placeRank() { if (!matchMedia('(orientation: portrait)').matches) { $('rank').classList.remove('open'); $('rankMore').textContent = t('more') } }

// ---------------------------------------------------------------- rewarded ads (the button always shows what happened)
function adButton(btn, kind, grant) {
  if (btn.classList.contains('busy') || btn.disabled) return // works during the first-run guide too (user 11-21: an ad to test from the first screen)
  const em = btn.querySelector('em'), was = em.textContent
  btn.classList.add('busy'); em.textContent = '…'
  platform.track('ad_click', { kind })
  platform.rewardedAd((ok, why) => {
    btn.classList.remove('busy')
    if (ok) { em.textContent = was; grant(); platform.track('ad_done', { kind }); sync(); return }
    platform.track('ad_fail', { kind, why: why === 'closed' ? 'closed' : why === 'timeout' ? 'timeout' : why === 'none' ? 'none' : 'failed' })
    if (why === 'closed') { em.textContent = was; return } // the player closed it early: no reward, no error
    btn.classList.add('dead'); em.textContent = '!'; toast(t('noAd')); audio.play('deny', 0.5)
    setTimeout(() => { btn.classList.remove('dead'); em.textContent = was; sync() }, 3000)
  })
}
function grantGold() { const add = D.adGold(Math.max(save.level, save.best)); save.gold += add; floatNum($('goldChip'), `+${fmt(add)}`, '#ffd23f', 22); audio.play('coin', 0.9); audio.play('levelup', 0.5); writeSave() }
// once a day: an ad puts the sword at half the best level reached (user 11-11)
const jumpTo = () => Math.floor(save.best / 2)
const jumpReady = () => save.jumpDay !== dayIndex() && jumpTo() >= 2 && jumpTo() > save.level
function grantJump() {
  const L = jumpTo(), Ly = layout()
  save.level = L; save.sname = null; curseNew(L); save.jumpDay = dayIndex()
  view.showLevel = L; view.pop = 1; actor.sword = L; actor.face2 = 'happy'; actor.faceT = 1.2
  const col = D.TIERS[D.tierOf(L)].glow || '#ffffff'
  burst(Ly.sx, Ly.sy, 40, col, 340); ring(Ly.sx, Ly.sy, col, 140 * Ly.s1); view.flash = 0.6; view.flashCol = col
  audio.play('success', 0.8); audio.play('levelup', 0.6)
  banner(`+${L}`, '#ffd23f', 1.2)
  platform.track('ad_jump', { step_index: L })
  writeSave()
}
// shield ads: counted per day (adGuardN), no longer capped since 11-21 (user: one rewarded ad always on)
const guardRoom = (n) => Math.min(n, Math.max(0, D.GUARD_MAX - save.guards)) // how many of n guards still fit
const adGuardLeft = () => D.AD_GUARD_PER_DAY - (save.adGuardDay === dayIndex() ? save.adGuardN : 0)
function grantGuard() { if (save.adGuardDay !== dayIndex()) { save.adGuardDay = dayIndex(); save.adGuardN = 0 } save.adGuardN++
  const got = guardRoom(D.AD_GUARD), over = D.AD_GUARD - got, add = over * D.guardGold(save.best)
  save.guards += got; save.gold += add
  if (got) floatNum($('guardChip'), `+${got}`, '#7fd8ff', 22)
  audio.play('shield', 0.8); audio.play('levelup', 0.5); writeSave()
  if (!over) return
  // guards that do not fit (cap 99) come as gold, shown in the usual reward window (user 11-16)
  const wrap = el('div', 'reward')
  if (got) { const it = el('div', 'it'); it.innerHTML = '<svg class="ico"><use href="#i-shield"/></svg>'; it.appendChild(el('b', '', `+${got}`)); it.appendChild(el('small', '', t('protect'))); wrap.appendChild(it) }
  const g = el('div', 'it'); g.appendChild(el('span', 'coin')); g.appendChild(el('b', '', `+${fmt(add)}`)); wrap.appendChild(g)
  audio.play('coin', 0.9)
  openModal(`${t('protect')} ${t('max')}`, wrap, [{ label: t('ok'), fn: () => { closeModal(); floatNum($('goldChip'), `+${fmt(add)}`, '#ffd23f', 22); sync() } }])
}
function toggleGuard() {
  if (tut.step) return
  if (!save.guards) { audio.play('deny', 0.5); const b = $('adGuard'); b.classList.add('call'); setTimeout(() => b.classList.remove('call'), 2400); toast(`${t('protect')} 0`); return }
  save.guardOn = !save.guardOn; audio.play(save.guardOn ? 'shield' : 'click', 0.6, save.guardOn ? 1.3 : 1); writeSave(); sync()
}

// ---------------------------------------------------------------- windows
const modal = { onClose: null }
// a short landscape screen (phone on its side): tall cards go wide and lay their parts side by side
const flat = () => matchMedia('(orientation: landscape) and (max-height: 500px)').matches
function openModal(title, body, buttons, o = {}) {
  $('mtitle').textContent = title
  $('mbody').replaceChildren(body)
  const foot = $('mfoot'); foot.innerHTML = ''
  for (const b of buttons) { const e = document.createElement('button'); e.className = 'btn' + (b.cls ? ' ' + b.cls : ''); e.innerHTML = (b.ad ? '<svg class="ico"><use href="#i-ad"/></svg>' : '') + '<b></b>'; e.querySelector('b').textContent = b.label; e.onclick = () => { audio.play('click', 0.5); b.fn() }; foot.appendChild(e) }
  $('mcard').classList.toggle('wide', !!o.wide); foot.classList.toggle('col', !!o.col)
  $('modal').classList.remove('hide'); modal.onClose = o.onClose || null; fitAll()
}
function closeModal() { $('modal').classList.add('hide'); const f = modal.onClose; modal.onClose = null; f?.() }
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }

function swordCanvas(L, w, h, sil) {
  const c = el('canvas'), d = Math.min(2, devicePixelRatio || 1); c.width = w * d; c.height = h * d
  const C = c.getContext('2d'); C.scale(d, d)
  const tier = D.tierOf(L), col = D.TIERS[tier].glow
  if (!sil && col) { const g = C.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, h * 0.6); g.addColorStop(0, hexA(col, 0.5)); g.addColorStop(1, hexA(col, 0)); C.fillStyle = g; C.fillRect(0, 0, w, h) }
  const len = swordLength(L), s = Math.min(w, h) * 1.05 / (len + 40)
  C.translate(w / 2, h / 2); C.rotate(-Math.PI / 4); C.scale(s, s); C.translate(-(len - 37) / 2, 0)
  drawSword(C, L, 1.3, { silhouette: sil, glowScale: 1.2 })
  return c
}
function openCodex() {
  if (tut.step) return
  save.cxNew = false; writeSave(); sync()
  const grid = el('div', 'codex')
  D.TIERS.forEach((tier, i) => {
    const L = i * 10, seen = save.seen[i]
    const card = el('div', 'cx' + (seen ? '' : ' no')); card.style.setProperty('--tc', tier.row)
    card.appendChild(swordCanvas(L, 150, 120, !seen))
    card.appendChild(el('b', '', seen ? t('swords')[i] : '???'))
    card.appendChild(el('small', '', `+${L}`))
    grid.appendChild(card)
  })
  openModal(t('codexTitle'), grid, [{ label: t('close'), fn: closeModal }], { wide: true })
}
function newSwordCard(L) {
  const i = D.tierOf(L), box = el('div', 'newcard')
  box.appendChild(swordCanvas(L, 320, 266, false)); box.appendChild(el('b', '', t('swords')[i])); box.appendChild(el('small', '', `+${i * 10}`))
  audio.play('rare', 0.9); audio.play('win', 0.6)
  openModal(t('newSword'), box, [{ label: t('ok'), fn: closeModal }])
}
function openBox() {
  if (tut.step) return
  if (!boxReady()) { toast(clock(save.boxAt - now())); audio.play('deny', 0.4); return }
  const gain = guardRoom(D.BOX_GUARD), over = D.BOX_GUARD - gain, boxG = D.boxGold(save.best) + over * D.guardGold(save.best)
  const wrap = el('div', 'reward')
  { const it = el('div', 'it'); it.innerHTML = '<svg class="ico"><use href="#i-shield"/></svg>'; it.appendChild(el('b', '', gain ? `+${gain}` : t('max'))); it.appendChild(el('small', '', gain && over ? `${t('protect')} ${t('max')}` : t('protect'))); wrap.appendChild(it) }
  const g = el('div', 'it'); g.appendChild(el('span', 'coin')); g.appendChild(el('b', '', `+${fmt(boxG)}`)); wrap.appendChild(g)
  audio.play('rare', 0.8)
  openModal(t('boxTitle'), wrap, [{ label: t('take'), fn: () => {
    closeModal()
    save.guards += gain
    save.gold += boxG; save.boxAt = now() + D.BOX_MS
    const r = $('bagBtn').getBoundingClientRect(), s = cv.getBoundingClientRect()
    coinsFly(r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top, 8)
    if (gain) floatNum($('guardChip'), `+${gain}`, '#7fd8ff', 22)
    audio.play('win', 0.8)
    platform.track('box_open', { guards: gain })
    goalAdd('box', 1)
    writeSave(); sync()
  } }])
}
// "Welcome back" (11-16): one card for everything a return pays: gold for the time away, the 7-day attendance row and the supply box
// (a second, gold-only box after 12 hours away). One button takes it all. Never during the first-time steps.
let awayMs = 0
function welcome(ms, after) {
  // attendance does not wait for an absence (11-18 user "출석표 새로 들어온사람은 왜 안줘?"): day 1 comes on the first screen, before the first-time steps (11-23)
  if (ms < D.AWAY_MIN_MS && save.attDay === dayIndex()) return false
  // 11-23 user "접속 하자마자 출석 보상줘": something else on screen → wait in line, not skip (true: the caller opens nothing else)
  if (tut.step || dm.on || tr.on || busy || !$('modal').classList.contains('hide')) { welcomeQ = { ms: Math.max(ms, welcomeQ?.ms || 0), after: after || welcomeQ?.after }; return true }
  welcomeQ = null
  const today = dayIndex(), attend = save.attDay !== today
  const day = attend ? (save.attDay === today - 1 && save.attN < D.ATTEND_DAYS ? save.attN + 1 : 1) : save.attN
  const away = ms >= D.AWAY_MIN_MS ? D.awayGold(save.best, save.forge, ms) : 0, boxes = boxReady() ? (ms > D.BOX2_AWAY_MS ? 2 : 1) : 0
  const gain = guardRoom(D.BOX_GUARD * boxes), over = D.BOX_GUARD * boxes - gain, boxG = D.boxGold(save.best) * boxes + over * D.guardGold(save.best)
  const attG = attend && day < D.ATTEND_DAYS ? D.attendGold(day, save.best) : 0, attS = attend && day === D.ATTEND_DAYS ? D.ATTEND_SHARDS : 0
  const COIN = '<span class="coin sm"></span>', ico = (id) => `<svg class="ico"><use href="#${id}"/></svg>`
  const wrap = el('div', 'wb')
  const row = (icon, label, small, vals) => {
    const r = el('div', 'wrow'); r.innerHTML = `${ico(icon)}<span class="wl"><b></b><small></small></span><span class="wv">${vals.map((v) => `<span>${v}</span>`).join('')}</span>`
    r.querySelector('b').textContent = label; r.querySelector('small').textContent = small; wrap.appendChild(r); return r
  }
  if (away) row('i-clock', t('away'), clock(Math.min(ms, D.awayCapMin(save.forge) * 60000)), [`${COIN}+${fmt(away)}`])
  const att = el('div', 'watt'); att.innerHTML = '<div class="wh"><b></b><small></small></div><div class="wdays"></div>'
  att.querySelector('b').textContent = t('attend'); att.querySelector('small').textContent = `${day}/${D.ATTEND_DAYS}`
  for (let i = 1; i <= D.ATTEND_DAYS; i++) {
    const c = el('div', 'wday' + (i < day || (i === day && !attend) ? ' done' : i === day ? ' today' : ''))
    c.innerHTML = `<i>${i}</i>${i === D.ATTEND_DAYS ? SHARD_ICO : COIN}<b>${i === D.ATTEND_DAYS ? D.ATTEND_SHARDS : fmt(D.attendGold(i, save.best))}</b>`
    att.querySelector('.wdays').appendChild(c)
  }
  wrap.appendChild(att)
  const box = row('i-box', t('boxTitle'), boxes > 1 ? `×${boxes}` : '', boxes ? [`${ico('i-shield')}${gain ? '+' + gain : ''}${over ? ' ' + t('max') : ''}`].concat(`${COIN}+${fmt(boxG)}`) : [`${ico('i-clock')}<em></em>`])
  let timer = 0
  if (!boxes) { box.classList.add('wait'); const left = () => { box.querySelector('em').textContent = clock(save.boxAt - now()) }; left(); timer = setInterval(left, 500) }
  audio.play('rare', 0.8)
  const take = () => {
    const gold = away + attG + boxG
    save.gold += gold; save.shards += attS
    if (attend) { save.attDay = today; save.attN = day }
    if (boxes) { save.guards += gain; save.boxAt = now() + D.BOX_MS; platform.track('box_open', { guards: gain }); goalAdd('box', 1) }
    save.seenAt = now()
    // the gold flies from today's square (or the card) up to the gold chip (11-23 user "접속 하자마자 출석 보상줘")
    const r = (wrap.querySelector('.wday.today') || wrap).getBoundingClientRect(), c = cv.getBoundingClientRect()
    closeModal()
    if (gold) coinsFly(r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top, 14)
    floatNum($('goldChip'), `+${fmt(gold)}`, '#ffd23f', 22)
    if (gain) floatNum($('guardChip'), `+${gain}`, '#7fd8ff', 22)
    if (attS) { const f = $('forgeBtn').getBoundingClientRect(); floatShard(f.left + f.width / 2 || innerWidth / 2, (f.top || innerHeight / 2) - 24, attS) }
    audio.play('win', 0.8)
    platform.track('welcome_back', { away_min: Math.round(ms / 60000), gold, day_index: attend ? day : 0, boxes })
    writeSave(); sync()
  }
  openModal(away ? t('welcome') : t('attend'), wrap, [{ label: t('take'), fn: take }], { onClose: () => { clearInterval(timer); if (after) setTimeout(after, 350) }, wide: flat() })
  return true
}
// a card that could not show (another window, the first-time steps, a run, an upgrade) waits here and shows the moment the way is clear
let welcomeQ = null
setInterval(() => {
  if (!welcomeQ || document.hidden || platform.adOpen || platform.paused || tut.step || dm.on || tr.on || busy || !$('modal').classList.contains('hide')) return
  const q = welcomeQ; welcomeQ = null; welcome(q.ms, q.after)
}, 300)
// the same card when a tab left open is looked at again after 5 minutes or more
document.addEventListener('visibilitychange', () => { if (!document.hidden && save.seenAt && !platform.adOpen && !platform.paused && !BOT) welcome(now() - save.seenAt) })
// ---------------------------------------------------------------- today's goals (3 a day, new at local midnight)
const dayIndex = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000) }
function rollGoals() {
  const day = dayIndex()
  if (save.goals && save.goals.day === day) return
  // the same three for everyone on a day (seeded), the box only when it is ready now
  let seed = day * 2654435761 >>> 0
  const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let x = seed; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296 }
  const pool = ['tries', 'breaks', 'reach', 'sell'].concat(boxReady() ? ['box'] : [])
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  save.goals = { day, list: pool.slice(0, D.GOALS_PER_DAY).map((k) => ({ k, n: D.goalSize(k, save.best), p: k === 'reach' ? save.level : 0, done: false })) }
  writeSave(); goalUi()
}
const GOAL_TEXT = { tries: 'gTries', breaks: 'gBreaks', reach: 'gReach', sell: 'gSell', box: 'gBox' }
const goalText = (g) => t(GOAL_TEXT[g.k]).replace('{n}', g.n)
function goalAdd(kind, v) {
  if (!save.goals) return
  for (const g of save.goals.list) {
    if (g.k !== kind || g.done) continue
    if (kind === 'tries' || kind === 'breaks' || kind === 'box') g.p += v
    else if (kind === 'reach') g.p = Math.max(g.p, v)
    else if (kind === 'sell' && v >= g.n) g.p = g.n
    if (g.p >= g.n) { g.p = g.n; g.done = true; goalPay(g) }
  }
  writeSave(); goalUi()
}
function goalPay(g) {
  let what
  if (save.guards < D.GUARD_MAX) { save.guards++; what = `${t('protect')} +1`; floatNum($('guardChip'), '+1', '#7fd8ff', 22); audio.play('shield', 0.7) }
  else { const add = D.guardGold(save.best); save.gold += add; what = `${t('protect')} ${t('max')} · +${fmt(add)}`; floatNum($('goldChip'), `+${fmt(add)}`, '#ffd23f', 22); audio.play('coin', 0.8) }
  setTimeout(() => toast(`✓ ${t('goalDone')} ${what}`), 500)
  audio.play('levelup', 0.4)
  const b = $('bagBtn'); b.classList.remove('shakeX'); void b.offsetWidth; b.classList.add('shakeX')
  platform.track('goal_done', { goal: g.k, day_index: save.goals.day })
  sync()
}
function goalUi() { bagUi() }
// first-minute goal (2026-12-08 사용자 "5": Playgama 11월 세션 가운데값 47초): a chip '+10 달성 · +3/+10' until the first +10,
// then '목표 달성!' and the supply box opens at once (its timer starts again from there)
function firstGoalUi() {
  const c = $('firstChip'); if (!c) return
  if (save.first10 || tut.step || BOT) { c.classList.add('hide'); return }
  $('firstText').innerHTML = `<svg class="ico"><use href="#i-box"/></svg>+${save.level} / +${D.FIRST_GOAL}`
  c.classList.remove('hide')
}
function firstGoalDone() {
  save.first10 = 1; save.boxAt = 0; writeSave(); firstGoalUi()
  platform.track('goal_done', { goal: 'first10', secs: Math.round(save.playS || 0) })
  setTimeout(() => banner(`✓ ${t('goalDone')}`, '#7dff9c', 1.2), 1500)
  const go = () => { if (!$('modal').classList.contains('hide') || tut.step || busy) { setTimeout(go, 500); return } openBox() }
  setTimeout(go, 2700)
}
function openGoals() {
  if (tut.step) return
  rollGoals()
  save.goalsSeen = save.goals.day; save.goalsDoneSeen = save.goals.list.filter((g) => g.done).length; writeSave(); goalUi()
  const box = el('div', 'goals')
  for (const g of save.goals.list) {
    const r = el('div', 'goal' + (g.done ? ' done' : ''))
    r.appendChild(el('span', 'ck', g.done ? '✓' : ''))
    r.appendChild(el('b', '', goalText(g)))
    r.appendChild(el('small', '', g.k === 'reach' ? `+${g.p}/+${g.n}` : g.k === 'sell' || g.k === 'box' ? '' : `${g.p}/${g.n}`))
    const rw = el('span', 'rw'); rw.innerHTML = save.guards < D.GUARD_MAX || g.done ? '<svg><use href="#i-shield"/></svg>' : '<span class="coin"></span>'; r.appendChild(rw)
    box.appendChild(r)
  }
  openModal(t('goals'), box, [{ label: t('close'), fn: closeModal }])
}
function openSettings() {
  if (tut.step) return
  const body = el('div')
  const row = (label, ctl) => { const r = el('label', 'opt'); r.appendChild(el('span', '', label)); r.appendChild(ctl); body.appendChild(r) }
  const slider = (key) => { const s = el('input'); s.type = 'range'; s.min = 0; s.max = 1; s.step = 0.05; s.value = save[key]; s.oninput = () => { save[key] = +s.value; applyVolume(); writeSave() }; s.onchange = () => audio.play('click', 0.6); return s }
  const toggle = (get, set) => { const b = el('button', 'tog'); const paint = () => { b.classList.toggle('on', !!get()); b.textContent = get() ? 'ON' : 'OFF' }; b.onclick = (e) => { e.preventDefault(); set(!get()); audio.play('click', 0.5); paint(); writeSave() }; paint(); return b }
  row(t('music'), slider('music')); row(t('sfx'), slider('sfx'))
  row(t('shake'), toggle(() => save.shake, (v) => { save.shake = v ? 1 : 0 }))
  row(t('vibration'), toggle(() => save.vib, (v) => { save.vib = v ? 1 : 0; if (v) buzz(30) }))
  if (document.fullscreenEnabled) row(t('fullscreen'), toggle(() => !!document.fullscreenElement, (v) => { try { v ? document.documentElement.requestFullscreen() : document.exitFullscreen() } catch {} }))
  body.appendChild(el('div', 'opt', t('language')))
  const grid = el('div', 'langs')
  for (const k of LANG_KEYS) { const b = el('button', k === lang ? 'on' : '', LANGUAGES[k]); b.lang = k; b.onclick = () => { audio.play('click', 0.5); lang = k; save.lang = k; writeSave(); applyText(); closeModal(); openSettings() }; grid.appendChild(b) }
  body.appendChild(grid)
  if (account.can()) { const lb = el('button', 'wide-btn', t('saveLogin')); lb.onclick = async () => { audio.play('click', 0.5); closeModal(); if (await account.login()) toast(t('saveSafe')) }; body.appendChild(lb) }
  else if (account.on()) body.appendChild(el('div', 'opt', '✓ ' + t('saveSafe')))
  const again = el('button', 'wide-btn', t('tutorial')); again.onclick = () => { closeModal(); save.tut = 0; tut.start() }; body.appendChild(again)
  openModal(t('settings'), body, [{ label: t('close'), fn: closeModal }])
}

// ---------------------------------------------------------------- first visit: Baekho says why in 3 lines
// 11-17 user "짧게 대화형 이 게임을 하는 이유": starts on the loading screen, the rest carries over the first screen, any tap ends it
const talk = {
  start(keys) {
    const box = $('talk'); let i = 0, timer = 0
    const place = () => { if (innerHeight > innerWidth) { const r = $('stage').getBoundingClientRect(); box.style.top = Math.max(r.top + 8, r.bottom - box.offsetHeight - 4) + 'px' } else box.style.top = '' }
    const stop = () => { clearTimeout(timer); box.classList.add('hide'); removeEventListener('pointerdown', stop, true) }
    const next = () => {
      if (i >= keys.length) return stop()
      const s = t(keys[i++]); $('talkText').textContent = s
      box.classList.remove('hide', 'pop'); void box.offsetWidth; box.classList.add('pop')
      // portrait: sit on the forge floor, not over the +0 and the ??? card at the top of the stage (11-21 총괄 photo)
      place(); setTimeout(place, 0); setTimeout(place, 500) // boot sizes the stage right after this
      timer = setTimeout(next, Math.min(3200, 1300 + s.length * 45))
    }
    addEventListener('pointerdown', stop, true); next()
  },
}

// ---------------------------------------------------------------- the tapping hand (11-26, melt-bot's hint): what to press, no words
const hand = {
  ids: null, i: 0, timer: 0, off: 0,
  show(ids, ms = 0) {
    this.ids = [].concat(ids); this.i = 0; $('hand').classList.remove('hide'); this.place()
    clearInterval(this.timer); if (this.ids.length > 1) this.timer = setInterval(() => { this.i = (this.i + 1) % this.ids.length; this.place() }, 1800)
    clearTimeout(this.off); if (ms) this.off = setTimeout(() => this.hide(), ms)
  },
  place() { if (!this.ids) return; const r = $(this.ids[this.i]).getBoundingClientRect(), e = $('hand'); e.style.left = r.left + r.width * 0.5 + 'px'; e.style.top = r.top + r.height * 0.55 + 'px' },
  hide() { this.ids = null; clearInterval(this.timer); clearTimeout(this.off); $('hand').classList.add('hide') },
}
// once each, when it matters: the guard switch (shields in hand, +5 or more, switch off), then sell (never sold, +7 or more)
function handHint() {
  if (BOT || (DEV && Q.has('nohint')) || tut.step || auto.on || dm.on || tr.on || hand.ids || !(save.tut || Q.has('notut')) || !$('modal').classList.contains('hide')) return
  const bit = !(save.hints & 2) && save.guards > 0 && !save.guardOn && save.level >= 5 ? 2 : !(save.hints & 1) && !save.sells && save.level >= 7 ? 1 : 0
  if (!bit) return
  save.hints |= bit; writeSave(); hand.show(bit === 2 ? 'guardBtn' : 'sellBtn', 4500)
  const done = () => { removeEventListener('pointerdown', done, true); if (!tut.step) hand.hide() }
  setTimeout(() => addEventListener('pointerdown', done, true), 300)
}

// ---------------------------------------------------------------- first-time steps (3, under a minute)
const tut = {
  step: 0, target: null,
  start() { if (save.tut || BOT || Q.has('notut')) return; this.step = 1; this.show('upBtn') },
  // 11-26 user "예": no words, a tapping hand on what to press (step 3: it taps sell, then upgrade)
  show(id, taps = id) {
    this.target = id; $('tut').classList.remove('hide'); hand.show(taps)
    if (!document.body.classList.contains('tutOn')) { document.body.classList.add('tutOn'); resize() } // the odds table shrinks to its current row, the stage grows
    $('tutSkip').onclick = () => this.end()
    this.place()
  },
  place() {
    if (!this.target) return
    const r = $(this.target).getBoundingClientRect(), pad = 6, hole = $('tutHole')
    Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' })
    hand.place()
  },
  block(id) { return this.step > 0 && this.target !== id },
  after(what) {
    if (!this.step) return
    if (this.step === 1 && what === 'up') { this.step = 2; setTimeout(() => this.show('upBtn'), 500) }
    else if (this.step === 2 && what === 'up') { this.step = 3; setTimeout(() => { this.show('controls', ['sellBtn', 'upBtn']); const done = () => { removeEventListener('pointerdown', done, true); this.end() }; setTimeout(() => addEventListener('pointerdown', done, true), 400) }, 900) }
  },
  end() {
    const was = this.step; this.step = 0; this.target = null; $('tut').classList.add('hide'); hand.hide()
    document.body.classList.remove('tutOn'); resize(); tableKey = ''; renderTable()
    if (!save.tut) { save.tut = 1; writeSave(); platform.track('tutorial_done', { step_index: was }) }
    setTimeout(() => { if (!welcome(0) && boxReady()) openBox() }, 300)
  },
}

// ---------------------------------------------------------------- scarecrow (30 s)
const dcv = $('dcv'), DX = dcv.getContext('2d')
const dm = {
  on: false, W: 0, H: 0, time: 0, started: false, total: 0, hits: 0, crits: 0, phase: 'ready', swayT: 0, lost: false, amp: 0.5, drop: false, fx: [], nums: [], stop: 0, shake: 0, end: 0, flash: 0, combo: 0, B: 1, hp: 1, hpShow: 1, breaks: 0, gold: 0, rise: 1,
  actor: { pose: { ...POSES.guard }, from: null, seg: null, segT: 0, queue: [], sword: 0, base: 'guard', trail: [], face2: null, faceT: 0, blinkT: 3, swordAlpha: 1 },
  resize() { [this.W, this.H] = fit(dcv, DX) },
  lay() { const k = Math.min(this.H * 0.5 / 165, this.W * 0.42 / 120); const floor = this.H * 0.7; const bx = this.W * 0.5 - 70 * k; return { k, floor, bx, dx: bx + 82 * k } },
  start(boss = 0) {
    if (tut.step || busy) return
    // always fought with a copy of the best sword (+1 for a new player), so +0 never means fists here
    const B = D.dummyLevel(save.best)
    Object.assign(this, { on: true, time: D.DUMMY_SECONDS, started: false, total: 0, hits: 0, crits: 0, phase: 'ready', swayT: 0, lost: false, drop: false, fx: [], nums: [], stop: 0, shake: 0, end: 0, flash: 0, B, hp: boss ? D.bossHp(boss) : D.dummyHp(B), hpMax: boss ? D.bossHp(boss) : D.dummyHp(B), boss, won: false, breaks: 0, gold: 0, rise: 1, hitsAt: 0 })
    this.hpShow = this.hp; $('dummy').classList.toggle('boss', !!boss)
    this.actor.sword = B; this.actor.base = 'guard'; this.actor.pose = { ...POSES[this.actor.base] }; this.actor.seg = null; this.actor.queue = []
    $('dummy').classList.remove('hide'); this.resize()
    $('dhint').textContent = t('tapHint'); $('dhint').classList.remove('off'); $('dtotal').textContent = '0'; $('dgoldText').textContent = '0'; $('dbar').style.transform = 'scaleX(1)'
    audio.playMusic('dummy')
    platform.message('gameplay_started')
  },
  tap() {
    if (!this.on || this.end) return
    audio.unlock()
    if (this.actor.seg && this.actor.seg.hit && this.actor.segT < this.actor.seg.d) return // the swing is already on its way
    if (this.phase === 'sway') {
      const left = D.SWAY_S - this.swayT
      if (left > D.CRIT_WINDOW_S) { if (!this.lost) { this.lost = true; audio.play('deny', 0.35, 1.4) } return }
      this.swing(!this.lost)
      return
    }
    this.swing(false)
  },
  swing(crit) {
    if (!this.started) { this.started = true; $('dhint').classList.add('off') }
    const a = this.actor, bare = a.sword === null, n = this.hits % 3
    const to = bare ? ['jabL', 'jabR', 'kick'][n] : ['slash', 'thrust', 'slash'][n]
    const back = bare ? 'fists' : 'guard'
    this.phase = 'ready'
    a.queue = [{ to, d: 0.06, ease: 'snap', fast: 1, hit: 1, end: () => this.impact(crit) }, { to, d: 0.12 }, { to: back, d: 0.3 }]; a.seg = null; nextSeg(a)
    audio.play(bare ? 'whoosh' : 'blade', 0.35, crit ? 0.9 : 1.15)
  },
  impact(crit) {
    const L = this.B, base = D.dummyHit(L), dmg = Math.max(1, Math.round(base * (crit ? D.CRIT_MUL : 1) * rnd(0.9, 1.1)))
    this.total += dmg; this.hits++; if (crit) { this.crits++; this.flash = 1 }
    this.phase = 'sway'; this.swayT = 0; this.lost = false; this.amp = crit ? 0.72 : 0.5
    const l = this.lay(), hx = l.dx, hy = l.floor - 120 * l.k
    // numbers of the same moment never stack: hits alternate left / right of the dummy, gold rises one line higher a beat later
    this.lane = this.lane ? 0 : 1
    this.nums.push({ x: hx + (this.lane ? 52 : -52) * l.k, y: hy - 30 * l.k, v: dmg, crit, t: 0 })
    const col = crit ? '#ffd23f' : '#ffffff'
    for (let i = 0; i < (crit ? 26 : 12); i++) { const a = rnd(-1.2, 1.2), v = rnd(120, crit ? 460 : 300); this.fx.push({ k: 'spark', x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.6, t: 0, col: i % 3 ? '#f0c56a' : col, size: rnd(2.5, 5) }) }
    this.fx.push({ k: 'ring', x: hx, y: hy, r: crit ? 90 : 50, life: 0.35, t: 0, col })
    this.stop = crit ? 0.11 : 0.045; this.shake = crit ? 0.7 : 0.2; this.flash = crit ? 0.5 : 0
    const bare = this.actor.sword === null
    audio.play(bare ? (this.hits % 2 ? 'punch1' : 'punch2') : 'metal', crit ? 0.9 : 0.6, crit ? 0.8 : 1.1)
    if (crit) { audio.play('thud', 0.6, 0.8); buzz(35); this.nums[this.nums.length - 1].label = t('crit') }
    if (crit && !this.drop && Math.random() < D.GUARD_DROP && save.guards < D.GUARD_MAX) { this.drop = true; this.fx.push({ k: 'shield', x: hx, y: hy, vx: rnd(60, 140), vy: -420, life: 1.6, t: 0 }); audio.play('rare', 0.7) }
    $('dtotal').textContent = fmt(this.total)
    // HP: every dummy has the same; breaking it pays a bundle and the next one stands up at once
    this.hp -= dmg
    if (this.boss) { if (this.hp <= 0 && !this.end) this.bossDown(hx, hy, l) }
    else if (this.hp <= 0) this.breakIt(hx, hy, l)
  },
  bossDown(hx, hy, l) {
    this.hp = 0; this.won = true; this.end = 0.001
    for (let i = 0; i < 40; i++) this.fx.push({ k: 'shard', x: hx + rnd(-30, 30) * l.k, y: hy + rnd(-50, 60) * l.k, vx: rnd(-420, 420), vy: rnd(-640, -140), rot: rnd(0, 6), vr: rnd(-16, 16), life: rnd(1, 1.6), t: 0, col: TOWER_LOOK[D.towerMap(this.boss)].boss.sack, w: rnd(8, 18), h: rnd(3, 7) })
    for (let i = 0; i < 24; i++) { const a = rnd(-2.8, -0.3), v = rnd(260, 560); this.fx.push({ k: 'spark', x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, t: 0, col: '#ffd23f', size: rnd(4, 8) }) }
    this.fx.push({ k: 'ring', x: hx, y: hy, r: 200, life: 0.6, t: 0, col: '#ffd23f' })
    this.stop = 0.3; this.shake = 1.4; this.flash = 1
    audio.play('shatter', 0.9, 0.8); audio.play('win', 0.8); buzz([60, 40, 120])
  },
  breakIt(hx, hy, l) {
    const g = D.breakGold(this.B)
    this.breaks++; this.gold += g; save.gold += g
    goalAdd('breaks', 1)
    $('dgoldText').textContent = fmt(this.gold)
    this.nums.push({ x: hx, y: Math.max(120, hy - 190 * l.k), v: g, gold: true, t: -0.2 })
    // straw pieces, coins, a hard stop and a shake
    for (let i = 0; i < 22; i++) this.fx.push({ k: 'shard', x: hx + rnd(-26, 26) * l.k, y: hy + rnd(-40, 50) * l.k, vx: rnd(-320, 320), vy: rnd(-520, -120), rot: rnd(0, 6), vr: rnd(-16, 16), life: rnd(0.8, 1.3), t: 0, col: i % 3 ? '#f0c56a' : '#e8a04f', w: rnd(8, 16), h: rnd(3, 6) })
    for (let i = 0; i < 14; i++) { const a = rnd(-2.6, -0.5), v = rnd(220, 480); this.fx.push({ k: 'spark', x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.9, t: 0, col: '#ffd23f', size: rnd(4, 7) }) }
    this.fx.push({ k: 'ring', x: hx, y: hy, r: 130, life: 0.45, t: 0, col: '#ffd23f' })
    this.stop = 0.16; this.shake = 1; this.flash = 0.6
    this.hp = this.hpMax; this.hpShow = this.hp; this.rise = 0; this.hitsAt = this.hits; this.phase = 'ready'
    audio.play('shatter', 0.7, 1.2); audio.play('coin', 0.9); buzz([40, 30, 60])
  },
  step(dt) {
    if (this.stop > 0) { this.stop -= dt; return }
    if (this.started && !this.end) { this.time -= dt; if (this.time <= 0) { this.time = 0; this.end = 0.001; audio.play('win', 0.7) } }
    if (this.end) { this.end += dt; if (this.end > 1.2) this.finish() }
    if (this.phase === 'sway') { this.swayT += dt; if (this.swayT >= D.SWAY_S + 0.06) { this.phase = 'ready' } }
    stepActor(this.actor, dt, T, this)
    stepFx(this.fx, dt)
    for (const n of this.nums) n.t += dt
    this.nums = this.nums.filter((n) => n.t < 1)
    this.shake = Math.max(0, this.shake - dt * 3); this.flash = Math.max(0, this.flash - dt * 3)
    this.rise = Math.min(1, this.rise + dt * 5); this.hpShow += (this.hp - this.hpShow) * Math.min(1, dt * 14)
    $('dbar').style.transform = `scaleX(${this.time / D.DUMMY_SECONDS})`
  },
  draw(dt) {
    const C = DX, l = this.lay(), W = this.W, H = this.H
    C.setTransform(DPR, 0, 0, DPR, 0, 0)
    const M = this.boss ? TOWER_LOOK[D.towerMap(this.boss)] : TOWER_LOOK[3], bs = this.boss ? 1.2 : 1
    const bg = C.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, M.top); bg.addColorStop(0.7, M.mid); bg.addColorStop(1, M.bot); C.fillStyle = bg; C.fillRect(0, 0, W, H)
    // the sky takes the sword's own colour (user 11-16), brighter for a moment on a critical hit
    this.flash = Math.max(0, (this.flash || 0) - dt * 3)
    const swCol = D.TIERS[D.tierOf(this.B)].glow || SUB[subLook(this.B)]?.glow || '#9aa3b4'
    const sky = C.createLinearGradient(0, 0, 0, l.floor); sky.addColorStop(0, hexA(swCol, 0.5 + this.flash * 0.3)); sky.addColorStop(0.55, hexA(swCol, 0.22 + this.flash * 0.25)); sky.addColorStop(1, hexA(swCol, 0)); C.fillStyle = sky; C.fillRect(0, 0, W, l.floor)
    // far hills and fence
    C.fillStyle = M.hill; C.beginPath(); C.moveTo(0, l.floor); for (let x = 0; x <= W; x += 40) C.lineTo(x, l.floor - 40 - Math.sin(x * 0.01 + (this.boss || 0)) * 24); C.lineTo(W, l.floor); C.fill()
    if (M.fence) { C.strokeStyle = M.fence; C.lineWidth = 5; for (let x = 10; x < W; x += 70) { C.beginPath(); C.moveTo(x, l.floor); C.lineTo(x, l.floor - 36); C.stroke() } C.beginPath(); C.moveTo(0, l.floor - 26); C.lineTo(W, l.floor - 26); C.stroke() }
    C.fillStyle = M.ground; C.fillRect(0, l.floor, W, H - l.floor); C.fillStyle = M.edge; C.fillRect(0, l.floor, W, 5)
    C.save(); if (this.shake && save.shake) C.translate(rnd(-1, 1) * this.shake * 10, rnd(-1, 1) * this.shake * 10)
    // the dummy swings about its foot
    const th = this.phase === 'sway' ? this.amp * Math.sin(Math.PI * clamp(this.swayT / D.SWAY_S, 0, 1)) : Math.sin(T * 3) * 0.02
    // a new dummy springs up from the ground after a break
    const rk = this.rise < 1 ? 0.3 + 0.7 * (1 - Math.pow(1 - this.rise, 3)) * (1 + Math.sin(this.rise * Math.PI) * 0.15) : 1
    C.save(); C.translate(l.dx, l.floor); C.scale(1, rk); C.translate(-l.dx, -l.floor)
    if (!(this.won && this.end > 0.05)) drawDummy(C, l.dx, l.floor, l.k * bs, th, this.hits - this.hitsAt, this.boss ? M.boss : null)
    C.restore()
    // HP bar on the ground under the dummy (the damage numbers pop above it)
    { const bw = 92 * l.k, bh = Math.max(10, 12 * l.k), bx = l.dx - bw / 2, by = l.floor + 14 * l.k, k = clamp(this.hpShow / this.hpMax, 0, 1)
      C.fillStyle = 'rgba(12,10,24,0.85)'; roundRect(C, bx - 3, by - 3, bw + 6, bh + 6, (bh + 6) / 2); C.fill()
      C.fillStyle = k > 0.5 ? '#7dff9c' : k > 0.25 ? '#ffd23f' : '#ff6b7d'; if (k > 0) { roundRect(C, bx, by, bw * k, bh, bh / 2); C.fill() } }
    // timing ring around the head while it swings back
    if (this.phase === 'sway' && !this.end) {
      const left = D.SWAY_S - this.swayT, hx = l.dx + Math.sin(th) * 118 * l.k * bs, hy = l.floor - Math.cos(th) * 118 * l.k * bs
      const k = clamp(left / D.SWAY_S, 0, 1), win = left <= D.CRIT_WINDOW_S
      C.strokeStyle = this.lost ? 'rgba(120,120,140,0.7)' : win ? '#ffd23f' : 'rgba(255,255,255,0.85)'; C.lineWidth = win && !this.lost ? 8 : 4
      C.beginPath(); C.arc(hx, hy, (26 + 70 * k) * l.k * bs, 0, 7); C.stroke()
      C.strokeStyle = 'rgba(255,255,255,0.35)'; C.lineWidth = 2; C.beginPath(); C.arc(hx, hy, 26 * l.k * bs, 0, 7); C.stroke()
    }
    // Baekho
    C.fillStyle = 'rgba(0,0,0,0.25)'; C.beginPath(); C.ellipse(l.bx, l.floor + 2, 36 * l.k, 7 * l.k, 0, 0, 7); C.fill()
    const a = this.actor
    if (a.seg?.fast && a.sword !== null) { const [b, tip] = swordLine(a.pose, l.bx, l.floor, 1, l.k, a.sword); a.trail.push({ b, tip, t: 0 }) }
    for (const s of a.trail) s.t += dt
    a.trail = a.trail.filter((s) => s.t < 0.16)
    drawTrail(C, a.trail, D.TIERS[D.tierOf(a.sword ?? 0)].glow || '#ffffff')
    drawFigure(C, l.bx, l.floor, a.pose, { face: 1, scale: l.k, sword: a.sword, t: T, face2: 'fierce', blink: a.blinkT < 0 })
    // particles, a guard that pops out
    drawFx(C, this.fx.filter((p) => p.k !== 'shield'))
    for (const p of this.fx) if (p.k === 'shield') { p.x += p.vx * dt; p.vy += 900 * dt; p.y += p.vy * dt; if (p.y > l.floor - 20) { p.y = l.floor - 20; p.vy *= -0.4; p.vx *= 0.6 } drawShieldIcon(C, p.x, p.y, 22 * Math.max(1, l.k)) ; if (p.t > 1.2) { C.font = `900 22px ${FONT}`; C.textAlign = 'center'; C.lineWidth = 5; C.strokeStyle = INK; C.strokeText(t('gotShield'), p.x, p.y - 34); C.fillStyle = '#7fd8ff'; C.fillText(t('gotShield'), p.x, p.y - 34) } }
    C.restore()
    // damage numbers
    for (const n of this.nums) {
      if (n.t < 0) continue
      const k = n.t, s = (n.crit ? 1.5 : n.gold ? 1.3 : 1) * (k < 0.1 ? 0.5 + k * 6 : 1.1 - Math.min(0.1, k * 0.3)), size = clamp(H * 0.06, 22, 40) * s
      C.save(); C.translate(n.x, n.y - k * 70); C.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1
      C.font = `900 ${size}px ${FONT}`; C.textAlign = 'center'; C.textBaseline = 'middle'; C.lineJoin = 'round'; C.lineWidth = size * 0.22; C.strokeStyle = INK
      const tx = n.gold ? `+${fmt(n.v)}` : fmt(n.v)
      if (n.gold) { const r = size * 0.34; C.fillStyle = '#ffd23f'; C.strokeStyle = INK; C.lineWidth = 3; C.beginPath(); C.arc(-C.measureText(tx).width / 2 - r * 1.4, 0, r, 0, 7); C.fill(); C.stroke(); C.lineWidth = size * 0.22 }
      C.strokeText(tx, 0, 0); C.fillStyle = n.crit || n.gold ? '#ffd23f' : '#ffffff'; C.fillText(tx, 0, 0)
      if (n.label) { C.font = `900 ${size * 0.42}px ${FONT}`; C.lineWidth = 5; C.strokeText(n.label, 0, -size * 0.7); C.fillStyle = '#ff6b3a'; C.fillText(n.label, 0, -size * 0.7) }
      C.restore()
    }
    if (this.flash > 0) { C.fillStyle = `rgba(255,240,180,${this.flash * 0.5})`; C.fillRect(0, 0, W, H) }
    if (this.boss) { // floor name and the boss HP in numbers under the ground bar
      const fs = clamp(H * 0.035, 15, 24), y = l.floor + 14 * l.k + Math.max(10, 12 * l.k) + fs * 1.1
      C.font = `900 ${fs}px ${FONT}`; C.textAlign = 'center'; C.textBaseline = 'middle'; C.lineJoin = 'round'; C.lineWidth = fs * 0.28; C.strokeStyle = INK
      const s = `${t('twFloor').replace('{n}', this.boss)} · ${fmt(Math.max(0, this.hp))}`; C.strokeText(s, l.dx, y); C.fillStyle = '#ffffff'; C.fillText(s, l.dx, y)
    }
    if (this.end) drawBanner(C, { text: this.won ? t('twWin') : t('timeUp'), col: '#ffd23f', t: Math.min(this.end, 0.9), big: 1 }, W / 2, H * 0.32, clamp(H * 0.1, 30, 70))
  },
  towerEnd() {
    this.on = false
    // 11-18 user "일일 던전": the highest cleared floor pays a third of its first reward once a day when won again
    const f = this.boss, first = this.won && f > save.tower, daily = this.won && !first && f === save.tower && save.towerDay !== dayIndex()
    const gold = first ? D.towerGold(f) : daily ? D.towerDaily(f) : 0
    if (daily) save.towerDay = dayIndex()
    if (this.drop) save.guards = Math.min(D.GUARD_MAX, save.guards + 1)
    // 11-22 user "그래": a first clear also puts a sword one step under the floor's sword in the bag, never above +35 (+40~99 stay far)
    const prize = first ? D.towerSword(f) : 0
    if (first) { save.tower = f; save.gold += gold; if (prize > 0) addSpare(prize) }
    save.runs++; writeSave()
    platform.track('tower_end', { step_index: f, win: this.won, hits: this.hits, crits: this.crits, left: Math.round(100 * Math.max(0, this.hp) / this.hpMax) })
    platform.message('gameplay_stopped')
    $('dummy').classList.add('hide'); $('dummy').classList.remove('boss'); audio.playMusic('forge')
    const body = el('div', 'dbody'), top = el('div', 'dres')
    top.appendChild(el('small', '', t('twFloor').replace('{n}', f)))
    if (this.won) top.appendChild(el('b', 'big', t('twWin')))
    else { top.appendChild(el('b', 'big', `${Math.max(1, Math.min(this.total > 0 ? 99 : 100, Math.round(100 * this.hp / this.hpMax)))}%`)); top.appendChild(el('small', '', t('twHp'))) }
    body.appendChild(top)
    const stat = (label, val, col) => { const r = el('div', 'stat'); r.appendChild(el('span', '', label)); const b = el('b', '', val); if (col) b.style.color = col; r.appendChild(b); body.appendChild(r) }
    stat(t('total'), fmt(this.total)); stat(t('crits'), `${this.crits} / ${this.hits}`)
    if (gold) stat(t(first ? 'twReward' : 'twDaily'), `+${fmt(gold)}`, '#ffd23f')
    if (this.drop) stat(t('protect'), '+1', '#7fd8ff')
    if (prize > 0) stat(t('spTitle'), `+${prize}`, '#9fe0ff')
    if (!this.won) stat(t('twRec'), `+${D.towerLevel(f)}`, '#9fe0ff')
    audio.play(this.won ? 'levelup' : 'deny', 0.7)
    const close = () => { closeModal(); sync(); platform.interstitial(() => {}) }
    const again = this.won ? (f < D.TOWER_FLOORS ? { label: t('twNext'), cls: 'adbtn', fn: () => { closeModal(); sync(); dm.start(f + 1) } } : null) : { label: t('twRetry'), cls: 'adbtn', fn: () => { closeModal(); sync(); dm.start(f) } }
    openModal(t('twTitle'), body, again ? [again, { label: t('close'), cls: 'quiet', fn: close }] : [{ label: t('ok'), fn: close }], { wide: flat() })
    sync()
  },
  finish() {
    if (!this.on) return
    this.on = false
    if (this.boss) return this.towerEnd()
    const L = this.B, cut = this.hits ? D.boxCutBreaks(this.breaks, L) : 0, wasReady = boxReady()
    if (!wasReady && cut) save.boxAt -= cut * 60000
    if (this.drop) save.guards = Math.min(D.GUARD_MAX, save.guards + 1)
    const record = this.total > (save.dmBest || 0) && this.total > 0, dps = this.total / Math.max(1, D.DUMMY_SECONDS - this.time)
    if (this.total > (save.dmBest || 0)) { save.dmBest = Math.round(this.total); platform.setScore(save.dmBest, BOARD_DUMMY) }
    save.runs++; writeSave(); renderRank()
    platform.track('scarecrow_end', { step_index: L, hits: this.hits, crits: this.crits, breaks: this.breaks, gold: Math.round(this.gold), minutes: cut, guard: this.drop })
    platform.message('gameplay_stopped')
    $('dummy').classList.add('hide'); audio.playMusic('forge')
    // the scarecrow is where damage is measured (user 11-16): total, damage per second and the best run, large
    const body = el('div', 'dbody'), top = el('div', 'dres')
    top.innerHTML = '<small></small><b class="big"></b><em class="hide"></em><div class="dpair"><span><small></small><b></b></span><span><small></small><b></b></span></div>'
    const [tl, dl, bl] = top.querySelectorAll('small'), [tv, dv, bv] = top.querySelectorAll('b')
    tl.textContent = t('total'); tv.textContent = fmt(this.total); dl.textContent = t('dps'); dv.textContent = fmt(dps); bl.textContent = t('best'); bv.textContent = fmt(save.dmBest || 0)
    if (record) { const e = top.querySelector('em'); e.textContent = t('newBest'); e.classList.remove('hide') }
    body.appendChild(top)
    const stat = (label, val, col) => { const r = el('div', 'stat'); r.appendChild(el('span', '', label)); const b = el('b', '', val); if (col) b.style.color = col; r.appendChild(b); body.appendChild(r) }
    stat(t('breaks'), String(this.breaks)); stat(t('goldEarned'), `+${fmt(this.gold)}`, '#ffd23f'); stat(t('crits'), `${this.crits} / ${this.hits}`)
    if (!wasReady) stat(t('boxCut'), `-${cut}:00`, '#7dff9c')
    if (this.drop) stat(t('protect'), '+1', '#7fd8ff')
    audio.play('levelup', 0.7)
    openModal(t('scarecrow'), body, [{ label: t('ok'), fn: () => { closeModal(); sync(); platform.interstitial(() => {}) } }], { wide: flat() })
    sync()
  },
}
// boss tower looks: maps forest, lava, sky; index 3 = the plain scarecrow field
const TOWER_LOOK = [
  { top: '#1f4a3a', mid: '#6fae6a', bot: '#a8d68a', hill: '#2f6a3a', fence: '#4a3220', ground: '#4f8a3a', edge: '#3a6a2a', boss: { post: '#5a3a20', straw: '#b8e07a', sack: '#5fae4a', patch: '#3f7a2a', horn: '#f4ecd0' } },
  { top: '#2a0a10', mid: '#b8321e', bot: '#ff8a3a', hill: '#4a1a14', fence: null, ground: '#3a1a16', edge: '#ff6a2a', boss: { post: '#2a1a14', straw: '#ffb84a', sack: '#d2452a', patch: '#8a2014', horn: '#2a2228' } },
  { top: '#3a6ad8', mid: '#9fd0ff', bot: '#f2f8ff', hill: '#e6f2ff', fence: null, ground: '#d8ecff', edge: '#a8cdf2', boss: { post: '#c9b88a', straw: '#fff3b0', sack: '#7f8cff', patch: '#5260d8', horn: '#ffd23f' } },
  { top: '#2b4a7a', mid: '#f3b36b', bot: '#f7cf8a', hill: '#5a7a5a', fence: '#6b4a2e', ground: '#7a9a4a', edge: '#5d7d36' },
]
function drawDummy(C, x, y, k, th, hits, boss) {
  C.save(); C.translate(x, y); C.scale(k, k); C.rotate(th)
  C.lineCap = 'round'; C.lineJoin = 'round'; C.strokeStyle = INK
  // post
  C.fillStyle = boss?.post || '#8a5a30'; C.lineWidth = 4; C.beginPath(); C.rect(-5, -100, 10, 100); C.fill(); C.stroke()
  // arms
  C.beginPath(); C.rect(-38, -82, 76, 9); C.fill(); C.stroke()
  C.fillStyle = boss?.straw || '#f0c56a'; for (const s of [-1, 1]) { C.beginPath(); C.moveTo(s * 38, -82); C.lineTo(s * 50, -88); C.lineTo(s * 48, -76); C.lineTo(s * 52, -70); C.lineTo(s * 38, -73); C.closePath(); C.fill(); C.stroke() }
  // sack body
  C.fillStyle = boss?.sack || '#e8a04f'; C.beginPath(); C.moveTo(-24, -86); C.quadraticCurveTo(-30, -50, -20, -38); C.lineTo(20, -38); C.quadraticCurveTo(30, -50, 24, -86); C.closePath(); C.fill(); C.stroke()
  C.strokeStyle = 'rgba(28,26,34,0.5)'; C.lineWidth = 2; for (let i = 0; i < 3; i++) { C.beginPath(); C.moveTo(-18, -76 + i * 12); C.lineTo(18, -74 + i * 12); C.stroke() }
  // patches (more hits, more patches)
  C.fillStyle = boss?.patch || '#c77b30'; C.strokeStyle = INK; C.lineWidth = 2.5
  for (let i = 0; i < Math.min(4, Math.floor(hits / 6)); i++) { C.beginPath(); C.rect(-14 + (i % 2) * 14, -70 + Math.floor(i / 2) * 16, 11, 10); C.fill(); C.stroke() }
  // head
  C.fillStyle = boss?.straw || '#f0c56a'; C.lineWidth = 4; C.beginPath(); C.arc(0, -118, 22, 0, 7); C.fill(); C.stroke()
  if (boss) { // horns, angry brows and glowing eyes instead of the X eyes and the hat
    C.fillStyle = boss.horn; C.lineWidth = 3.5; for (const s of [-1, 1]) { C.beginPath(); C.moveTo(s * 12, -136); C.quadraticCurveTo(s * 34, -150, s * 30, -168); C.quadraticCurveTo(s * 24, -150, s * 4, -139); C.closePath(); C.fill(); C.stroke() }
    C.lineWidth = 4; for (const s of [-1, 1]) { C.beginPath(); C.moveTo(s * 15, -129); C.lineTo(s * 3, -124); C.stroke(); C.fillStyle = '#ff3a2a'; C.beginPath(); C.arc(s * 8, -117, 4.5, 0, 7); C.fill(); C.stroke() }
    C.beginPath(); C.moveTo(-9, -104); C.lineTo(-3, -108); C.lineTo(3, -104); C.lineTo(9, -108); C.stroke()
    C.restore(); return
  }
  C.lineWidth = 3.5; for (const s of [-8, 8]) { C.beginPath(); C.moveTo(s - 4, -123); C.lineTo(s + 4, -115); C.moveTo(s + 4, -123); C.lineTo(s - 4, -115); C.stroke() }
  C.beginPath(); C.moveTo(-7, -106); C.lineTo(7, -106); C.stroke()
  // straw hat
  C.fillStyle = '#d9a441'; C.beginPath(); C.ellipse(0, -134, 32, 7, 0, 0, 7); C.fill(); C.stroke(); C.beginPath(); C.moveTo(-15, -134); C.quadraticCurveTo(0, -162, 15, -134); C.fill(); C.stroke()
  C.restore()
}
function drawShieldIcon(C, x, y, r) {
  C.save(); C.translate(x, y); C.scale(r / 12, r / 12); C.translate(-12, -12)
  C.fillStyle = '#4fc3ff'; C.strokeStyle = INK; C.lineWidth = 2; C.lineJoin = 'round'
  C.beginPath(); C.moveTo(12, 2); C.lineTo(4, 5); C.lineTo(4, 11); C.bezierCurveTo(4, 16, 7.4, 20.2, 12, 22); C.bezierCurveTo(16.6, 20.2, 20, 16, 20, 11); C.lineTo(20, 5); C.closePath(); C.fill(); C.stroke()
  C.restore()
}
dcv.addEventListener('pointerdown', (e) => { e.preventDefault(); (tr.on ? tr : dm).tap() })
addEventListener('keydown', (e) => {
  if (e.repeat) return
  if ((dm.on || tr.on) && (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp')) { e.preventDefault(); (tr.on ? tr : dm).tap(); return }
  // 11-21: Esc closes the open window when a tap outside would, else opens settings (the pause menu); never during the guide or a run
  if (e.code === 'Escape') { e.preventDefault(); if (!$('modal').classList.contains('hide')) { if (modal.onClose === null && $('mfoot').children.length === 1 && !$('mcard').querySelector('.reward, .wb')) closeModal() } else if (!tut.step && !dm.on && !tr.on && !busy) { audio.play('click', 0.5); openSettings() } return }
  if (!$('modal').classList.contains('hide')) return
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); audio.unlock(); upgrade() }
})
addEventListener('contextmenu', (e) => e.preventDefault()) // 11-21: no browser menu on right click / long press

// ---------------------------------------------------------------- performance_sample (every 30 s of visible play)
const perf = {
  frames: [], start: 0, active: 0,
  reset() { this.frames = []; this.start = performance.now(); this.active = 0 },
  add(ms) {
    if (document.hidden) return
    if (ms > 1000) return // a background gap is not a frame
    this.frames.push(ms); this.active += ms
    if (performance.now() - this.start >= 30000) this.send()
  },
  send() {
    const f = this.frames.slice().sort((a, b) => a - b), n = f.length
    if (n > 10) {
      const q = (p) => f[Math.min(n - 1, Math.floor(p * n))], fps = f.map((x) => 1000 / x).sort((a, b) => a - b)
      platform.track('performance_sample', { target_fps: 60, window_ms: Math.round(performance.now() - this.start), active_ms: Math.round(this.active), frame_count: n, fps_avg: Math.round(n / (this.active / 1000)), fps_p10: Math.round(fps[Math.floor(0.1 * n)]), frame_time_p50_ms: Math.round(q(0.5) * 10) / 10, frame_time_p95_ms: Math.round(q(0.95) * 10) / 10, frame_time_p99_ms: Math.round(q(0.99) * 10) / 10, frame_time_max_ms: Math.round(f[n - 1]), frames_over_50ms: f.filter((x) => x > 50).length, frames_over_100ms: f.filter((x) => x > 100).length, frames_over_250ms: f.filter((x) => x > 250).length, frames_over_500ms: f.filter((x) => x > 500).length, frames_over_1000ms: 0, quality_level: quality.level, is_mobile: matchMedia('(pointer: coarse)').matches, screen_w: innerWidth, screen_h: innerHeight, pixel_ratio: Math.round((devicePixelRatio || 1) * 100) / 100, cpu_cores: navigator.hardwareConcurrency || 0, build_version: BUILD })
    }
    this.reset()
  },
}

// ---------------------------------------------------------------- online bonus (11-18): 5 min +10 sword, 10 min box gold, 20 min +15 sword, every day
let onShown = ''
function onlineTick(dt) {
  const d = dayIndex(); if (save.onDay !== d) { save.onDay = d; save.onS = 0; save.onN = 0 }
  save.onS += dt
  const st = D.ONLINE[save.onN]
  if (st && save.onS >= st.s && !busy && !dm.on && !tr.on && !tut.step && $('modal').classList.contains('hide')) { save.onN++; writeSave(); grantOnline(st) }
  const nx = D.ONLINE[save.onN], chip = $('onChip')
  if (!nx || tut.step) { if (onShown !== 'x') { chip.classList.add('hide'); onShown = 'x' } return }
  const left = Math.max(0, Math.ceil(nx.s - save.onS)), txt = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  const html = '<svg class="ico"><use href="#i-box"/></svg>' + (nx.gold ? `<span class="coin"></span>${txt}` : `+${nx.L} · ${txt}`)
  if (html !== onShown) { $('onText').innerHTML = html; chip.classList.remove('hide'); onShown = html }
  chip.classList.toggle('soon', left <= 60)
}
function setSword(L) {
  const Ly = layout()
  save.level = L; save.sname = null; view.showLevel = L; view.pop = 1; actor.sword = L; actor.face2 = 'happy'; actor.faceT = 1.2; curseNew(L)
  const col = D.TIERS[D.tierOf(L)].glow || '#ffffff'
  burst(Ly.sx, Ly.sy, 40, col, 340); ring(Ly.sx, Ly.sy, col, 140 * Ly.s1); view.flash = 0.6; view.flashCol = col
  audio.play('success', 0.8); audio.play('levelup', 0.6); banner(`+${L}`, '#ffd23f', 1.2)
}
function grantOnline(st) {
  platform.track('online_bonus', { step_index: st.s / 60 })
  if (st.gold) {
    const add = D.boxGold(save.best); save.gold += add
    floatNum($('goldChip'), `+${fmt(add)}`, '#ffd23f', 22); audio.play('coin', 0.9); audio.play('levelup', 0.5); banner(`+${fmt(add)}`, '#ffd23f')
    writeSave(); sync(); return
  }
  // the free sword: hold it now (the one in hand goes to the spares) or keep it as a spare (user 11-18: spares pile up)
  const L = st.L, box = el('div', 'pick2'), b = el('button', 'new')
  b.appendChild(swordCanvas(L, 110, 110)); b.appendChild(el('b', '', `+${L}`)); box.appendChild(b)
  let done = false
  const fin = (hold) => {
    if (done) return; done = true; closeModal()
    if (hold) takeSpare(L, false); else addSpare(L)
    platform.track('online_pick', { step_index: L, take: hold, had: save.level })
    writeSave(); sync()
  }
  b.onclick = () => fin(true)
  audio.play('rare', 0.7)
  openModal(t('onPick'), box, [{ label: t('spTake'), cls: 'adbtn', fn: () => fin(true) }, { label: t('spKeep'), cls: 'quiet', fn: () => fin(false) }], { onClose: () => fin(false) })
}
// spares: a full bag sells its lowest sword to make room
function addSpare(L) {
  save.spares = save.spares || []
  save.spares.push(L); save.spares.sort((a, b) => b - a)
  if (save.spares.length > D.SPARE_MAX) { const low = save.spares.pop(), g = D.sellPrice(low); save.gold += g; floatNum($('goldChip'), `+${fmt(g)}`, '#ffd23f', 22) }
  floatNum($('bagBtn'), `+${L}`, '#9fe0ff', 22); audio.play('shield', 0.6)
}
// hold a sword: the one in hand (above the start level) goes to the spares
function takeSpare(L, fromBag) {
  if (fromBag) { const i = save.spares.indexOf(L); if (i < 0) return; save.spares.splice(i, 1) }
  if (save.level > save.start) addSpare(save.level)
  setSword(L)
}
function openSpares() {
  const wrap = el('div', 'spares')
  const paint = () => {
    wrap.textContent = ''
    if (!save.spares?.length) { wrap.appendChild(el('span', 'opt', t('spNone'))); return }
    for (const L of save.spares) {
      const c = el('div'); c.appendChild(swordCanvas(L, 80, 80)); c.appendChild(el('b', '', `+${L}`))
      const take = el('button', 'btn adbtn', t('spTake')); take.onclick = () => { if (busy) return; closeModal(); takeSpare(L, true); writeSave(); sync() }
      const sell = el('button', 'btn quiet'); sell.innerHTML = '<small><i class="coin"></i></small>'; sell.querySelector('small').appendChild(document.createTextNode(fmt(D.sellPrice(L))))
      sell.onclick = () => { const i = save.spares.indexOf(L); if (i < 0) return; save.spares.splice(i, 1); const g = D.sellPrice(L); save.gold += g; floatNum($('goldChip'), `+${fmt(g)}`, '#ffd23f', 22); audio.play('coin', 0.9); writeSave(); sync(); paint() }
      c.append(take, sell); wrap.appendChild(c)
    }
  }
  paint()
  const top = el('div', 'stat'); top.appendChild(el('span', '', t('spAuto')))
  const tg = el('button', 'tog'); const tp = () => { tg.classList.toggle('on', save.spareAuto !== 0); tg.textContent = save.spareAuto !== 0 ? 'ON' : 'OFF' }
  tg.onclick = () => { save.spareAuto = save.spareAuto !== 0 ? 0 : 1; audio.play('click', 0.5); tp(); writeSave() }; tp(); top.appendChild(tg)
  const body = el('div', 'autoboxes'); body.append(top, wrap)
  openModal(t('spTitle'), body, [{ label: t('close'), fn: closeModal }], { wide: true })
}

// ---------------------------------------------------------------- trap road (11-18): Baekho walks, a tap jumps, absurd traps
const tr = {
  on: false, n: 1, W: 0, H: 0, cw: 0, ch: 0, sim: false,
  snd(...a) { if (!this.sim) audio.play(...a) },
  bz(p) { if (!this.sim) buzz(p) },
  start(n) {
    if (tut.step || busy || dm.on) return
    this.S = roadOf(n); Object.assign(this, { n, deaths: 0, on: true, time: 0 }); this.reset()
    $('dummy').classList.remove('hide', 'boss'); $('dummy').classList.add('trap'); this.cw = 0
    $('dhint').textContent = t('trHint'); $('dhint').classList.remove('off')
    audio.playMusic('dummy'); platform.message('gameplay_started')
  },
  reset() {
    const S = this.S
    this.L = S.map.length
    this.tiles = [...S.map].map((c) => ({ c: c === 'G' ? '#' : c, y: 0, vy: 0, fall: c === '.', wait: -1, show: c !== 'f' }))
    this.gx = S.map.indexOf('G') + 0.5; this.gto = this.gx
    this.trs = S.tr.map((o) => ({ ...o, done: false }))
    this.roofs = S.tr.filter((o) => o.k === 'roof').map((o) => ({ a: o.a, b: o.b, show: 0 }))
    Object.assign(this, { spikes: [], blocks: [], chase: null, px: 1, py: 0, vy: 0, ground: true, dead: 0, won: 0, walk: 0, started: this.deaths > 0, shakeT: 0, dvx: 0, spin: 0 })
  },
  tap() {
    if (!this.on || this.dead || this.won) return
    audio.unlock()
    if (!this.started) { this.started = true; $('dhint').classList.add('off') }
    if (this.ground) { this.vy = D.TRAP_JUMP; this.ground = false; this.snd('whoosh', 0.5, 1.3) }
  },
  fire(o) {
    if (o.k === 'drop') { for (let i = o.a; i < o.b; i++) { const tl = this.tiles[i]; if (o.wait) tl.wait = o.wait; else tl.fall = true } this.snd('thud', 0.6, 1.4) }
    else if (o.k === 'rise') { this.spikes.push({ x: o.x, k: 0 }); this.snd('blade', 0.7, 1.3) }
    else if (o.k === 'ceil') { this.blocks.push({ x: o.x, y: 6, solid: false }); this.snd('whoosh', 0.6, 0.7) }
    else if (o.k === 'flee') { this.gto = o.to + 0.5; this.snd('whoosh', 0.7, 1.6) }
    else if (o.k === 'chase') { this.chase = { t: 0, v: o.v }; this.snd('shatter', 0.5, 0.7) }
  },
  die(fell) {
    this.dead = 0.001; this.dvx = fell ? 0 : -2.5; this.vy = fell ? 0 : 11; this.shakeT = 0.4
    this.snd(fell ? 'deny' : 'punch1', 0.8); this.bz(40)
  },
  step(dt) {
    dt = Math.min(dt, 1 / 30)
    this.shakeT = Math.max(0, this.shakeT - dt)
    for (const tl of this.tiles) { if (tl.wait > 0) { tl.wait -= dt; if (tl.wait <= 0) tl.fall = true } if (tl.fall && tl.c !== '.') { tl.vy += 30 * dt; tl.y -= tl.vy * dt } }
    for (const b of this.blocks) if (!b.solid) { b.y -= 14 * dt; if (b.y <= 0) { b.y = 0; b.solid = true; this.shakeT = 0.3; this.snd('thud', 0.8) } }
    for (const s of this.spikes) s.k = Math.min(1, s.k + dt * 12)
    for (const r of this.roofs) if (r.show) r.show = Math.min(1, r.show + dt * 10)
    this.gx += (this.gto - this.gx) * Math.min(1, dt * 6)
    if (this.chase) { this.chase.t += dt; const upto = Math.min(this.L - 1, Math.floor(this.chase.t * this.chase.v)); for (let i = 0; i <= upto; i++) this.tiles[i].fall = true }
    if (this.started && !this.won && !this.sim) this.time += dt
    if (this.dead) { this.dead += dt; this.vy -= 30 * dt; this.py += this.vy * dt; this.px += this.dvx * dt; this.spin += dt * 9; if (this.dead > 1.1) { this.deaths++; this.reset() } return }
    if (this.won) { this.won += dt; if (this.won > 1.4) this.finish(true); return }
    if (!this.started) return
    const px0 = this.px, py0 = this.py
    let nx = this.px + D.TRAP_SPEED * dt
    for (const b of this.blocks) if (b.solid && this.py < b.y + 0.95 && this.py + 1.3 > b.y && nx + 0.28 > b.x && this.px + 0.28 <= b.x + 0.02) nx = b.x - 0.28
    if (nx > this.px) this.walk += (nx - this.px)
    this.px = nx
    this.vy -= D.TRAP_G * dt; this.py += this.vy * dt
    this.ground = false
    const sup = (x) => { const tl = this.tiles[Math.floor(x)]; return tl && !tl.fall && tl.c !== '.' ? tl : null }
    if (this.vy <= 0 && py0 >= -0.05 && this.py <= 0) {
      const a = sup(this.px - 0.28), b = sup(this.px + 0.28)
      if (a || b) { this.py = 0; this.vy = 0; this.ground = true; for (const tl of [a, b]) if (tl && !tl.show) { tl.show = true; this.snd('rare', 0.5) } }
    }
    for (const b of this.blocks) if (b.solid && this.vy <= 0 && py0 >= b.y + 0.95 && this.py <= b.y + 1 && this.px + 0.28 > b.x && this.px - 0.28 < b.x + 1) { this.py = b.y + 1; this.vy = 0; this.ground = true }
    for (const o of this.trs) if (!o.done && o.at !== undefined && this.px >= o.at) { o.done = true; this.fire(o) }
    for (const r of this.roofs) if (!r.show && this.py > 0.3 && this.px > r.a - 0.6 && this.px < r.b + 0.6) { r.show = 0.01; this.snd('metal', 0.6) }
    const hit = (x0, x1, y0, y1) => this.px + 0.28 > x0 && this.px - 0.28 < x1 && this.py + 1.3 > y0 && this.py < y1
    for (let i = 0; i < this.L; i++) if (this.tiles[i].c === '^' && !this.tiles[i].fall && hit(i + 0.15, i + 0.85, 0, 0.5)) return this.die()
    for (const s of this.spikes) if (s.k > 0.5 && hit(s.x + 0.15, s.x + 0.85, 0, 0.5)) return this.die()
    for (const r of this.roofs) if (r.show && hit(r.a, r.b, 1.5, 2.3)) return this.die()
    for (const b of this.blocks) if (!b.solid && hit(b.x, b.x + 1, b.y, b.y + 1)) return this.die()
    if (this.py < -2.5) return this.die(true)
    if (Math.abs(this.gto - this.gx) < 0.3 && px0 < this.gx && this.px >= this.gx - 0.1) { this.won = 0.001; this.snd('win', 0.8); this.bz([40, 30, 80]) }
  },
  draw() {
    const r = dcv.getBoundingClientRect()
    if (r.width !== this.cw || r.height !== this.ch) { [this.W, this.H] = fit(dcv, DX); this.cw = r.width; this.ch = r.height }
    const C = DX, W = this.W, H = this.H, S = Math.min(H / 7.5, W / 7), gy = H * (W < H ? 0.58 : 0.66)
    const cam = clamp(this.px - (W / S) * 0.35, -0.5, Math.max(-0.5, this.L - W / S + 0.5))
    const X = (x) => (x - cam) * S, Y = (y) => gy - y * S
    C.setTransform(DPR, 0, 0, DPR, 0, 0)
    const bg = C.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a2a6a'); bg.addColorStop(0.6, '#ff9a6a'); bg.addColorStop(1, '#ffd08a'); C.fillStyle = bg; C.fillRect(0, 0, W, H)
    C.fillStyle = '#6a4a8a'; C.beginPath(); C.moveTo(0, gy); for (let x = 0; x <= W; x += 30) C.lineTo(x, gy - S * 1.4 - Math.sin((x + cam * S * 0.4) * 0.012) * S * 0.6); C.lineTo(W, gy); C.fill()
    C.save(); if (this.shakeT && save.shake) C.translate(rnd(-1, 1) * this.shakeT * 18, rnd(-1, 1) * this.shakeT * 18)
    C.lineJoin = 'round'; C.strokeStyle = INK; C.lineWidth = 3
    const spike = (x, y, h) => { C.fillStyle = '#e6eaf2'; C.beginPath(); for (let k = 0; k < 3; k++) { const x0 = X(x + 0.1 + k * 0.27); C.moveTo(x0, Y(y)); C.lineTo(x0 + S * 0.135, Y(y + h)); C.lineTo(x0 + S * 0.27, Y(y)) } C.fill(); C.stroke() }
    for (let i = 0; i < this.L; i++) {
      const tl = this.tiles[i]; if (tl.c === '.' || !tl.show) continue
      const x = X(i) + (tl.wait > 0 ? rnd(-2, 2) : 0), y = Y(tl.y); if (x > W || x + S < 0 || y > H) continue
      C.fillStyle = '#8a5a3a'; C.fillRect(x, y, S + 1, H - y); C.fillStyle = '#5fbf4a'; C.fillRect(x, y, S + 1, S * 0.22)
      C.strokeStyle = INK; C.beginPath(); C.moveTo(x, y); C.lineTo(x + S + 1, y); C.stroke()
      if (tl.c === '^') spike(i, tl.y, 0.5)
    }
    for (const s of this.spikes) spike(s.x, 0, 0.55 * s.k)
    for (const rf of this.roofs) if (rf.show) {
      const x0 = X(rf.a), x1 = X(rf.b), y0 = Y(2.3)
      C.fillStyle = '#5a5470'; C.fillRect(x0, y0 - S * 0.4, x1 - x0, S * 0.4); C.strokeRect(x0, y0 - S * 0.4, x1 - x0, S * 0.4)
      C.fillStyle = '#e6eaf2'; C.beginPath(); for (let x = rf.a; x < rf.b - 0.01; x += 0.25) { C.moveTo(X(x), y0); C.lineTo(X(x + 0.125), Y(1.6 + 0.7 * (1 - rf.show))); C.lineTo(X(x + 0.25), y0) } C.fill(); C.stroke()
    }
    for (const b of this.blocks) { const x = X(b.x), y = Y(b.y + 1); C.fillStyle = '#7a7490'; roundRect(C, x + 1, y, S - 2, S, 6); C.fill(); C.stroke(); C.fillStyle = '#ff5a4a'; C.beginPath(); C.arc(x + S * 0.33, y + S * 0.45, S * 0.07, 0, 7); C.arc(x + S * 0.67, y + S * 0.45, S * 0.07, 0, 7); C.fill() }
    { const fx = X(this.gx), fy = Y(0); C.strokeStyle = INK; C.lineWidth = 4; C.beginPath(); C.moveTo(fx, fy); C.lineTo(fx, fy - S * 2); C.stroke()
      const w = Math.sin(T * 8) * S * 0.08; C.fillStyle = '#ff4f6d'; C.lineWidth = 3; C.beginPath(); C.moveTo(fx, fy - S * 2); C.lineTo(fx + S * 0.8, fy - S * 1.75 + w); C.lineTo(fx, fy - S * 1.45); C.closePath(); C.fill(); C.stroke()
      if (Math.abs(this.gto - this.gx) > 0.3) { const ph = Math.sin(T * 30) * S * 0.12; C.lineWidth = 3; C.beginPath(); C.moveTo(fx, fy); C.lineTo(fx - S * 0.12 + ph, fy + S * 0.05); C.moveTo(fx, fy); C.lineTo(fx + S * 0.12 - ph, fy + S * 0.05); C.stroke() } }
    const ph = Math.sin(this.walk * 7), air = !this.ground && !this.dead
    const pose = { ...POSES.guard, lf: air ? [-10, -14] : [-14 + ph * 11, ph > 0 ? -7 * ph : 0], rf: air ? [12, -6] : [15 - ph * 11, ph < 0 ? 7 * ph : 0] }
    const bx = X(this.px), by = Y(this.py), k = (S * 1.35) / 100
    C.save(); if (this.dead) { C.translate(bx, by - S * 0.6); C.rotate(-this.spin); C.translate(-bx, -(by - S * 0.6)) }
    drawFigure(C, bx, by, pose, { face: 1, scale: k, sword: D.dummyLevel(save.best), t: T, face2: this.dead ? 'shock' : air ? 'fierce' : null })
    C.restore(); C.restore()
    const fs = clamp(Math.min(H * 0.045, W * 0.05), 16, 28)
    C.font = `900 ${fs}px ${FONT}`; C.textAlign = 'left'; C.textBaseline = 'middle'; C.lineWidth = fs * 0.28; C.strokeStyle = INK; C.lineJoin = 'round'
    const head = `${t('trStage').replace('{n}', this.n)} · ${t('trDeaths')} ${this.deaths} · ⏱ ${trTime(this.time)}`; C.textAlign = 'center'; C.strokeText(head, W / 2, fs * 1.4); C.fillStyle = '#ffffff'; C.fillText(head, W / 2, fs * 1.4)
    if (this.won) drawBanner(C, { text: t('trClear'), col: '#7dff9c', t: Math.min(this.won, 0.9), big: 1 }, W / 2, H * 0.3, clamp(H * 0.1, 30, 70))
  },
  finish(won) {
    if (!this.on) return
    this.on = false; $('dummy').classList.add('hide'); $('dummy').classList.remove('trap'); audio.playMusic('forge'); platform.message('gameplay_stopped')
    platform.track('trap_end', { step_index: this.n, win: !!won, deaths: this.deaths })
    if (!won) { sync(); return }
    const n = this.n, first = n > save.trap, gold = first && D.trapPays(n) ? D.trapGold(save.best) : 0
    if (first) { save.trap = n; save.gold += gold }
    writeSave()
    const body = el('div', 'dbody'), top = el('div', 'dres')
    top.appendChild(el('small', '', t('trStage').replace('{n}', n))); top.appendChild(el('b', 'big', t('trClear'))); body.appendChild(top)
    const stat = (label, val, col) => { const r = el('div', 'stat'); r.appendChild(el('span', '', label)); const b = el('b', '', val); if (col) b.style.color = col; r.appendChild(b); body.appendChild(r) }
    stat(t('trDeaths'), String(this.deaths))
    stat(t('trTime'), trTime(this.time))
    if (gold) stat(t('twReward'), `+${fmt(gold)}`, '#ffd23f')
    this.snd('levelup', 0.7)
    const close = () => { closeModal(); sync(); platform.interstitial(() => {}) }
    openModal(t('trTitle'), body, n < 9999 ? [{ label: t('trNext'), cls: 'adbtn', fn: () => { closeModal(); sync(); tr.start(n + 1) } }, { label: t('close'), cls: 'quiet', fn: close }] : [{ label: t('ok'), fn: close }], { wide: flat() })
    sync()
  },
}
// a road: the ten fixed ones, then generated ones that the jump search clears (memo on frame + position, 1/60 s steps)
const roads = new Map()
function trapSolve(S, budget = 20000) {
  const KEYS = ['tiles', 'trs', 'roofs', 'spikes', 'blocks', 'chase', 'px', 'py', 'vy', 'ground', 'dead', 'won', 'started', 'gx', 'gto', 'walk', 'shakeT']
  const snap = () => { const o = {}; for (const k of KEYS) o[k] = structuredClone(tr[k]); return o }
  const load = (o) => { for (const k of KEYS) tr[k] = structuredClone(o[k]) }
  const keepS = tr.S, keepD = tr.deaths, keepOn = tr.on, dt = 1 / 60, MAXF = 60 * 30, seen = new Set()
  tr.sim = true; tr.on = true; tr.S = S; tr.deaths = 0; tr.reset(); tr.started = true
  let found = null, nodes = 0
  const go = (st, f, jumps) => {
    if (found || nodes > budget) return
    load(st)
    while (f < MAXF) {
      if (tr.ground && f % 2 === 0) {
        const key = f + ':' + Math.round(tr.px * 40)
        if (seen.has(key)) return
        seen.add(key); nodes++
        const here = snap()
        tr.tap(); tr.step(dt)
        go(snap(), f + 1, jumps.concat(f))
        if (found) return
        load(here)
      }
      tr.step(dt); f++
      if (tr.won) { found = jumps; return }
      if (tr.dead) return
    }
  }
  try { go(snap(), 0, []) } finally { tr.sim = false; tr.on = keepOn; tr.S = keepS; tr.deaths = keepD }
  return found
}
function roadOf(n) {
  if (n <= D.TRAPS.length) return D.TRAPS[n - 1]
  if (roads.has(n)) return roads.get(n)
  let S = null
  for (let salt = 0; salt < 12 && !S; salt++) { const c = D.trapRoad(n, salt); if (trapSolve(c)) S = { ...c, gen: true } }
  S = S || { ...D.TRAPS[(n - 1) % D.TRAPS.length], gen: false }
  roads.set(n, S); return S
}
// elapsed time on a road (11-18 user "진행시간을 보여달라고"): counts from the first tap, falls included
const trTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
// one button, two dungeons (11-18): the boss tower (daily dungeon on the top cleared floor) and the trap road
function openDungeon() {
  if (tut.step || dm.on || tr.on) return
  const box = el('div', 'pick2')
  const card = (icon, label, sub, glow, fn) => { const b = el('button', glow ? 'new' : ''); b.innerHTML = `<svg class="ico dgico"><use href="#${icon}"/></svg>`; b.appendChild(el('em', '', label)); b.appendChild(el('small', '', sub)); b.onclick = () => { audio.play('click', 0.5); closeModal(); fn() }; return b }
  box.append(card('i-tower', t('twTitle'), `${save.tower} / ${D.TOWER_FLOORS}`, towerDaily(), openTower), card('i-trap', t('trTitle'), (save.trap < D.TRAPS.length ? `${save.trap} / ${D.TRAPS.length}` : t('trStage').replace('{n}', save.trap)), false, openTrap))
  // 11-22 user "던전도 제대로 안보여 뭐가 있는지": each card also shows what the next clear pays and the sword it wants
  const [tw, tp] = box.children, nf = Math.min(D.TOWER_FLOORS, save.tower + 1)
  const pay = (b, gold, need, prize) => { const p = el('span', 'dgpay'); p.innerHTML = (need ? `<i class="dgneed"><svg class="ico"><use href="#i-spare"/></svg>+${need}</i>` : '') + `<i class="coin"></i>+${fmt(gold)}`; b.appendChild(p); if (prize > 0) { const q = el('span', 'dgpay dgprize'); q.innerHTML = `<svg class="ico"><use href="#i-bag"/></svg>+${prize}`; b.appendChild(q) } }
  if (save.tower < D.TOWER_FLOORS) pay(tw, D.towerGold(nf), D.towerLevel(nf), D.towerSword(nf))
  if (D.trapPays(save.trap + 1)) pay(tp, D.trapGold(save.best))
  openModal(t('dgBtn'), box, [{ label: t('close'), fn: closeModal }])
}
const towerDaily = () => save.tower > 0 && save.towerDay !== dayIndex()
// 11-23 user "탑 함정모드가 너무 숨어져 있어서 그런거 아냐?" (11-16~22: 4 players ended a tower or trap run vs 27 who upgraded):
// the scene shows the next tower floor the sword can take now, else the next trap road; one tap opens it
const towerCan = () => save.tower < D.TOWER_FLOORS && D.dummyLevel(save.best) >= D.towerLevel(save.tower + 1)
const dgOpen = () => towerDaily() || towerCan() || true // the trap road always has a next road
function dgBandUi() {
  const b = $('dgBand'), on = !!(save.tut || Q.has('notut')) && !tut.step && !dm.on && !tr.on
  b.classList.toggle('hide', !on); if (!on) return
  const tw = towerCan()
  $('dgBandUse').setAttribute('href', tw ? '#i-tower' : '#i-trap')
  $('dgBandText').textContent = tw ? t('twBand').replace('{n}', save.tower + 1) : t('trBand').replace('{n}', save.trap + 1)
  b.classList.toggle('trap', !tw)
  // too long for one line (Russian on a phone on its side) → the browser folds it into two (style.css .dgband b)
}
function openTrap() {
  if (tut.step || dm.on || tr.on) return
  let n = save.trap + 1
  const box = el('div', 'autoboxes'), info = el('div', 'twinfo')
  const paint = () => { info.textContent = ''; if (n > save.trap && D.trapPays(n)) { const r = el('div', 'stat'); r.appendChild(el('span', '', t('twReward'))); const v = el('b', '', `+${fmt(D.trapGold(save.best))}`); v.style.color = '#ffd23f'; r.appendChild(v); info.appendChild(r) } }
  const fr = stepRow('', () => n, (d) => { n = Math.max(1, Math.min(save.trap + 1, n + d)); paint() }, (v) => t('trStage').replace('{n}', v))
  box.append(fr.wrap, info); paint()
  openModal(t('trTitle'), box, [{ label: t('twGo'), cls: 'adbtn', fn: () => { closeModal(); tr.start(n) } }, { label: t('close'), cls: 'quiet', fn: closeModal }])
}

// ---------------------------------------------------------------- frame
// gold on its own while the game is open: only on frames (a hidden tab draws none), and not while paused or an ad is up
const idle = { acc: 0, shown: 0, floatT: 0, sent: 0, sendT: 0 }
function stepIdle(dt) {
  if (document.hidden || platform.paused || platform.adOpen) return
  save.playS += dt
  onlineTick(dt)
  idle.acc += dt * D.idlePerMin(save.best) * D.forgeIdle(save.forge) / 60
  if (idle.acc >= 1) { const n = Math.floor(idle.acc); idle.acc -= n; save.gold += n; idle.shown += n; idle.sent += n }
  idle.floatT += dt
  if (idle.floatT >= D.IDLE_FLOAT_S) {
    idle.floatT = 0; save.seenAt = now() // the last moment the game was seen: the welcome-back card counts from here
    if (idle.shown) { if (!dm.on && $('modal').classList.contains('hide')) floatNum($('goldChip'), `+${fmt(idle.shown)}`, '#ffe9a0', 15); idle.shown = 0; writeSave(); sync() }
  }
  idle.sendT += dt
  if (idle.sendT >= 60) { idle.sendT = 0; if (idle.sent) platform.track('idle_gold', { gold: idle.sent, best: save.best, step_index: save.level, seconds: 60 }); idle.sent = 0 }
}
const stopRef = { stop: 0 }
function frame(ms) {
  requestAnimationFrame(frame) // first, so one error in a frame never freezes the game for good
  const raw = Math.min(0.05, (ms - last) / 1000 || 0); perf.add(ms - last); quality.frame(ms - last); last = ms
  T += raw
  stepIdle(raw)
  if (dm.on) { if (!platform.adOpen) dm.step(raw); dm.draw(raw) } else if (tr.on) { if (!platform.adOpen) tr.step(raw); tr.draw() } // the scarecrow clock stops while an ad plays
  else {
    let dt = raw
    if (stopRef.stop > 0) { stopRef.stop -= raw; dt = 0 }
    stepActor(actor, dt, T, stopRef)
    if (actor.swordAlpha < 1) actor.swordAlpha = Math.min(1, actor.swordAlpha + raw * 4)
    stepFx(fx, dt)
    view.shake = Math.max(0, view.shake - raw * 2.5); view.flash = Math.max(0, view.flash - raw * 2.2); view.pop = Math.max(0, view.pop - raw * 3.5); view.namePop = Math.max(0, view.namePop - raw * 2)
    view.bubble = Math.max(0, view.bubble - raw * 1.5); view.reform = Math.max(0, view.reform - raw * 2.5)
    if (view.showcaseGone > 0) { view.showcaseGone -= raw; if (view.showcaseGone <= 0) { view.reform = 1; burst(layout().sx, layout().sy, 16, '#ffffff', 180); audio.play('levelup', 0.35, 1.3) } }
    if (view.banner) view.banner.t += raw
    if (view.gag) { view.gag.t += dt; if (view.gag.t > view.gag.end) endGag() }
    if (!actor.seg && !busy) { actor.idleT -= raw; if (actor.idleT <= 0) { actor.idleT = rnd(2.6, 4.2); idleFlourish() } }
    if (W && H) drawStage(raw)
  }
  uiTimer -= raw; if (uiTimer <= 0) { uiTimer = 0.2; tick(); uiTick(false) }
  boardTimer -= raw; if (boardTimer <= 0) { boardTimer = 60; renderRank() }
}

// ---------------------------------------------------------------- input
const tap = (id, fn) => $(id).addEventListener('click', (e) => { audio.unlock(); fn(e) })
tap('upBtn', upgrade)
tap('sellBtn', sellAsk)
tap('guardBtn', toggleGuard)
tap('adGold', () => adButton($('adGold'), 'gold', grantGold))
tap('adGuard', () => { adButton($('adGuard'), 'guard', grantGuard) })
tap('autoBtn', () => { audio.play('click', 0.5); openAuto() })
tap('towerBtn', () => { audio.play('click', 0.5); openDungeon() })
tap('dgBand', () => { if (busy || tut.step) return; audio.play('click', 0.5); towerCan() ? openTower() : openTrap() })
tap('jumpBtn', () => { if (busy || !jumpReady()) return; adButton($('jumpBtn'), 'jump', grantJump) })
tap('bagBtn', () => { audio.play('click', 0.5); openBag() })
tap('forgeBtn', () => { audio.play('click', 0.5); openForge() })
tap('setBtn', () => { audio.play('click', 0.5); openSettings() })
tap('dummyBtn', () => { audio.play('click', 0.5); dm.start() })
tap('dquit', () => { audio.play('click', 0.5); if (tr.on) { tr.finish(false); return } if (dm.on && !dm.end) { dm.end = 1.2; dm.finish() } })
tap('cupBtn', () => { try { window.bridge.leaderboards.showNativePopup(board)?.catch?.(() => {}) } catch {} })
const setBoard = (b) => { if (board === b) return; audio.play('click', 0.5); board = b; $('rtabLevel').classList.toggle('on', b === BOARD); $('rtabDummy').classList.toggle('on', b === BOARD_DUMMY); $('rankTitle').textContent = b === BOARD ? t('upgrade') : t('scarecrow'); $('rankList').replaceChildren(); renderRank() }
tap('rtabLevel', () => setBoard(BOARD)); tap('rtabDummy', () => setBoard(BOARD_DUMMY))
tap('rankMore', () => { audio.play('click', 0.5); const r = $('rank'); r.classList.toggle('open'); $('rankMore').textContent = r.classList.contains('open') ? t('less') : t('more') })
$('modal').addEventListener('click', (e) => { if (e.target === $('modal') && modal.onClose === null && $('mfoot').children.length === 1 && !$('mcard').querySelector('.reward, .wb')) closeModal() })
addEventListener('pointerdown', () => audio.unlock(), { once: true })

// ---------------------------------------------------------------- boot
async function boot() {
  const bar = $('loadbar'); bar.style.width = '30%'
  await platform.init()
  bar.style.width = '60%'
  await readSave()
  if (save.best >= D.FIRST_GOAL) save.first10 = 1 // players who are past it never see the first goal
  // time since the game was last seen (older saves: since the last start); a first start has none
  awayMs = save.boots && (save.seenAt || save.lastAt) ? Math.max(0, now() - (save.seenAt || save.lastAt)) : 0
  trackLoad(); save.seenAt = now()
  const want = Q.get('lang') || save.lang || (platform.ready ? window.bridge.platform.language : navigator.language) || 'en'
  lang = LANG_KEYS.includes(Q.get('lang')) ? Q.get('lang') : LANG_KEYS.includes(save.lang) ? save.lang : (LANG_KEYS.find((k) => String(want).toLowerCase().startsWith(k)) || 'en')
  if (DEV && Q.has('level')) { save.level = clamp(+Q.get('level') | 0, 0, D.MAX); save.best = Math.max(save.best, save.level); for (let i = 0; i <= D.tierOf(save.level); i++) save.seen[i] = true }
  if (DEV && Q.has('curse') && save.level >= D.CURSE_AT) { save.curse = 1; save.cRoll = 1 } // 12-18 test: start with a cursed sword
  if (DEV && Q.has('best')) { save.best = clamp(+Q.get('best') | 0, save.level, D.MAX); for (let i = 0; i <= D.tierOf(save.best); i++) save.seen[i] = true }
  if (DEV && Q.has('gold')) save.gold = +Q.get('gold')
  if (DEV && Q.has('guards')) { save.guards = +Q.get('guards'); save.guardOn = save.guards > 0 }
  if (DEV && Q.has('seen')) save.seen = D.TIERS.map((_, i) => i <= +Q.get('seen'))
  for (const k of ['shards', 'hone', 'start', 'forge']) if (DEV && Q.has(k)) save[k] = +Q.get(k) | 0
  if (DEV && Q.has('away')) awayMs = +Q.get('away') * 60000
  if (DEV && Q.has('att')) { save.attN = +Q.get('att') | 0; save.attDay = dayIndex() - 1 }
  if (DEV && Q.has('played')) save.playS = +Q.get('played') * 60
  if (DEV && Q.has('boxin')) save.boxAt = now() + (+Q.get('boxin')) * 60000
  if (DEV && Q.has('rival')) save.rival = clamp(+Q.get('rival') | 0, 0, D.MAX)
  if (!(save.rival >= 0)) save.rival = rivalStart(save.best) // 12-10: the rival starts a little above the best
  view.showLevel = save.level; actor.sword = save.level; shownGold = save.gold
  tableKey = 'init'; applyText(); tableKey = ''; renderTable()
  const wantTalk = !save.tut && save.boots <= 1 && !BOT && !Q.has('notut') && !Q.has('notalk')
  resize()
  bar.style.width = '100%'
  perf.reset()
  requestAnimationFrame((n) => { last = n; frame(n) })
  // the first frame shows the game; a hidden frame gets no animation frames, so a timer says ready too
  let shown = false
  const show = () => {
    if (shown) return; shown = true; platform.shown = true
    $('loading').classList.add('hide'); platform.message('game_ready'); platform.message('gameplay_started')
    platform.lastAd = now()
    audio.playMusic('forge')
    // attendance first, the moment the game shows (11-23 user "접속 하자마자 출석 보상줘"); Baekho's lines and the first-time steps follow it
    const rest = () => { if (wantTalk) talk.start(['talk1', 'talk2', 'talk3']); tut.start(); if (!tut.step && !BOT && boxReady() && !Q.has('nobox')) openBox() }
    setTimeout(() => { resize(); if (!BOT && (!Q.has('nobox') || Q.has('away')) && welcome(awayMs, rest)) return; rest() }, 400)
    if (BOT) bot()
  }
  requestAnimationFrame(show); setTimeout(show, 300)
}
// ?bot: presses like a player (for headless checks)
function bot() {
  setInterval(() => {
    if (!$('modal').classList.contains('hide')) { closeModal(); return }
    if (busy || dm.on) return
    if (save.level >= 4 + Math.floor(Math.random() * 5)) sell(); else upgrade()
  }, 900)
}
// 12-11 first-input check (gamedev-kit/web/play_check): upgrade tries only the player's tap or key makes; null while a window, an ad, auto upgrade or a minigame holds the input
window.__playType = 'tap'
window.__play = () => (platform.adOpen || auto.on || dm.on || tr.on || !$('modal').classList.contains('hide')) ? null : save.tries
boot()
if (BOT || Q.has('debug')) window.__su = { curseNew, curseRoll, rateNow, sellNow, curseBox: () => view.curseBox, quality, save, D, crowd, crowdCheck, keep: () => stageKeepOut(layout()), rv, rvCheck, rvSay, rivalForge, writeSave, rvBox: (k) => { rvSay(k); drawStage(0); const b = rv.say?.box; rv.say = null; return b || null }, upgrade, startGag, GAGS, gagBox: (k) => { startGag(save.level, "#cfd6e4", k); view.gag.t = 0.7; drawStage(0); const b = view.gag.box; endGag(); return b || null }, sell, openCodex, openGoals, openBag, openShop, openAuto, startAuto, onlineTick, openSpares, tr, openDungeon, roadOf, trapSolve, openTower, dm, auto, goalAdd, rollGoals, openSettings, openBox, openForge, welcome, sellAsk, dm, view, actor, sync, newSwordCard, tut, platform, closeModal, resolve, swordName, nameCheck, graveCheck, graveAdd, get busy() { return busy } }
