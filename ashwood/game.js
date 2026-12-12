// Ashwood Lantern: walk through 7 burnt zones, pick up 21 fragments, light 7 lanterns.
// Canvas 2D for the world (grey pixels, only lights are orange), HTML for boxes and menus. Words live in text.js.
'use strict'
const $ = (id) => document.getElementById(id)
const cv = $('c'), cx = cv.getContext('2d')
const SAVE_KEY = 'ashwood_v1'
const defLang = /lang=en/.test(location.search) ? 'en' : /lang=ko/.test(location.search) ? 'ko' : /^ko/i.test(navigator.language || '') ? 'ko' : 'en'
let save = { zone: 0, lit: [0, 0, 0, 0, 0, 0, 0], got: [], endA: 0, endB: 0, bgm: 1, sfx: 1, lang: defLang, seen: 0 }
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')) } catch (e) {}
if (/lang=/.test(location.search)) save.lang = defLang
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) } catch (e) {} }
const T = () => TEXT[save.lang]
const PHONE = matchMedia('(pointer: coarse)').matches

// ---------- fragments: event (codex row) + icon ----------
// events: 0 bridge, 1 feast, 2 flags, 3 knight, 4 lantern road, 5 orders, 6 empty throne
const FRAG = {
  f01: [0, 'ic_note'], f16: [0, 'ic_note'], f03: [0, 'ic_shoe'],
  f04: [1, 'ic_card'], f05: [1, 'ic_feather'], f06: [1, 'ic_card'],
  f09: [2, 'ic_flag'], f10: [2, 'deer'], f11: [2, 'ic_flag'],
  f07: [3, 'bat'], f08: [3, 'ic_letter'], f17: [3, 'ic_letter'],
  f13: [4, 'wolf'], f14: [4, 'ic_toy'], f18: [4, 'lantern'],
  f02: [5, 'ic_scroll'], f12: [5, 'ic_scroll'], f19: [5, 'ic_scroll'],
  f15: [6, 'ic_crown'], f20: [6, 'lm_throne'], f21: [6, 'ic_cup'],
}
// ---------- zones (game px; ground top = GY, heights are above the ground) ----------
// mounds: [x, h, w] solid earth to hop over · ledges: [x, h, w] one-way slabs · frags: [id, x, h] · lm: [name, x, flip]
const ZONES = [
  { len: 2400, spawn: 140, lm: ['lm_bridge', 1480, 0], mounds: [[380, 16, 40], [1220, 18, 44]],
    ledges: [[540, 30, 50], [610, 58, 44], [1560, 30, 48], [1630, 58, 70]],
    frags: [['f01', 950, 0], ['f02', 632, 58], ['f03', 1684, 58]], lantern: 2280 },
  { len: 2600, spawn: 200, lm: ['lm_feast', 760, 0], mounds: [[560, 16, 40], [1900, 20, 40]],
    ledges: [[1400, 30, 50], [1470, 58, 40], [1530, 86, 44]],
    frags: [['f06', 50, 0], ['f04', 940, 0], ['f05', 1552, 86]], lantern: 2480 },
  { len: 2700, spawn: 140, lm: ['lm_arch', 1180, 0], mounds: [[600, 18, 40], [1820, 16, 40]],
    ledges: [[1500, 30, 50], [1580, 58, 48], [2000, 30, 40], [2060, 58, 40], [2120, 86, 50]],
    npc: ['bat', 960, 'f07'], frags: [['f08', 1604, 58], ['f09', 2150, 86]], lantern: 2580 },
  { len: 2800, spawn: 200, lm: ['lm_flag', 1300, 0], mounds: [[700, 18, 40], [2100, 22, 44]],
    ledges: [[1600, 30, 44], [1670, 58, 44]],
    npc: ['deer', 1060, 'f10'], frags: [['f12', 40, 0], ['f11', 1692, 58]], lantern: 2680 },
  { len: 2800, spawn: 140, lm: ['lm_house', 1260, 0], mounds: [[600, 18, 44], [1800, 20, 40]],
    ledges: [[1280, 30, 44], [1340, 58, 60], [2000, 30, 40], [2070, 58, 40], [2140, 86, 40]],
    npc: ['wolf', 900, 'f13'], frags: [['f14', 1372, 58], ['f15', 2160, 86]], lantern: 2680 },
  { len: 2600, spawn: 230, lm: ['lm_bridge', -60, 1], mounds: [[800, 18, 44], [1800, 20, 40], [2000, 16, 40]],
    ledges: [[1300, 30, 48], [1370, 58, 48]],
    frags: [['f18', 40, 0], ['f16', 470, 0], ['f17', 1394, 58]], lantern: 2480 },
  { len: 2400, spawn: 200, lm: ['lm_throne', 1250, 0], mounds: [[560, 18, 40], [1000, 16, 40]],
    ledges: [[1330, 30, 44], [1390, 58, 44]],
    frags: [['f21', 40, 0], ['f19', 800, 0], ['f20', 1412, 58]], lantern: 2150, armor: 2250 },
]
const SCENE_H = 192
let A = null, GY = 160 // art meta (img/art.json), ground top row
const IMG = {}
const loadImg = (n) => new Promise((res) => { const i = new Image(); i.onload = () => res(IMG[n] = i); i.onerror = () => res(null); i.src = `img/${n}.png?v=2` })

