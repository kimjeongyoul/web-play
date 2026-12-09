// 자정 하숙집: the game itself. First person: no body, only a hand with a flashlight.
// Flow: title -> roam (look, tap a door) -> door (hold = listen, tap = open) -> opening -> pass | death -> card -> roam ... -> end
import { THREE, kit, M, R, setGore, makeFace, makeFigure, makeHand, makeTorch, surfaceTex, wallPiece } from './models.js'
import { ROOMS, buildRoom, disposeRoom } from './rooms.js'
import { DEATHS } from './deaths.js'
import { TEXT, LANGUAGES } from './text.js'
import { audio } from './sound.js'
import { STORY } from './story.js'

const $ = (id) => document.getElementById(id)
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }, lerp = (a, b, k) => a + (b - a) * k
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const START = [0, 1.55, 5.2], EYE = 1.55, BULB = 3.6, BEAM = 46

// ---- save: death book + settings + where the run is
const KEY = 'midnight_house_v1'
const blank = () => ({ book: {}, set: { music: 0.7, sfx: 0.9, lang: (navigator.language || 'en').toLowerCase().startsWith('ko') ? 'ko' : 'en', shake: true, gore: true }, room: 0, deaths: 0, secs: 0 })
function load() { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { const b = blank(); return { ...b, ...s, set: { ...b.set, ...s.set }, book: s.book || {} } } } catch (e) { /* private mode */ } return blank() }
const save = load()
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch (e) { /* private mode */ } }
const urlLang = /[?&]lang=(\w+)/.exec(location.search); if (urlLang && TEXT[urlLang[1]]) save.set.lang = urlLang[1]
const T = (k, v) => { let s = (TEXT[save.set.lang] || TEXT.en)[k] ?? TEXT.en[k] ?? k; if (v) for (const n in v) s = s.replace('{' + n + '}', v[n]); return s }
const bookCount = () => DEATHS.filter((d) => save.book[d.id]).length

// ---- state
const S = { mode: 'title', room: 0, at: -1, t: 0, pos: new THREE.Vector3(...START), yaw: 0, pitch: 0, roll: 0, bob: 0, lean: 0, shake: 0, flash: 0, blackA: 1, blackT: 0, blackV: 1.5,
  listen: false, low: 0, approached: false, paused: false, layout: null, tw: null, op: null, ps: null, dz: null, flick: 0, timers: [], sc: { t: 0, next: 3.5, step: 2 }, fresh: new Set() }
const P = { down: false, id: 0, x: 0, y: 0, x0: 0, y0: 0, t0: 0, drag: false, hit: -1 }
let room = null, hits = []

// ---- scene
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020203); scene.fog = new THREE.Fog(0x020203, 3.5, 14)
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60); camera.rotation.order = 'YXZ'; scene.add(camera)
const amb = new THREE.AmbientLight(0x8a94b0, 0.2); scene.add(amb)
const bulbLight = new THREE.PointLight(0xffb070, BULB, 11, 1.6); bulbLight.position.set(0, 2.5, 2.4); scene.add(bulbLight)
const moon = new THREE.DirectionalLight(0x8fa6d8, 0); moon.position.set(-3, 8, 4); scene.add(moon)
const spot = new THREE.SpotLight(0xfff0cf, BEAM, 15, 0.3, 0.5, 1.4); camera.add(spot, spot.target)
const hand = makeHand(), handBase = new THREE.Vector3(); camera.add(hand)
const face = makeFace(); face.visible = false; face.position.set(0, -0.05, -0.62); camera.add(face)
const figure = makeFigure(); figure.visible = false; scene.add(figure)
// the place the camera wakes up in after a death: same floor and wall as the room, far below it
const stage = new THREE.Group(); stage.position.y = -40; stage.visible = false; scene.add(stage)
const stageLight = new THREE.PointLight(0xffa07a, 2.2, 10, 1.5); stageLight.position.set(0.3, 2.4, 1.3); stage.add(stageLight)
const torch = makeTorch(), torchSpot = new THREE.SpotLight(0xfff0cf, 40, 9, 0.62, 0.6, 1.3); torchSpot.target.position.set(-0.4, 0.5, -1); stage.add(torch, torchSpot, torchSpot.target)
const stageMats = {}
const stageMat = (i) => stageMats[i] || (stageMats[i] = { w: new THREE.MeshLambertMaterial({ map: surfaceTex(...ROOMS[i].wall) }), f: new THREE.MeshLambertMaterial({ map: surfaceTex(ROOMS[i].floor[0], ROOMS[i].floor[1], ROOMS[i].floor[2], 4, 4) }) })
const disposeGroup = (g) => g.traverse((o) => { if (o.geometry) o.geometry.dispose() })
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()

