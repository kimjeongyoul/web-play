import { Wall, Climber, Bot, COLS, DT, GAP } from './sim.js'
import { T } from './lang.js'
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search)
const L = T[Q.get('lang') || (/^ko/.test(navigator.language) ? 'ko' : 'en')] || T.en
document.documentElement.lang = L === T.ko ? 'ko' : 'en'; document.title = L.title
for (const [id, k] of Object.entries({ logo: 'title', sub: 'sub', start: 'start', how: 'how', again: 'again', home: 'home', meL: 'you', aiL: 'ai' })) $(id).textContent = L[k]
const save = Object.assign({ best: 0, sound: true }, (() => { try { return JSON.parse(localStorage.getItem('climb') || '{}') } catch { return {} } })())
const store = () => { try { localStorage.setItem('climb', JSON.stringify(save)) } catch {} }

// ---------------------------------------------------------------- sound (made in code)
let ac = null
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
const sndIcon = () => { $('snd').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#c9d3df" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#c9d3df"/>${save.sound ? '<path d="M16.5 9q2 3 0 6M19 6.5q4 5.5 0 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>` }
sndIcon(); $('snd').onclick = () => { save.sound = !save.sound; store(); sndIcon() }

// ---------------------------------------------------------------- the match
let phase = 'title', me, ai, bot, seed, acc = 0, last = 0, hold = 0, heldFor = 0, taps = 0, shake = 0, deadAt = 0, passed = 0, aiOutAt = 0, clock = 0
function fresh() { seed = +Q.get('seed') || (Math.random() * 2 ** 31) | 0; const w = new Wall(seed); me = new Climber(w); ai = new Climber(w, true); bot = new Bot(ai); passed = 0; aiOutAt = 0; deadAt = 0; hold = 0 }
function start() { fresh(); phase = 'play'; acc = 0; go = false; queued = 0; $('title').classList.add('hide'); $('result').classList.add('hide') }
function press(d) { if (phase !== 'play' || !me.alive) return; go = true; hold = d; heldFor = 0; taps++; if (me.hop(d)) SND.hop(); else queued = d }
let queued = 0, go = false // the wall waits for the first touch
function tick() {
  if (me.alive) {
    if (queued && me.x === me.col) { if (me.hop(queued)) SND.hop(); queued = 0 }
    if (hold) { heldFor += DT; if (heldFor > 0.2 && me.x === me.col && me.hop(hold)) { heldFor = 0.09; SND.hop() } }
    me.step()
    if (me.floor > passed) { passed = me.floor; if (passed % 10 === 0) SND.ten() }
    if (!me.alive) { deadAt = clock; shake = 1; SND.hit(); try { navigator.vibrate?.(80) } catch {} }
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

// ---------------------------------------------------------------- drawing: a dark board, grey squares, two square faces
const cv = $('c'), g = cv.getContext('2d'), FONT = 'StackBlocks, "Malgun Gothic", sans-serif', ME = '#ffb020', AI = '#3dff8b', BAD = '#ff4d4d'
let W = 0, H = 0, S = 1, tapMid = 0, A, B
function resize() {
  W = innerWidth; H = innerHeight; S = Math.min(devicePixelRatio || 1, 2); cv.width = W * S; cv.height = H * S; tapMid = W / 2
  const top = Math.max(56, H * 0.11), low = W > H ? 16 : Math.max(70, H * 0.1), h = H - top - low
  if (W > H) { const w = Math.min(h * 0.72, W * 0.4), gap = Math.min(48, W * 0.05); A = { x: W / 2 - gap / 2 - w, y: top, w, h }; B = { x: W / 2 + gap / 2, y: top, w, h } }
  else { const w = (W - 36) * 0.62, v = (W - 36) * 0.38; A = { x: 12, y: top, w, h: Math.min(h, w * 2.6) }; B = { x: 24 + w, y: top, w: v, h: Math.min(h, v * 2.6) } }
}
addEventListener('resize', resize)
const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
const text = (s, x, y, size, col, al = 'center') => { g.font = `${size}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y) }
function board(P, m, robot, now) {
  const c = P.w / COLS, py = P.y + P.h - c * 0.9, col = robot ? AI : ME, since = m.alive ? -1 : now - (robot ? aiOutAt : deadAt)
  text(robot ? L.ai : L.you, P.x + 2, P.y - 20, Math.min(22, P.w * 0.12), col, 'left'); text(m.floor, P.x + P.w - 2, P.y - 21, Math.min(34, P.w * 0.19), '#fff', 'right')
  g.save(); box(P.x, P.y, P.w, P.h, 12); g.fillStyle = m.alive ? '#0b1118' : '#2a1218'; g.fill(); g.clip()
  g.fillStyle = '#ffffff0d'; for (let i = 1; i < COLS; i++) g.fillRect(P.x + i * c, P.y, 1, P.h)
  const top = Math.ceil((py - P.y) / (GAP * c)) + 1
  for (let n = Math.max(0, Math.floor(m.pos) - 2); n < m.pos + top; n++) {
    const y = py - (n + 1 - m.pos) * GAP * c, hit = m.by && m.by[0] === n
    for (let i = 0; i < COLS; i++) if (m.full(n, i)) { const s = c * 0.84; box(P.x + (i + 0.5) * c - s / 2, y - s / 2, s, s, s * 0.18); g.fillStyle = hit && i === m.by[1] ? BAD : '#707b8a'; g.fill(); g.fillStyle = '#ffffff26'; g.fillRect(P.x + (i + 0.5) * c - s * 0.36, y - s * 0.4, s * 0.72, s * 0.09) }
  }
  const s = c * 0.84, x = P.x + (m.x + 0.5) * c; box(x - s / 2, py - s / 2, s, s, s * 0.2); g.fillStyle = m.alive ? col : BAD; g.shadowColor = col; g.shadowBlur = m.alive ? 14 : 0; g.fill(); g.shadowBlur = 0
  g.fillStyle = '#0b1118'; const look = Math.sign(m.col - m.x) * s * 0.1; for (const e of [-1, 1]) { g.beginPath(); g.arc(x + e * s * 0.18 + look, py - s * 0.04, s * 0.075, 0, 7); g.fill() }
  if (since >= 0 && phase !== 'result') { const k = Math.min(1, 0.6 + since * 4), fs = P.w * 0.17 * k; box(P.x + P.w * 0.18, P.y + P.h * 0.4, P.w * 0.64, P.w * 0.3, 10); g.fillStyle = '#1b090c'; g.fill(); g.strokeStyle = BAD; g.lineWidth = 2; g.stroke(); text(L.hit, P.x + P.w / 2, P.y + P.h * 0.4 + P.w * 0.16, fs, BAD) }
  g.restore(); box(P.x, P.y, P.w, P.h, 12); g.strokeStyle = m.alive ? col : BAD; g.lineWidth = 2; g.stroke()
}
function draw(now) {
  g.setTransform(S, 0, 0, S, 0, 0); g.fillStyle = '#05080c'; g.fillRect(0, 0, W, H)
  if (shake > 0.02) { g.translate((Math.random() - 0.5) * 12 * shake, (Math.random() - 0.5) * 12 * shake); shake *= 0.9 }
  board(A, me, false, now); board(B, ai, true, now)
  if (phase === 'play' && !go) for (const d of [-1, 1]) { const x = A.x + A.w / 2 + d * A.w * (0.26 + Math.sin(now * 5) * 0.03), y = A.y + A.h * 0.6; g.beginPath(); g.moveTo(x - d * 12, y - 20); g.lineTo(x + d * 14, y); g.lineTo(x - d * 12, y + 20); g.closePath(); g.fillStyle = ME; g.fill() }
}
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; clock += dt
  if (phase === 'play' && go) { acc += dt; while (acc >= DT) { tick(); acc -= DT } if (!me.alive && clock - deadAt > 0.95) finish() }
  draw(clock); requestAnimationFrame(frame)
}
addEventListener('visibilitychange', () => { if (document.hidden) hold = 0 })
fresh(); resize(); requestAnimationFrame(frame); document.fonts?.load('20px StackBlocks')
window.__playType = 'keys'
window.__play = () => phase === 'play' && me.alive ? taps : null
window.__state = () => ({ phase, me: me.floor, ai: ai.floor, col: me.col })
if (Q.has('auto')) { const b2 = () => new Bot(me); let b, m; setInterval(() => { if (phase === 'play') { if (m !== me) { m = me; b = b2(); go = true } b.step() } }, 8) } // for pictures only