// ---------- view ----------
let S = 3, VW = 384, VH = 216, OY = 0, DPR = 1
function layout() {
  const w = innerWidth, h = innerHeight
  // fit by width on wide screens; tall screens show a narrower slice bigger and keep the box under the scene
  S = Math.max(w / 384, (h * 0.6) / SCENE_H)
  S = Math.min(S, w / 128, h / SCENE_H) // portrait: a bit more zoom so Moru reads on a phone
  DPR = Math.min(2, devicePixelRatio || 1)
  cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR)
  VW = w / S; VH = h / S
  OY = Math.max(0, (VH - SCENE_H) * 0.45)
  const sceneBottom = (OY + SCENE_H) * S, below = h - sceneBottom
  const box = $('box'), hint = $('hint'), ban = $('banner')
  if (below >= 130) { box.style.top = Math.round(sceneBottom + 10) + 'px'; box.style.bottom = '' }
  else if (h - (OY + GY + 16) * S >= 120) { box.style.top = Math.round((OY + GY + 16) * S) + 'px'; box.style.bottom = '' } // over the dark earth under the path
  else { box.style.top = Math.round(Math.max(64, OY * S * 0.2 + 60)) + 'px'; box.style.bottom = '' }
  hint.style.bottom = Math.max(12, below > 60 ? below - 50 : 12) + 'px'
  ban.style.top = Math.round(Math.max(70, OY * S + 24)) + 'px'
}
addEventListener('resize', layout)

// ---------- state ----------
const hero = { x: 140, y: 0, vy: 0, face: 1, walk: 0, ground: true }
let state = 'load', zone = 0, cam = 0, paused = false, box = null, light = null, ending = null, tNow = 0, moved = 0
let got = new Set(save.got)
const keys = {}
const ash = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.8, p: Math.random() * 6 }))

function startZone(z, fromLeft = true) {
  zone = z; save.zone = z; store()
  const Z = ZONES[z]
  hero.x = fromLeft ? Z.spawn : Z.spawn; hero.y = 0; hero.vy = 0; hero.face = 1; hero.walk = 0
  cam = Math.max(0, hero.x - VW * 0.35)
  light = save.lit[z] ? { t: 99, done: 1 } : null
  state = 'play'; ending = null
  $('end').classList.add('hide'); $('title').classList.add('hide'); $('hud').classList.remove('hide')
  banner(T().zones[z], z + 1)
  if (!save.seen) { const h = $('hint'); h.textContent = PHONE ? T().hintPhone : T().hintPc; h.classList.remove('hide') }
  hud()
}
let banT = 0
function banner(name, n) { const b = $('banner'); b.innerHTML = `<small>${n} / 7</small>${name}`; b.style.opacity = 1; clearTimeout(banT); banT = setTimeout(() => { b.style.opacity = 0 }, 2600) }

// ---------- world geometry ----------
function solids() {
  const Z = ZONES[zone]
  return [...Z.mounds.map(([x, h, w]) => ({ x, w, top: h, solid: 1 })), ...Z.ledges.map(([x, h, w]) => ({ x, w, top: h, solid: 0 }))]
}
function stepHero(dt) {
  const Z = ZONES[zone]
  let v = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0)
  for (const p of Object.values(holds)) if (p.walk) v = p.dir
  if (walkTo != null) v = Math.sign(walkTo - hero.x) || 0
  const sol = solids()
  if (v) {
    hero.face = v; hero.walk += dt
    let nx = hero.x + v * 72 * dt
    for (const s of sol) if (s.solid && -hero.y < s.top - 1 && nx + 5 > s.x && nx - 5 < s.x + s.w) nx = v > 0 ? Math.min(nx, s.x - 5) : Math.max(nx, s.x + s.w + 5)
    let maxX = Z.len - 12
    if (!save.lit[zone]) maxX = Math.min(maxX, Z.lantern + 26)
    hero.x = Math.max(12, Math.min(maxX, nx))
    if (!moved && Math.abs(hero.x - Z.spawn) > 30) { moved = 1; save.seen = 1; store(); $('hint').classList.add('hide') }
  } else hero.walk = 0
  // gravity, one-way ledges, mound tops (heights are negative y = up)
  const prev = hero.y
  hero.vy += 640 * dt; hero.y += hero.vy * dt
  let floor = 0
  for (const s of sol) if (hero.x + 3 > s.x && hero.x - 3 < s.x + s.w && -prev >= s.top - 0.5) floor = Math.max(floor, s.top)
  if (hero.y >= -floor && hero.vy >= 0) { hero.y = -floor; hero.vy = 0; hero.ground = true } else hero.ground = false
  if (state === 'play' && save.lit[zone] && zone < 6 && hero.x > Z.len - 20) nextZone()
}
function jump() { if (state === 'play' && !paused && !box && hero.ground) { hero.vy = -232; hero.ground = false; sfx('jump') } }