function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h
  camera.fov = clamp(2 * Math.atan(Math.tan(0.52) / camera.aspect) * 180 / PI, 60, 96); camera.updateProjectionMatrix()
  const hh = 0.55 * Math.tan(camera.fov * PI / 360), hw = hh * camera.aspect
  handBase.set(hw * 0.52, -hh * 0.7, -0.55); hand.position.copy(handBase); spot.position.set(handBase.x, handBase.y + 0.03, -0.82); spot.target.position.set(0, 0, -6)
  lensCv.width = Math.max(2, w >> 1); lensCv.height = Math.max(2, h >> 1)
}

// ---- lens: what ends up on the glass during and after a death
const lensCv = $('lens'), lx = lensCv.getContext('2d'), lens = { kind: null, t: 0, s: [] }
function lensStart(kind) { lens.kind = kind; lens.t = 0; lens.s = Array.from({ length: 28 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]) }
function lensDraw(dt) {
  const w = lensCv.width, h = lensCv.height, x = lx; x.clearRect(0, 0, w, h); if (!lens.kind) return
  lens.t += dt; const t = lens.t, s = lens.s, u = Math.min(w, h), k = lens.kind
  if (k === 'blood' || k === 'water') {
    const col = k === 'water' ? '60,110,120' : save.set.gore ? '112,4,6' : '10,10,16'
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
    for (let i = 0; i < 12; i++) { const [a, b, c] = s[i], left = i % 2, py = a * h, len = w * 0.55 * Math.min(1, 0.15 + t * 0.28) * (0.5 + b), th = u * (0.03 + c * 0.05), wob = Math.sin(t * 2 + i) * u * 0.03; x.beginPath(); x.moveTo(left ? 0 : w, py - th); x.quadraticCurveTo(left ? len * 0.5 : w - len * 0.5, py + wob - th * 0.5, left ? len : w - len, py + wob); x.quadraticCurveTo(left ? len * 0.5 : w - len * 0.5, py + wob + th * 0.5, left ? 0 : w, py + th); x.fill() }
  }
}

// ---- rooms
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
function enterRoom(n, keep) {
  if (room) { scene.remove(room.group); disposeRoom(room) }
  S.room = n
  if (!keep || !S.layout) S.layout = shuffle([0, ...ROOMS[n].deaths]).map((id) => ({ death: id, sign: id ? DEATHS[id - 1].sign : null, mark: false }))
  room = buildRoom(n, S.layout); scene.add(room.group)
  hits = room.doors.map((d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.5), M.void); m.visible = false; m.position.set(d.x, 1.3, 0.1); m.userData.i = d.i; room.group.add(m); return m })
  const open = !!room.def.open
  bulbLight.visible = !open; moon.intensity = open ? 0.9 : 0; amb.intensity = open ? 0.5 : 0.2
  stage.visible = false; room.group.visible = true; hand.visible = true; spot.visible = true; figure.visible = false; face.visible = false
  S.pos.set(...START); S.yaw = S.roll = S.lean = 0; S.pitch = camera.aspect < 1 ? -0.14 : 0; S.at = -1; S.listen = false; S.tw = S.op = S.ps = S.dz = null; S.timers.length = 0; S.flick = 0
  S.sc = { t: 0, next: R(3, 5), step: n === 0 && !keep ? 2 : 0 }
  lens.kind = null; audio.listen(null); audio.heart(0); audio.mood(n / 9); audio.box(n >= 6)
  S.mode = 'roam'; ui(); if (!keep) showNote(n)
}
function hitDoor(cx, cy) {
  if (!room) return -1
  ndc.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1); camera.updateMatrixWorld(); ray.setFromCamera(ndc, camera)
  const h = ray.intersectObjects(hits, false); return h.length ? h[0].object.userData.i : -1
}
const later = (sec, fn) => S.timers.push({ at: S.t + sec, fn })

