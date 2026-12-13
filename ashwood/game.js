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
// every save goes to this device and, inside a portal, to the portal too (portal.js); on start the newer of the two wins
const store = () => { save.savedAt = Date.now(); const t = JSON.stringify(save); try { localStorage.setItem(SAVE_KEY, t) } catch (e) {} P.saveSet(SAVE_KEY, t) }
const BUILD = '2026-12-13'
let adHeld = false // an ad is open (or on its way): the world, the clock and every sound stand still
const P = makePortal({ build: BUILD, hold: (v) => { adHeld = v; if (v) { for (const k in keys) keys[k] = 0; shineHold = null } }, audio: () => liveAudio(),
  portalPause: () => { if (state === 'play' && !paused) openSettings() } })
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
// mounds: [x, h, w] solid earth to hop over · ledges: [x, h, w] one-way slabs · frags: [id, x, h, buried] · lm: [name, x, flip]
// lantern path (BALANCE.md): gaps [x, w] holes in the path · glow [x, h, w] light slabs, solid only inside the shine
// doors [x] shadow trees that let Moru through only while lit · embers [x] refill oil + respawn point
const ZONES = [
  { len: 2400, spawn: 140, lm: ['lm_bridge', 1480, 0], mounds: [[380, 16, 40], [1220, 18, 44]],
    ledges: [[540, 30, 50], [610, 58, 44], [1560, 30, 48], [1630, 58, 70]],
    frags: [['f01', 950, 0, 1], ['f02', 632, 58], ['f03', 1684, 58, 1]], lantern: 2280,
    gaps: [[790, 100]], glow: [[790, 0, 100]], doors: [2040], embers: [260, 1080, 1880] },
  { len: 2600, spawn: 200, lm: ['lm_feast', 760, 0], mounds: [[560, 16, 40], [1900, 20, 40]],
    ledges: [[1400, 30, 50], [1470, 58, 40], [1530, 86, 44]],
    frags: [['f06', 50, 0, 1], ['f04', 940, 0], ['f05', 1552, 86, 1]], lantern: 2480,
    gaps: [[1090, 110], [2290, 90]], glow: [[1090, 0, 32], [1150, 0, 50], [2290, 0, 90]], doors: [2410], embers: [330, 990, 1720, 2200] },
  { len: 2700, spawn: 140, lm: ['lm_arch', 1180, 0], mounds: [[600, 18, 40], [1820, 16, 40]],
    ledges: [[1500, 30, 50], [1580, 58, 48], [2000, 30, 40], [2060, 58, 40], [2120, 86, 50]],
    npc: ['bat', 960, 'f07'], frags: [['f08', 1604, 58, 1], ['f09', 2150, 86, 1]], lantern: 2580,
    gaps: [[690, 120], [1680, 100], [2350, 90]], glow: [[690, 0, 40], [750, 0, 60], [1680, 10, 34], [1734, 0, 46], [2350, 0, 90]],
    doors: [1370, 2300], embers: [420, 1240, 2240] },
  { len: 2800, spawn: 200, lm: ['lm_flag', 1300, 0], mounds: [[700, 18, 40], [2100, 22, 44]],
    ledges: [[1600, 30, 44], [1670, 58, 44]],
    npc: ['deer', 1060, 'f10'], frags: [['f12', 40, 0, 1], ['f11', 1772, 86, 1]], lantern: 2680,
    gaps: [[860, 130], [2300, 110]], glow: [[860, 0, 36], [916, 16, 30], [966, 0, 24], [1750, 86, 44], [2300, 0, 40], [2360, 12, 50]],
    doors: [1950, 2460], embers: [380, 1480, 1860, 2220] },
  { len: 2800, spawn: 140, lm: ['lm_house', 1260, 0], mounds: [[600, 18, 44], [1800, 20, 40]],
    ledges: [[1280, 30, 44], [1340, 58, 60], [2000, 30, 40], [2070, 58, 40], [2140, 86, 40]],
    npc: ['wolf', 900, 'f13'], frags: [['f14', 1372, 58, 1], ['f15', 2160, 86, 1]], lantern: 2680,
    gaps: [[700, 130], [2300, 110]], glow: [[700, 0, 40], [760, 0, 70], [2300, 15, 30], [2350, 30, 26]],
    doors: [795, 2500], embers: [420, 1150, 1700, 2220] },
  { len: 2600, spawn: 230, lm: ['lm_bridge', -60, 1], mounds: [[800, 18, 44], [1800, 20, 40], [2000, 16, 40]],
    ledges: [[1300, 30, 48], [1370, 58, 48]],
    frags: [['f18', 40, 0, 1], ['f16', 470, 0], ['f17', 1394, 58, 1]], lantern: 2480,
    gaps: [[900, 260], [1600, 120], [2120, 100]],
    glow: [[900, 0, 40], [960, 10, 40], [1020, 0, 40], [1080, 10, 40], [1140, 0, 20], [1600, 0, 40], [1660, 8, 60], [2120, 0, 100]],
    doors: [1550, 2260], embers: [330, 870, 1480, 2080] },
  { len: 2400, spawn: 200, lm: ['lm_throne', 1250, 0], mounds: [[560, 18, 40], [1000, 16, 40]],
    ledges: [[1330, 30, 44], [1390, 58, 44]],
    frags: [['f21', 40, 0], ['f19', 830, 0, 1], ['f20', 1472, 86, 1]], lantern: 2150, armor: 2250,
    gaps: [[640, 110], [1640, 120]], glow: [[640, 0, 35], [705, 0, 45], [1450, 86, 44], [1640, 10, 35], [1695, 22, 30], [1745, 0, 15]],
    doors: [790, 1880], embers: [400, 1120, 1560, 1940] },
]
// ash beasts (BALANCE.md): dark ash copies of the wolf / bat art, per zone [kind, x, speed px/s]. Each wakes when Moru comes
// within wake px (out of the dark ahead), the wolf walks at Moru on the ground, the bat flies at him in a gentle wave.
// In the shine it slows to slow x speed and after burn s of light falls back to ash. A touch sends Moru back to the last ember.
const BEASTS = [
  [['wolf', 1400, 20]],
  [['wolf', 900, 26], ['bat', 1350, 22]],
  [['bat', 450, 20], ['wolf', 1150, 24], ['wolf', 2150, 24]],
  [['wolf', 1300, 32], ['bat', 1750, 28], ['wolf', 2050, 32]],
  [['bat', 600, 28], ['wolf', 1500, 32], ['wolf', 2050, 34], ['bat', 2200, 28]],
  [['wolf', 650, 34], ['bat', 1350, 30], ['bat', 1850, 30], ['wolf', 2300, 34]],
  [['wolf', 1300, 34], ['bat', 1400, 30], ['wolf', 1900, 36], ['giant', 2080, 26]],
]
const BEAST = { wake: 250, slow: 0.2, burn: 0.8, cool: 1, lose: 320, wolfK: 0.42, wolfHit: 20, batK: 0.5, batY: 48, batWave: 18 }
// the ash giant (seventh forest, before the last lantern): hp cracks of crack s light each = more than one lamp of oil,
// so Moru has to run back to the ember (1940) mid-fight; while it is up an ember fills only when Moru steps onto it again.
// After each crack it staggers back and comes on faster. Too tall to hop over.
const GIANT = { hp: 5, crack: 1.6, k: 1, hit: 16, tall: 46, back: 50, stun: 1.2, up: 8, wake: 260 }
// lantern numbers (BALANCE.md): oil seconds, light radius in game px
const OIL = 6, R_SMALL = 22, R_SHINE = 70
const SCENE_H = 192
let A = null, GY = 160 // art meta (img/art.json), ground top row
const IMG = {}
const loadImg = (n) => new Promise((res) => { const i = new Image(); i.onload = () => res(IMG[n] = i); i.onerror = () => res(null); i.src = `img/${n}.png?v=4` })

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
  hint.style.bottom = (PHONE ? 104 : 12) + 'px' // (phone: above the lantern button) under the scene is the ash pool now: the line sits at the very bottom
  ban.style.top = Math.round(Math.max(70, OY * S + 24)) + 'px'
}
addEventListener('resize', layout)