// interactables: frags not taken, npc, lantern, armor
function things() {
  const Z = ZONES[zone], out = []
  for (const [id, x, h] of Z.frags) if (!got.has(id)) out.push({ k: 'frag', id, x, y: -h - 10 })
  if (Z.npc && !got.has(Z.npc[2])) out.push({ k: 'npc', id: Z.npc[0], x: Z.npc[1], y: -22, frag: Z.npc[2] })
  else if (Z.npc) out.push({ k: 'npc', id: Z.npc[0], x: Z.npc[1], y: -22, frag: Z.npc[2], done: 1 })
  out.push({ k: 'lantern', x: Z.lantern, y: -24 })
  if (Z.armor) out.push({ k: 'armor', x: Z.armor, y: -18 })
  return out
}
function nearThing() {
  let best = null, bd = 1e9
  for (const t of things()) {
    const dx = Math.abs(hero.x - t.x), dy = Math.abs((hero.y - 14) - t.y)
    if (dx < 24 && dy < 30 && dx < bd) { best = t; bd = dx }
  }
  return best
}
function interact(t) {
  t = t || nearThing(); if (!t || box || paused || state !== 'play') return
  const X = T()
  if (t.k === 'frag') {
    got.add(t.id); save.got = [...got]; store(); sfx('pick'); hud()
    openBox([{ who: X.events[FRAG[t.id][0]], icon: FRAG[t.id][1], text: X.frag[t.id] }])
  } else if (t.k === 'npc') {
    const lines = X.talk[t.id].map((s) => ({ who: X.who[t.id], icon: t.id, text: s }))
    openBox(lines, () => { if (!got.has(t.frag)) { got.add(t.frag); save.got = [...got]; store(); sfx('pick'); hud() } })
  } else if (t.k === 'lantern') {
    if (!save.lit[zone]) {
      save.lit[zone] = 1; store(); light = { t: 0 }; sfx('light'); hud()
      setTimeout(() => openBox([{ who: X.who.ien, icon: 'ic_note', text: X.notes[zone] }], afterLantern), 1700)
    } else openBox([{ who: X.who.ien, icon: 'ic_note', text: X.notes[zone] }], zone === 6 ? afterLantern : null)
  } else if (t.k === 'armor') {
    if (save.lit[6] && got.size >= 21) endingB()
    else openBox([{ who: X.who.armor, icon: 'armor', text: X.talk.armor[0] }])
  }
}
function afterLantern() {
  if (zone !== 6) return
  if (got.size >= 21) endingB(); else endingA()
}
function nextZone() {
  if (state !== 'play') return
  state = 'fade'; fade(1)
  setTimeout(() => { startZone(zone + 1); fade(0) }, 950)
}
function fade(on) { $('fade').style.opacity = on ? 1 : 0 }

// ---------- endings ----------
function endingA() {
  save.endA = 1; store(); state = 'endA'; ending = { t: 0 }
  const e = $('end'); e.classList.remove('hide')
  setTimeout(() => {
    if (state !== 'endA') return
    e.innerHTML = `<h1>${T().title}</h1><div>${T().lanterns} 7 / 7 · ${T().found} ${got.size} / 21</div><button id="eHome">${T().home}</button>`
    $('eHome').onclick = toTitle
  }, 3500)
  e.innerHTML = ''
}
function endingB() {
  state = 'endB0'
  openBox([{ who: T().who.helmet, icon: 'ic_note', text: T().helmet }], () => {
    save.endB = 1; store(); state = 'endB'; ending = { t: 0 }; $('hud').classList.add('hide')
    setTimeout(() => { if (state === 'endB') { fade(1); setTimeout(() => { fade(0); toTitle() }, 2200) } }, 11000)
  })
}