// ---- moving and doors
function tween(to, dur, then) { S.tw = { p0: S.pos.clone(), p1: new THREE.Vector3(...to), yaw0: S.yaw, pitch0: S.pitch, t: 0, dur, then, step: 0 } }
function walkTo(i) { const d = room.doors[i]; S.mode = 'walk'; S.approached = true; ui(); tween([d.x, EYE, 1.5], 0.3 + Math.hypot(d.x - S.pos.x, 1.5 - S.pos.z) * 0.22, () => { S.mode = 'door'; S.at = i; audio.heart(1); ui() }) }
function walkBack() { if (S.mode !== 'door') return; stopListen(); S.mode = 'walk'; S.at = -1; audio.heart(0); ui(); tween(START, 1.0, () => { S.mode = 'roam'; ui() }) }
function startListen() { S.listen = true; audio.listen(room.doors[S.at].sign); audio.duck(2.5, 0.05); audio.heart(1.6) }
function stopListen() { if (!S.listen) return; S.listen = false; audio.listen(null); audio.heart(S.mode === 'door' ? 1 : 0) }
function openDoor(i) {
  if (S.mode !== 'door' || i < 0) return
  stopListen(); S.mode = 'opening'; S.op = { d: room.doors[i], t: 0, wait: R(1.5, 2.7) }; S.yaw = S.yaw * 0.3; ui(); audio.play('creakSlow'); audio.duck(3); audio.heart(1.9)
}
function nextRoom() {
  save.secs = Math.round(save.secs); if (S.room >= 9) { ending(); return }
  save.room = S.room + 1; store(); S.layout = null; enterRoom(S.room + 1); S.blackA = 1; S.blackT = 0; S.blackV = 1.2
}

// ---- scares: silence -> small sound -> fake -> real, at random gaps
function small() { audio.play(pick(['stepsAbove', 'whisper', 'thump', 'creakSlow', 'drip']), 1, R(-0.8, 0.8)); if (Math.random() < 0.5) S.flick = 0.5 }
function fake() {
  const k = Math.floor(Math.random() * 3)
  if (k === 0) { audio.play('swell'); audio.duck(3.2); audio.heart(1.8); later(3.4, () => audio.heart(S.mode === 'door' ? 1 : 0)) }
  else if (k === 1) { S.flick = 0.9; audio.play('flick'); later(0.45, () => { const an = S.yaw + (Math.random() < 0.5 ? 0.45 : -0.45); figure.position.set(clamp(S.pos.x - Math.sin(an) * 3, -3, 3), 0, Math.max(0.6, S.pos.z - Math.cos(an) * 3)); figure.rotation.y = an; figure.visible = true; later(0.4, () => { figure.visible = false }) }) }
  else { const d = pick(room.doors); d.shake = 0.9; audio.play('rattle', 1, d.x / 2); S.shake = Math.max(S.shake, 0.2) }
}
function real() { face.visible = true; face.rotation.z = R(-0.2, 0.2); audio.play('stinger'); S.shake = 1; S.flash = 0.3; S.flick = 0.6; audio.heart(2.2); later(0.34, () => { face.visible = false }); later(3, () => audio.heart(S.mode === 'door' ? 1 : 0)) }
function scareTick(dt) {
  const c = S.sc; c.t += dt; if (c.t < c.next) return; c.t = 0
  if (c.step === 0) { audio.duck(4); c.step = 1; c.next = R(3, 5) }
  else if (c.step === 1) { small(); c.step = Math.random() < 0.35 ? 1 : 2; c.next = R(5, 9) }
  else if (c.step === 2) { fake(); c.step = 3; c.next = R(5, 11) }
  else if (Math.random() < 0.55) { real(); c.step = 0; c.next = R(9, 16) }
  else { if (Math.random() < 0.5) fake(); else small(); c.next = R(4, 9) }
}