// ---------- state ----------
const hero = { x: 140, y: 0, vy: 0, face: 1, walk: 0, ground: true }
let state = 'load', zone = 0, cam = 0, paused = false, box = null, light = null, ending = null, tNow = 0, moved = 0
let got = new Set(save.got)
const keys = {}
// lantern: oil left (s), shine 0..1 (eased), checkpoint = last ember, flash after a fall
const lamp = { oil: OIL, s: 0, on: 0, cp: 0, flash: 0, falls: 0, hint: 0, hit: 0, caught: 0 }
let beasts = [], puffs = [], spirits = [] // spirits: a burned beast seen for a moment as the forest villager it was that night
let shineHold = null // phone: the lantern button (hold = shine, slide = walk)
const ash = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.8, p: Math.random() * 6 }))

function startZone(z, fromLeft = true) { // fromLeft false = walked back in from the next forest: at its far end
  zone = z; save.zone = z; store()
  const Z = ZONES[z]
  hero.x = fromLeft ? Z.spawn : Z.len - 40; hero.face = fromLeft ? 1 : -1; hero.y = 0; hero.vy = 0; hero.walk = 0
  cam = Math.max(0, hero.x - VW * 0.35)
  light = save.lit[z] ? { t: 99, done: 1 } : null
  lamp.oil = OIL; lamp.s = 0; lamp.on = 0; lamp.cp = fromLeft ? Z.spawn : Z.len - 40; lamp.flash = 0; lamp.hit = 0
  resetBeasts(-1e9); puffs = []; spirits = []
  $('bShine').classList.toggle('hide', !PHONE)
  state = 'play'; ending = null
  $('end').classList.add('hide'); $('title').classList.add('hide'); $('hud').classList.remove('hide')
  banner(T().zones[z], z + 1)
  P.message('gameplay_started'); P.track('zone_started', { zone: z + 1, lit: save.lit.filter((v) => v).length, frags: got.size })
  if (!save.seen) { const h = $('hint'); h.textContent = PHONE ? T().hintPhone : T().hintPc; h.classList.remove('hide') }
  hud()
}
let banT = 0
function banner(name, n, small = `${n} / 7`) { const b = $('banner'); b.innerHTML = `<small>${small}</small>${name}`; b.style.opacity = 1; clearTimeout(banT); banT = setTimeout(() => { b.style.opacity = 0 }, 2600) }