// ---------- dialogue box (typewriter) ----------
function openBox(pages, done) { box = { pages, i: 0, shown: 0, done }; showPage() }
function showPage() {
  const b = $('box'), p = box.pages[box.i]
  b.classList.remove('hide'); b.querySelector('.who').textContent = p.who; $('banner').style.opacity = 0; $('hint').classList.add('hide')
  drawIcon(b.querySelector('canvas'), p.icon)
  b.querySelector('.tx').textContent = ''
}
function advance() {
  if (!box) return
  const p = box.pages[box.i]
  if (box.shown < p.text.length) { box.shown = 999; return }
  if (++box.i < box.pages.length) { box.shown = 0; showPage(); return }
  const d = box.done; box = null; $('box').classList.add('hide'); if (d) d()
}
function stepBox(dt) {
  if (!box) return
  const p = box.pages[box.i]
  box.shown += dt * 26
  const tx = $('box').querySelector('.tx'), s = p.text.slice(0, Math.min(p.text.length, Math.floor(box.shown)))
  if (tx.textContent !== s) tx.textContent = s
  $('box').querySelector('.more').style.visibility = box.shown >= p.text.length && Math.floor(tNow * 2.5) % 2 ? 'visible' : 'hidden'
}

// ---------- icons for box / codex / hud ----------
function drawIcon(c, key) {
  const g = c.getContext('2d'); c.width = 32; c.height = 32; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 32, 32)
  if (!A) return
  const ic = A.icons.indexOf(key)
  if (ic >= 0) { g.drawImage(IMG.icons, ic * A.iconSize, 0, A.iconSize, A.iconSize, 0, 0, 32, 32); return }
  const im = IMG[key === 'lantern' ? 'lantern_on' : key]; if (!im) return
  const m = A.sprites[key === 'lantern' ? 'lantern_on' : key] || { w: im.width, h: im.height }
  const k = Math.min(30 / m.w, 30 / m.h)
  g.drawImage(im, 0, 0, m.w, m.h, Math.round(16 - m.w * k / 2), Math.round(31 - m.h * k), Math.round(m.w * k), Math.round(m.h * k))
}
// hud lantern: 7x11 pixel icon, shown at 2x (unlit = dark grey outline, lit = orange)
const PIP = ['..ooo..', '..o.o..', '.ooooo.', 'o.....o', 'o..f..o', 'o.fff.o', 'o.fff.o', 'o..f..o', 'o.....o', 'ooooooo', '.ooooo.']
function pip(lit) {
  const c = document.createElement('canvas'); c.width = 7; c.height = 11
  const g = c.getContext('2d'), col = lit ? { o: '#ff9a3c', f: '#fff1c2', i: '#c8641e' } : { o: '#7a7a7a', f: '#4a4a4a', i: '' }
  PIP.forEach((row, y) => [...row].forEach((ch, x) => {
    const inside = ch === '.' && y > 2 && y < 9 && x > 0 && x < 6
    const fill = ch === 'o' ? col.o : ch === 'f' ? col.f : inside ? col.i : ''
    if (fill) { g.fillStyle = fill; g.fillRect(x, y, 1, 1) }
  }))
  return c
}
function hud() {
  const p = $('pips'); p.innerHTML = ''; for (let i = 0; i < 7; i++) p.appendChild(pip(save.lit[i]))
  const zf = ZONES[zone].frags.map((f) => f[0]).concat(ZONES[zone].npc ? [ZONES[zone].npc[2]] : [])
  $('count').textContent = `${T().found} ${zf.filter((f) => got.has(f)).length}/3 · ${got.size}/21`
}