// ---- death: half a second of something in the face, a cut, then the view from the floor
function startDeath(d, door) {
  clearTimeout(noteTimer); $('note').classList.add('hide')
  stopListen(); S.mode = 'death'; S.tw = S.op = null; S.timers.length = 0; face.visible = figure.visible = false
  const first = !save.book[d.id]; save.book[d.id] = (save.book[d.id] || 0) + 1; save.deaths++; if (first) S.fresh.add(d.id); store()
  if (door) { door.pivot.rotation.y = 1.5; door.open = 1.5; if (door.death === d.id) S.layout[door.i].mark = true }
  const k = kit(); d.kill(k); const dx = door ? door.x : 0; k.g.position.set(dx, 0, -1.3); scene.add(k.g)
  S.dz = { d, first, t: 0, kg: k.g, dx, phase: 0, q: d.sfx.map(([n, at]) => ({ n, at: at + 0.12 })), once: new Set(), tick: null, sg: null, p0: S.pos.clone(), pitch0: S.pitch, yaw0: S.yaw, cardAt: 0 }
  audio.listen(null); audio.heart(0); audio.play('bang'); audio.play('gasp'); later(0.12, () => audio.play('scream')); S.shake = 1.2; S.flash = 0.45; ui()
}
function buildStage(d) {
  const a = kit(), m = stageMat(S.room), fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), m.f); fl.rotation.x = -PI / 2; fl.position.z = 0.5; a.g.add(fl, wallPiece(m.w, -5, 5, 0, 3.4, -2))
  if (!ROOMS[S.room].open) { const c = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), M.dark); c.rotation.x = PI / 2; c.position.set(0, 3.4, 0.5); a.g.add(c) }
  const tick = d.after(a); stage.add(a.g); stage.visible = true; room.group.visible = false; hand.visible = false; spot.visible = false; bulbLight.visible = false
  return { g: a.g, tick }
}
function afterCam(d, t) {
  const o = stage.position.y, w = Math.sin(t * 1.7) * 0.01; let p, l, roll
  if (d.cam === 'side') { p = [1.0, 0.14 + w, 2.3]; l = [-0.1, 0.55, -0.6]; roll = 1.25 - 0.5 * Math.exp(-t * 5) * Math.cos(t * 14) }
  else if (d.cam === 'up') { p = [0.2, 0.12, 1.5]; l = [Math.sin(t * 0.6) * 0.1, 1.7, -0.5]; roll = -0.25 + w * 3 }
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
    if (t >= 0.55) { z.phase = 1; S.blackA = S.blackT = 1; scene.remove(g); disposeGroup(g); z.kg = null; const st = buildStage(d); z.sg = st.g; z.tick = st.tick }
    return
  }
  const at = t - 1.25; if (at < 0) return
  if (z.phase === 1) { z.phase = 2; S.blackT = 0; S.blackV = 4; audio.play('roll') }
  afterCam(d, at)
  if (z.tick) z.tick(at, (when, name) => { const key = name + when; if (!z.once.has(key)) { z.once.add(key); audio.play(name) } })
  if (at > 3.3 && S.mode === 'death') showCard()
}
function showCard() {
  const z = S.dz; S.mode = 'card'; z.cardAt = z.t; S.blackT = 0.42; S.blackV = 0.5; $('black').style.background = save.set.gore ? '#2a0000' : '#000'
  $('dcTop').textContent = T('dead'); $('dcName').textContent = T('d' + z.d.id); $('dcNew').textContent = T('newTag'); $('dcNew').classList.toggle('hide', !z.first)
  $('dcCount').textContent = T('collected', { n: bookCount() }); $('dcTap').textContent = T('tapNext')
  const c = $('deathCard'); c.classList.remove('hide', 'tap'); setTimeout(() => c.classList.add('tap'), 800); audio.play('card'); if (z.first) audio.play('newcard'); ui()
}
function retry() {
  const z = S.dz; if (z && z.sg) { stage.remove(z.sg); disposeGroup(z.sg) } if (z && z.kg) { scene.remove(z.kg); disposeGroup(z.kg) }
  $('deathCard').classList.add('hide'); $('black').style.background = '#000'; enterRoom(S.room, true); S.blackA = 1; S.blackT = 0; S.blackV = 1.5
}

