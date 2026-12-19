// 자정 하숙집: the game itself. First person: no body, only a hand with a flashlight.
// Flow: title -> story -> walk (move, look, aim at a thing) -> hold = listen / tap = search -> nothing | item | note | death -> card -> walk again at the area entrance ... -> end
import { THREE, kit, M, R, setGore, makeFace, makeFigure, makeHand, makeTorch, surfaceTex, wallPiece, softTex, makeLeft } from './models.js'
import { makeOutro } from './outro.js'
import { ROOMS } from './rooms.js'
import { DEATHS } from './deaths.js'
import { TEXT, LANGUAGES } from './text.js'
import { audio } from './sound.js'
import { STORY } from './story.js'
import { makePost } from './post.js'
import { AREAS, buildHouse } from './house.js'
import { makeGrandma, GDEATH, GRAN } from './grandma.js'
import { makePortal } from './portal.js'
import { makeCat, CAT_ICON } from './cat.js'

const $ = (id) => document.getElementById(id)
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }, lerp = (a, b, k) => a + (b - a) * k
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const EYE = 1.55, DIM = 0.12, BEAM = 46, SPEED = 1.9, REACH = 2.1, JR = 46

// ---- save: death book + settings + what you carry, what you opened, where you are
const KEY = 'midnight_house_v2'
const blank = () => ({ savedAt: 0, floors: {}, book: {}, set: { music: 0.7, sfx: 0.9, lang: (navigator.language || 'en').toLowerCase().startsWith('ko') ? 'ko' : 'en', shake: true, gore: true }, deaths: 0, secs: 0, inv: {}, done: {}, marks: {}, area: 'r102', started: 0 })
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null'), b = blank(); if (s) return merge(s)
    const old = JSON.parse(localStorage.getItem('midnight_house_v1') || 'null'); if (old) { b.book = old.book || {}; b.set = { ...b.set, ...old.set }; return b } // the death book of the first version is kept
  } catch (e) { /* private mode */ } return blank()
}
function merge(s) { const b = blank(); return { ...b, ...s, set: { ...b.set, ...s.set }, book: s.book || {}, inv: s.inv || {}, done: s.done || {}, marks: s.marks || {}, floors: s.floors || {} } }
const save = load()
// every save goes to this device and, inside a portal, to the portal too (portal.js); on start the newer of the two wins
function store() { save.savedAt = Date.now(); const t = JSON.stringify(save); try { localStorage.setItem(KEY, t) } catch (e) { /* private mode */ } if (P) P.saveSet(KEY, t) }
const BUILD = '2026-12-20'
const P = makePortal({ build: BUILD, hold: (v) => adHold(v), audio: () => liveAudio(), portalPause: () => { if ((S.mode === 'walk' || S.mode === 'search' || S.mode === 'hide') && !S.paused) openPanel() } })
const urlLang = /[?&]lang=(\w+)/.exec(location.search); if (urlLang && TEXT[urlLang[1]]) save.set.lang = urlLang[1]
const T = (k, v) => { let s = (TEXT[save.set.lang] || TEXT.en)[k] ?? TEXT.en[k] ?? k; if (v) for (const n in v) s = s.replace('{' + n + '}', v[n]); return s }

// ---- state
const S = { mode: 'title', room: 0, area: 'corr', t: 0, pos: new THREE.Vector3(-3.4, EYE, -1.6), yaw: PI, pitch: 0, roll: 0, bob: 0, dist: 0, lean: 0, shake: 0, flash: 0, wob: 0, blackA: 1, blackT: 0, blackV: 1.5,
  listen: false, hold: null, aim: null, torch: true, touch: false, paused: false, ad: false, stuck: 0, glow: null, op: null, dz: null, flick: 0, timers: [], sc: { t: 0, next: 8, step: 1 } }
const K = {}, J = { x: 0, y: 0 }, TP = { move: null, look: null }, MS = { drag: false }

// ---- scene
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
const post = makePost(renderer)
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010101); scene.fog = new THREE.Fog(0x010101, 2.5, 16)
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60); camera.rotation.order = 'YXZ'; scene.add(camera)
const amb = new THREE.AmbientLight(0x8a8468, DIM); scene.add(amb)
const spot = new THREE.SpotLight(0xf0e2b8, BEAM, 15, 0.46, 0.6, 1.4); camera.add(spot, spot.target)
const hand = makeHand(), handBase = new THREE.Vector3(); camera.add(hand)
const left = makeLeft(), LH = { kind: null, t: 0 }; camera.add(left)
const outro = makeOutro(); scene.add(outro.g)
const face = makeFace(); face.visible = false; face.position.set(0, -0.05, -0.62); camera.add(face)
const figure = makeFigure(); figure.visible = false; scene.add(figure)
const house = buildHouse(); scene.add(house.group)
const doors = house.things.filter((o) => o.kind === 'door'), signed = house.things.filter((o) => o.signG)
// key spots: every key has two or three things in its area that can hold it (spot in house.js). The seed kept in the save picks one per key, the rest are empty.
// No seed (a save from before this, or __mh.seed(0)) = the first layout: desk, key hooks, mirror cabinet, laundry basket, lacquer chest, trunk, toolbox.
const SPOTS = {}; for (const o of house.things) if (o.spot) { o.home = o.kind === 'item'; (SPOTS[o.spot] = SPOTS[o.spot] || []).push(o) }
let seedFix = null
const newSeed = () => seedFix ?? 1 + Math.floor(Math.random() * 0x7ffffffe)
function layout() {
  let s = save.seed >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const at = {}; for (const k in SPOTS) { const a = SPOTS[k], r = rnd(), pick = save.seed ? a[Math.floor(r * a.length)] : a.find((o) => o.home); for (const o of a) { o.kind = o === pick ? 'item' : 'empty'; o.item = o === pick ? k : undefined } at[k] = pick.id }
  return at
}
const gran = makeGrandma(house, AREAS, audio, SPEED, { say, caught, heard }); scene.add(gran.g, gran.lamp); camera.add(gran.face); house.light.mark(gran.g); house.light.mark(hand, -2); house.light.mark(left, -2)
const GP = { x: 0, z: 0, yaw: 0, torch: true, hidden: false }
const cat = makeCat(audio); scene.add(cat.g)
const catCtx = { x: 0, z: 0, yaw: 0, show: false, hear: GRAN.hear, gran, floorY: (x, z) => house.floorY(x, z), collide: (x, z) => house.collide(x, z), areaAt: (x, z) => house.areaAt(x, z) }
// the hint: the next thing that moves the run on, glowing for 30 s (through walls, so it can be found from the next room)
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffd27a, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); glow.renderOrder = 9; glow.visible = false; scene.add(glow)
const glowLight = new THREE.PointLight(0xffc870, 0, 3.5, 1.4); scene.add(glowLight)
const HINT = ['item:roomKey', 'd102', 'item:keyring', 'dBath', 'dKit', 'item:fuse', 'fusebox', 'item:stairKey', 'item:code1', 'stairLock', 'item:grannyKey', 'dGran', 'item:hook', 'item:atticKey', 'item:code2', 'ladder', 'item:boilerKey', 'cellar', 'item:gateKey', 'item:lockKey', 'item:code3', 'gate']
// the exit of a floor takes three pieces: the chain's own (fuse, hook, bar key), a key and a number from a scrap of paper (12-11 사용자 "플레이타임이 너무 적은데")
const EXITS = { stairLock: ['fuse', 'stairKey', 'code1'], ladder: ['hook', 'atticKey', 'code2'], gate: ['gateKey', 'lockKey', 'code3'] }
const needOf = (o) => [].concat(o.need || o.keys || o.key || [])
const CODES = { code1: 'stairLock', code2: 'ladder', code3: 'gate' }
// the number for each lock comes from the seed of the run, three digits
const codeOf = (k) => { let x = ((save.seed || 7) + Object.keys(CODES).indexOf(k) * 7919) >>> 0; x = Math.imul(x ^ (x >>> 13), 0x5bd1e995) >>> 0; return String(100 + (x % 900)).split('').join(' ') }
// what to do now, for the corner of the screen: the first step of HINT not done yet. Only the area is told, never the thing (12-11 사용자 "뭔 탈출조건 근데 뭐야")
function goal() {
  for (const h of HINT) {
    if (h.startsWith('item:')) { const k = h.slice(5); if (save.inv[k] || usedUp(k)) continue; const o = house.things.find((t) => t.kind === 'item' && t.item === k); return { find: k, area: o ? o.area : null } }
    const o = house.byId[h]; if (o && (o.kind === 'gate' || !save.done[o.id])) return { open: o }
  }
  return null
}
// the key chain, seven slots: the key (or fuse, hook, bar key) and the thing it opens
const CHAIN = [['roomKey', 'd102'], ['keyring', 'dBath'], ['fuse', 'fusebox'], ['grannyKey', 'dGran'], ['hook', 'ladder'], ['boilerKey', 'cellar'], ['gateKey', 'gate']]
const usedUp = (k) => { const c = CHAIN.find((x) => x[0] === k); if (c) return !!save.done[c[1]]; for (const e in EXITS) if (EXITS[e].includes(k)) return !!save.done[e]; return false }
const IC = { num: '<path d="M9.5 3 7.5 21M16.5 3l-2 18M4 8.5h17M3 15.5h17"/>', scrap: '<path d="M5 3h10l4 4v5l-2 2 2 2v5H5l2-3-2-3 2-3-2-3z"/><path d="M8 8h6M8 11h5"/>', key: '<circle cx="7" cy="12" r="3.6"/><path d="M10.6 12H21M17 12v3.5M20 12v3"/>', keyring: '<circle cx="12" cy="6.5" r="3.8"/><path d="M9.5 9.5 6 20M6 20l2.4.8M14.5 9.5 18 20M18 20l-2.4.8"/>', fuse: '<rect x="5" y="8.5" width="14" height="7" rx="1.5"/><path d="M2 12h3M19 12h3M9 8.5v7M15 8.5v7"/>', hook: '<circle cx="12" cy="3.6" r="1.6"/><path d="M12 5.2V15a4 4 0 1 1-4-4"/>', bar: '<path d="M5 3v18M19 3v18M2.5 10.5h19M2.5 14h19"/>' }
const CHAIN_IC = { roomKey: 'key', keyring: 'keyring', fuse: 'fuse', grannyKey: 'key', hook: 'hook', boilerKey: 'key', gateKey: 'bar', stairKey: 'key', atticKey: 'key', lockKey: 'key', code1: 'num', code2: 'num', code3: 'num' }
const secrets = () => house.things.filter((o) => o.kind === 'secret'), secretsGot = () => secrets().filter((o) => save.done[o.id]).length
const svgIc = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'
function goalUi() {
  const ch = $('chain'); if (!ch.firstElementChild) ch.innerHTML = CHAIN.map(([k]) => '<i data-k="' + k + '">' + svgIc(CHAIN_IC[k]) + '</i>').join('')
  const g = goal(), now = g && g.find
  for (const i of ch.children) { const k = i.dataset.k, used = usedUp(k), got = !!save.inv[k] && !used, opens = g && g.open && CHAIN.some((c) => c[1] === g.open.id && c[0] === k); i.className = used ? 'used' : opens ? 'got now' : got ? 'got' : k === now ? 'now' : ''; i.title = T('i_' + k) }
  ch.setAttribute('aria-label', T('i_chain'))
  // the three pieces of the exit the goal is about, after the chain: got = bright, used = dim, the one to find now = gold
  const ex = g && (g.open && (EXITS[g.open.id] ? g.open.id : g.open.id === 'fusebox' ? 'stairLock' : null) || Object.keys(EXITS).find((e) => EXITS[e].includes(g.find))), pc = $('pieces')
  pc.classList.toggle('hide', !ex); if (ex) { const ks = EXITS[ex]; if (pc.dataset.e !== ex) { pc.dataset.e = ex; pc.innerHTML = ks.map((k) => '<i data-k="' + k + '">' + svgIc(CHAIN_IC[k]) + '</i>').join('') } for (const i of pc.children) { const k = i.dataset.k, got = save.inv[k] || (k === 'fuse' && save.done.fusebox); i.className = save.done[ex] ? 'used' : got ? 'got' : k === now ? 'now' : ''; i.title = T('i_' + k) } }
  const n = secretsGot(), sc = $('scraps'); sc.classList.toggle('hide', !n); if (n) { if (!sc.firstElementChild) sc.innerHTML = svgIc('scrap') + '<b></b>'; sc.lastElementChild.textContent = n + '/' + secrets().length }
  $('goalLine').textContent = !g ? '' : g.find ? T('goalFind', { item: T('i_' + g.find) }) + (g.area ? ' · ' + T('goalAt', { area: T('a_' + g.area) }) : '') : g.open.kind === 'gate' ? T('goalOut') : T('goalOpen', { thing: T(g.open.n) }) + ' · ' + T('a_' + (g.open.area || house.areaAt(g.open.x, g.open.z - 0.3) || house.areaAt(g.open.x, g.open.z + 0.3)))
}
function nextThing() {
  for (const h of HINT) {
    if (h.startsWith('item:')) { const k = h.slice(5), o = house.things.find((t) => t.kind === 'item' && t.item === k); if (o && !save.inv[k] && !save.done[o.id]) return o }
    else { const o = house.byId[h]; if (o && (o.kind === 'gate' || !save.done[o.id])) return o }
  }
  return null
}
function glowOn(o, sec = 30) {
  const m = house.hits.find((h) => h.userData.o === o), box = new THREE.Box3(); if (m) box.setFromObject(m); const c = m ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3(o.x, house.floorY(o.x, o.z) + 1, o.z)
  glow.position.copy(c); glowLight.position.copy(c); S.glow = { o, left: sec }; glow.visible = true
}
function glowOff() { const was = !!S.glow; S.glow = null; glow.visible = false; glowLight.intensity = 0; if (was) ui() }
function glowTick(dt) { const g = S.glow; if (!g) return; g.left -= dt; if (g.left <= 0 || save.done[g.o.id] || (g.o.item && save.inv[g.o.item])) { glowOff(); return } const p = 0.55 + 0.45 * Math.sin(S.t * 5); glow.material.opacity = 0.75 * p; glow.scale.setScalar(0.9 + p * 0.5); glowLight.intensity = 2.5 * p }
const hideLight = new THREE.PointLight(0x8a94a0, 0, 5.5, 1.3); camera.add(hideLight) // eyes used to the dark: only while hidden
// outdoors (the yard): moonlight instead of the bulb, bluish fog, rain that falls around the camera, rain sound
const MOON = 5, moon = new THREE.DirectionalLight(0x9ab4dc, 0); moon.position.set(-6, 6, -5); const moonFill = new THREE.DirectionalLight(0x6f86ac, 0); moonFill.position.set(5, 4, 3); scene.add(moon, moonFill)
const rain = (() => {
  const n = 280, H = 6, p = new Float32Array(n * 12)
  for (let i = 0; i < n; i++) { const x = R(-7, 7), y = R(0, H), z = R(-7, 7); p.set([x, y, z, x + 0.04, y - 0.4, z, x, y + H, z, x + 0.04, y + H - 0.4, z], i * 12) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8a9aae, transparent: true, opacity: 0.3 })); m.visible = false; m.frustumCulled = false; scene.add(m); return m
})()
let rainGain = null
function rainSound(on) {
  const c = audio.ctx; if (!c || (!on && !rainGain)) return
  if (!rainGain) {
    try {
      const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
      const src = c.createBufferSource(), hp = c.createBiquadFilter(); src.buffer = buf; src.loop = true; hp.type = 'highpass'; hp.frequency.value = 1700
      rainGain = c.createGain(); rainGain.gain.value = 0; src.connect(hp); hp.connect(rainGain); rainGain.connect(audio.sfxGain || audio.master || c.destination); src.start()
    } catch (e) { rainGain = null; return }
  }
  rainGain.gain.setTargetAtTime(on ? 0.06 : 0, c.currentTime, 0.5)
}
// a death plays in its own frame: origin at the thing that killed you, +z toward you. The camera rides in it for the first half second.
const rig = new THREE.Group(); scene.add(rig)
// the place the camera wakes up in after a death: floor and wall of that death's room, far below the house
const stage = new THREE.Group(); stage.position.y = -40; stage.visible = false; scene.add(stage)
const stageLight = new THREE.PointLight(0xd8a070, 2.0, 10, 1.5); stageLight.position.set(0.3, 2.4, 1.3); stage.add(stageLight)
const torch = makeTorch(), torchSpot = new THREE.SpotLight(0xf0e2b8, 40, 9, 0.62, 0.6, 1.3); torchSpot.target.position.set(-0.4, 0.5, -1); stage.add(torch, torchSpot, torchSpot.target)
const stageMats = {}
const stageMat = (i) => stageMats[i] || (stageMats[i] = { w: new THREE.MeshLambertMaterial({ map: surfaceTex(...ROOMS[i].wall) }), f: new THREE.MeshLambertMaterial({ map: surfaceTex(ROOMS[i].floor[0], ROOMS[i].floor[1], ROOMS[i].floor[2], 4, 4) }) })
const disposeGroup = (g) => g.traverse((o) => { if (o.geometry) o.geometry.dispose() })
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()