// ---------- codex · settings · title ----------
function openCodex() {
  paused = true; const X = T(); $('cTitle').textContent = X.codex; $('cCount').textContent = `${got.size} / 21`; $('cClose').textContent = X.close
  const body = $('cBody'); body.innerHTML = ''
  for (let e = 0; e < 7; e++) {
    const ids = Object.keys(FRAG).filter((k) => FRAG[k][0] === e), any = ids.some((k) => got.has(k))
    const h = document.createElement('div'); h.className = 'ev' + (any ? '' : ' q'); h.textContent = any ? X.events[e] : X.unknown; body.appendChild(h)
    const row = document.createElement('div'); row.className = 'frs'
    for (const k of ids) {
      const d = document.createElement('div'); d.className = 'fr' + (got.has(k) ? '' : ' q')
      const c = document.createElement('canvas'); if (got.has(k)) drawIcon(c, FRAG[k][1]); d.appendChild(c)
      const s = document.createElement('div'); s.textContent = got.has(k) ? X.frag[k] : X.unknown; d.appendChild(s); row.appendChild(d)
    }
    body.appendChild(row)
  }
  $('codex').classList.remove('hide')
}
function openSettings() {
  paused = true; const X = T(); $('sTitle').textContent = X.settings; $('sClose').textContent = X.close
  const b = $('sBody'); b.innerHTML = ''
  const row = (label, val, on, fn) => { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<span>${label}</span>`
    const bt = document.createElement('button'); bt.className = 'tg' + (on ? ' on' : ''); bt.textContent = val; bt.onclick = fn; r.appendChild(bt); b.appendChild(r) }
  row(X.bgm, save.bgm ? X.on : X.off, save.bgm, () => { save.bgm = save.bgm ? 0 : 1; store(); music(); openSettings() })
  row(X.sfx, save.sfx ? X.on : X.off, save.sfx, () => { save.sfx = save.sfx ? 0 : 1; store(); openSettings() })
  row(X.lang, X.langName, 1, () => { save.lang = save.lang === 'ko' ? 'en' : 'ko'; store(); document.documentElement.lang = save.lang; openSettings(); hud(); if (state === 'title') toTitle() })
  row(X.full, document.fullscreenElement ? X.on : X.off, !!document.fullscreenElement, () => {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen()
    if (p && p.then) p.then(openSettings, openSettings); else setTimeout(openSettings, 300) })
  if (state !== 'title') row(X.home, '⌂', 0, () => { $('settings').classList.add('hide'); paused = false; toTitle() })
  else row(X.reset, X.ok, 0, () => { if (b.dataset.ask) { localStorage.removeItem(SAVE_KEY); location.reload() } else { b.dataset.ask = 1; b.lastChild.firstChild.textContent = X.resetAsk } })
  $('settings').classList.remove('hide')
}
$('bCodex').onclick = (e) => { e.stopPropagation(); openCodex() }
$('bSet').onclick = (e) => { e.stopPropagation(); openSettings() }
$('cClose').onclick = () => { $('codex').classList.add('hide'); paused = false }
$('sClose').onclick = () => { $('settings').classList.add('hide'); paused = false }

function toTitle() {
  state = 'title'; box = null; $('box').classList.add('hide'); $('hud').classList.add('hide'); $('end').classList.add('hide'); $('hint').classList.add('hide')
  zone = 0; light = null; hero.x = -999; cam = 0
  const X = T(); $('tName').textContent = X.title; $('tSub').textContent = X.sub
  const bt = $('tBtns'); bt.innerHTML = ''
  const add = (label, main, fn) => { const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'main'; b.onclick = (e) => { e.stopPropagation(); audioOn(); fn() }; bt.appendChild(b) }
  const has = save.lit.some((v) => v) || got.size
  if (has) add(X.cont, 1, () => startZone(save.zone)); else add(X.start, 1, () => startZone(0))
  if (has) add(X.codex, 0, openCodex)
  add(X.settings, 0, openSettings)
  const zl = $('zl'); zl.innerHTML = ''
  if (has) for (let i = 0; i < 7; i++) {
    const b = document.createElement('button'); b.className = save.lit[i] ? 'lit' : ''; b.appendChild(pip(save.lit[i])); b.setAttribute('aria-label', X.zones[i])
    const open = save.lit[i] || i === save.zone || (i > 0 && save.lit[i - 1])
    b.disabled = !open; b.style.opacity = open ? 1 : 0.35
    b.onclick = (e) => { e.stopPropagation(); audioOn(); if (open) startZone(i) }; zl.appendChild(b)
  }
  $('title').classList.remove('hide')
}

// ---------- input ----------
const holds = {}
addEventListener('keydown', (e) => {
  if (e.repeat) return
  keys[e.code] = 1; audioOn()
  if (state === 'title' && (e.code === 'Enter' || e.code === 'Space')) { const b = $('tBtns').querySelector('button'); if (b) b.click(); return }
  if (!$('codex').classList.contains('hide') || !$('settings').classList.contains('hide')) { if (e.code === 'Escape') { $('cClose').click(); $('sClose').click() } return }
  if (box) { if (['Space', 'Enter', 'KeyE', 'ArrowUp', 'KeyW'].includes(e.code)) advance(); return }
  if (e.code === 'Space') jump()
  if (e.code === 'KeyE' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') interact()
  if (e.code === 'KeyC') openCodex()
})
addEventListener('keyup', (e) => { keys[e.code] = 0 })
function worldAt(px, py) { return { x: cam + px / S, y: py / S - OY - GY } }
cv.addEventListener('pointerdown', (e) => {
  audioOn()
  if (box) { advance(); return }
  if (state === 'title') return
  if (state !== 'play' || paused) return
  const w = worldAt(e.clientX, e.clientY)
  for (const t of things()) if (Math.abs(w.x - t.x) < 18 && Math.abs(w.y - t.y) < 22 && Math.abs(hero.x - t.x) < 70) { holds[e.pointerId] = { tapped: 1 }; if (Math.abs(hero.x - t.x) < 24) interact(t); else walkTo = t.x; return }
  holds[e.pointerId] = { x: e.clientX, y: e.clientY, t: performance.now(), dir: e.clientX > innerWidth / 2 ? 1 : -1, walk: 0 }
})
let walkTo = null
const up = (e) => { const h = holds[e.pointerId]; delete holds[e.pointerId]; if (h && !h.tapped && !h.walk && performance.now() - h.t < 220) jump() }
addEventListener('pointerup', up); addEventListener('pointercancel', up)
addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault() }, { passive: false })
document.addEventListener('visibilitychange', () => { for (const k in keys) keys[k] = 0; for (const k in holds) delete holds[k] })

// ---------- sound: tiny WebAudio synth (no files) ----------
let AC = null, bgmNodes = null
function audioOn() { if (AC) { if (AC.state === 'suspended') AC.resume(); return } try { AC = new (window.AudioContext || window.webkitAudioContext)(); music() } catch (e) {} }
function tone(f, t0, d, g, type = 'sine') {
  const o = AC.createOscillator(), v = AC.createGain(); o.type = type; o.frequency.value = f
  v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(g, t0 + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
  o.connect(v).connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.05)
}
function sfx(k) {
  if (!AC || !save.sfx) return
  const t = AC.currentTime
  if (k === 'jump') tone(330, t, 0.12, 0.05, 'triangle')
  if (k === 'pick') { tone(660, t, 0.5, 0.08); tone(990, t + 0.09, 0.6, 0.06) }
  if (k === 'light') [392, 494, 587, 784].forEach((f, i) => tone(f, t + i * 0.18, 1.6, 0.07))
}
function music() {
  if (!AC) return
  if (bgmNodes) { bgmNodes.forEach((n) => { try { n.stop() } catch (e) {} }); bgmNodes = null }
  if (!save.bgm) return
  // a low wind + two soft drones
  const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const n = AC.createBufferSource(); n.buffer = buf; n.loop = true
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380
  const g = AC.createGain(); g.gain.value = 0.035
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.025; lfo.connect(lg).connect(g.gain)
  n.connect(f).connect(g).connect(AC.destination)
  const o1 = AC.createOscillator(), o2 = AC.createOscillator(), og = AC.createGain(); o1.frequency.value = 110; o2.frequency.value = 164.8; og.gain.value = 0.018
  o1.connect(og); o2.connect(og); og.connect(AC.destination)
  ;[n, lfo, o1, o2].forEach((x) => x.start()); bgmNodes = [n, lfo, o1, o2]
}

// ---------- drawing ----------
function tile(im, factor, y) {
  if (!im) return
  const w = im.width, off = ((cam * factor) % (2 * w) + 2 * w) % (2 * w)
  for (let x = -off, i = 0; x < VW; x += w, i++) {
    if (i % 2 === 0) cx.drawImage(im, Math.round(x), y)
    else { cx.save(); cx.translate(Math.round(x + w), y); cx.scale(-1, 1); cx.drawImage(im, 0, 0); cx.restore() }
  }
}
function glow(x, y, r, a) {
  const g = cx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(255,170,70,${a})`); g.addColorStop(0.4, `rgba(255,120,30,${a * 0.45})`); g.addColorStop(1, 'rgba(255,100,20,0)')
  cx.globalCompositeOperation = 'lighter'; cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); cx.globalCompositeOperation = 'source-over'
}
// characters are drawn 2x (integer, crisp) with a 1px dark outline + a soft light rim so they stand off the grey forest
const CK = 2, CHARS = ['moru', 'moru_sit', 'wolf', 'bat', 'deer', 'armor', 'lantern_on', 'lantern_off']
function rim(name) {
  const im = IMG[name], m = A.sprites[name]; if (!im || !m) return
  const n = m.n || 1, P = 2, W = m.w + P * 2, H = m.h + P * 2
  const c = document.createElement('canvas'); c.width = W * n; c.height = H
  const g = c.getContext('2d')
  for (let f = 0; f < n; f++) g.drawImage(im, f * m.w, 0, m.w, m.h, f * W + P, P, m.w, m.h)
  const d = g.getImageData(0, 0, c.width, H), a = (x, y) => (x < 0 || y < 0 || x >= c.width || y >= H) ? 0 : d.data[(y * c.width + x) * 4 + 3]
  const out = new Uint8ClampedArray(d.data), set = (i, r, gg, b, al) => { out[i] = r; out[i + 1] = gg; out[i + 2] = b; out[i + 3] = al }
  for (let y = 0; y < H; y++) for (let x = 0; x < c.width; x++) {
    if (a(x, y) > 40) continue
    const i = (y * c.width + x) * 4
    if (a(x - 1, y) > 40 || a(x + 1, y) > 40 || a(x, y - 1) > 40 || a(x, y + 1) > 40) set(i, 14, 12, 10, 255)
    else if (a(x - 2, y) > 40 || a(x + 2, y) > 40 || a(x, y - 2) > 40 || a(x, y + 2) > 40 || a(x - 1, y - 1) > 40 || a(x + 1, y - 1) > 40 || a(x - 1, y + 1) > 40 || a(x + 1, y + 1) > 40) set(i, 238, 228, 212, 110)
  }
  d.data.set(out); g.putImageData(d, 0, 0)
  IMG[name] = c; A.sprites[name] = { w: W, h: H, n, pad: P, k: CK, oh: m.h }
}
function sprite(name, frame, x, footY, flip, k = 1) {
  const im = IMG[name], m = A.sprites[name]; if (!im || !m) return
  if (m.k) { k *= m.k; footY += m.pad * k }
  const w = m.w * k, h = m.h * k
  cx.save(); cx.translate(Math.round(x), Math.round(footY)); if (flip) cx.scale(-1, 1)
  cx.drawImage(im, frame * m.w, 0, m.w, m.h, -Math.round(w / 2), -Math.round(h), Math.round(w), Math.round(h)); cx.restore()
}
function slab(x, top, w, h, solid) {
  // earth cut from the ground picture (same pixels as the path), so ledges and mounds match the art
  const g = IMG.ground; if (!g) return
  const sx = ((Math.round(x) % 300) + 300) % 300 + 20
  cx.drawImage(g, sx, GY - 1, w, h, Math.round(x - cam), Math.round(OY + GY - top - (solid ? 0 : 1)), w, h)
}
function draw() {
  const X = T()
  cx.setTransform(S * DPR, 0, 0, S * DPR, 0, 0); cx.imageSmoothingEnabled = false
  cx.fillStyle = A ? A.skyTop : '#6d6d6d'; cx.fillRect(0, 0, VW + 1, OY + 2)
  cx.fillStyle = A ? A.dirt : '#1c1c1c'; cx.fillRect(0, OY + SCENE_H - 2, VW + 1, VH)
  if (!A) return
  cx.save(); cx.translate(0, 0)
  tile(IMG.sky, 0.04, OY); tile(IMG.far, 0.18, OY); tile(IMG.mid, 0.45, OY)
  // drifting fog band
  cx.fillStyle = 'rgba(200,200,200,0.06)'; cx.fillRect(0, OY + GY - 60, VW + 1, 50)
  tile(IMG.ground, 1, OY)
  const Z = state === 'title' ? ZONES[0] : ZONES[zone]
  const lm = Z.lm, lmi = IMG[lm[0]], lmm = A.sprites[lm[0]]
  if (lmi) { cx.save(); cx.translate(Math.round(lm[1] - cam + (lm[2] ? lmm.w : 0)), Math.round(OY + GY + 4 - lmm.h)); if (lm[2]) cx.scale(-1, 1); cx.drawImage(lmi, 0, 0); cx.restore() }
  for (const [x, h, w] of Z.mounds) slab(x, h, w, h + 2, 1)
  for (const [x, h, w] of Z.ledges) slab(x, h, w, 9, 0)
  const lit = state !== 'title' && save.lit[zone]
  const ly = OY + GY + 2
  sprite(lit || state === 'title' ? 'lantern_on' : 'lantern_off', 0, Z.lantern - cam, ly, 0)
  if (Z.armor) sprite('armor', 0, Z.armor - cam, ly + 1, 0)
  if (Z.npc) sprite(Z.npc[0], 0, Z.npc[1] - cam, ly, 0)
  // fragments
  if (state !== 'title') for (const [id, x, h] of Z.frags) if (!got.has(id)) {
    const bob = Math.sin(tNow * 2.4 + x) * 1.5, ix = A.icons.indexOf(FRAG[id][1])
    const fy = OY + GY - h - 12 + bob
    if (ix >= 0) cx.drawImage(IMG.icons, ix * A.iconSize, 0, A.iconSize, A.iconSize, Math.round(x - cam - 6), Math.round(fy - 6), 12, 12)
    else { const im = IMG[FRAG[id][1]]; if (im) { const k = 12 / Math.max(im.width, im.height); cx.drawImage(im, Math.round(x - cam - im.width * k / 2), Math.round(fy - 6), im.width * k, im.height * k) } }
  }
  // hero
  const ended = state === 'endA' || state === 'endB'
  if (state !== 'title') {
    if (ended && IMG.moru_sit) {
      const sx = state === 'endA' ? Z.lantern - 22 * CK : Z.armor - 26 * CK
      sprite('moru_sit', 0, sx - cam, ly, state === 'endA' ? 1 : 0)
    } else {
      const m = A.sprites.moru, f = !hero.ground ? 1 : hero.walk ? 1 + Math.floor(hero.walk * 9) % (m.n - 1) : 0
      sprite('moru', f, hero.x - cam, OY + GY + 2 + hero.y, hero.face < 0)
    }
  }
  tile(IMG.front, 1.3, OY)
  // lights (orange only)
  const pulse = 0.85 + Math.sin(tNow * 3.1) * 0.08
  if (state !== 'title' && !ended) glow(hero.x - cam + hero.face * 7 * CK, OY + GY + hero.y - 13 * CK, 34, 0.36 * pulse)
  if (state !== 'title') for (const [id, x, h] of Z.frags) if (!got.has(id)) glow(x - cam, OY + GY - h - 12, 16, 0.5 * pulse)
  if (Z.npc && state !== 'title' && !got.has(Z.npc[2])) glow(Z.npc[1] - cam, OY + GY - 92, 10, 0.5 * pulse)
  const lx = Z.lantern - cam, lyy = ly - A.sprites.lantern_on.oh * CK * A.lanternFlame
  if (lit || state === 'title') {
    const t = light ? Math.min(1, light.t / 2.4) : 1
    // the warm light spreads over the grey screen
    const R = 30 + t * Math.max(VW, VH) * 1.1
    const g = cx.createRadialGradient(lx, lyy, 0, lx, lyy, R)
    g.addColorStop(0, `rgba(255,150,60,${0.55})`); g.addColorStop(0.5, `rgba(255,120,40,${0.22})`); g.addColorStop(1, 'rgba(255,110,30,0)')
    cx.globalCompositeOperation = 'soft-light'; cx.fillStyle = g; cx.fillRect(0, 0, VW + 1, VH + 1); cx.globalCompositeOperation = 'source-over'
    glow(lx, lyy, 46 * pulse + (1 - t) * 60, 0.75)
  } else glow(lx, lyy, 8, 0.12)
  if (state === 'endB' && ending) {
    const t = Math.min(1, Math.max(0, (ending.t - 2) / 3)), x = Z.armor - cam - 12 * CK
    if (ending.t > 2) { sprite('lantern_on', 0, x, ly, 0, 0.5); glow(x, ly - A.sprites.lantern_on.oh * CK * 0.5 * A.lanternFlame, 30 * t + 4, 0.8 * t) }
  }
  // ash
  cx.fillStyle = 'rgba(210,210,210,0.55)'
  for (const a of ash) { const x = ((a.x * VW - tNow * 6 * a.s - cam * 0.6 * a.s) % VW + VW) % VW, y = ((a.y * VH + tNow * 9 * a.s) % VH); cx.fillRect(Math.round(x + Math.sin(tNow + a.p) * 3), Math.round(y), 1, 1) }
  // pick-up mark over the thing in reach
  const nt = state === 'play' && !box && nearThing()
  if (nt) {
    const bx = Math.round(nt.x - cam), by = Math.round(OY + GY + nt.y - (nt.k === 'frag' ? 12 : nt.k === 'npc' ? 66 : nt.k === 'armor' ? 70 : 72))
    cx.fillStyle = '#000c'; cx.fillRect(bx - 6, by - 9, 12, 11); cx.strokeStyle = '#ffae5c'; cx.lineWidth = 1; cx.strokeRect(bx - 5.5, by - 8.5, 11, 10)
    cx.fillStyle = '#ffd7a8'; cx.font = '8px G11'; cx.textAlign = 'center'; cx.fillText(PHONE ? '!' : 'E', bx, by - 1)
  }
  cx.restore()
}