// ---------- world geometry ----------
// the lantern Moru carries (world px, y up = negative) and how much of a point its light reaches (0..1)
const lampAt = () => ({ x: hero.x + hero.face * 14, y: hero.y - 26 })
function reach(x, y, w = 0) {
  if (!lamp.on) return 0
  const L = lampAt(), nx = Math.max(x, Math.min(x + w, L.x)), R = R_SMALL + (R_SHINE - R_SMALL) * lamp.s
  return Math.max(0, Math.min(1, (R - Math.hypot(nx - L.x, y - L.y)) / 10))
}
const DOOR_W = 16
const doorOpen = (d) => reach(d - DOOR_W / 2, -20, DOOR_W) > 0.5
const inGap = (x) => ZONES[zone].gaps.some(([g, w]) => x > g + 2 && x < g + w - 2)
function solids() {
  const Z = ZONES[zone]
  const out = [...Z.mounds.map(([x, h, w]) => ({ x, w, top: h, solid: 1 })), ...Z.ledges.map(([x, h, w]) => ({ x, w, top: h, solid: 0 }))]
  for (const [x, h, w] of Z.glow) if (reach(x, -h, w) > 0.5) out.push({ x, w, top: h, solid: 0 })
  for (const d of Z.doors) if (!doorOpen(d) && Math.abs(hero.x - d) > DOOR_W / 2 + 4) out.push({ x: d - DOOR_W / 2, w: DOOR_W, top: 999, solid: 1, door: 1 })
  return out
}
function stepLamp(dt) {
  const want = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyK || shineHold) && lamp.oil > 0
  if (want && !lamp.on) sfx('shine')
  lamp.on = want ? 1 : 0
  if (want) { lamp.oil = Math.max(0, lamp.oil - dt); if (!lamp.oil) sfx('out') }
  lamp.s += ((want ? 1 : 0) - lamp.s) * Math.min(1, dt * 10)
  if (lamp.flash > 0) lamp.flash -= dt
  if (lamp.hit > 0) lamp.hit -= dt
  const boss = giantUp()
  let on = null
  for (const e of ZONES[zone].embers) if (Math.abs(hero.x - e) < 12 && hero.y > -34 && hero.y < 2) { // a hop over the ember counts too
    on = e
    if (boss && lamp.onEmber === e) continue // giant fight: no endless oil standing on the ember
    if (lamp.oil < OIL - 0.3) sfx('ember')
    lamp.oil = OIL; lamp.cp = e
  }
  lamp.onEmber = on
}
function stepHero(dt) {
  const Z = ZONES[zone]
  stepLamp(dt)
  let v = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0)
  for (const p of Object.values(holds)) if (p.walk) v = p.dir
  if (shineHold && shineHold.dir) v = shineHold.dir
  if (walkTo != null) v = Math.sign(walkTo - hero.x) || 0
  const sol = solids()
  if (v) {
    hero.face = v; hero.walk += dt
    let nx = hero.x + v * 72 * dt
    for (const s of sol) if (s.solid && -hero.y < s.top - 1 && nx + 5 > s.x && nx - 5 < s.x + s.w) nx = v > 0 ? Math.min(nx, s.x - 5) : Math.max(nx, s.x + s.w + 5)
    let maxX = Z.len - 12
    if (!save.lit[zone]) maxX = Math.min(maxX, Z.lantern + 26)
    // fallen into a hole: the walls of the hole hold Moru in
    if (hero.y > 2) for (const [g, w] of Z.gaps) if (hero.x > g && hero.x < g + w) nx = Math.max(g + 4, Math.min(g + w - 4, nx))
    hero.x = Math.max(12, Math.min(maxX, nx))
    if (!moved && Math.abs(hero.x - Z.spawn) > 30) { moved = 1; save.seen = 1; store(); $('hint').classList.add('hide') }
  } else hero.walk = 0
  // gravity, one-way ledges, mound tops (heights are negative y = up)
  const prev = hero.y
  hero.vy += 640 * dt; hero.y += hero.vy * dt
  let floor = inGap(hero.x) || prev > 2 ? -1e9 : 0
  for (const s of sol) if (hero.x + 3 > s.x && hero.x - 3 < s.x + s.w && -prev >= s.top - 0.5) floor = Math.max(floor, s.top)
  if (hero.y >= -floor && hero.vy >= 0) { hero.y = -floor; hero.vy = 0; hero.ground = true } else hero.ground = false
  if (hero.y > 46) { // down the hole: back at the last ember, oil full, no death screen
    hero.x = lamp.cp; hero.y = 0; hero.vy = 0; lamp.oil = OIL; lamp.flash = 0.5; lamp.falls++; sfx('fall')
  }
  stepBeasts(dt); stepMirror(dt)
  if (state === 'play' && save.lit[zone] && zone < 6 && hero.x > Z.len - 20) nextZone()
  if (state === 'play' && zone > 0 && hero.x <= 13 && v < 0) nextZone(-1) // back to the forest before: missed pieces stay reachable
}
// ash beasts: every beast of the zone back at its den, except the ones behind the ember Moru restarts from
function resetBeasts(from) {
  beasts = save.lit[zone] ? [] : (BEASTS[zone] || []).filter(([, x]) => x > from + 40)
    .map(([k, x, v], i) => ({ k, x, v, y: k === 'bat' ? -BEAST.batY : 0, on: 0, fade: 0, burn: 0, p: Math.random() * 6, face: -1, first: zone === 0 && i === 0,
      hp: k === 'giant' ? giantHp() : 0, stun: 0 }))
}
const SPIRIT_T = 1.8
const seenPool = () => (save.mirror || []).length
// every truth seen in the ash pool takes cracks off the giant (5 -> 1); all seven and it no longer fights: lit, it sits down
const giantHp = () => Math.max(1, GIANT.hp - Math.round(seenPool() * 4 / 7))
const giantCalm = () => seenPool() >= 7
const giantUp = () => beasts.some((b) => b.k === 'giant' && b.on && !b.dead)
const giantLeft = () => beasts.some((b) => b.k === 'giant' && !b.dead)
function stepGiant(b, dt) { // true = Moru was caught
  const G = GIANT, lit = reach(b.x, b.y - 30) > 0.5
  if (b.stun > 0) { b.stun -= dt; b.x += b.face * -G.back * dt / G.stun; return false }
  b.burn = lit ? b.burn + dt : Math.max(0, b.burn - dt * BEAST.cool * 0.5)
  if (b.burn >= G.crack) {
    b.burn = 0; b.hp--; b.stun = G.stun; b.v += G.up; sfx('crack'); puffs.push({ x: b.x, y: b.y - 30, t: 0 })
    if (b.hp > 0 && !giantCalm()) { const k = b.hp % 2 ? 'wolf' : 'bat' // a beast out of the dark behind Moru: light the giant, or turn round
      beasts.push({ k, x: hero.x - 150, v: 30, y: k === 'bat' ? -BEAST.batY : 0, on: 1, fade: 0, burn: 0, p: Math.random() * 6, face: 1, hp: 0, stun: 0 })
      lamp.oil = Math.min(OIL, lamp.oil + 1.5); sfx('ember') } // a spark off the crack fills the lamp a little: enough for the beast, or one more go at the giant
    if (b.hp <= 0) { b.dead = 1; for (let i = 0; i < 4; i++) puffs.push({ x: b.x + (i - 1.5) * 12, y: b.y - 12 - i * 12, t: -i * 0.15 }); sfx('burn'); lamp.flash = 0.4
      // the giant was the whole forest of that night: its people stand there a moment, then go
      ;[['wolf', -44, 0.7], ['deer', -18, 0.7], ['moru_sit', 6, 0.75], ['bat', 30, 0.7], ['moru_sit', 52, 0.65]].forEach(([k, dx, s], i) => spirits.push({ k, x: b.x + dx, y: 0, t: -i * 0.12, face: -1, s })) }
    return false
  }
  const dx = hero.x - b.x
  b.face = Math.sign(dx) || b.face
  if (giantCalm()) return false // knows what the pool showed: stands, waits for the light
  b.x += b.face * b.v * (lit ? BEAST.slow * 1.5 : 1) * dt
  b.x = Math.min(b.x, ZONES[zone].lantern - 30)
  return Math.abs(b.x - hero.x) < G.hit && hero.y > -G.tall && b.fade > 0.5
}
function stepBeasts(dt) {
  const B = BEAST, Z = ZONES[zone], done = save.lit[zone]
  for (const p of puffs) p.t += dt
  puffs = puffs.filter((p) => p.t < 1)
  for (const p of spirits) p.t += dt
  spirits = spirits.filter((p) => p.t < SPIRIT_T)
  for (const b of beasts) {
    if (!b.on) {
      if (done) { b.dead = 1; continue }
      if (b.x - hero.x < (b.k === 'giant' ? GIANT.wake : B.wake) && b.x - hero.x > -40) b.on = 1; else continue
      if (b.k === 'giant') { banner(T().giant, 0, ''); sfx('roar') }
    }
    b.fade = Math.min(1, b.fade + dt * (b.k === 'giant' ? 0.8 : 2))
    if (b.k === 'giant') { if (stepGiant(b, dt)) { caught(b); return } continue }
    const cy = b.k === 'wolf' ? b.y - 14 : b.y, lit = done || reach(b.x, cy) > 0.5
    b.burn = lit ? b.burn + dt : Math.max(0, b.burn - dt * B.cool)
    if (b.burn >= B.burn) { b.dead = 1; puffs.push({ x: b.x, y: cy, t: 0 }); spirits.push({ k: b.k, x: b.x, y: b.y, t: 0, face: b.face, s: 0.75 }); sfx('burn'); continue }
    const dx = hero.x - b.x
    if (dx < -B.lose) { b.dead = 1; continue } // left far behind: back into the dark
    b.face = Math.sign(dx) || b.face
    let nx = b.x + b.face * b.v * (lit ? B.slow : 1) * dt
    if (b.k === 'wolf') {
      if (inGap(nx)) nx = b.x // waits at the edge of a hole
      let top = 0; for (const [mx, h, w] of Z.mounds) if (nx > mx - 2 && nx < mx + w + 2) top = h
      b.y += (-top - b.y) * Math.min(1, dt * 12)
    } else { b.p += dt; b.y = -B.batY + Math.sin(b.p * 2.2) * B.batWave }
    b.x = nx
    const hit = b.k === 'wolf' ? Math.abs(b.x - hero.x) < 10 && hero.y > b.y - B.wolfHit : Math.abs(b.x - hero.x) < 10 && b.y > hero.y - 44 && b.y < hero.y + 4
    if (hit && b.fade > 0.5 && !lit) { caught(b); return }
  }
  beasts = beasts.filter((b) => !b.dead)
}
function caught(b) { // the loss: a flash, back at the last ember with full oil, this zone's beasts out again
  hero.x = lamp.cp; hero.y = 0; hero.vy = 0; hero.face = 1; lamp.oil = OIL; lamp.hit = 0.6; lamp.caught++; sfx('caught')
  walkTo = null; resetBeasts(lamp.cp); P.track('caught', { zone: zone + 1 })
}
function jump() { if (state === 'play' && !paused && !box && hero.ground) { hero.vy = -232; hero.ground = false; sfx('jump') } }