// ---- screens
function ui() {
  const m = S.mode; $('hud').classList.toggle('hide', m === 'title' || m === 'story' || m === 'end' || m === 'death'); $('act').classList.toggle('hide', m !== 'door')
  const hint = $('hint'), showHint = S.room < 2 && (m === 'roam' || m === 'door'); hint.classList.toggle('hide', !showHint); hint.classList.toggle('up', m === 'door')
  if (showHint) hint.textContent = m === 'door' ? T('hintListen') : S.approached ? T('hintSign') : T('hintTap')
  $('roomNo').textContent = T('room', { n: S.room + 1 }); $('roomName').textContent = T('r' + (S.room + 1)); $('bookN').textContent = bookCount()
}
function applyText() {
  document.documentElement.lang = save.set.lang
  const set = { t1: 'title1', t2: 'title2', tSub: 'sub', tBookText: 'book', tSetText: 'settings', openBtn: 'open', backBtn: 'back', bookClose: 'close', panelClose: 'close', bookTitle: 'book', bookHint: 'bookHint', panelTitle: 'settings', endTitle: 'endTitle', endDeathsL: 'endDeaths', endBookL: 'endBook', replayBtn: 'replay', endBookBtn: 'book' }
  for (const id in set) $(id).textContent = T(set[id])
  $('tapStart').textContent = T(save.room > 0 ? 'cont' : 'start'); ui()
}
function applySet() { audio.vol.music = save.set.music; audio.vol.sfx = save.set.sfx; audio.apply(); setGore(save.set.gore); store() }
const clockText = () => { const m = Math.min(359, Math.floor(save.secs / 2)); return '0' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') }
const ST = () => STORY[save.set.lang] || STORY.en
let noteTimer = 0
const hideNote = () => { clearTimeout(noteTimer); $('note').classList.add('hide') }
function showNote(n) { clearTimeout(noteTimer); const el = $('note'); el.textContent = ST().notes[n] || ''; el.classList.remove('hide'); noteTimer = setTimeout(() => el.classList.add('hide'), 6500) }
function intro(then) {
  audio.unlock(); const lines = ST().intro; let i = 0; const box = $('story'), p = $('storyText')
  $('title').classList.add('hide'); $('storyTap').textContent = T('tapNext'); box.classList.remove('hide'); S.mode = 'story'
  const show = () => { p.textContent = lines[i]; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '' }
  const next = (e) => { e && e.stopPropagation(); i++; if (i < lines.length) { audio.play(i === lines.length - 1 ? 'thump' : 'creakSlow'); show(); return } box.removeEventListener('click', next); box.classList.add('hide'); then() }
  show(); box.addEventListener('click', next)
}
function start() {
  if (S.mode === 'story') return
  if (save.room === 0 && !save.introSeen) { save.introSeen = 1; store(); intro(start); return }
  audio.unlock(); $('title').classList.add('hide'); $('end').classList.add('hide'); $('black').style.background = '#000'
  S.layout = null; enterRoom(clamp(save.room, 0, 9)); S.sc = { t: 0, next: 3.5, step: 2 }; S.blackA = 1; S.blackT = 0; S.blackV = 0.8; audio.play('slam')
}
function home() { closeScreens(); hideNote(); if (room) { S.mode = 'title'; audio.heart(0); audio.listen(null); $('deathCard').classList.add('hide'); if (S.dz) retry(); S.mode = 'title' } $('end').classList.add('hide'); $('title').classList.remove('hide'); $('black').style.background = '#000'; S.blackT = 0; applyText() }
function ending() {
  S.mode = 'end'; const time = clockText(); save.room = 0; store(); audio.heart(0); audio.listen(null); audio.box(false); audio.mood(0); audio.play('dawn')
  $('black').style.background = 'linear-gradient(#1c2440,#b86a4a 70%,#f0c080)'; S.blackA = S.blackT = 1
  const n = bookCount(); $('endSub').textContent = T('endSub', { time }); $('endDeaths').textContent = save.deaths; $('endBook').textContent = n + '/20'; $('endMore').textContent = n < 20 ? T('endMore', { n: 20 - n }) : T('endAll')
  $('endStory').innerHTML = ST().ending.map((l) => l.replace(/[&<>]/g, (c) => '&#' + c.charCodeAt(0) + ';')).join('<br>'); $('note').classList.add('hide')
  $('end').classList.remove('hide'); ui()
}
function newRun() { save.room = 0; save.deaths = 0; save.secs = 0; store() }
// death book: a picture of what killed you, never of you
const thumbs = {}; let rt = null
function thumb(d) {
  if (thumbs[d.id]) return thumbs[d.id]
  const W = 200, H = 150; rt = rt || new THREE.WebGLRenderTarget(W, H); const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a3136)
  sc.add(new THREE.AmbientLight(0xffffff, 1.6)); const dl = new THREE.DirectionalLight(0xffe0c0, 3); dl.position.set(1, 2, 3); sc.add(dl); const rim = new THREE.DirectionalLight(0xa0c0ff, 4); rim.position.set(-2, 1, -2); sc.add(rim)
  const k = kit(); d.kill(k); sc.add(k.g); const box = new THREE.Box3().setFromObject(k.g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length()
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 60); cam.position.set(c.x + s * 0.4, c.y + s * 0.25, c.z + s * 1.15); cam.lookAt(c)
  renderer.setRenderTarget(rt); renderer.render(sc, cam); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H)
  for (let y = 0; y < H; y++) for (let i = 0; i < W * 4; i++) { const v = px[(H - 1 - y) * W * 4 + i]; im.data[y * W * 4 + i] = i % 4 === 3 ? 255 : Math.round(255 * Math.pow(v / 255, 1 / 2.2)) }
  x.putImageData(im, 0, 0); disposeGroup(k.g); return (thumbs[d.id] = cv.toDataURL('image/jpeg', 0.8))
}
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function openBook() {
  S.paused = true; audio.play('page'); $('bookCount').textContent = bookCount() + '/20'; const box = $('cards'); box.textContent = ''
  for (const d of DEATHS) {
    const n = save.book[d.id] || 0, c = el('div', 'card' + (n ? '' : ' lock') + (S.fresh.has(d.id) ? ' new' : '')), pic = el('div', 'pic', n ? '' : '?')
    if (n) pic.style.backgroundImage = `url(${thumb(d)})`
    c.append(pic, el('span', 'no', String(d.id).padStart(2, '0'))); if (n) c.append(el('span', 'cnt', T('seen', { n }))); c.append(el('b', '', n ? T('d' + d.id) : T('unknown')), el('small', '', T('r' + Math.ceil(d.id / 2)))); box.append(c)
  }
  S.fresh.clear(); $('book').classList.remove('hide')
}
function openPanel() {
  S.paused = true; audio.play('click'); const body = $('panelBody'); body.textContent = ''
  const row = (label, ctl, wide) => { const r = el('div', 'row' + (wide ? ' wide' : '')); if (label) r.append(el('span', '', label)); r.append(ctl); body.append(r) }
  const range = (key) => { const i = el('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.value = save.set[key]; i.oninput = () => { save.set[key] = +i.value; applySet() }; i.onchange = () => audio.play('click'); return i }
  const tog = (text, fn) => { const b = el('button', 'tog', text); b.onclick = () => { fn(); audio.play('click'); applySet(); applyText(); openPanel() }; return b }
  row(T('music'), range('music')); row(T('sfx'), range('sfx'))
  row(T('language'), tog(LANGUAGES[save.set.lang], () => { const ks = Object.keys(LANGUAGES); save.set.lang = ks[(ks.indexOf(save.set.lang) + 1) % ks.length] }))
  row(T('shake'), tog(T(save.set.shake ? 'on' : 'off'), () => { save.set.shake = !save.set.shake }))
  row(T('gore'), tog(T(save.set.gore ? 'strong' : 'weak'), () => { save.set.gore = !save.set.gore; for (const k in thumbs) delete thumbs[k] }))
  row(T('full'), tog(T(document.fullscreenElement ? 'on' : 'off'), () => { try { if (document.fullscreenElement) document.exitFullscreen(); else { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}) } } catch (e) { /* not allowed here */ } }))
  if (S.mode !== 'title') {
    const b = el('button', 'sub', T('restart')); b.onclick = () => { closeScreens(); newRun(); $('deathCard').classList.add('hide'); start() }; row('', b, true)
    const h = el('button', 'sub', T('home')); h.onclick = home; row('', h, true)
  }
  $('panel').classList.remove('hide')
}
function closeScreens() { $('book').classList.add('hide'); $('panel').classList.add('hide'); S.paused = false }