function resize() {
  const w = window.innerWidth, h = window.innerHeight; post.resize(w, h); camera.aspect = w / h
  camera.fov = clamp(2 * Math.atan(Math.tan(0.52) / camera.aspect) * 180 / PI, 60, 96); camera.updateProjectionMatrix()
  const hh = 0.55 * Math.tan(camera.fov * PI / 360), hw = hh * camera.aspect
  handBase.set(hw * 0.5, -hh * 0.68, -0.55); hand.position.copy(handBase); spot.position.set(handBase.x, handBase.y + 0.03, -0.82); spot.target.position.set(0, 0, -6)
  lensCv.width = post.w; lensCv.height = post.h
}

// ---- lens: what ends up on the glass during and after a death
const lensCv = $('lens'), lx = lensCv.getContext('2d'), lens = { kind: null, t: 0, s: [] }
function lensStart(kind) { lens.kind = kind; lens.t = 0; lens.s = Array.from({ length: 28 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]) }
function lensDraw(dt) {
  const w = lensCv.width, h = lensCv.height, x = lx; x.clearRect(0, 0, w, h); if (!lens.kind) return
  lens.t += dt; const t = lens.t, s = lens.s, u = Math.min(w, h), k = lens.kind
  if (k === 'blood' || k === 'water') {
    const col = k === 'water' ? '60,110,120' : save.set.gore ? '60,3,4' : '10,10,16'
    const g = x.createRadialGradient(w / 2, h / 2, u * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${Math.min(0.6, 0.2 + t * 0.1)})`); x.fillStyle = g; x.fillRect(0, 0, w, h)
    x.fillStyle = `rgba(${col},.4)`; for (let i = 14; i < 19; i++) { const [a, b, c] = s[i]; x.beginPath(); x.ellipse((a < 0.5 ? a * 0.5 : 0.5 + a * 0.5) * w, b * h, u * (0.04 + c * 0.08), u * (0.03 + c * 0.07), a * 3, 0, 7); x.fill() }
    x.fillStyle = `rgba(${col},.82)`
    for (let i = 0; i < 8; i++) { const [a, b, c, d] = s[i], st = b * 1.6; if (t < st) continue; const r = u * (0.008 + c * 0.016), py = d * h * 0.35, len = Math.min(h * 0.7, (t - st) * h * (0.03 + c * 0.1)); x.globalAlpha = 0.45 + d * 0.3; x.fillRect(a * w - r * 0.3, py, r * 0.6, len); x.beginPath(); x.ellipse(a * w, py, r * 0.9, r * 0.7, 0, 0, 7); x.ellipse(a * w, py + len, r * 0.62, r * 0.9, 0, 0, 7); x.fill(); x.globalAlpha = 1 }
  } else if (k === 'ice') {
    const g = x.createRadialGradient(w / 2, h / 2, u * 0.15, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, 'rgba(200,235,255,0)'); g.addColorStop(1, `rgba(200,235,255,${Math.min(0.85, 0.25 + t * 0.2)})`); x.fillStyle = g; x.fillRect(0, 0, w, h)
    x.strokeStyle = 'rgba(235,248,255,.8)'; x.lineWidth = Math.max(1, u * 0.004)
    for (let i = 0; i < 28; i++) { const [a, b, c, d] = s[i], e = i % 4, px = e === 0 ? 0 : e === 1 ? w : a * w, py = e === 2 ? 0 : e === 3 ? h : b * h, an = Math.atan2(h / 2 - py, w / 2 - px) + (c - 0.5), l = u * (0.12 + d * 0.3) * Math.min(1, 0.2 + t * 0.4); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); for (const q of [0.4, 0.7]) for (const sd of [-0.8, 0.8]) { x.moveTo(px + Math.cos(an) * l * q, py + Math.sin(an) * l * q); x.lineTo(px + Math.cos(an) * l * q + Math.cos(an + sd) * l * 0.3, py + Math.sin(an) * l * q + Math.sin(an + sd) * l * 0.3) } x.stroke() }
  } else if (k === 'fire') {
    const f = 0.5 + Math.sin(t * 17) * 0.08 + Math.sin(t * 29) * 0.06, g = x.createLinearGradient(0, h, 0, h * 0.3); g.addColorStop(0, `rgba(255,110,20,${f})`); g.addColorStop(0.5, `rgba(255,60,10,${f * 0.4})`); g.addColorStop(1, 'rgba(255,60,10,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
    const v = x.createRadialGradient(w / 2, h / 2, u * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7); v.addColorStop(0, 'rgba(10,6,4,0)'); v.addColorStop(1, `rgba(10,6,4,${Math.min(0.85, 0.3 + t * 0.15)})`); x.fillStyle = v; x.fillRect(0, 0, w, h)
    x.fillStyle = 'rgba(255,190,80,.9)'; for (let i = 0; i < 20; i++) { const [a, b, c] = s[i], q = (t * (0.2 + c * 0.4) + b) % 1; x.beginPath(); x.arc(a * w + Math.sin(t * 3 + i) * u * 0.02, h * (1 - q), u * 0.006 * (1 - q) + 1, 0, 7); x.fill() }
  } else if (k === 'hair') {
    x.strokeStyle = 'rgba(4,4,7,.92)'; x.lineCap = 'round'
    for (let i = 0; i < 28; i++) { const [a, b, c] = s[i], len = h * (0.3 + b * 0.8) * Math.min(1, 0.25 + t * 0.5), sw = Math.sin(t * 1.4 + i) * u * 0.05; x.lineWidth = u * (0.004 + c * 0.012); x.beginPath(); x.moveTo(a * w, -4); x.bezierCurveTo(a * w + sw, len * 0.3, a * w - sw, len * 0.7, a * w + sw * 1.5, len); x.stroke() }
  } else if (k === 'web') {
    const cx = w * 0.32, cy = h * 0.3, al = Math.min(0.75, 0.2 + t * 0.35), far = Math.hypot(w, h); x.fillStyle = `rgba(230,230,225,${al * 0.18})`; x.fillRect(0, 0, w, h); x.strokeStyle = `rgba(240,240,235,${al})`; x.lineWidth = Math.max(1, u * 0.003)
    x.beginPath(); for (let i = 0; i < 12; i++) { const an = i * PI / 6 + s[i][0] * 0.2; x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * far, cy + Math.sin(an) * far) }
    for (let r = 1; r < 8; r++) for (let i = 0; i <= 12; i++) { const an = i * PI / 6 + s[i % 12][0] * 0.2, rr = u * 0.13 * r * (0.9 + s[(i + r) % 28][1] * 0.2); if (i) x.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); else x.moveTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr) } x.stroke()
  } else if (k === 'shadow') {
    x.fillStyle = `rgba(0,0,0,${Math.min(0.5, t * 0.1)})`; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,2,.94)'
    for (let i = 0; i < 12; i++) { const [a, b, c] = s[i], left = i % 2, py = a * h, len = w * 0.55 * Math.min(1, 0.1 + t * 0.03 + Math.max(0, t - 2.6) * 0.3) * (0.5 + b), th = u * (0.03 + c * 0.05), wob = Math.sin(t * 2 + i) * u * 0.03; x.beginPath(); x.moveTo(left ? 0 : w, py - th); x.quadraticCurveTo(left ? len * 0.5 : w - len * 0.5, py + wob - th * 0.5, left ? len : w - len, py + wob); x.quadraticCurveTo(left ? len * 0.5 : w - len * 0.5, py + wob + th * 0.5, left ? 0 : w, py + th); x.fill() }
  }
}

// ---- the house: what the save says is open, taken, marked
function syncHouse() {
  layout()
  for (const o of house.things) {
    o.done = !!save.done[o.id]
    if (o.kind === 'door') { o.open = o.done && !o.shut ? 1 : 0; o.col.off = !!o.open }
    if (o.kind === 'gate') o.open = 0
    if (o.move) { o.base = o.base || o.move.position.clone(); o.move.position.copy(o.base); if (o.done) o.move.position.x += o.by[0], o.move.position.y += o.by[1], o.move.position.z += o.by[2] }
    if (o.take) o.take.visible = !o.done && !(o.spot && o.kind !== 'item')
    if (o.mark) o.mark.visible = !!save.marks[o.id]
    if (o.down) o.down.visible = !!save.done[o.id]
  }
  for (const o of house.things) if (o.kind === 'lock' && o.col) o.col.off = !!o.done
  const f = !!save.done.fusebox, st = house.byId.stairs; house.byId.fusebox.lamp.visible = f; st.col.off = f && !!save.done.stairLock; st.signG.visible = !f; house.light.fuse = f
}
// floors (groups of areas): the first step onto a new floor in a run is a stop the game already makes (new place, new note) = room for an interstitial
const FLOOR = { r102: 'f1', corr: 'f1', entry: 'f1', kitchen: 'f1', bath: 'f1', stair: 'f1', f2corr: 'f2', laundry: 'f2', granny: 'f2', attic: 'attic', boiler: 'cellar', yard: 'yard' }
function floorStep(a) {
  const f = FLOOR[a]; if (!f || save.floors[f] || !save.started || S.mode !== 'walk') return
  save.floors[f] = 1; P.track('floor_reached', { floor: f, secs: Math.round(save.secs), deaths: save.deaths }); if (f !== 'f1') P.interstitial('floor')
}
function setArea(a, keep) { if (!a) return; S.area = a; if (!keep) { save.area = a; floorStep(a) } const A = AREAS[a]; audio.mood(Math.min(1, Object.keys(AREAS).indexOf(a) / 9))
  const out = !!A.open, sky = out ? 0x1a2430 : 0x010101; S.out = out; S.sil = false; scene.fog.color.setHex(sky); scene.background.setHex(sky); scene.fog.near = out ? 3 : 2.5; scene.fog.far = out ? 24 : 20; moon.intensity = out ? MOON : 0; moonFill.intensity = out ? 1.8 : 0; amb.intensity = out ? 1.6 : DIM; amb.color.setHex(out ? 0x6f86ac : 0x8a8468); rainSound(out); ui()
}
const later = (sec, fn) => S.timers.push({ at: S.t + sec, fn })
let toastTimer = 0
function toast(s) { const e = $('toast'); e.textContent = s; e.classList.remove('hide'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.add('hide'), 2600) }

// ---- walking: one speed, a circle against boxes
function moveTick(dt) {
  let mx = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0) + J.x, mz = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0) - J.y
  const len = Math.hypot(mx, mz); if (len < 0.08 || S.listen) { S.bob *= Math.exp(-dt * 8); return } if (len > 1) { mx /= len; mz /= len }
  const sn = Math.sin(S.yaw), cs = Math.cos(S.yaw), sp = SPEED * dt, x0 = S.pos.x, z0 = S.pos.z
  const [x, z] = house.collide(x0 + (-sn * mz + cs * mx) * sp, z0 + (-cs * mz - sn * mx) * sp); S.pos.x = x; S.pos.z = z
  const d = Math.hypot(x - x0, z - z0), was = Math.floor(S.dist / 0.72); S.dist += d; S.bob = Math.abs(Math.sin(S.dist * 4.4)) * 0.035
  if (Math.floor(S.dist / 0.72) > was) audio.play('step')
  const a = house.areaAt(x, z); if (a && a !== S.area) setArea(a)
}
// ---- the thing under the centre dot
const usable = (o) => o.kind === 'door' || o.kind === 'hide' || o.kind === 'climb' ? true : o.kind === 'lock' ? !o.done : o.kind === 'stairs' ? !save.done.fusebox : !(o.done && (o.kind === 'empty' || o.kind === 'item' || o.kind === 'fuse'))
const actLabel = (o) => o.kind === 'hide' ? 'actHide' : o.kind === 'climb' ? (o.need && !save.done[o.id] ? 'actOpen' : o.act || 'actClimb') : o.kind === 'door' && o.open ? 'actClose' : o.kind === 'note' || o.kind === 'secret' ? 'actRead' : o.kind === 'door' || !(o.msg || o.kind === 'fuse' || o.kind === 'stairs') ? 'actOpen' : 'actLook'
const trapNow = (o) => o.kind === 'trap' || (o.kind === 'stairs' && !save.done.fusebox)
function aimTick() {
  camera.updateMatrixWorld(); ray.setFromCamera(ndc.set(0, 0), camera); ray.far = REACH
  let o = null; for (const h of ray.intersectObjects(house.hits, false)) { const c = h.object.userData.o; if (c.kind === 'lock' && c.done) continue; if (c.kind === 'door' || c.area === S.area) { o = c; break } }
  if (o !== S.aim) { S.aim = o; if (S.hold) { S.hold = null; stopListen() } ui() }
}
function actDown() {
  if (S.ad) return
  if (S.mode === 'hide' && !S.paused) { if (S.hide.near) { if (!S.hide.hold) { S.hide.hold = true; audio.play('hush'); ui() } } else exitHide(); return }
  if (S.mode !== 'walk' || S.paused || S.hold || !S.aim || !usable(S.aim)) return; S.hold = { t: 0, o: S.aim }
}
function actUp() { if (S.hide) { if (S.hide.hold) { S.hide.hold = false; ui() } return } const h = S.hold; S.hold = null; if (S.listen) { stopListen(); return } if (h) search(h.o) }
function startListen(o) { S.listen = true; save.heard = 1; audio.listen(trapNow(o) ? DEATHS[o.death - 1].sign : null); audio.duck(2.5, 0.05); audio.heart(1.6); ui() }
function stopListen() { if (!S.listen) return; S.listen = false; audio.listen(null); audio.heart(0); ui() }
function torchToggle() { if (S.mode !== 'walk' && S.mode !== 'search') return; S.torch = !S.torch; spot.visible = S.torch; hand.userData.lens.visible = S.torch; audio.clue = S.torch ? 1 : 0.3; audio.play('click'); ui() }
// the left hand comes up to what you open: key = there is something to put in, knob = a handle or a lid. While you hide it lies over your mouth.
function reach(kind) { LH.kind = kind; LH.t = 0 }
function leftTick(dt) {
  const u = left.userData, hid = S.mode === 'hide' && S.hide, sh = Math.max(0.4, handBase.x / 0.28)
  if (hid) { LH.kind = null; LH.m = (LH.m || 0) + ((S.hide.hold ? 1 : S.hide.near ? 0.75 : 0.35) - (LH.m || 0)) * Math.min(1, dt * 6); left.visible = true; u.fist.visible = false; u.mouth.visible = true; const hh = 0.36 * Math.tan(camera.fov * PI / 360), bed = S.hide.o.hide === 'h', gap = bed ? 0.1 : hh * camera.aspect * (camera.aspect < 1 ? 0.42 : 0.24), k = clamp(gap / 0.1, 0.5, 1.15); u.mouth.scale.setScalar(k); left.position.set(0.02 * k, -hh * (bed ? 0.62 : 0.95) + LH.m * hh * (bed ? 0.42 : 0.52) + Math.sin(S.t * 1.5) * 0.003, -0.36); left.rotation.set(0, 0, 0.14 + (S.hide.hold ? Math.sin(S.t * 31) * 0.006 : 0)); return }
  LH.m = 0; if (!LH.kind || (S.mode !== 'walk' && S.mode !== 'search')) { left.visible = false; LH.kind = null; return }
  LH.t += dt; const t = LH.t, k = t < 0.2 ? t / 0.2 : t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25; if (t >= 1) { LH.kind = null; left.visible = false; return }
  const e = k * k * (3 - 2 * k), tw = clamp((t - 0.28) / 0.25, 0, 1); left.visible = true; u.fist.visible = true; u.mouth.visible = false; u.key.visible = LH.kind === 'key'
  left.position.set((-0.22 + e * 0.13) * sh, -0.34 + e * 0.23, -0.34 - e * 0.12); left.rotation.set(0.1, -0.1, (LH.kind === 'key' ? -1.3 : -0.5) * tw)
}
function search(o) {
  if (S.mode !== 'walk' || !o || !usable(o)) return
  save.used = 1
  if (o.kind === 'hide') { enterHide(o); return }
  if (o.kind === 'climb') { climb(o); return }
  if (o.kind === 'door' || o.kind === 'gate' || o.kind === 'lock' || o.kind === 'fuse') reach(o.kind === 'door' ? (!o.done && save.inv[o.key] ? 'key' : 'knob') : needOf(o).every((k) => save.inv[k]) && o.kind !== 'fuse' ? 'key' : 'knob'); else if (o.kind !== 'note' && o.kind !== 'secret' && S.torch) reach('knob')
  if (o.kind === 'gate') { // the key lifts the bar: the leaves swing and the night is over
    if (needOf(o).every((k) => save.inv[k])) { o.open = 1; audio.play('rattle'); audio.play('creakSlow'); S.mode = 'search'; S.op = null; S.shake = Math.max(S.shake, 0.15); later(1.7, ending) } else { audio.play('rattle'); S.shake = Math.max(S.shake, 0.12); toast(T('locked', { item: missing(o) })) }
    ui(); return
  }
  if (o.kind === 'lock') { // the stair chain: its key and its number, no light needed (you feel the dial)
    gran.noise(o.x, o.z)
    if (needOf(o).every((k) => save.inv[k])) { save.done[o.id] = 1; S.stuck = 0; for (const k of needOf(o)) delete save.inv[k]; syncHouse(); audio.play('rattle'); audio.play('creakSlow'); toast(T('unlocked')) }
    else { audio.play('rattle'); S.shake = Math.max(S.shake, 0.12); toast(T(o.lockMsg || 'locked', { item: missing(o) })) }
    store(); ui(); return
  }
  if (o.kind !== 'door' && !S.torch) { audio.play('click'); toast(T('needLight')); return } // too dark to go through a thing: the light that lets you search is the light she sees
  gran.noise(o.x, o.z)
  if (o.kind === 'door') {
    if (o.done) { o.open = o.open ? 0 : 1; o.shut = !o.open; o.col.off = !!o.open; audio.play(o.open ? 'creak' : 'slam'); if (!o.open) toast(T('shut')) }
    else if (save.inv[o.key]) { o.open = 1; o.done = true; o.col.off = true; save.done[o.id] = 1; S.stuck = 0; audio.play('creak'); toast(T('unlocked')) }
    else { o.shake = 0.5; audio.play('rattle'); S.shake = Math.max(S.shake, 0.12); toast(T('locked', { item: T('i_' + o.key) })) }
  } else if (o.kind === 'fuse') {
    if (save.inv.fuse) { save.done.fusebox = 1; S.stuck = 0; delete save.inv.fuse; syncHouse(); audio.play('flick'); S.flick = 0.7; S.wob = 0.5; toast(T('fuseIn')) } else { audio.play('click'); toast(T('needFuse')) }
  } else if (o.kind === 'note') { audio.play('page'); showNote(o.note); save.done[o.id] = 1 }
  else if (o.kind === 'secret') { audio.play('page'); save.done[o.id] = 1; showNote(-1, ST().secrets[o.secret]); P.track('scrap_found', { n: secretsGot() }) }
  else { S.mode = 'search'; S.op = { o, t: 0, wait: o.death ? R(0.9, 1.5) : 0.7 }; audio.play('creakSlow'); audio.duck(2); audio.heart(1.9) }
  store(); ui()
}
// the attic ladder: the ring pulls it down once, after that it takes you up and the hatch takes you down. The cellar door and the steps out to the yard work the same way.
function climb(o) {
  if (o.need && !save.done[o.id]) {
    reach(needOf(o).every((k) => save.inv[k]) ? 'key' : 'knob')
    if (needOf(o).every((k) => save.inv[k])) { save.done[o.id] = 1; S.stuck = 0; for (const k of needOf(o)) delete save.inv[k]; syncHouse(); audio.play('creakSlow'); gran.noise(o.x, o.z); toast(T(o.openMsg || 'ladderDown')) } else { audio.play('rattle'); toast(T(o.lockMsg || 'needHook', { item: missing(o) })) }
    store(); ui(); return
  }
  audio.play('creakSlow'); S.pos.x = o.at[0]; S.pos.z = o.at[1]; S.yaw = o.at[2]; S.pitch = 0; S.aim = S.hold = null; S.blackA = 1; S.blackT = 0; S.blackV = 1.5; setArea(o.to); store()
}
// what a lock still needs, by name: "퓨즈 · 계단 번호"
const missing = (o) => needOf(o).filter((k) => !save.inv[k]).map((k) => T('i_' + k)).join(' · ')
function found(o) {
  S.mode = 'walk'; audio.heart(0)
  if (trapNow(o)) { startDeath(DEATHS[o.death - 1], o); return }
  if (o.kind === 'item') { save.inv[o.item] = 1; save.done[o.id] = 1; S.stuck = 0; audio.play('newcard'); toast(T('got', { item: T('i_' + o.item) })); if (CODES[o.item]) showNote(-1, T('codeNote', { n: codeOf(o.item), lock: T(house.byId[CODES[o.item]].n) })) }
  else { audio.play('thump'); S.shake = Math.max(S.shake, 0.15); toast(T(o.msg || 'empty')); if (!o.again) save.done[o.id] = 1 }
  store(); syncHouse(); ui()
}

// ---- hiding: eyes at the gap, breath held while she is within two metres (over four seconds = a gasp = found)
function enterHide(o) {
  if (gran.seeing) { gran.grab(); caught(); return } // she watched you go in
  const ry = o.ry || 0, f = o.d / 2 + 0.06; S.hide = { o, air: 0, loud: 0, bt: 0.5, near: false, hold: false, yaw: ry + PI }
  S.mode = 'hide'; S.aim = S.hold = null; stopListen(); S.pos.set(o.x + Math.sin(ry) * f, o.eye || 1.4, o.z + Math.cos(ry) * f); S.yaw = ry + PI; S.pitch = 0; S.bob = 0
  spot.visible = false; hand.visible = false; hideLight.intensity = 8; audio.play('creakSlow'); gran.noise(o.x, o.z, 4)
  document.body.classList.add('hiding'); $('slit').className = o.hide; ui()
}
function exitHide(quiet) {
  const h = S.hide; if (!h) return; S.hide = null; hideLight.intensity = 0; document.body.classList.remove('hiding'); $('slit').className = 'hide'; $('actBtn').style.removeProperty('--air')
  const o = h.o, ry = o.ry || 0, f = o.d / 2 + 0.5, [x, z] = house.collide(o.x + Math.sin(ry) * f, o.z + Math.cos(ry) * f); S.pos.set(x, EYE, z); spot.visible = S.torch; hand.visible = true
  if (!quiet) { S.mode = 'walk'; audio.play('creakSlow'); gran.noise(o.x, o.z, 4) } ui()
}
function hideTick(dt) {
  const h = S.hide, near = gran.dist(S.pos.x, S.pos.z) < GRAN.near
  if (near !== h.near) { h.near = near; if (!near) h.hold = false; ui() }
  if (h.hold) { h.air += dt; if (h.air > 4) { audio.play('gasp', 1.6); gran.grab(); caught(); return } }
  else { h.air = Math.max(0, h.air - dt * 2); h.bt -= dt; if (h.bt <= 0) { audio.play('breath', near ? 1.3 : 0.7); h.bt = R(1.7, 2.3) } }
  if (near && !h.hold) { h.loud += dt; if (h.loud > 1.2) { gran.grab(); caught(); return } } else h.loud = Math.max(0, h.loud - dt * 0.5)
  $('actBtn').style.setProperty('--air', Math.round(h.air * 25) + '%')
}
// she heard you and is coming to look: an ear at the edge of the screen on her side, 1.5 s, no words
const EAR_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 13a7 7 0 0 1 14 0c0 4-4 5.5-4 9.5a4 4 0 0 1-7.5 2"/><path d="M13 13a3 3 0 0 1 6 0c0 2-2.5 2.5-2.5 4.5"/><path class="w" d="M26 8q3 5 0 10M29 5q5 8 0 16"/></svg>'
let earTimer = 0
function heard(gx, gz) {
  if (S.mode !== 'walk' && S.mode !== 'search' && S.mode !== 'hide') return
  const dx = gx - S.pos.x, dz = gz - S.pos.z, sn = Math.sin(S.yaw), cs = Math.cos(S.yaw), a = Math.atan2(dx * cs - dz * sn, -dx * sn - dz * cs), e = $('ear')
  if (!e.firstElementChild) e.innerHTML = EAR_ICON
  e.style.left = (50 + Math.sin(a) * 42).toFixed(1) + '%'; e.style.top = (50 - Math.cos(a) * 38).toFixed(1) + '%'; e.firstElementChild.style.transform = Math.sin(a) < -0.2 ? 'scaleX(-1)' : ''
  e.classList.add('hide'); void e.offsetWidth; e.classList.remove('hide'); clearTimeout(earTimer); earTimer = setTimeout(() => e.classList.add('hide'), 1500)
}
// a place to hide within 3 m (and not behind a wall): the centre dot turns into the hiding picture
const hides = house.things.filter((o) => o.kind === 'hide')
function hideNearTick() {
  let near = false; const fy = house.floorY(S.pos.x, S.pos.z)
  for (const o of hides) { const ry = o.ry || 0, f = o.d / 2 + 0.35, x = o.x + Math.sin(ry) * f, z = o.z + Math.cos(ry) * f; if (Math.hypot(x - S.pos.x, z - S.pos.z) < 3 && Math.abs(house.floorY(o.x, o.z) - fy) < 1 && gran.los(S.pos.x, S.pos.z, x, z)) { near = true; break } }
  if (near !== !!S.hideNear) { S.hideNear = near; $('ret').classList.toggle('hideNear', near) }
}
let subTimer = 0
function say(k) { const e = $('sub'); e.textContent = T(k); e.classList.remove('hide'); clearTimeout(subTimer); subTimer = setTimeout(() => e.classList.add('hide'), 2800) }
// she has you: her face for the first time, then the death
function caught() {
  if (S.mode === 'caught' || S.mode === 'death' || S.mode === 'card') return
  exitHide(true); hideNote(); stopListen(); S.op = S.hold = null; S.mode = 'caught'; S.cz = { t: 0 }; S.timers.length = 0; face.visible = figure.visible = false
  audio.heart(0); audio.chase(false); audio.play('stinger'); audio.play('gasp'); S.shake = 0.9; S.flash = 0.3; S.wob = 1; $('sub').classList.add('hide')
  gran.g.visible = false; gran.face.visible = true; gran.faceTick(0); hand.visible = false; if (document.pointerLockElement) document.exitPointerLock(); ui()
}
function caughtTick(dt) { const z = S.cz; z.t += dt; gran.faceTick(z.t); S.pitch += (0.04 - S.pitch) * Math.min(1, dt * 8); if (z.t > 1.3 && !z.keep) { gran.face.visible = false; startDeath(GDEATH, null) } }
function catTick(dt) {
  const was = cat.on; catCtx.x = S.pos.x; catCtx.z = S.pos.z; catCtx.yaw = S.yaw; catCtx.ahead = clamp(EYE / Math.tan(camera.fov * PI / 360 * 0.72), 1.9, 3.8); catCtx.show = S.mode === 'walk' || S.mode === 'search'; cat.tick(dt, catCtx)
  if (was && !cat.on) { toast(T('catGone')); ui() } const b = $('catBadge'); if (cat.on) b.style.setProperty('--left', Math.round(cat.left / 1.8) + '%')
}
function granTick(dt) {
  GP.x = S.pos.x; GP.z = S.pos.z; GP.yaw = S.yaw; GP.torch = S.torch; GP.hidden = !!S.hide; gran.tick(dt, GP)
  const want = Math.max(gran.heart(), S.hide ? 1.2 + S.hide.air * 0.3 : 0); if (!S.listen && S.mode !== 'search' && S.mode !== 'caught' && audio.heartRate !== want) audio.heart(want)
  // without the light a clue is only there when your nose is on it
  for (const o of signed) o.signG.visible = !(o.kind === 'stairs' && save.done.fusebox) && (S.torch || (o.x - S.pos.x) ** 2 + (o.z - S.pos.z) ** 2 < 1.3)
}

// ---- scares: silence -> small sound -> fake -> real, at random gaps
function small() { audio.play(pick(['stepsAbove', 'whisper', 'thump', 'creakSlow', 'drip']), 1, R(-0.8, 0.8)); if (Math.random() < 0.5) S.flick = 0.5 }
function fake() {
  const k = Math.floor(Math.random() * 3), shut = doors.filter((d) => !d.open)
  if (k === 0) { audio.play('swell'); audio.duck(3.2); audio.heart(1.8); later(3.4, () => audio.heart(0)) }
  else if (k === 1 || !shut.length) { S.flick = 0.9; S.wob = 0.6; audio.play('flick'); later(0.45, () => { const an = S.yaw + (Math.random() < 0.5 ? 0.4 : -0.4); figure.position.set(S.pos.x - Math.sin(an) * 3, house.floorY(S.pos.x, S.pos.z), S.pos.z - Math.cos(an) * 3); figure.rotation.y = an; figure.visible = true; later(0.4, () => { figure.visible = false }) }) }
  else { const d = pick(shut); d.shake = 0.9; audio.play('rattle', 1, clamp((d.x - S.pos.x) / 4, -1, 1)); S.shake = Math.max(S.shake, 0.2) }
}
function real() { face.visible = true; face.rotation.z = R(-0.2, 0.2); audio.play('stinger'); S.shake = 1; S.flash = 0.3; S.flick = 0.6; S.wob = 1; audio.heart(2.2); later(0.34, () => { face.visible = false }); later(3, () => audio.heart(0)) }
function scareTick(dt) {
  const c = S.sc; c.t += dt; if (c.t < c.next) return; c.t = 0
  if (c.step === 0) { audio.duck(4); c.step = 1; c.next = R(4, 7) }
  else if (c.step === 1) { small(); c.step = Math.random() < 0.35 ? 1 : 2; c.next = R(7, 12) }
  else if (c.step === 2) { fake(); c.step = 3; c.next = R(8, 14) }
  else if (Math.random() < 0.5) { real(); c.step = 0; c.next = R(12, 20) }
  else { if (Math.random() < 0.5) fake(); else small(); c.next = R(6, 11) }
}

// ---- death: half a second of something in the face, a cut, then the view from the floor
function startDeath(d, o) {
  hideNote(); stopListen(); S.mode = 'death'; S.op = S.hold = null; S.timers.length = 0; face.visible = figure.visible = false; if (document.pointerLockElement) document.exitPointerLock()
  const first = !save.book[d.id]; save.book[d.id] = (save.book[d.id] || 0) + 1; save.deaths++
  S.diedAt = { area: S.area, x: S.pos.x, z: S.pos.z, yaw: S.yaw }; save.adeaths = save.adeaths || {}; save.adeaths[S.area] = (save.adeaths[S.area] || 0) + 1
  P.message('gameplay_stopped'); P.track('progression_failed', { area: S.area, death: d.id, deaths: save.deaths, secs: Math.round(save.secs) })
  if (o) { save.marks[o.id] = 1; if (o.mark) o.mark.visible = true } store()
  S.room = d.room ?? Math.ceil(d.id / 2) - 1; audio.chase(false); gran.face.visible = false; $('sub').classList.add('hide')
  const ox = o ? o.x : S.pos.x - Math.sin(S.yaw) * 1.6, oz = o ? o.z : S.pos.z - Math.cos(S.yaw) * 1.6, ang = Math.atan2(S.pos.x - ox, S.pos.z - oz)
  rig.position.set(ox, 0, oz); rig.rotation.y = ang; S.pos.set(0, EYE, Math.max(1.2, Math.hypot(S.pos.x - ox, S.pos.z - oz))); S.yaw = Math.atan2(Math.sin(S.yaw - ang), Math.cos(S.yaw - ang)); rig.add(camera)
  const k = d.quick ? null : kit(); if (k) { d.kill(k); k.g.position.set(0, 0, -1.3); rig.add(k.g) }
  S.dz = { d, first, t: 0, kg: k && k.g, dx: 0, phase: 0, q: d.sfx.map(([n, at]) => ({ n, at: at + 0.12 })), once: new Set(), tick: null, sg: null, p0: S.pos.clone(), pitch0: S.pitch, yaw0: S.yaw, cardAt: 0 }
  audio.listen(null); audio.heart(0); audio.play('bang'); audio.play('gasp'); later(0.12, () => audio.play('scream')); S.shake = 1.2; S.flash = 0.45; S.wob = 1; ui()
  if (d.quick) { const z = S.dz; z.phase = 1; S.blackA = S.blackT = 1; lensStart(d.lens); const st = buildStage(d); z.sg = st.g; z.tick = st.tick } // her face was the kill: straight to the cut
}
function buildStage(d) {
  const a = kit(), m = stageMat(S.room), fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), m.f); fl.rotation.x = -PI / 2; fl.position.z = 0.5; a.g.add(fl, wallPiece(m.w, -5, 5, 0, 3.4, -2))
  if (!ROOMS[S.room].open) { const c = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), M.dark); c.rotation.x = PI / 2; c.position.set(0, 3.4, 0.5); a.g.add(c) }
  const tick = d.after(a); stageLight.intensity = 2.0 * (d.dim ?? 1); stage.add(a.g); stage.visible = true; scene.add(camera); house.group.visible = false; hand.visible = false; spot.visible = false; if (!S.out) amb.intensity = 0.34
  return { g: a.g, tick }
}
function afterCam(d, t) {
  const o = stage.position.y, w = Math.sin(t * 1.7) * 0.01; let p, l, roll
  if (d.cam === 'side') { p = [1.0, 0.14 + w, 2.3]; l = [-0.1, 0.55, -0.6]; roll = 1.25 - 0.5 * Math.exp(-t * 5) * Math.cos(t * 14) }
  else if (d.cam === 'up') { p = [0.2, 0.12, 1.5]; l = [Math.sin(t * 0.6) * 0.1, 1.7, -0.5]; roll = -0.25 + w * 3 }
  else if (d.cam === 'over') { p = [0.15, 0.14 + w, 1.5]; l = [0.02, 1.5, 0]; roll = -0.1 + w * 3 }
  else if (d.cam === 'hang') { const s = Math.sin(t * 1.4) * 0.18; p = [0.4 + s, 2.25, 2.5]; l = [0, 0.9, -0.4]; roll = PI + s * 0.5 }
  else { const k = ease(t / 4.2), j = Math.max(0, Math.sin(t * 4.5)) * 0.05; p = [0.3, 0.22, 2.6 - k * 1.9 - j]; l = [0.1, 0.8, -1.2]; roll = 0.4 + j * 2 }
  camera.position.set(p[0], p[1] + o, p[2]); camera.lookAt(l[0], l[1] + o, l[2]); camera.rotateZ(roll)
  const q = 1 - Math.exp(-t * 1.2); torch.position.set(0.95 + q * 0.4, 0.057, 1.55); torch.rotation.set(0, 0.58, t * 8 * Math.exp(-t * 1.2)); torchSpot.position.copy(torch.position)
  torchSpot.intensity = 40 * (Math.sin(t * 23) + Math.sin(t * 37) > 1.5 ? 0.15 : 0.9 + Math.sin(t * 9) * 0.1)
}
function deathTick(dt) {
  const z = S.dz, d = z.d; z.t += dt; const t = z.t
  for (const q of z.q) if (!q.done && t >= q.at) { q.done = true; audio.play(q.n) }
  if (z.phase === 0) {
    const p = clamp(t / 0.5), e = p * p, g = z.kg; S.yaw = lerp(z.yaw0, 0, clamp(p * 3))
    if (d.mode === 'lunge') { g.position.z = lerp(-1.3, S.pos.z - 0.8, e); g.position.y = lerp(0, 0.2, e); S.pitch = lerp(z.pitch0, 0.08, e); S.roll = e * 0.15 }
    else if (d.mode === 'drop') { g.position.set(z.dx, lerp(3.8, 1.8, e), S.pos.z - 0.4); S.pitch = lerp(z.pitch0, 1.0, clamp(p * 2.5)) }
    else if (d.mode === 'fall') { g.position.set(z.dx, 0, 0.1); S.pos.z = lerp(z.p0.z, 0.8, e); S.pos.y = lerp(EYE, 0.6, e); S.pitch = lerp(z.pitch0, -1.1, e); S.roll = e * 0.5 }
    else { g.position.z = lerp(-1.3, -0.5, e); S.pos.z = lerp(z.p0.z, 0.2, e); S.pos.y = lerp(EYE, 1.1, e); S.roll = e * 1.4; S.pitch = lerp(z.pitch0, -0.2, e) }
    if (t > 0.3 && !lens.kind) lensStart(d.lens)
    if (t >= 0.55) { z.phase = 1; S.blackA = S.blackT = 1; rig.remove(g); disposeGroup(g); z.kg = null; const st = buildStage(d); z.sg = st.g; z.tick = st.tick }
    return
  }
  const at = t - (d.cut ?? 1.25); if (at < 0) return
  if (z.phase === 1) { z.phase = 2; S.blackT = 0; S.blackV = d.quick ? 14 : 4; audio.play('roll') }
  afterCam(d, at)
  if (z.tick) z.tick(at, (when, name) => { const key = name + when; if (!z.once.has(key)) { z.once.add(key); audio.play(name) } })
  if (at > (d.hold ?? 3.3) && S.mode === 'death') showCard()
}
function showCard() {
  const z = S.dz; S.mode = 'card'; z.cardAt = z.t; S.blackT = 0.42; S.blackV = 0.5; $('black').style.background = save.set.gore ? '#2a0000' : '#000'
  $('dcTop').textContent = T('dead'); $('dcTap').textContent = T('tapNext')
  const c = $('deathCard'); c.classList.remove('hide'); audio.play('card'); ui()
}
function clearDeath() {
  const z = S.dz; if (z && z.sg) { stage.remove(z.sg); disposeGroup(z.sg) } if (z && z.kg) { rig.remove(z.kg); disposeGroup(z.kg) }
  S.dz = null; scene.add(camera); stage.visible = false; house.group.visible = true; hand.visible = true; if (!S.out) amb.intensity = DIM; lens.kind = null; $('deathCard').classList.add('hide'); $('black').style.background = '#000'
}
// the area entrance (start, a new run); after a death retry() puts you back where you died (12-11 사용자 "광고를 보든 안보든 그래야되는거 아냐?")
function respawn() {
  const sp = AREAS[S.area].spawn; S.pos.set(sp[0], EYE, sp[1]); S.yaw = sp[2]; S.pitch = camera.aspect < 1 ? -0.1 : 0; S.roll = S.lean = S.bob = 0; S.aim = S.hold = S.op = null; S.timers.length = 0; S.listen = false
  audio.listen(null); audio.heart(0); spot.visible = S.torch; S.sc = { t: 0, next: R(8, 12), step: 0 }; S.mode = 'walk'; setArea(S.area)
}
function retryHere() {
  const d = S.diedAt; clearDeath(); respawn(); if (d && d.area === S.area) { const [x, z] = house.collide(d.x, d.z); S.pos.x = x; S.pos.z = z; S.yaw = d.yaw }
  if (gran.state !== 'off') gran.reset(S.pos.x, S.pos.z); S.blackA = 1; S.blackT = 0; S.blackV = 2.5; P.message('gameplay_started'); P.track('continue_here', { area: S.area })
}
// the three rewarded buttons: the reward only on 'rewarded'; nothing at all without a bridge
function adCont() { P.rewardedAd('continue', (ok) => { if (ok && S.mode === 'card') retryHere(); else ui() }); ui() }
function adCat(fromCard) { P.rewardedAd('cat', (ok) => { if (ok) { catGo(); if (fromCard && S.mode === 'card') retry() } else toast(T('adNone')); ui() }); ui() }
function catGo() { cat.start(S.pos.x, S.pos.z, S.yaw); toast(T('catCome')); P.track('cat_called', { area: S.area }) }
function adHint() { P.rewardedAd('hint', (ok) => { if (ok) { const o = nextThing(); if (o) glowOn(o); S.stuck = 0; P.track('hint_used', { area: S.area, thing: o ? o.id : '' }) } else toast(T('adNone')); ui() }); ui() }
function retry() { const d = S.diedAt; clearDeath(); respawn(); if (d && d.area === S.area) { const [x, z] = house.collide(d.x, d.z); S.pos.x = x; S.pos.z = z; S.yaw = d.yaw } if (gran.state !== 'off') gran.reset(S.pos.x, S.pos.z); S.blackA = 1; S.blackT = 0; S.blackV = 1.5; P.message('gameplay_started'); P.interstitial('retry') }

// ---- screens
// the flashlight button is a picture, not a word (12-11 사용자 "조작에 그냥 아이콘그림 쓸수 있으면 그걸 쓰는게 맞지"): a torch body + its beam, the beam gone when it is off
const TORCH_ICON = '<svg viewBox="0 0 48 24" aria-hidden="true"><path class="beam" d="M30 8 L47 1 L47 23 L30 16 Z"/><rect x="3" y="8" width="17" height="8" rx="2"/><path d="M20 6 L30 4 L30 20 L20 18 Z"/><rect x="9" y="10.5" width="5" height="3" rx="1" class="sw"/></svg>'
const CONT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 A9 9 0 1 1 3.6 15 L6.4 13.9 A6 6 0 1 0 12 6 L12 9.5 L6.5 4.8 L12 0 Z"/><path d="M10 9 L16 12 L10 15 Z"/></svg>'
const HINT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2 H16 L20 6 V22 H5 Z M15 3 V7 H19" fill-rule="evenodd"/><path class="eye" d="M10 9.5 Q10 7.5 12.5 7.5 Q15 7.5 15 9.5 Q15 11 13.2 11.6 Q12.6 11.9 12.6 13 H11.4 Q11.4 11.2 12.6 10.7 Q13.6 10.3 13.6 9.6 Q13.6 8.8 12.5 8.8 Q11.4 8.8 11.4 9.8 Z M11.3 14.2 H12.7 V15.6 H11.3 Z"/></svg>'
// a rewarded button: icon + short word + AD tag; shown only when an ad can come (portal.js canReward), so itch and web-play never see one
function adButton(id, icon, key, show) { const b = $(id); b.classList.toggle('hide', !show); if (!show) return; const txt = T(key); if (b.dataset.t !== txt) { b.innerHTML = icon + '<span></span><b>AD</b>'; b.querySelector('span').textContent = txt; b.dataset.t = txt; b.setAttribute('aria-label', txt) } b.disabled = P.adPending }
// only the clock stays. The name of the place, the goal and the controls come up when they change and go again; the goal and the controls also come back now and then while you are stuck.
const HUD = { room: ['.roomBox', 3.5], goal: ['#goal', 7], hint: ['#hint', 9] }, hud = { room: { sig: '', t: 0 }, goal: { sig: '', t: 0 }, hint: { sig: '', t: 0 } }
function hudSeen() { const sig = { room: $('roomName').textContent, goal: $('goalLine').textContent + $('scraps').textContent, hint: $('hint').classList.contains('hide') ? '' : $('hint').textContent }; for (const k in hud) if (sig[k] !== hud[k].sig) { hud[k].sig = sig[k]; hud[k].t = S.t + HUD[k][1] } }
function hudTick() { if (S.stuck > 40 && S.stuck % 45 < 0.1) { hud.goal.t = hud.hint.t = S.t + 6 } for (const k in hud) { const away = S.t > hud[k].t; if (away !== hud[k].away) { hud[k].away = away; document.querySelector(HUD[k][0]).classList.toggle('away', away) } } }
function ui() {
  const m = S.mode, hid = m === 'hide' && !!S.hide, walk = m === 'walk' || m === 'search', o = walk ? S.aim : null, can = m === 'walk' && o && usable(o)
  $('hud').classList.toggle('hide', m === 'title' || m === 'story' || m === 'end' || m === 'death' || m === 'card' || m === 'caught'); $('walkUi').classList.toggle('hide', !walk && !hid)
  $('ret').classList.toggle('on', !!o); const aim = $('aim'); aim.classList.toggle('hide', !o); if (o) aim.textContent = T(o.n) + (usable(o) ? '' : ' · ' + T('checked'))
  const b = $('actBtn'); b.classList.toggle('hide', !can && !hid); b.classList.toggle('ear', S.listen); b.classList.toggle('breath', hid && S.hide.near); b.classList.toggle('hold', hid && S.hide.hold); if (hid) b.textContent = T(S.hide.near ? 'holdBreath' : 'actOut'); else if (can) b.textContent = T(S.listen ? 'listening' : actLabel(o))
  const hint = $('hint'), showHint = walk && !save.heard; hint.classList.toggle('hide', !showHint); if (showHint) hint.textContent = T(save.used ? 'hintEar' : S.touch ? 'hintTouch' : 'hintPc')
  $('roomName').textContent = T('a_' + S.area); goalUi(); hudSeen()
  const can2 = P.canReward(), card = m === 'card'
  adButton('adCont', CONT_ICON, 'adCont', false) // 12-11: everyone comes back where they died, no ad for it
  adButton('adCatCard', CAT_ICON, 'adCat', card && can2 && !cat.on && (save.adeaths && save.adeaths[S.area]) >= 1)
  adButton('adHint', HINT_ICON, 'adHint', m === 'walk' && can2 && S.stuck >= 180 && !S.glow)
  const cb = $('catBadge'); cb.classList.toggle('hide', !cat.on); if (!cb.firstElementChild) cb.innerHTML = CAT_ICON
  const tb = $('torchBtn'); if (!tb.firstElementChild) tb.innerHTML = TORCH_ICON; tb.setAttribute('aria-label', T('torch')); tb.title = T('torch'); tb.classList.toggle('off', !S.torch)
}
function applyText() {
  document.documentElement.lang = save.set.lang
  const set = { t1: 'title1', t2: 'title2', tSub: 'sub', tSetText: 'settings', panelClose: 'close', panelTitle: 'settings', endTitle: 'endTitle', endDeathsL: 'endDeaths', replayBtn: 'replay' }
  for (const id in set) $(id).textContent = T(set[id])
  $('tapStart').textContent = T(save.started ? 'cont' : 'start'); ui()
}
function applySet() { audio.vol.music = save.set.music; audio.vol.sfx = save.set.sfx; audio.apply(); setGore(save.set.gore); store() }
function pause() { if (!S.paused && S.mode !== 'title') P.message('gameplay_stopped'); S.paused = true; for (const k in K) K[k] = false; J.x = J.y = 0; S.hold = null; stopListen(); if (document.pointerLockElement) document.exitPointerLock() }
const clockText = () => { const m = Math.min(359, Math.floor(save.secs / 2)); return '0' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') }
const ST = () => STORY[save.set.lang] || STORY.en
let noteTimer = 0
const hideNote = () => { clearTimeout(noteTimer); $('note').classList.add('hide') }
// a longer note stays longer: about the time it takes to read it
function showNote(n, text) { clearTimeout(noteTimer); const el = $('note'), t = text ?? ST().notes[n] ?? ''; el.textContent = t; el.classList.remove('hide'); noteTimer = setTimeout(() => el.classList.add('hide'), Math.max(6500, t.length * (save.set.lang === 'ko' ? 80 : 45))) }
// the notes picked up so far, in the order of the story: read again from the pause menu
const readNotes = () => [...house.things.filter((o) => o.kind === 'note' && save.done[o.id]).sort((a, b) => a.note - b.note).map((o) => ST().notes[o.note]), ...secrets().filter((o) => save.done[o.id]).sort((a, b) => a.secret - b.secret).map((o) => ST().secrets[o.secret])]
function openNotes() {
  audio.play('page'); const body = $('panelBody'); body.textContent = ''; $('panelTitle').textContent = T('notesTitle')
  for (const t of readNotes()) body.append(el('div', 'paper', t))
  const b = el('button', 'sub', T('back')); b.onclick = () => { $('panelTitle').textContent = T('settings'); openPanel() }; const r = el('div', 'row wide'); r.append(b); body.append(r); body.scrollTop = 0
}
function intro(then) {
  audio.unlock(); const lines = ST().intro; let i = 0; const box = $('story'), p = $('storyText')
  $('title').classList.add('hide'); $('storyTap').textContent = T('tapNext'); box.classList.remove('hide'); S.mode = 'story'
  const show = () => { p.textContent = lines[i]; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '' }
  const next = (e) => { e && e.stopPropagation(); i++; if (i < lines.length) { audio.play(i === lines.length - 1 ? 'thump' : 'creakSlow'); show(); return } box.removeEventListener('click', next); box.classList.add('hide'); S.mode = 'title'; then() } // start() refuses while mode is 'story': first-time players were stuck here (12-10 itch "게임 플레이가 안돼")
  show(); box.addEventListener('click', next)
}
function start() {
  if (S.mode === 'story') return
  if (!save.started && !save.introSeen) { save.introSeen = 1; store(); intro(start); return }
  audio.unlock(); $('title').classList.add('hide'); $('end').classList.add('hide'); clearDeath()
  if (!save.started) { save.started = 1; save.area = 'r102'; save.floors = {}; if (!save.seed) save.seed = newSeed(); store(); P.track('progression_started', { seed: save.seed % 1000 }) }
  P.showBanner(false); P.message('gameplay_started')
  gran.begin(save.secs < GRAN.first ? GRAN.first - save.secs : R(4, 8))
  S.area = AREAS[save.area] ? save.area : 'r102'; syncHouse(); respawn(); S.sc = { t: 0, next: 8, step: 1 }; S.blackA = 1; S.blackT = 0; S.blackV = 0.8; audio.play('slam')
}
function home() { outroOff(); closeScreens(); hideNote(); exitHide(true); clearDeath(); gran.off(); cat.g.visible = false; audio.chase(false); S.mode = 'title'; audio.heart(0); audio.listen(null); spot.visible = true; setArea('corr', true); $('end').classList.add('hide'); $('title').classList.remove('hide'); S.blackT = 0; applyText(); P.message('gameplay_stopped'); P.showBanner(true) }
function ending() {
  S.mode = 'end'; const time = clockText(); P.track('progression_completed', { secs: Math.round(save.secs), deaths: save.deaths }); P.message('gameplay_stopped'); save.started = 0; store(); audio.heart(0); audio.listen(null); audio.box(false); audio.mood(0); audio.play('dawn'); rainSound(false); if (document.pointerLockElement) document.exitPointerLock()
  // outside: the house behind you, dawn, her window
  S.endT = 0; S.roll = S.lean = S.bob = 0; gran.off(); house.group.visible = hand.visible = spot.visible = false; outro.g.visible = true; moonFill.intensity = 0; moon.color.setHex(0xffb088); moon.intensity = 3.2; amb.color.setHex(0x9a90c8); amb.intensity = 3.0; scene.fog.color.setHex(0x4a3450); scene.background.setHex(0x0a1230); scene.fog.near = 14; scene.fog.far = 70; S.blackA = 1; S.blackT = 0; S.blackV = 0.6
  $('endSub').textContent = T('endSub', { time }); $('endDeaths').textContent = save.deaths;
  const esc = (l) => l.replace('{time}', time).replace(/[&<>]/g, (c) => '&#' + c.charCodeAt(0) + ';'), all = secretsGot() === secrets().length
  $('endStory').innerHTML = ST().ending.map(esc).join('<br>') + (all ? '<span class="trueEnd">' + ST().trueEnd.map(esc).join('<br>') + '</span>' : ''); $('note').classList.add('hide'); if (all) P.track('true_ending', { secs: Math.round(save.secs) })
  $('end').classList.remove('hide'); ui()
}
function outroOff() { if (!outro.g.visible) return; outro.g.visible = false; house.group.visible = hand.visible = true; moon.color.setHex(0x9ab4dc) }
function newRun() { outroOff(); save.seed = newSeed(); save.started = 0; save.floors = {}; save.adeaths = {}; cat.stop(); glowOff(); S.stuck = 0; save.deaths = 0; save.secs = 0; save.inv = {}; save.done = {}; save.marks = {}; save.area = 'r102'; delete save.used; delete save.heard; store() }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function openPanel() {
  pause(); audio.play('click'); const body = $('panelBody'); body.textContent = ''
  const row = (label, ctl, wide) => { const r = el('div', 'row' + (wide ? ' wide' : '')); if (label) r.append(el('span', '', label)); r.append(ctl); body.append(r) }
  const range = (key) => { const i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.value = save.set[key]; i.oninput = () => { save.set[key] = +i.value; applySet() }; i.onchange = () => audio.play('click'); return i }
  const tog = (text, fn) => { const b = el('button', 'tog', text); b.onclick = () => { fn(); audio.play('click'); applySet(); applyText(); openPanel() }; return b }
  row(T('music'), range('music')); row(T('sfx'), range('sfx'))
  row(T('language'), tog(LANGUAGES[save.set.lang], () => { const ks = Object.keys(LANGUAGES); save.set.lang = ks[(ks.indexOf(save.set.lang) + 1) % ks.length] }))
  row(T('shake'), tog(T(save.set.shake ? 'on' : 'off'), () => { save.set.shake = !save.set.shake }))
  row(T('gore'), tog(T(save.set.gore ? 'strong' : 'weak'), () => { save.set.gore = !save.set.gore }))
  row(T('full'), tog(T(document.fullscreenElement ? 'on' : 'off'), () => { try { if (document.fullscreenElement) document.exitFullscreen(); else { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}) } } catch (e) { /* not allowed here */ } }))
  if ((S.mode === 'walk' || S.mode === 'search' || S.mode === 'hide') && P.canReward() && !cat.on) { const c = el('button', 'adBtn'); c.id = 'adCatMenu'; c.innerHTML = CAT_ICON + '<span></span><b>AD</b>'; c.querySelector('span').textContent = T('adCat'); c.onclick = () => { closeScreens(); adCat(false) }; row('', c, true) }
  const nr = readNotes().length; if (S.mode !== 'title' && nr) { const n = el('button', 'sub', T('notesBtn') + ' · ' + nr); n.id = 'notesBtn'; n.onclick = openNotes; row('', n, true) }
  if (S.mode !== 'title') {
    const b = el('button', 'sub', T('restart')); b.onclick = () => { closeScreens(); newRun(); $('deathCard').classList.add('hide'); start() }; row('', b, true)
    const h = el('button', 'sub', T('home')); h.onclick = home; row('', h, true)
  }
  $('panel').classList.remove('hide')
}
function closeScreens() { $('panel').classList.add('hide'); if (S.paused && (S.mode === 'walk' || S.mode === 'hide')) P.message('gameplay_started'); S.paused = false }

// ---- input. Touch: left thumb = stick, anywhere else = look. Mouse: click locks the pointer, then move = look, click = act. Keys: WASD / arrows, E, F.
function setTouch(v) { if (S.touch === v) return; S.touch = v; document.body.classList.toggle('touch', v); ui() }
function joyAt(x, y, dx = 0, dy = 0) { const j = $('joy'); if (x === undefined) { j.style.left = j.style.top = j.style.bottom = ''; $('joyKnob').style.transform = ''; return } j.style.left = x - 56 + 'px'; j.style.top = y - 56 + 'px'; j.style.bottom = 'auto'; $('joyKnob').style.transform = `translate(${dx}px,${dy}px)` }
const lockOn = () => document.pointerLockElement === canvas
function look(dx, dy, k) {
  if (S.mode === 'hide') { const h = S.hide; S.yaw = h.yaw + clamp(Math.atan2(Math.sin(S.yaw - dx * k - h.yaw), Math.cos(S.yaw - dx * k - h.yaw)), -0.75, 0.75); S.pitch = clamp(S.pitch - dy * k, -0.4, 0.4); return }
  if (S.mode !== 'walk' && S.mode !== 'search') return; S.yaw -= dx * k; S.pitch = clamp(S.pitch - dy * k, -1.15, 1.0)
}
canvas.addEventListener('pointerdown', (e) => {
  if (S.paused || S.ad) return; audio.unlock()
  if (e.pointerType === 'mouse') { if (S.mode !== 'walk' && S.mode !== 'hide') return; if (lockOn()) actDown(); else { MS.drag = true; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}) } catch (err) { /* not allowed here */ } } return }
  setTouch(true)
  if (!TP.move && S.mode === 'walk' && e.clientX < window.innerWidth * 0.45 && e.clientY > window.innerHeight * 0.35) { TP.move = { id: e.pointerId, x0: e.clientX, y0: e.clientY }; joyAt(e.clientX, e.clientY) }
  else if (!TP.look) TP.look = { id: e.pointerId, x: e.clientX, y: e.clientY }
  try { canvas.setPointerCapture(e.pointerId) } catch (err) { /* synthetic pointer */ }
})
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { if (lockOn()) look(e.movementX, e.movementY, 0.0024); else if (MS.drag) look(e.movementX, e.movementY, 0.005); return }
  if (TP.move && e.pointerId === TP.move.id) { const dx = e.clientX - TP.move.x0, dy = e.clientY - TP.move.y0, l = Math.hypot(dx, dy), k = l > JR ? JR / l : 1; J.x = dx * k / JR; J.y = dy * k / JR; joyAt(TP.move.x0, TP.move.y0, dx * k, dy * k) }
  else if (TP.look && e.pointerId === TP.look.id) { look(e.clientX - TP.look.x, e.clientY - TP.look.y, 0.0055); TP.look.x = e.clientX; TP.look.y = e.clientY }
})
function pointerUp(e) {
  if (S.mode === 'card' && !S.paused && !S.ad && S.dz.t - S.dz.cardAt > 0.8) retry()
  if (e.pointerType === 'mouse') { MS.drag = false; if (lockOn()) actUp(); return }
  if (TP.move && e.pointerId === TP.move.id) { TP.move = null; J.x = J.y = 0; joyAt() }
  if (TP.look && e.pointerId === TP.look.id) TP.look = null
}
canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', pointerUp)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
const ab = $('actBtn'); ab.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); actDown() })
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) ab.addEventListener(n, (e) => { e.stopPropagation(); actUp() })
window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); K[k] = false; if (k === 'e') actUp() })
window.addEventListener('blur', () => { for (const k in K) K[k] = false })
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase()
  if (S.ad) return
  if (S.paused) { if (k === 'escape') closeScreens(); return }
  if (k === 'enter' || k === ' ') { if (S.mode === 'title') start(); else if (S.mode === 'card' && S.dz.t - S.dz.cardAt > 0.8) retry(); return }
  if (k.startsWith('arrow')) e.preventDefault()
  K[k] = true; if (e.repeat) return
  if (k === 'e') actDown(); else if (k === 'f') torchToggle()
})
const on = (id, fn) => $(id).addEventListener('click', (e) => { e.stopPropagation(); fn() })
$('title').addEventListener('click', start)
on('tSet', openPanel); on('setBtn', openPanel); on('panelClose', () => { audio.play('click'); closeScreens() })
on('torchBtn', torchToggle); on('adCont', adCont); on('adCatCard', () => adCat(true)); on('adHint', adHint); on('replayBtn', () => { newRun(); start() })
window.addEventListener('resize', resize)
// sound only while the page is seen, the portal allows it and no ad is open
function liveAudio() { audio.vol.live = !document.hidden && (!P || (P.audioOn && !P.adOpen && !P.adPending && !P.portalPaused)); audio.apply() }
document.addEventListener('visibilitychange', liveAudio)

// ---- frame
let last = performance.now(), clockShown = ''
function lights(dt) {
  house.tick(S.t)
  for (const o of doors) { const tg = o.open * 1.45 * o.swing; let r = o.piv.rotation.y + (tg - o.piv.rotation.y) * Math.min(1, dt * 4); if (o.shake > 0) { o.shake -= dt; r = tg + Math.sin(S.t * 70) * 0.03 * Math.max(0, o.shake) } o.piv.rotation.y = r }
  S.flick = Math.max(0, S.flick - dt); house.light.tick(S.t, S.flick > 0)
  const c = camera.position; house.light.probe(0, c.x, c.y - 0.3, c.z); house.light.probe(1, gran.x, house.floorY(gran.x, gran.z) + 1.2, gran.z, gran.g.visible ? 1 : 0); house.light.hands(S.torch)
  spot.intensity = BEAM * (S.flick > 0 && Math.random() < 0.3 ? 0.2 : 1)
}
let sampleT = 0, sampleF = 0
function playTick(dt) { P.playSec += dt; S.stuck += dt; if ((S.stuck >= 180) !== !!S.stuckUi) { S.stuckUi = S.stuck >= 180; ui() } glowTick(dt); sampleT += dt; sampleF++; if (sampleT >= 30) { P.track('performance_sample', { fps: Math.round(sampleF / sampleT), area: S.area, secs: Math.round(save.secs) }); sampleT = sampleF = 0 } }
function update(dt) {
  const m = S.mode; S.t += dt
  for (let i = S.timers.length - 1; i >= 0; i--) if (S.t >= S.timers[i].at) S.timers.splice(i, 1)[0].fn()
  if (house.group.visible) lights(dt); else house.light.probe(0, 0, 0, 0, 0)
  rain.visible = !!S.out && house.group.visible; if (rain.visible) rain.position.set(camera.position.x, -(S.t * 9 % 6), camera.position.z)
  // the last look back: once you hold the gate key and are past the middle of the yard, she stands in the back door. She never steps out.
  const bd = house.byId.backdoor; if (S.out && m === 'walk' && !S.sil && save.inv.gateKey && S.pos.z > 34.6) { S.sil = true; audio.play('creakSlow', 1.2); say('gBack'); S.wob = Math.max(S.wob, 0.5) } bd.sil.visible = !!(S.out && S.sil)
  if (m === 'walk' || m === 'search' || m === 'hide') { playTick(dt); catTick(dt) } else if (cat.on) cat.g.visible = false
  if (m === 'walk') { save.secs += dt; scareTick(dt); moveTick(dt); aimTick(); hideNearTick(); if (S.hold) { S.hold.t += dt; if (!S.listen && S.hold.t > 0.32) startListen(S.hold.o) } granTick(dt) }
  else if (m === 'search') { save.secs += dt; granTick(dt); const p = S.op; if (p) { p.t += dt; if (p.t >= p.wait) { S.op = null; found(p.o) } } }
  else if (m === 'hide') { save.secs += dt; hideTick(dt); if (S.mode === 'hide') granTick(dt) }
  else if (m === 'caught') caughtTick(dt)
  else if (m === 'death' || m === 'card') deathTick(dt)
  S.lean += ((S.listen ? 1 : m === 'search' ? 0.7 : 0) - S.lean) * Math.min(1, dt * 5); S.shake *= Math.exp(-dt * 5); S.flash *= Math.exp(-dt * 7); S.wob *= Math.exp(-dt * 2.2)
  if (!(S.dz && S.dz.phase === 2)) {
    const br = Math.sin(S.t * 1.5) * 0.006, sh = save.set.shake ? S.shake : 0, L = S.lean, fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw)
    const gy = m === 'walk' || m === 'search' || m === 'hide' || m === 'caught' ? house.floorY(S.pos.x, S.pos.z) : 0
    camera.position.set(S.pos.x + fx * L * 0.28 + (Math.random() - 0.5) * 0.04 * sh, S.pos.y + gy + br + S.bob - L * 0.06, S.pos.z + fz * L * 0.28)
    camera.rotation.set(S.pitch + br * 0.6 + (Math.random() - 0.5) * 0.1 * sh, S.yaw + (Math.random() - 0.5) * 0.1 * sh, S.roll + (S.listen ? L * 0.24 : 0))
    hand.position.set(handBase.x + Math.sin(S.t * 0.75) * 0.004, handBase.y + Math.sin(S.t * 1.5) * 0.008 - S.bob * 0.6 + L * 0.03, handBase.z); hand.rotation.z = Math.sin(S.t * 0.9) * 0.025
  }
  if (m === 'end') { S.endT += dt; outro.tick(S.endT, camera) }
  leftTick(dt)
  hudTick()
  const dv = S.blackT - S.blackA; S.blackA += clamp(dv, -dt * S.blackV, dt * S.blackV)
  $('black').style.opacity = Math.max(S.blackA, S.listen ? S.lean * 0.3 : 0, S.hide ? S.hide.air * 0.14 : 0).toFixed(3)
  const fw = S.mode === 'walk' || S.mode === 'search' || S.mode === 'hide' ? gran.fear : 0; S.fear = (S.fear || 0) + (fw - (S.fear || 0)) * Math.min(1, dt * 3); $('fear').style.opacity = (S.fear * (0.78 + 0.22 * Math.sin(S.t * 9))).toFixed(3); $('flash').style.opacity = S.flash.toFixed(3)
  const ct = clockText(); if (ct !== clockShown) { clockShown = ct; $('clock').textContent = ct }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!S.paused && !S.ad) {
    if (S.mode === 'title') { S.t += dt; lights(dt); camera.position.set(-5.3, EYE + Math.sin(S.t * 1.5) * 0.006, 1.1); camera.rotation.set(-0.04, -PI / 2 + Math.sin(S.t * 0.2) * 0.22, 0); const dv = S.blackT - S.blackA; S.blackA += clamp(dv, -dt, dt); $('black').style.opacity = S.blackA.toFixed(3) }
    else update(dt)
  }
  post.render(scene, camera, S.t, clamp(S.wob + S.shake * 0.5 + S.flash)); lensDraw(S.paused || S.ad ? 0 : dt)
}

// ---- go
setGore(save.set.gore); audio.vol.music = save.set.music; audio.vol.sfx = save.set.sfx
setTouch((window.matchMedia && window.matchMedia('(pointer:coarse)').matches) || navigator.maxTouchPoints > 0)
resize(); syncHouse(); setArea('corr', true); S.mode = 'title'; $('title').classList.remove('hide'); applyText(); $('loading').classList.add('hide'); requestAnimationFrame(frame)
// an open ad holds the world: no clock, no landlady, no input, no sound (PLAYBOOK 925)
function adHold(v) { S.ad = v; if (v) { for (const k in K) K[k] = false; J.x = J.y = 0; TP.move = TP.look = null; joyAt(); S.hold = null; stopListen(); if (document.pointerLockElement) document.exitPointerLock() } else last = performance.now(); ui() }
P.init().then(async () => {
  if (!P.ready) return
  liveAudio(); const t = await P.saveGet(KEY); let raw = null; try { raw = t && JSON.parse(t) } catch (e) { raw = null }
  // the portal copy wins only when it is newer and the run has not begun on this page
  if (raw && typeof raw === 'object' && Number(raw.savedAt) > (save.savedAt || 0) && S.mode === 'title') { const m = merge(raw); for (const k in save) delete save[k]; Object.assign(save, m); if (urlLang && TEXT[urlLang[1]]) save.set.lang = urlLang[1]; applySet(); syncHouse(); applyText() }
  if (S.mode === 'title') P.showBanner(true)
})
// debug hook for screenshots and checks
window.__mh = { home, state: S, portal: P, cat, nextThing, glowOn, retryHere, save, audio, house, touch: setTouch, settings: openPanel, close: closeScreens, end: ending, retry,
  // stand somewhere: go('corr', x, z, yaw, pitch); without x = the area entrance
  go(area, x, z, yaw, pitch = 0) { $('title').classList.add('hide'); $('end').classList.add('hide'); exitHide(true); clearDeath(); syncHouse(); S.area = area; respawn(); if (x !== undefined) { S.pos.x = x; S.pos.z = z; S.yaw = yaw; S.pitch = pitch } S.blackA = S.blackT = 0; S.sc.next = 999 },
  // stand in front of a thing and look at it
  face(id, back = 0.95) { const o = house.byId[id], ry = o.ry || 0, far = o.d / 2 + back, cy = o.hy ?? (o.y || o.h / 2); this.go(o.area, o.x + Math.sin(ry) * far, o.z + Math.cos(ry) * far, ry, Math.atan2(cy - EYE, far)) },
  act(id) { search(house.byId[id]) }, hold(on) { if (on) actDown(); else actUp() }, give(k) { save.inv[k] = 1; ui() }, reset() { newRun(); syncHouse(); ui() },
  // key spots: seed(n) forces that layout now and for every new run of this page (0 = the first layout), seed() tells where each key is
  seed(n) { if (n !== undefined) { seedFix = n; save.seed = n; store(); syncHouse(); ui() } return layout() },
  // the landlady for staged pictures: gran.place(x, z, yaw) stands her there without thinking, gran.state('순찰' | '확인' | '의심' | '쫓기' | '수색' | '잡기' | '위층') lets her go on from that state, gran.off() takes her away
  gran: { it: gran, place(x, z, yaw) { gran.place(x, z, yaw) }, state(n) { GP.x = S.pos.x; GP.z = S.pos.z; GP.yaw = S.yaw; GP.torch = S.torch; GP.hidden = !!S.hide; gran.P = GP; gran.setState(n) }, off() { gran.off() }, begin(sec) { gran.begin(sec) },
    info() { return gran.state + ' ' + gran.x.toFixed(1) + ',' + gran.z.toFixed(1) + ' nodes ' + gran.nodes.length + ' links ' + gran.nodes.reduce((s, n) => s + n.e.length, 0) / 2 + ' alone ' + gran.nodes.filter((n) => !n.e.length).length }, keep() { if (S.cz) S.cz.keep = true } },
  hide(id) { this.face(id); enterHide(house.byId[id]) }, unhide() { exitHide() }, light(on) { if (S.torch !== !!on) torchToggle() },
  die(i) { const o = house.things.find((x) => x.death === i); if (o) this.face(o.id); else if (S.mode !== 'walk') this.go('corr'); startDeath(i === 21 ? GDEATH : DEATHS[i - 1], o) },
}