// ---------- loop ----------
let t0 = performance.now()
function loop(t) {
  const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; tNow += dt
  for (const p of Object.values(holds)) if (!p.tapped && !p.walk && performance.now() - p.t > 150) p.walk = 1
  if (state === 'play' && !paused && !box) {
    if (walkTo != null) { if (Math.abs(hero.x - walkTo) < 20) { const w = walkTo; walkTo = null; interact(things().find((q) => q.x === w)) } }
    stepHero(dt)
  } else if (state === 'title') cam += dt * 14
  if (light && light.t < 99) light.t += dt
  if (ending) ending.t += dt
  stepBox(dt)
  if (state !== 'title') { const Z = ZONES[zone], target = Math.max(0, Math.min(Z.len - VW, hero.x - VW * 0.4)); cam += (target - cam) * Math.min(1, dt * 5) }
  draw()
  requestAnimationFrame(loop)
}

window.__playType = 'keys'
window.__play = () => (state === 'play' && !paused && !box ? [Math.round(hero.x), Math.round(hero.y)] : null) // changes only by the player's hand

fetch('img/art.json?v=1').then((r) => r.json()).then((j) => {
  A = j; GY = j.gy
  return Promise.all([...j.load.map(loadImg), document.fonts.load('16px G11')])
}).then(() => { for (const n of CHARS) rim(n); layout(); toTitle(); requestAnimationFrame(loop) })