// interactables: frags not taken, npc, lantern, armor
function things() {
  const Z = ZONES[zone], out = []
  for (const [id, x, h, b] of Z.frags) if (!got.has(id) && (!b || reach(x, -h - 6) > 0.5)) out.push({ k: 'frag', id, x, y: -h - 10 })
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
    if (giantLeft()) return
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
function nextZone(dir = 1) {
  if (state !== 'play') return
  state = 'fade'; fade(1)
  setTimeout(() => { startZone(zone + dir, dir > 0); fade(0); if (dir > 0) P.interstitial('forest') }, 950)
}
function fade(on) { $('fade').style.opacity = on ? 1 : 0 }

// ---------- endings ----------
function endingA() {
  P.message('gameplay_stopped'); P.track('ending_a', { frags: got.size })
  save.endA = 1; store(); state = 'endA'; ending = { t: 0 }
  const e = $('end'); e.classList.remove('hide')
  setTimeout(() => {
    if (state !== 'endA') return
    e.innerHTML = `<h1>${T().title}</h1><div>${T().lanterns} 7 / 7 · ${T().found} ${got.size} / 21</div><button id="eCont">${T().cont}</button> <button id="eHome">${T().home}</button>`
    $('eHome').onclick = toTitle
    $('eCont').onclick = () => { e.classList.add('hide'); startZone(6); hero.x = ZONES[6].lantern - 60 } // back into the forest: the missing pieces are still out there
  }, 3500)
  e.innerHTML = ''
}
function endingB() {
  P.message('gameplay_stopped'); P.track('ending_b', { frags: got.size })
  state = 'endB0'
  openBox([{ who: T().who.helmet, icon: 'ic_note', text: T().helmet }], () => {
    save.endB = 1; store(); state = 'endB'; ending = { t: 0 }; $('hud').classList.add('hide')
    setTimeout(() => { if (state === 'endB') { fade(1); setTimeout(() => { fade(0); toTitle() }, 2200) } }, 11000)
  })
}

// ---------- dialogue box (typewriter) ----------
function openBox(pages, done) { box = { pages, i: 0, shown: 0, done }; lamp.on = 0; lamp.s = 0; showPage() }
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
  if (state === 'play' && !paused) P.message('gameplay_stopped')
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
  const seen = save.mirror || []
  if (seen.length) { // what the ash pool showed: the record above, the truth below
    const h = document.createElement('div'); h.className = 'ev'; h.textContent = `${X.mirror.head} ${seen.length} / 7`; body.appendChild(h)
    const row = document.createElement('div'); row.className = 'frs'
    for (const z of [...seen].sort()) {
      const d = document.createElement('div'); d.className = 'fr'
      const c = document.createElement('canvas'); drawIcon(c, MIRROR[z][0][0]); d.appendChild(c)
      const t = document.createElement('div'); t.textContent = `${X.mirror.lines[z][0]} / ${X.mirror.lines[z][1]}`; d.appendChild(t); row.appendChild(d)
    }
    body.appendChild(row)
  }
  $('codex').classList.remove('hide')
}
function openSettings() {
  if (state === 'play' && !paused) P.message('gameplay_stopped')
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
$('cClose').onclick = () => { $('codex').classList.add('hide'); paused = false; if (state === 'play') P.message('gameplay_started') }
$('sClose').onclick = () => { $('settings').classList.add('hide'); paused = false; if (state === 'play') P.message('gameplay_started') }

function toTitle() {
  if (state === 'play') P.message('gameplay_stopped')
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
// phone lantern button: hold = shine; slide the thumb left/right = walk while shining
const bS = $('bShine')
bS.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); audioOn(); if (box) { advance(); return }
  try { bS.setPointerCapture(e.pointerId) } catch (er) {}
  shineHold = { id: e.pointerId, x0: e.clientX, dir: 0 }; bS.classList.add('on') })