// ---- input: drag = look, tap a door = walk up / open, hold on the door in front of you = listen
canvas.addEventListener('pointerdown', (e) => {
  if (S.paused || P.down) return; audio.unlock()
  P.down = true; P.id = e.pointerId; P.x0 = P.x = e.clientX; P.y0 = P.y = e.clientY; P.t0 = performance.now(); P.drag = false; P.hit = hitDoor(e.clientX, e.clientY)
  try { canvas.setPointerCapture(e.pointerId) } catch (err) { /* synthetic pointer */ }
})
canvas.addEventListener('pointermove', (e) => {
  if (!P.down || e.pointerId !== P.id) return
  const dx = e.clientX - P.x, dy = e.clientY - P.y; P.x = e.clientX; P.y = e.clientY
  if (!P.drag && Math.hypot(P.x - P.x0, P.y - P.y0) > 12) P.drag = true
  if (P.drag && !S.listen && (S.mode === 'roam' || S.mode === 'door')) { S.yaw = clamp(S.yaw - dx * 0.005, -1.25, 1.25); S.pitch = clamp(S.pitch - dy * 0.005, -0.75, 0.6) }
})
function pointerUp(e) {
  if (!P.down || e.pointerId !== P.id) return; P.down = false
  if (S.listen) { stopListen(); return }
  if (P.drag || performance.now() - P.t0 > 450 || S.paused) return
  if (S.mode === 'card') { if (S.dz.t - S.dz.cardAt > 0.8) retry() }
  else if (P.hit >= 0 && S.mode === 'door' && S.at === P.hit) openDoor(P.hit)
  else if (P.hit >= 0 && (S.mode === 'roam' || S.mode === 'door')) walkTo(P.hit)
}
canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', pointerUp)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'e' && S.listen) stopListen() })
window.addEventListener('keydown', (e) => {
  if (S.paused) { if (e.key === 'Escape') closeScreens(); return }
  if (S.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) start()
  else if (S.mode === 'card' && (e.key === 'Enter' || e.key === ' ') && S.dz.t - S.dz.cardAt > 0.8) retry()
  else if (S.mode === 'door' && (e.key === 'Enter' || e.key === ' ')) openDoor(S.at)
  else if (S.mode === 'door' && (e.key === 'Escape' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')) walkBack()
  else if ((S.mode === 'roam' || S.mode === 'door') && room) {
    // keyboard: 1 2 3 = that door, A/D or arrows = next door, W/ArrowUp = walk up, hold E = listen
    const n = room.doors.length, k = e.key.toLowerCase(), cur = S.at >= 0 ? S.at : 1
    if (k >= '1' && k <= String(n)) walkTo(+k - 1)
    else if (k === 'a' || k === 'arrowleft') walkTo(Math.max(0, S.at >= 0 ? cur - 1 : 0))
    else if (k === 'd' || k === 'arrowright') walkTo(Math.min(n - 1, S.at >= 0 ? cur + 1 : n - 1))
    else if ((k === 'w' || k === 'arrowup') && S.mode === 'roam') walkTo(1)
    else if (k === 'e' && S.mode === 'door' && !S.listen && !e.repeat) startListen()
  }
  else if ((S.mode === 'roam' || S.mode === 'door') && '123'.includes(e.key)) { if (S.at === +e.key - 1) openDoor(S.at); else walkTo(+e.key - 1) }
})
const on = (id, fn) => $(id).addEventListener('click', (e) => { e.stopPropagation(); fn() })
$('title').addEventListener('click', start)
on('tBook', openBook); on('tSet', openPanel); on('bookBtn', openBook); on('setBtn', openPanel); on('bookClose', () => { audio.play('click'); closeScreens() }); on('panelClose', () => { audio.play('click'); closeScreens() })
on('openBtn', () => openDoor(S.at)); on('backBtn', walkBack); on('replayBtn', () => { newRun(); start() }); on('endBookBtn', openBook)
window.addEventListener('resize', resize)
document.addEventListener('visibilitychange', () => { audio.vol.live = !document.hidden; audio.apply() })

// ---- frame
let last = performance.now(), clockShown = ''
function update(dt) {
  const m = S.mode; S.t += dt
  for (let i = S.timers.length - 1; i >= 0; i--) if (S.t >= S.timers[i].at) S.timers.splice(i, 1)[0].fn()
  if (room && room.group.visible) {
    room.tick(S.t)
    for (const d of room.doors) if (d.shake > 0) { d.shake -= dt; d.pivot.rotation.y = (d.open || 0) + Math.sin(S.t * 70) * 0.025 * Math.max(0, d.shake) }
    S.flick = Math.max(0, S.flick - dt); const lit = S.flick > 0 ? (Math.random() < 0.55 ? 0.04 : 1) : 1 + Math.sin(S.t * 13) * 0.03
    bulbLight.intensity = BULB * lit; if (room.bulb) room.bulb.visible = lit > 0.5
    spot.intensity = BEAM * Math.pow(clamp(S.pos.z / 5.2, 0.2, 1), 1.3) * (S.flick > 0 && Math.random() < 0.3 ? 0.2 : 1)
  }
  if (m === 'roam' || m === 'door' || m === 'walk') { save.secs += dt; scareTick(dt) }
  if (m === 'door' && P.down && !P.drag && !S.listen && P.hit === S.at && performance.now() - P.t0 > 300) startListen()
  if (S.tw) {
    const w = S.tw; w.t += dt; const k = ease(w.t / w.dur); S.pos.lerpVectors(w.p0, w.p1, k); S.yaw = lerp(w.yaw0, 0, k); S.pitch = lerp(w.pitch0, 0, k); S.bob = Math.abs(Math.sin(w.t * 8)) * 0.035
    if (Math.floor(w.t / 0.39) > w.step) { w.step++; audio.play('step') }
    if (w.t >= w.dur) { S.tw = null; S.bob = 0; if (w.then) w.then() }
  }
  if (m === 'opening') {
    const o = S.op; o.t += dt; o.d.pivot.rotation.y = ease(o.t / 1.4) * 0.3
    if (o.t >= o.wait) { S.op = null; if (o.d.death) startDeath(DEATHS[o.d.death - 1], o.d); else { S.mode = 'pass'; S.ps = { d: o.d, t: 0, step: 0 }; audio.play('creak'); audio.heart(0) } }
  } else if (m === 'pass') {
    const p = S.ps; p.t += dt; p.d.pivot.rotation.y = 0.3 + ease(p.t / 0.6) * 1.2; S.pos.z = 1.5 - ease((p.t - 0.4) / 1.3) * 2.3; S.bob = p.t > 0.4 ? Math.abs(Math.sin(p.t * 8)) * 0.035 : 0
    if (p.t > 0.4 && Math.floor(p.t / 0.39) > p.step) { p.step++; audio.play('step') }
    if (p.t > 0.9) { S.blackT = 1; S.blackV = 1.6; if (S.room >= 9) $('black').style.background = '#f0c080' }
    if (p.t > 1.8) { S.ps = null; S.bob = 0; nextRoom() }
  } else if (m === 'death' || m === 'card') deathTick(dt)
  S.lean += ((S.listen ? 1 : 0) - S.lean) * Math.min(1, dt * 5); S.shake *= Math.exp(-dt * 5); S.flash *= Math.exp(-dt * 7)
  if (!(S.dz && S.dz.phase === 2)) {
    const br = Math.sin(S.t * 1.5) * 0.006, sh = save.set.shake ? S.shake : 0, L = S.lean
    camera.position.set(S.pos.x + (Math.random() - 0.5) * 0.04 * sh, S.pos.y + br + S.bob, S.pos.z - L * 0.6)
    camera.rotation.set(S.pitch + br * 0.6 + (Math.random() - 0.5) * 0.1 * sh, S.yaw + L * 0.45 + (Math.random() - 0.5) * 0.1 * sh, S.roll + L * 0.22)
    S.low += ((m === 'door' || m === 'opening' ? 1 : 0) - S.low) * Math.min(1, dt * 4); hand.position.set(handBase.x * (1 + S.low * 0.25) + Math.sin(S.t * 0.75) * 0.004, handBase.y * (1 + S.low * 0.22) + Math.sin(S.t * 1.5) * 0.008 - S.bob * 0.6 + L * 0.06, handBase.z); hand.rotation.z = Math.sin(S.t * 0.9) * 0.025
  }
  const dv = S.blackT - S.blackA; S.blackA += clamp(dv, -dt * S.blackV, dt * S.blackV)
  $('black').style.opacity = Math.max(S.blackA, S.lean * 0.3).toFixed(3); $('flash').style.opacity = S.flash.toFixed(3)
  const ct = clockText(); if (ct !== clockShown) { clockShown = ct; $('clock').textContent = ct }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!S.paused) { if (S.mode === 'title') { S.t += dt; if (room) room.tick(S.t); S.yaw = Math.sin(S.t * 0.2) * 0.25; camera.position.set(-1.5, EYE + Math.sin(S.t * 1.5) * 0.006, 5.8); camera.rotation.set(-0.16, S.yaw - 0.32, 0); bulbLight.intensity = BULB * (Math.sin(S.t * 3.1) + Math.sin(S.t * 7.3) > 1.6 ? 0.05 : 1); const dv = S.blackT - S.blackA; S.blackA += clamp(dv, -dt, dt); $('black').style.opacity = S.blackA.toFixed(3) } else update(dt) }
  renderer.render(scene, camera); lensDraw(S.paused ? 0 : dt)
}

// ---- go
setGore(save.set.gore); audio.vol.music = save.set.music; audio.vol.sfx = save.set.sfx
resize(); enterRoom(0); hideNote(); S.mode = 'title'; $('title').classList.remove('hide'); applyText(); requestAnimationFrame(frame)
const bridge = window.bridge
if (bridge && bridge.initialize) bridge.initialize().then(() => { try { bridge.platform.sendMessage('game_ready') } catch (e) { /* older bridge */ } }).catch(() => {})
// debug hook for screenshots and checks
window.__mh = { home,
  state: S, save, audio,
  goRoom(n) { $('title').classList.add('hide'); $('end').classList.add('hide'); $('deathCard').classList.add('hide'); if (S.dz) retry(); S.layout = null; enterRoom(clamp(n - 1, 0, 9)); S.blackA = S.blackT = 0; S.sc.next = 99 },
  die(i) { if (S.mode === 'title' || S.mode === 'end' || S.dz) this.goRoom(S.room + 1); const d = DEATHS[i - 1]; startDeath(d, room.doors.find((x) => x.death === d.id) || room.doors[1]) },
  walk(i) { walkTo(i) }, open() { openDoor(S.at) }, back() { walkBack() }, book: openBook, settings: openPanel, close: closeScreens, end: ending,
}
