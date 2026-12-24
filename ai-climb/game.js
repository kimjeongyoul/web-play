import { Wall, Climber, Bot, COLS, DT, GAP } from './sim.js'
import { T } from './lang.js'
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search)
const L = T[Q.get('lang') || (/^ko/.test(navigator.language) ? 'ko' : 'en')] || T.en
document.documentElement.lang = L === T.ko ? 'ko' : 'en'; document.title = L.title
for (const [id, k] of Object.entries({ logo: 'title', sub: 'sub', start: 'start', how: 'how', again: 'again', home: 'home', meL: 'you', aiL: 'ai' })) $(id).textContent = L[k]
const save = Object.assign({ best: 0, sound: true }, (() => { try { return JSON.parse(localStorage.getItem('climb') || '{}') } catch { return {} } })())
const store = () => { try { localStorage.setItem('climb', JSON.stringify(save)) } catch {} }

// ---------------------------------------------------------------- pictures
const img = (src) => { const i = new Image(); i.src = src; return i }
const ONE = ['box', 'ball', 'cup', 'star', 'jelly', 'ice', 'duck', 'clock', 'skull', 'cheese', 'banana', 'umbrella'], TWO = ['piano', 'brick', 'cushion', 'book']
const PIC = {}; for (const k of [...ONE, ...TWO]) PIC[k] = img(`art/${k}.webp`)
const BG = [1, 2, 3, 4, 5, 6].map((i) => img(`bg/bg_${i}.jpg`)), PLACE = 50 // a new place every 50 floors
const WALLS = [['#f4c98a', '#e9b871'], ['#a9d3ea', '#93c3de'], ['#f7b9b0', '#eea59b'], ['#bfe0ae', '#aad297'], ['#c9b8ee', '#b7a3e2'], ['#59609c', '#4a5089']]

// ---------------------------------------------------------------- sound (made in code) and music
let ac = null, noise = null, bgm = null
const quiet = navigator.webdriver || Q.has('mute')
function tone(f0, f1, len, wave, vol, at = 0) {
  if (quiet || !save.sound) return
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume()
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain()
  o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len)
}
const SND = { hop: () => tone(520, 760, 0.07, 'triangle', 0.12), hit: () => { tone(260, 60, 0.4, 'sawtooth', 0.16); tone(120, 40, 0.5, 'sine', 0.4) }, ten: () => { tone(660, 660, 0.1, 'triangle', 0.14); tone(990, 990, 0.16, 'triangle', 0.14, 0.09) },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.2, i * 0.11)), lose: () => { tone(392, 370, 0.25, 'triangle', 0.18); tone(311, 262, 0.5, 'triangle', 0.18, 0.24) } }
function music(on) { if (quiet) return; if (!bgm) { bgm = new Audio('audio/stack_tense.m4a'); bgm.loop = true; bgm.volume = 0.35 } if (on && save.sound) bgm.play().catch(() => {}); else bgm.pause() }
const sndIcon = () => { $('snd').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#2b2350" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#ffcc3d"/>${save.sound ? '<path d="M16.5 9q2 3 0 6M19 6.5q4 5.5 0 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>` }
sndIcon(); $('snd').onclick = () => { save.sound = !save.sound; store(); sndIcon(); music(phase === 'play') }

// ---------------------------------------------------------------- the match
let phase = 'title', me, ai, bot, seed, acc = 0, last = 0, hold = 0, heldFor = 0, taps = 0, shake = 0, deadAt = 0, passed = 0, aiOutAt = 0, clock = 0
function fresh() { seed = +Q.get('seed') || (Math.random() * 2 ** 31) | 0; const w = new Wall(seed); me = new Climber(w); ai = new Climber(w, true); bot = new Bot(ai); passed = 0; aiOutAt = 0; deadAt = 0; hold = 0 }
function start() { fresh(); phase = 'play'; acc = 0; go = false; queued = 0; $('title').classList.add('hide'); $('result').classList.add('hide'); music(true) }
function press(d) { if (phase !== 'play' || !me.alive) return; go = true; hold = d; heldFor = 0; taps++; if (me.hop(d)) SND.hop(); else queued = d }
let queued = 0, go = false // the wall waits for the first touch
function tick() {
  if (me.alive) {
    if (queued && me.x === me.col) { if (me.hop(queued)) SND.hop(); queued = 0 }
    if (hold) { heldFor += DT; if (heldFor > 0.2 && me.x === me.col && me.hop(hold)) { heldFor = 0.09; SND.hop() } }
    me.step()
    if (me.floor > passed) { passed = me.floor; if (passed % 10 === 0) SND.ten() }
    if (!me.alive) { deadAt = clock; shake = 1; SND.hit(); music(false); try { navigator.vibrate?.(80) } catch {} }
  }
  if (ai.alive) { bot.step(); ai.step(); if (!ai.alive) { aiOutAt = clock; SND.hit() } }
}
function finish() {
  phase = 'result'; const mine = me.floor
  let n = 0; while (ai.alive && ai.floor < 9999 && n++ < 3e6) { bot.step(); ai.step() } // the same AI plays on to its own end
  const won = mine > ai.floor, isBest = mine > save.best; if (isBest) { save.best = mine; store() }
  $('verdict').textContent = won ? L.youWin : L.aiWin; $('verdict').className = won ? 'win' : ''
  $('meF').textContent = mine; $('best').textContent = isBest ? L.newBest : `${L.best} ${save.best}`
  $('result').classList.remove('hide'); won ? SND.win() : SND.lose()
  const from = performance.now(), a0 = Math.min(mine, ai.floor), a1 = ai.floor
  const count = (t) => { if (phase !== 'result') return; const k = Math.min(1, (t - from) / 1200); $('aiF').textContent = Math.round(a0 + (a1 - a0) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(count) }
  requestAnimationFrame(count)
}
$('start').onclick = start; $('again').onclick = start
$('home').onclick = () => { phase = 'title'; fresh(); $('result').classList.add('hide'); $('title').classList.remove('hide') }
const KEY = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }
addEventListener('keydown', (e) => { const d = KEY[e.code]; if (d) { e.preventDefault(); if (!e.repeat) press(d) } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && phase !== 'play') { e.preventDefault(); start() } })
addEventListener('keyup', (e) => { if (KEY[e.code] === hold) hold = 0 })
$('c').addEventListener('pointerdown', (e) => press(e.clientX < tapMid ? -1 : 1))
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { hold = 0 })