bS.addEventListener('pointermove', (e) => { if (!shineHold || e.pointerId !== shineHold.id) return
  const dx = e.clientX - shineHold.x0; shineHold.dir = Math.abs(dx) > 14 ? Math.sign(dx) : 0 })
const shineUp = (e) => { if (shineHold && e.pointerId === shineHold.id) { shineHold = null; bS.classList.remove('on') } }
bS.addEventListener('pointerup', shineUp); bS.addEventListener('pointercancel', shineUp)
const up = (e) => { const h = holds[e.pointerId]; delete holds[e.pointerId]; if (h && !h.tapped && !h.walk && performance.now() - h.t < 220) jump() }
addEventListener('pointerup', up); addEventListener('pointercancel', up)
addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault() }, { passive: false })
document.addEventListener('visibilitychange', () => { liveAudio(); for (const k in keys) keys[k] = 0; for (const k in holds) delete holds[k]; shineHold = null; bS.classList.remove('on') })

// ---------- sound: tiny WebAudio synth (no files) ----------
let AC = null, bgmNodes = null
function audioOn() { if (AC) { liveAudio(); return } try { AC = new (window.AudioContext || window.webkitAudioContext)(); music(); liveAudio() } catch (e) {} }
// sound only while the page is seen, the portal allows it and no ad is open
function liveAudio() { if (!AC) return; const live = !document.hidden && P.audioOn && !P.adOpen && !P.adPending && !P.portalPaused
  if (live && AC.state === 'suspended') AC.resume(); else if (!live && AC.state === 'running') AC.suspend() }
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
  if (k === 'shine') tone(523, t, 0.25, 0.035, 'triangle')
  if (k === 'out') tone(196, t, 0.3, 0.05, 'triangle')
  if (k === 'ember') { tone(587, t, 0.3, 0.05); tone(880, t + 0.07, 0.4, 0.04) }
  if (k === 'fall') tone(247, t, 0.5, 0.05, 'sawtooth')
  if (k === 'caught') { tone(220, t, 0.5, 0.06, 'sawtooth'); tone(165, t + 0.12, 0.6, 0.05, 'sawtooth') }
  if (k === 'burn') { tone(784, t, 0.18, 0.03, 'triangle'); tone(392, t + 0.06, 0.4, 0.03) }
  if (k === 'roar') { tone(82, t, 1.1, 0.08, 'sawtooth'); tone(62, t + 0.15, 1.2, 0.06, 'sawtooth') }
  if (k === 'crack') { tone(140, t, 0.35, 0.07, 'square'); tone(523, t + 0.05, 0.3, 0.03, 'triangle') }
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
const CK = 2, CHARS = ['moru', 'moru_sit', 'wolf', 'bat', 'deer', 'armor', 'giant', 'lantern_on', 'lantern_off']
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
// tinted copies of existing art: warm earth for light slabs / embers, a black dead tree (from the mid layer) for shadow doors
function tint(im, sx, sy, w, h, fill) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d'); g.drawImage(im, sx, sy, w, h, 0, 0, w, h)
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = fill; g.fillRect(0, 0, w, h); return c
}
function makeTints() {
  const g = IMG.ground; IMG.groundLit = tint(g, 0, 0, g.width, g.height, 'rgba(255,150,50,0.6)')
  IMG.groundHot = tint(g, 0, 0, g.width, g.height, 'rgba(255,110,30,0.8)')
  IMG.shade = tint(IMG.mid, 0, 76, 58, 86, 'rgba(8,6,10,0.94)')
  // ash beasts: the wolf / bat pictures in dark ash, and a hot orange copy laid over them while they smoulder in the light
  for (const n of ['wolf', 'bat', 'giant']) {
    const im = IMG[n], m = A.sprites[n]; if (!im || !m) continue
    IMG[n + 'Ash'] = tint(im, 0, 0, im.width, im.height, 'rgba(26,22,24,0.88)'); A.sprites[n + 'Ash'] = m
    IMG[n + 'Hot'] = tint(im, 0, 0, im.width, im.height, 'rgba(255,120,35,0.85)'); A.sprites[n + 'Hot'] = m
  }
}
function drawBeasts() {
  for (const b of beasts) {
    if (!b.on) continue
    const x = b.x - cam; if (x < -80 || x > VW + 80) continue
    const gi = b.k === 'giant', w = b.k === 'wolf' || gi, k = gi ? GIANT.k : w ? BEAST.wolfK : BEAST.batK, m = A.sprites[b.k]
    const step = gi ? (b.stun > 0 ? Math.sin(tNow * 50) * 2 : -Math.abs(Math.sin(tNow * 3 + b.p)) * 2) : -Math.abs(Math.sin(tNow * 9 + b.p)) * 1.5
    const fy = OY + GY + 2 + b.y + (w ? step : (m ? m.oh * CK * k / 2 : 0))
    const fx = x + (gi && b.stun > 0 ? Math.sin(tNow * 60) * 2 : 0)
    cx.globalAlpha = b.fade; sprite(b.k + 'Ash', 0, fx, fy, b.face < 0, k)
    const h = gi ? (b.stun > 0 ? 1 : b.burn / GIANT.crack) : b.burn / BEAST.burn
    if (h > 0) {
      cx.globalAlpha = b.fade * Math.min(1, h * 1.2) * (0.65 + 0.35 * Math.sin(tNow * 37 + b.p * 5)); sprite(b.k + 'Hot', 0, fx, fy, b.face < 0, k)
      cx.globalAlpha = 1; glow(x, OY + GY + b.y - (gi ? 34 : w ? 14 : 0), (gi ? 22 : 10) + 12 * h, 0.6 * h)
    }
    cx.globalAlpha = 1
    if (gi && b.fade > 0.5) for (let i = 0, N = giantHp(); i < N; i++) { // cracks left: small embers over its head, one goes out per crack
      const ex = x + (i - (N - 1) / 2) * 8, ey = OY + GY + b.y - (m ? m.oh * CK * k : 120) - 10
      if (i < b.hp) { glow(ex, ey, 6, 0.9); cx.fillStyle = '#ffb060'; cx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 3) }
      else { cx.fillStyle = 'rgba(90,86,84,0.8)'; cx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 3) }
    }
    if (b.first && !lamp.on && PIP_ON) { // the first beast: the same small lantern as the other first-time things
      const bob = Math.round(Math.sin(tNow * 4) * 2)
      cx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(tNow * 3)); cx.drawImage(PIP_ON, Math.round(x - 7), Math.round(OY + GY + b.y - 70 + bob), 14, 22); cx.globalAlpha = 1
    }
  }
  for (const p of spirits) { if (p.t < 0) continue // the villager the beast was: warm, rising a little, fading
    const a = Math.sin(Math.PI * Math.min(1, p.t / SPIRIT_T)), fy = OY + GY + 2 + p.y - p.t * 6
    cx.globalAlpha = a; sprite(p.k, 0, p.x - cam, fy, p.face < 0, p.s); cx.globalAlpha = 1
    glow(p.x - cam, fy - 14, 16, 0.35 * a)
  }
  for (const p of puffs) { // fell back to ash: grey flakes with a few last sparks, drifting up
    if (p.t < 0) continue
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = 4 + p.t * (14 + (i % 5) * 4)
      cx.fillStyle = i % 4 ? `rgba(200,196,190,${1 - p.t})` : `rgba(255,160,70,${1 - p.t})`
      cx.fillRect(Math.round(p.x - cam + Math.cos(a) * r), Math.round(OY + GY + p.y + Math.sin(a) * r * 0.7 - p.t * 18), 1, 1)
    }
  }
}
function slab(x, top, w, h, solid, im) {
  // earth cut from the ground picture (same pixels as the path), so ledges and mounds match the art
  const g = im || IMG.ground; if (!g) return
  const sx = ((Math.round(x) % 300) + 300) % 300 + 20
  cx.drawImage(g, sx, GY - 1, w, h, Math.round(x - cam), Math.round(OY + GY - top - (solid ? 0 : 1)), w, h)
}
function wslab(x, top, w, h, solid, im) { for (let i = 0; i < w; i += 48) slab(x + i, top, Math.min(48, w - i), h, solid, im) }
let PIP_ON = null
function drawPath(Z, play) {
  const top = OY + GY - 1
  for (const [g, w] of Z.gaps) { // a hole in the path: black, with the cut earth lips
    const x = Math.round(g - cam); if (x > VW || x + w < 0) continue
    cx.fillStyle = '#040404'; cx.fillRect(x, top, w, OY + SCENE_H - 2 - top)
    const gr = cx.createLinearGradient(0, top, 0, top + 40); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    cx.fillStyle = gr; cx.fillRect(x + 2, top, w - 4, 40)
    cx.fillStyle = '#2a2a2a'; cx.fillRect(x - 1, top, 2, 40); cx.fillRect(x + w - 1, top, 2, 40)
  }
  for (const e of Z.embers) slab(e - 7, 3, 14, 4, 1, IMG.groundHot)
  for (const [x, h, w] of Z.glow) { const a = play ? reach(x, -h, w) : 0; if (a <= 0) continue; cx.globalAlpha = a; wslab(x, h, w, 7, 0, IMG.groundLit); cx.globalAlpha = 1 }
  for (const d of Z.doors) {
    const o = play ? reach(d - DOOR_W / 2, -20, DOOR_W) : 0, x = Math.round(d - cam), y = Math.round(OY + GY + 3 - 86)
    if (x < -40 || x > VW + 40) continue
    cx.globalAlpha = 1 - 0.72 * o
    cx.drawImage(IMG.shade, x - 34, y); cx.save(); cx.translate(x + 34, y); cx.scale(-1, 1); cx.drawImage(IMG.shade, 0, 0); cx.restore()
    cx.globalAlpha = 1
  }
  if (!play) return
  if (zone === 0) for (const [id, x, h, b] of Z.frags) if (b && !got.has(id)) slab(x - 7, h + 3, 14, 3, 1) // the ash heap over a buried piece: first forest only, after that the pool shows where
  if (zone === 0 && PIP_ON && !lamp.on) { // first time of each: a small lantern over it, nothing more
    const f = Z.frags.find((q) => q[3] && !got.has(q[0]))
    const tips = [[Z.gaps[0][0] + Z.gaps[0][1] / 2, 0, hero.x < Z.gaps[0][0] + Z.gaps[0][1]], [f && f[1], f ? f[2] : 0, !!f && f[1] < 1300], [Z.doors[0], 0, hero.x < Z.doors[0]]]
    for (const [x, h, show] of tips) if (show && Math.abs(hero.x - x) < 120) {
      const bob = Math.round(Math.sin(tNow * 4) * 2)
      cx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(tNow * 3)); cx.drawImage(PIP_ON, Math.round(x - cam - 7), Math.round(OY + GY - h - 44 + bob), 14, 22); cx.globalAlpha = 1
      if (!lamp.hint) { lamp.hint = 1; const ht = $('hint'); ht.textContent = PHONE ? T().hintShinePhone : T().hintShinePc; ht.classList.remove('hide'); setTimeout(() => ht.classList.add('hide'), 5000) }
    }
  }
}
function drawShine() {
  if (state !== 'play' && state !== 'fade') return
  const pulse = 0.85 + Math.sin(tNow * 3.1) * 0.08
  for (const e of ZONES[zone].embers) {
    const x = e - cam; if (x < -20 || x > VW + 20) continue
    glow(x, OY + GY - 3, 16 * pulse, 0.6)
    cx.fillStyle = '#ffb35c'; for (let i = 0; i < 3; i++) { const p = (tNow * 0.7 + i / 3 + e) % 1; cx.fillRect(Math.round(x - 4 + i * 4 + Math.sin(tNow * 3 + i) * 2), Math.round(OY + GY - 4 - p * 16), 1, 1) }
  }
  if (lamp.s > 0.02) { // the warm circle: grey world turns orange inside it
    const L = lampAt(), lx = L.x - cam, ly = OY + GY + L.y, R = (R_SMALL + (R_SHINE - R_SMALL) * lamp.s) * 1.15
    const g = cx.createRadialGradient(lx, ly, 0, lx, ly, R)
    g.addColorStop(0, `rgba(255,175,90,${0.9 * lamp.s})`); g.addColorStop(0.75, `rgba(255,135,50,${0.55 * lamp.s})`); g.addColorStop(1, 'rgba(255,120,40,0)')
    cx.globalCompositeOperation = 'soft-light'; cx.fillStyle = g; cx.fillRect(lx - R, ly - R, R * 2, R * 2); cx.globalCompositeOperation = 'source-over'
    glow(lx, ly, R * 0.85, 0.3 * lamp.s)
  }
  if (lamp.flash > 0) { cx.fillStyle = `rgba(0,0,0,${Math.min(1, lamp.flash * 2)})`; cx.fillRect(0, 0, VW + 1, VH + 1) }
  if (lamp.hit > 0) { cx.fillStyle = `rgba(236,226,212,${Math.min(0.9, lamp.hit * 1.8)})`; cx.fillRect(0, 0, VW + 1, VH + 1) }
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
  drawPath(Z, state !== 'title')
  const lit = state !== 'title' && save.lit[zone]
  const ly = OY + GY + 2
  sprite(lit || state === 'title' ? 'lantern_on' : 'lantern_off', 0, Z.lantern - cam, ly, 0)
  if (Z.armor) sprite('armor', 0, Z.armor - cam, ly + 1, 0)
  if (Z.npc) sprite(Z.npc[0], 0, Z.npc[1] - cam, ly, 0)
  if (state !== 'title') drawBeasts()
  // fragments
  if (state !== 'title') for (const [id, x, h, b] of Z.frags) if (!got.has(id)) {
    const ra = b ? reach(x, -h - 6) : 1; if (ra <= 0) continue
    cx.globalAlpha = ra
    const bob = Math.sin(tNow * 2.4 + x) * 1.5, ix = A.icons.indexOf(FRAG[id][1])
    const fy = OY + GY - h - 12 + bob
    if (ix >= 0) cx.drawImage(IMG.icons, ix * A.iconSize, 0, A.iconSize, A.iconSize, Math.round(x - cam - 6), Math.round(fy - 6), 12, 12)
    else { const im = IMG[FRAG[id][1]]; if (im) { const k = 12 / Math.max(im.width, im.height); cx.drawImage(im, Math.round(x - cam - im.width * k / 2), Math.round(fy - 6), im.width * k, im.height * k) } }
    cx.globalAlpha = 1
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
  drawShine()
  if (state !== 'title' && !ended) glow(hero.x - cam + hero.face * 7 * CK, OY + GY + hero.y - 13 * CK, 34, 0.36 * pulse)
  if (state !== 'title') for (const [id, x, h, b] of Z.frags) if (!got.has(id)) { const ra = b ? reach(x, -h - 6) : 1; if (ra > 0) glow(x - cam, OY + GY - h - 12, 16, 0.5 * pulse * ra) }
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
  if (state !== 'title') drawMirror(Z)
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

// ---------- the ash pool: the forest mirrored under the path (12-12 user "추천1") ----------
// Phone portrait: the empty lower half is the pool. Wide screens: a thin pool in the dark earth under the path.
// The mirror is the other side of the story: under the shine it shows what really stood there (no text, the pieces explain it).
// MIRROR[zone] = [[sprite, x (world px), scale, flipX], ...] drawn upside down in the pool, only where the light reaches.
const MIRROR = [
  [['moru_sit', 1500, 0.5, 0], ['moru_sit', 1530, 0.45, 0], ['moru_sit', 1560, 0.5, 0], ['armor', 1610, 0.55, 1]], // the bridge: children crossing, a man behind them
  [['lantern_on', 820, 0.35, 0], ['lantern_on', 900, 0.35, 0], ['lantern_on', 980, 0.35, 0], ['lantern_on', 1060, 0.35, 0]], // the feast: every lantern lit
  [['armor', 1290, 0.55, 0]], // the arch: a man in armour, sword not drawn
  [['armor', 1420, 0.5, 0], ['armor', 1450, 0.5, 0], ['armor', 1480, 0.5, 0]], // the flag: human soldiers under it
  [['wolf', 1400, 0.42, 0], ['lantern_on', 1440, 0.35, 0]], // the house: whole, someone at home
  [['armor', 120, 0.55, 0], ['moru_sit', 160, 0.5, 1], ['moru_sit', 190, 0.45, 1]], // the far side: handing the children over
  [['armor', 2250, 0.6, 0], ['moru_sit', 2210, 0.5, 0]], // the silent armour: the man who handed a child over
]
let mirrorT = 0
function stepMirror(dt) { // the first good look at the pool's truth: the record above and what the pool shows, then kept in the codex
  const seen = save.mirror || (save.mirror = [])
  if (box || seen.includes(zone) || !lamp.on || lamp.s < 0.8 || !MIRROR[zone]) { mirrorT = 0; return }
  const L = lampAt(), R = R_SMALL + (R_SHINE - R_SMALL) * lamp.s
  if (!MIRROR[zone].some(([, x]) => R - Math.abs(x - L.x) > 10)) { mirrorT = 0; return }
  if ((mirrorT += dt) < 0.6) return
  seen.push(zone); store(); sfx('pick'); mirrorT = 0
  const X = T(), M = X.mirror, ln = M.lines[zone]
  openBox([{ who: M.rec, icon: 'ic_scroll', text: ln[0] }, { who: M.pool, icon: MIRROR[zone][0][0], text: ln[1] }]); box.mirror = zone
}
function drawMirror(Z) {
  const bm = box && box.mirror === zone, ls = bm ? 1 : lamp.s // reading what the pool showed: the truth stays in the pool
  const deep = VH - (OY + SCENE_H - 2) >= 40
  const top = deep ? OY + SCENE_H + 4 : OY + GY + 26, H2 = (deep ? VH : OY + SCENE_H - 2) - top
  if (H2 < 12) return
  // q: a thin pool (wide screens) squeezes the whole forest height into it, so high slabs and pieces still show
  const q = Math.min(1, H2 / (GY - 16))
  const d = S * DPR, sBot = Math.round((OY + GY + 4) * d), dTop = Math.round(top * d), maxS = sBot - Math.round((OY + 20) * d), n = Math.round(H2 * d)
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = deep ? 0.55 : 0.32
  for (let r = 0; r < n; r += 2) { const sr = Math.round(r / q); if (sr > maxS) break
    const wob = Math.round(Math.sin(tNow * 2 + r * 0.05) * 1.5 * DPR); cx.drawImage(cv, 0, sBot - sr - 2, cv.width, Math.max(2, Math.round(2 / q)), wob, dTop + r, cv.width, 2) }
  cx.restore()
  cx.fillStyle = 'rgba(12,12,18,0.42)'; cx.fillRect(0, top, VW + 1, H2)
  cx.fillStyle = 'rgba(200,200,210,0.22)'; for (let i = 0; i < 6; i++) cx.fillRect(Math.round((i * 37 + tNow * 4) % (VW + 20) - 10), Math.round(top + (i * 13) % Math.max(6, H2 - 4)), 10, 1)
  // only in the pool (12-12 user "1,+2"): the hidden light slabs as a lit path, and the buried pieces glowing where they lie
  if (state === 'play') {
    const pulse = 0.55 + 0.25 * Math.sin(tNow * 2.6)
    cx.save(); cx.beginPath(); cx.rect(0, top, VW + 1, H2); cx.clip()
    cx.translate(0, top + (OY + GY + 4) * q); cx.scale(1, -q)
    cx.globalAlpha = pulse; for (const [x, h, w] of Z.glow) wslab(x, h, w, 7, 0, IMG.groundHot)
    cx.globalAlpha = 1
    for (const [id, x, h, b] of Z.frags) if (b && !got.has(id)) { const ix = A.icons.indexOf(FRAG[id][1]), fy = OY + GY - h - 12
      if (ix >= 0) cx.drawImage(IMG.icons, ix * A.iconSize, 0, A.iconSize, A.iconSize, Math.round(x - cam - 8), Math.round(fy - 8), 16, 16) }
    cx.restore()
    for (const [id, x, h, b] of Z.frags) if (b && !got.has(id)) glow(x - cam, top + (h + 16) * q, 22, 0.9 * pulse)
  }
  // where a truth sleeps, a small ember glints on the pool: something there wants the light (no text)
  for (const [, x] of MIRROR[zone] || []) { const sx = x - cam; if (sx < -10 || sx > VW + 10) continue
    const tw = 0.6 + 0.4 * Math.sin(tNow * 2.3 + x * 0.7)
    glow(sx, top + 4, 16, 0.75 * tw * (1 - ls)); cx.fillStyle = `rgba(255,180,100,${0.9 * tw * (1 - ls)})`; cx.fillRect(Math.round(sx) - 2, Math.round(top + 3), 4, 1); cx.fillRect(Math.round(sx), Math.round(top + 2), 1, 3) }
  if (!lamp.on && !bm) return
  const L = lampAt(), R = R_SMALL + (R_SHINE - R_SMALL) * lamp.s
  cx.save(); cx.beginPath(); cx.rect(0, top, VW + 1, H2); cx.clip()
  cx.translate(0, 2 * top); cx.scale(1, -1)
  for (const [n, x, k, f] of MIRROR[zone] || []) {
    const a = bm ? 1 : Math.max(0, Math.min(1, (R - Math.abs(x - L.x)) / 14)); if (!a) continue
    cx.globalAlpha = 0.85 * a * ls; sprite(n, 0, x - cam, top, f, k * (deep ? 1.5 : Math.min(1, H2 / 60)))
  }
  cx.restore(); cx.globalAlpha = 1
  for (const [, x] of MIRROR[zone] || []) { const a = bm ? 1 : Math.max(0, Math.min(1, (R - Math.abs(x - L.x)) / 14)); if (a) glow(x - cam, top + 14, 18, 0.25 * a * ls) }
}

// ---------- loop ----------
let t0 = performance.now()
let oilShown = -1
function hudLamp() {
  bS.classList.toggle('hide', !PHONE || state !== 'play' || !!box || paused)
  const q = Math.round(lamp.oil / OIL * 100); if (q === oilShown) return
  oilShown = q; $('oil').firstChild.style.width = q + '%'; $('oil').classList.toggle('low', q < 30)
}
function loop(t) {
  const dt = Math.min(0.05, (t - t0) / 1000); t0 = t
  if (!window.__sim && !adHeld) tick(dt) // a measuring bot steps the game itself (tools/bot.mjs); an open ad stops the world
  hudLamp(); draw()
  requestAnimationFrame(loop)
}
function tick(dt) {
  tNow += dt
  if (state === 'play') P.playSec += dt
  for (const p of Object.values(holds)) if (!p.tapped && !p.walk && performance.now() - p.t > 150) p.walk = 1
  if (state === 'play' && !paused && !box) {
    if (walkTo != null) { if (Math.abs(hero.x - walkTo) < 20) { const w = walkTo; walkTo = null; interact(things().find((q) => q.x === w)) } }
    stepHero(dt)
  } else if (state === 'title') cam += dt * 14
  if (light && light.t < 99) light.t += dt
  if (ending) ending.t += dt
  stepBox(dt)
  if (state !== 'title') { const Z = ZONES[zone], target = Math.max(0, Math.min(Z.len - VW, hero.x - VW * 0.4)); cam += (target - cam) * Math.min(1, dt * 5) }
}

window.__playType = 'keys'
window.__play = () => (state === 'play' && !paused && !box ? [Math.round(hero.x), Math.round(hero.y)] : null) // changes only by the player's hand

async function portalSave() {
  await P.init(); const t = await P.saveGet(SAVE_KEY); let raw = null; try { raw = t && JSON.parse(t) } catch (e) { raw = null }
  if (raw && (raw.savedAt || 0) > (save.savedAt || 0)) { const lang = save.lang; Object.assign(save, raw); if (/lang=/.test(location.search)) save.lang = lang; got = new Set(save.got); try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) } catch (e) {} }
  liveAudio()
}
fetch('img/art.json?v=3').then((r) => r.json()).then((j) => {
  A = j; GY = j.gy
  return Promise.all([...j.load.map(loadImg), document.fonts.load('16px G11'), portalSave()])
}).then(() => { for (const n of CHARS) rim(n); makeTints(); PIP_ON = pip(1); drawIcon($('bShine').querySelector('canvas'), 'lantern'); layout(); toTitle(); P.message('game_ready'); requestAnimationFrame(loop) })