// ---------------------------------------------------------------- drawing
const cv = $('c'), g = cv.getContext('2d'); let W = 0, H = 0, S = 1, tapMid = 0, A, B
function resize() {
  W = innerWidth; H = innerHeight; S = Math.min(devicePixelRatio || 1, 2); cv.width = W * S; cv.height = H * S
  if (W > H) { const w = Math.min(W * 0.4, H * 0.86), gap = Math.min(W * 0.05, 60); A = { x: W / 2 - gap / 2 - w, y: 0, w, h: H }; B = { x: W / 2 + gap / 2, y: 0, w, h: H } }
  else { const w = W * 0.61; A = { x: 6, y: 0, w, h: H }; B = { x: w + 14, y: H * 0.1, w: W - w - 20, h: H * 0.62 } }
  tapMid = W > H ? W / 2 : W / 2
}
addEventListener('resize', resize)
const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
const text = (s, x, y, size, col, al = 'center', edge = '#2b2350') => { g.font = `${size}px StackBlocks, "Malgun Gothic", sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; if (edge) { g.strokeStyle = edge; g.lineWidth = size * 0.24; g.lineJoin = 'round'; g.strokeText(s, x, y) } g.fillStyle = col; g.fillText(s, x, y) }
function climber(m, x, y, c, robot, t) {
  const dead = !m.alive, lean = m.x !== m.col ? Math.sign(m.col - m.x) * 0.22 : 0, ph = m.pos * Math.PI * 1.3
  g.save(); g.translate(x, y); g.rotate(dead ? t * 5 : lean); g.lineCap = 'round'; g.lineJoin = 'round'
  const s = c * 0.5, col = robot ? '#f4f1ff' : '#ff8a3d', ink = '#2b2350'
  for (const sd of [-1, 1]) { // arms reach up in turn, feet push in turn
    const up = Math.sin(ph + (sd > 0 ? Math.PI : 0)) * 0.28
    for (const [w, k] of [[s * 0.42, ink], [s * 0.2, robot ? '#ffcc3d' : col]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(sd * s * 0.6, -s * 0.2); g.lineTo(sd * s * 1.05, -s * (1.05 + up)); g.moveTo(sd * s * 0.4, s * 0.6); g.lineTo(sd * s * 0.62, s * (1.15 - up)); g.stroke() }
  }
  g.fillStyle = col; g.strokeStyle = ink; g.lineWidth = s * 0.14
  if (robot) {
    g.beginPath(); g.moveTo(0, -s * 0.8); g.lineTo(0, -s * 1.15); g.stroke(); g.fillStyle = '#ff5470'; g.beginPath(); g.arc(0, -s * 1.2, s * 0.15, 0, 7); g.fill(); g.stroke()
    g.fillStyle = col; rr(-s * 0.88, -s * 0.8, s * 1.76, s * 1.56, s * 0.46); g.fill(); g.stroke(); g.fillStyle = ink; rr(-s * 0.66, -s * 0.52, s * 1.32, s * 0.94, s * 0.3); g.fill()
    g.strokeStyle = '#8ff3ff'; g.lineWidth = s * 0.15; g.beginPath()
    for (const e of [-0.3, 0.3]) if (dead) { g.moveTo(s * (e - 0.12), -s * 0.24); g.lineTo(s * (e + 0.12), 0); g.moveTo(s * (e + 0.12), -s * 0.24); g.lineTo(s * (e - 0.12), 0) } else { g.moveTo(s * (e - 0.13), -s * 0.14); g.lineTo(s * (e + 0.13), -s * 0.14) }
    g.moveTo(-s * 0.16, s * 0.18); g.quadraticCurveTo(s * 0.04, s * (dead ? 0.02 : 0.32), s * 0.24, s * 0.14); g.stroke()
  } else {
    g.beginPath(); g.moveTo(-s * 0.7, -s * 0.5); g.quadraticCurveTo(-s * 0.72, -s * 1.12, -s * 0.24, -s * 0.8); g.lineTo(s * 0.24, -s * 0.8); g.quadraticCurveTo(s * 0.72, -s * 1.12, s * 0.7, -s * 0.5); g.fill(); g.stroke()
    g.beginPath(); g.ellipse(0, 0, s * 0.92, s * 0.84, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffe3c2'; g.beginPath(); g.ellipse(0, s * 0.24, s * 0.56, s * 0.42, 0, 0, 7); g.fill()
    g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = s * 0.13
    for (const e of [-0.36, 0.36]) if (dead) { g.beginPath(); g.moveTo(s * (e - 0.13), -s * 0.3); g.lineTo(s * (e + 0.13), -s * 0.04); g.moveTo(s * (e + 0.13), -s * 0.3); g.lineTo(s * (e - 0.13), -s * 0.04); g.stroke() } else { g.beginPath(); g.ellipse(s * e, -s * 0.17, s * 0.14, s * 0.19, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s * (e + 0.05), -s * 0.24, s * 0.06, 0, 7); g.fill(); g.fillStyle = ink }
    g.beginPath(); g.moveTo(-s * 0.16, s * 0.18); g.quadraticCurveTo(0, s * (dead ? 0.05 : 0.36), s * 0.16, s * 0.18); g.stroke()
  }
  g.restore()
}
function tower(P, m, robot, now) {
  const c = P.w / COLS, py = P.y + P.h - c * 2.1, pl = Math.floor(m.pos / PLACE) % 6, [c1, c2] = WALLS[pl], off = m.pos * GAP * c
  g.save(); rr(P.x, P.y - (P.y ? 0 : 30), P.w, P.h + (P.y ? 0 : 60), 16); g.fillStyle = c1; g.fill(); g.save(); g.clip()
  // block courses, half a cell tall, shifted every other line
  const bh = c * 1.3, k0 = Math.floor((off - (P.y + P.h - py)) / bh) - 1; g.fillStyle = c2
  for (let k = k0; ; k++) { const y = py + off - k * bh; if (y < P.y - bh) break; g.fillRect(P.x, y, P.w, 3); for (let i = 0; i < 5; i++) g.fillRect(P.x + (i + (k & 1 ? 0.5 : 0)) * c * 1.75, y - bh, 3, bh) }
  for (let f = Math.max(10, Math.floor(m.pos / 10) * 10); f < m.pos + 14; f += 10) { const y = py - (f + 0.5 - m.pos) * GAP * c; g.fillStyle = '#ffffff66'; g.fillRect(P.x, y - 2, P.w, 4); text(f, P.x + P.w - 8, y, c * 0.5, '#fff', 'right') }
  const n0 = Math.max(0, Math.floor(m.pos) - 2), top = Math.ceil((py - P.y) / (GAP * c)) + 1
  for (let n = n0; n < m.pos + top; n++) {
    const y = py - (n + 1 - m.pos) * GAP * c
    for (const it of m.wall.row(n).items) {
      const list = it.w === 2 ? TWO : ONE, p = PIC[list[it.kind % list.length]], cc = (m.mirror ? COLS - it.c - it.w : it.c) + it.w / 2, sz = it.w === 2 ? c * 2.05 : c * 1.12
      if (!p.complete || !p.naturalWidth) continue
      g.save(); g.translate(P.x + cc * c, y); g.fillStyle = '#2b235030'; g.beginPath(); g.ellipse(c * 0.06, c * 0.12, it.w * c * 0.46, c * 0.4, 0, 0, 7); g.fill(); g.rotate(it.tilt * (it.w === 2 ? 0.12 : 0.5)); g.drawImage(p, -sz / 2, -sz / 2, sz, sz); g.restore()
    }
  }
  const dt = m.alive ? 0 : now - (robot ? aiOutAt : deadAt), fy = m.alive ? 0 : (-3.5 * dt + 11 * dt * dt) * c
  climber(m, P.x + (m.x + 0.5) * c, py + fy, c * (robot ? 1.06 : 1.06), robot, dt)
  if (!m.alive && dt < 0.35) { const x = P.x + (m.x + 0.5) * c; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = c * (0.5 + dt * 4); g.moveTo(x + Math.cos(a) * r, py + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r * 1.4, py + Math.sin(a) * r * 1.4) } g.stroke() }
  if (!m.alive && robot && phase !== 'result') { g.fillStyle = '#2b235099'; g.fillRect(P.x, P.y, P.w, P.h); text(L.out, P.x + P.w / 2, P.y + P.h / 2, c * 1.2, '#ffcc3d') }
  g.restore(); g.strokeStyle = '#2b2350'; g.lineWidth = 5; g.stroke()
  // name and floor
  const hy = P.y + (P.y ? -4 : 12 + safeTop), hh = Math.min(46, P.w * 0.27), hw = Math.min(P.w - 14, 190); rr(P.x + P.w / 2 - hw / 2, hy, hw, hh, hh * 0.36); g.fillStyle = robot ? '#3d7bff' : '#ff8a3d'; g.fill(); g.lineWidth = 4; g.stroke()
  text(robot ? L.ai : L.you, P.x + P.w / 2 - hw / 2 + 14, hy + hh * 0.55, hh * 0.42, '#fff', 'left'); text(m.floor + (L === T.ko ? L.floor : ''), P.x + P.w / 2 + hw / 2 - 12, hy + hh * 0.55, hh * 0.58, '#fff', 'right')
  g.restore()
}
let safeTop = 0
function draw(now) {
  g.setTransform(S, 0, 0, S, 0, 0); const b = BG[Math.floor(me.pos / PLACE) % 6]
  if (b.complete && b.naturalWidth) { const k = Math.max(W / b.width, H / b.height); g.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k) } else { g.fillStyle = '#8a7fc0'; g.fillRect(0, 0, W, H) }
  if (shake > 0.02) { g.translate((Math.random() - 0.5) * 16 * shake, (Math.random() - 0.5) * 16 * shake); shake *= 0.9 }
  tower(B, ai, true, now); tower(A, me, false, now)
  if (phase === 'play' && !go) { const y = A.y + A.h * 0.56, k = 1 + Math.sin(now * 5) * 0.08; for (const d of [-1, 1]) { g.save(); g.translate(A.x + A.w / 2 + d * A.w * 0.27, y); g.scale(d * k, k); g.beginPath(); g.moveTo(-18, -26); g.lineTo(24, 0); g.lineTo(-18, 26); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#ffcc3d'; g.strokeStyle = '#2b2350'; g.lineWidth = 7; g.stroke(); g.fill(); g.restore() } }
}
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; clock += dt
  if (phase === 'play' && go) { acc += dt; while (acc >= DT) { tick(); acc -= DT } if (!me.alive && clock - deadAt > 0.95) finish() }
  draw(clock); requestAnimationFrame(frame)
}
addEventListener('visibilitychange', () => { if (document.hidden) { hold = 0; bgm?.pause() } else if (phase === 'play') music(true) })
fresh(); resize(); requestAnimationFrame(frame); document.fonts?.load('20px StackBlocks')
window.__playType = 'keys'
window.__play = () => phase === 'play' && me.alive ? taps : null
window.__state = () => ({ phase, me: me.floor, ai: ai.floor, col: me.col })
if (Q.has('auto')) { const b2 = () => new Bot(me); let b, m; setInterval(() => { if (phase === 'play') { if (m !== me) { m = me; b = b2(); go = true } b.step() } }, 8) } // for pictures only
