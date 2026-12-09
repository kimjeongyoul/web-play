// 자정 하숙집: every model and texture is made in code. Shared building kit for rooms, the first-person hand, and the death scenes.
import * as THREE from './vendor/three.module.min.js'
export { THREE }
const PI = Math.PI, PI2 = PI * 2
export const R = (a, b) => a + Math.random() * (b - a)
// every surface carries the same stain map (clean flat colour is banned) and every colour is pulled toward faded brown
const grimeMap = tex(64, 64, (x, w, h) => {
  x.fillStyle = '#b9b4a6'; x.fillRect(0, 0, w, h)
  for (let i = 0; i < 380; i++) { const v = Math.floor(R(70, 215)); x.fillStyle = `rgba(${v},${v - 4},${v - 16},${R(0.15, 0.5)})`; x.fillRect(Math.floor(R(0, w)), Math.floor(R(0, h)), Math.ceil(R(0.5, 3)), Math.ceil(R(0.5, 3))) }
  grime(x, w, h, 16, 'rgba(22,16,6,', 4, 20)
  for (let i = 0; i < 5; i++) { const px = R(0, w), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(30,24,10,.4)'); g.addColorStop(R(0.4, 0.9), 'rgba(30,24,10,0)'); x.fillStyle = g; x.fillRect(px, 0, R(1, 3), h) }
  x.fillStyle = 'rgba(38,50,24,.5)'; for (let i = 0; i < 26; i++) x.fillRect(Math.floor(R(0, w)), Math.floor(h - R(0, 14)), 1, 1)
  x.strokeStyle = 'rgba(235,228,205,.3)'; x.lineWidth = 1; for (let i = 0; i < 6; i++) { const px = R(0, w), py = R(0, h); x.beginPath(); x.moveTo(px, py); x.lineTo(px + R(-12, 12), py + R(-12, 12)); x.stroke() }
})
grimeMap.magFilter = THREE.NearestFilter
const tone = (c) => { const k = new THREE.Color(c), h = {}; k.getHSL(h); k.setHSL(h.h, h.s * 0.5, h.l * 0.8); k.r *= 1.03; k.b *= 0.84; return k }
const L = (color, o = {}) => new THREE.MeshLambertMaterial({ color: tone(color), map: grimeMap, flatShading: true, ...o })
// named materials. blood / flesh change with the gore setting (strong = red, weak = dark ink).
export const M = {
  skin: L(0xb89a82), sleeve: L(0x16181c), white: L(0xcfc9b8), black: L(0x0c0c10),
  blood: L(0x4a0505, { emissive: 0x0c0000 }), flesh: L(0x7a1c14, { emissive: 0x100200 }), char: L(0x15120f), metal: L(0x8e9296), wood: L(0x5a3a22), dark: L(0x2a1c12),
  ice: L(0xbfe6ff, { transparent: true, opacity: 0.5, emissive: 0x16303a }), void: new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide }),
}
export function setGore(strong) {
  M.blood.color.set(strong ? 0x420404 : 0x0d0d14); M.blood.emissive.set(strong ? 0x0c0000 : 0x000000)
  M.flesh.color.set(strong ? 0x5e140e : 0x16161d); M.flesh.emissive.set(strong ? 0x100200 : 0x000000)
}
const cache = new Map()
export function matOf(c) {
  if (c && c.isMaterial) return c
  if (typeof c === 'string' && c[0] !== '#') return M[c]
  let m = cache.get(c)
  if (!m) { m = typeof c === 'string' ? new THREE.MeshBasicMaterial({ color: c }) : L(c); cache.set(c, m) }
  return m
}
function put(o, x = 0, y = 0, z = 0, rot) { o.position.set(x, y, z); if (rot) o.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); return o }
const mesh = (geo, c) => new THREE.Mesh(geo, matOf(c))
let layer = 0
// a kit adds parts to one group; every call returns the part so it can be moved later
export function kit(g = new THREE.Group()) {
  const a = {
    g,
    add(o, x, y, z, rot, s) { put(o, x, y, z, rot); if (s) o.scale.setScalar(s); g.add(o); return o },
    G(x, y, z, rot) { const k = kit(); put(k.g, x, y, z, rot); g.add(k.g); return k },
    B(w, h, d, c, x, y, z, rot) { return a.add(mesh(new THREE.BoxGeometry(w, h, d), c), x, y, z, rot) },
    C(rt, rb, h, c, x, y, z, rot, seg = 7) { return a.add(mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c), x, y, z, rot) },
    S(r, c, x, y, z, sc) { const m = a.add(mesh(new THREE.SphereGeometry(r, 7, 5), c), x, y, z); if (sc) m.scale.set(sc[0], sc[1], sc[2]); return m },
    K(r, h, c, x, y, z, rot, seg = 5) { return a.add(mesh(new THREE.ConeGeometry(r, h, seg), c), x, y, z, rot) },
    T(R0, r, c, x, y, z, rot) { return a.add(mesh(new THREE.TorusGeometry(R0, r, 5, 9), c), x, y, z, rot) },
    D(r, c, x, y, z, rot = [-PI / 2]) { return a.add(mesh(new THREE.CircleGeometry(r, 9), c), x, y, z, rot) },
    // floor blood: a few overlapping discs, each on its own thin layer so they never flicker
    pool(x, z, r, c = 'blood') { const p = kit(); p.D(r, c, 0, 0, 0); for (let i = 0; i < 6; i++) { const an = R(0, PI2); p.D(r * R(0.3, 0.6), c, Math.cos(an) * r * 0.75, 0.0005 * i, Math.sin(an) * r * 0.75) } return a.add(p.g, x, 0.012 + (layer = (layer + 1) % 20) * 0.0012, z) },
    drops(x, z, n, rad, c = 'blood') { for (let i = 0; i < n; i++) { const an = R(0, PI2), d = R(0.1, rad); a.D(R(0.02, 0.07), c, x + Math.cos(an) * d, 0.011, z + Math.sin(an) * d) } },
    // wall blood on the stage back wall (z = -2): blot + runs + spray
    splat(x, y, r, z = -1.975, c = 'blood') {
      const p = kit(); p.D(r, c, 0, 0, 0, [0, 0, 0])
      for (let i = 0; i < 7; i++) { const an = R(0, PI2); p.D(r * R(0.25, 0.55), c, Math.cos(an) * r * 0.8, Math.sin(an) * r * 0.8, 0.001 * i, [0, 0, 0]) }
      for (let i = 0; i < 5; i++) { const dx = R(-r, r), len = R(0.3, 1.1) * Math.min(1, y); p.B(R(0.025, 0.06), len, 0.004, c, dx, -len / 2 - r * 0.3, 0.001) }
      for (let i = 0; i < 9; i++) { const an = R(0, PI2), d = r * R(1.2, 2.2); p.D(R(0.02, 0.06), c, Math.cos(an) * d, Math.sin(an) * d, 0.001, [0, 0, 0]) }
      return a.add(p.g, x, y, z + (layer = (layer + 1) % 20) * 0.001)
    },
    trail(x1, z1, x2, z2, w, c = 'blood') { const n = 9, an = Math.atan2(x2 - x1, z2 - z1); for (let i = 0; i < n; i++) { const t = i / (n - 1), m = a.add(mesh(new THREE.PlaneGeometry(w * R(0.6, 1.1), Math.hypot(x2 - x1, z2 - z1) / n * 1.5), c), x1 + (x2 - x1) * t + R(-0.05, 0.05), 0.011 + i * 0.0004, z1 + (z2 - z1) * t); m.rotation.set(-PI / 2, 0, an + R(-0.15, 0.15)) } },
    drip(x, y, z, len, c = 'blood') { return a.C(0.018, 0.012, len, c, x, y - len / 2, z, null, 6) },
    sprite(tex, color, x, y, z, s, op = 0.6) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: op, depthWrite: false })); sp.scale.set(s, s, 1); return a.add(sp, x, y, z) },
  }
  return a
}
// ---- the two visitors
export function makeFace() { // real scare: fills the view for a third of a second
  const a = kit(), W = '#a8a08a', K = '#000000'
  a.S(0.5, W, 0, 0, 0, [0.82, 1.15, 0.7]); a.S(0.13, K, -0.17, 0.12, 0.3, [1, 1.3, 0.5]); a.S(0.13, K, 0.17, 0.12, 0.3, [1, 1.3, 0.5])
  a.S(0.03, '#ffffff', -0.17, 0.1, 0.36); a.S(0.03, '#ffffff', 0.17, 0.1, 0.36)
  a.S(0.16, K, 0, -0.3, 0.27, [0.8, 1.5, 0.5]); a.B(1.3, 1.6, 0.3, K, 0, 0.3, -0.3); a.B(0.22, 1.5, 0.1, K, -0.42, -0.3, 0.12); a.B(0.22, 1.5, 0.1, K, 0.45, -0.25, 0.12)
  return a.g
}
export function makeFigure() { // fake scare: a tall thin shape that is gone when you look twice
  const a = kit(), K = '#020203'
  a.C(0.16, 0.2, 1.9, K, 0, 0.95, 0); a.S(0.2, K, 0, 2.0, 0, [0.9, 1.25, 0.9]); a.C(0.045, 0.03, 1.5, K, -0.24, 1.05, 0); a.C(0.045, 0.03, 1.5, K, 0.24, 1.05, 0)
  a.S(0.022, '#ffffff', -0.07, 2.04, 0.17); a.S(0.022, '#ffffff', 0.07, 2.04, 0.17)
  return a.g
}
// ---- textures
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t
}
function grime(x, w, h, n = 26, dark = 'rgba(0,0,0,', r0 = 8, r1 = 46) {
  for (let i = 0; i < n; i++) { const r = R(r0, r1), px = R(0, w), py = R(0, h), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, dark + R(0.05, 0.22) + ')'); g.addColorStop(1, dark + '0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2) }
}
// water runs from the top, plaster showing where the paper peeled, mould along the bottom, scratches
function wear(x, w, h) {
  for (let i = 0; i < 9; i++) { const px = R(0, w), len = R(0.3, 1) * h, g = x.createLinearGradient(0, 0, 0, len); g.addColorStop(0, 'rgba(24,18,8,.5)'); g.addColorStop(1, 'rgba(24,18,8,0)'); x.fillStyle = g; x.fillRect(px, 0, R(2, 9), len) }
  for (let i = 0; i < 5; i++) { const px = R(0, w), py = R(0, h), r = R(8, 26); x.beginPath(); for (let k = 0; k < 7; k++) { const an = k / 7 * PI2, rr = r * R(0.5, 1.2); x.lineTo(px + Math.cos(an) * rr, py + Math.sin(an) * rr * 1.4) } x.closePath(); x.fillStyle = 'rgba(96,90,74,.75)'; x.fill(); x.strokeStyle = 'rgba(14,10,4,.6)'; x.lineWidth = 2; x.stroke() }
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(${Math.floor(R(14, 40))},${Math.floor(R(30, 52))},18,${R(0.2, 0.6)})`; const r = R(1, 4); x.fillRect(R(0, w), h - R(0, 1) * R(0, 70), r, r) }
  x.strokeStyle = 'rgba(8,6,2,.45)'; x.lineWidth = 1; for (let i = 0; i < 10; i++) { const px = R(0, w), py = R(0, h); x.beginPath(); x.moveTo(px, py); x.lineTo(px + R(-40, 40), py + R(-40, 40)); x.stroke() }
  x.fillStyle = 'rgba(10,8,4,.18)'; x.fillRect(0, 0, w, h)
}
export function surfaceTex(kind, base, line, rx = 1, ry = 1) {
  return tex(256, 256, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = line; x.fillStyle = line; x.lineWidth = 2
    if (kind === 'stripe') for (let i = 0; i < 8; i++) { x.globalAlpha = 0.5; x.fillRect(i * 32 + 12, 0, 8, h); x.globalAlpha = 0.7; for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(i * 32 + 16 + 16, j * 32 + (i % 2) * 16 + 8, 3, 0, PI2); x.fill() } }
    if (kind === 'tile') for (let i = 0; i <= 4; i++) { x.fillRect(i * 64 - 1, 0, 3, h); x.fillRect(0, i * 64 - 1, w, 3) }
    if (kind === 'brick') for (let j = 0; j < 8; j++) { x.fillRect(0, j * 32, w, 3); for (let i = 0; i < 4; i++) x.fillRect(i * 64 + (j % 2) * 32, j * 32, 3, 32) }
    if (kind === 'plank') for (let i = 0; i < 6; i++) { x.fillRect(0, i * 43, w, 2); x.globalAlpha = 0.35; for (let k = 0; k < 5; k++) x.fillRect(R(0, w), i * 43 + R(4, 38), R(20, 70), 1); x.globalAlpha = 1; x.fillRect((i * 97) % w, i * 43, 2, 43) }
    if (kind === 'dirt') { x.globalAlpha = 0.5; for (let i = 0; i < 300; i++) x.fillRect(R(0, w), R(0, h), R(1, 4), R(1, 3)) }
    x.globalAlpha = 1; grime(x, w, h, 40); wear(x, w, h)
  }, rx, ry)
}
export function doorTex(base, label) {
  return tex(128, 256, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h)
    x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 1; i < 5; i++) x.fillRect(i * 25.6, 0, 2, h)
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 4; x.strokeRect(14, 62, w - 28, 70); x.strokeRect(14, 150, w - 28, 88)
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 2; x.strokeRect(17, 65, w - 34, 64); x.strokeRect(17, 153, w - 34, 82)
    grime(x, w, h, 22); wear(x, w, h)
    const g = x.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
    if (label) { x.fillStyle = '#c9b77a'; x.fillRect(38, 22, 52, 28); x.fillStyle = '#1a1208'; x.font = 'bold 22px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 64, 37) }
  })
}
export const softTex = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64) })
export const waveTex = tex(64, 64, (x) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; for (const ox of [18, 34, 50]) { x.beginPath(); x.moveTo(ox, 58); x.bezierCurveTo(ox - 12, 44, ox + 12, 30, ox, 16); x.bezierCurveTo(ox - 6, 10, ox + 4, 8, ox, 4); x.stroke() } })
export const frostTex = tex(128, 256, (x, w, h) => {
  x.strokeStyle = 'rgba(215,240,255,.85)'; x.lineWidth = 1.4
  for (let i = 0; i < 130; i++) { const e = Math.floor(R(0, 4)), px = e === 0 ? R(0, 30) : e === 1 ? R(w - 30, w) : R(0, w), py = e === 2 ? R(0, 50) : e === 3 ? R(h - 70, h) : R(0, h), an = R(0, PI2), l = R(6, 22); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.moveTo(px + Math.cos(an) * l * 0.5, py + Math.sin(an) * l * 0.5); x.lineTo(px + Math.cos(an + 1) * l * 0.8, py + Math.sin(an + 1) * l * 0.8); x.stroke() }
  const g = x.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, 150); g.addColorStop(0, 'rgba(200,235,255,0)'); g.addColorStop(1, 'rgba(200,235,255,.5)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
})
export const handTex = tex(64, 64, (x) => { x.fillStyle = '#7a0b0b'; x.beginPath(); x.ellipse(32, 42, 13, 15, 0, 0, PI2); x.fill(); for (const [dx, l, an] of [[-17, 20, -0.5], [-8, 27, -0.15], [1, 29, 0.05], [10, 26, 0.25], [19, 16, 0.9]]) { x.save(); x.translate(32 + dx * 0.7, 34); x.rotate(an); x.fillRect(-3.5, -l, 7, l); x.restore() } x.fillRect(27, 50, 4, 14); x.fillRect(35, 52, 3, 10) })
// a wall piece whose texture follows world position, so pieces around the doors line up
export function wallPiece(mat, x0, x1, y0, y1, z, rotY = 0) {
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0), uv = geo.attributes.uv, p = geo.attributes.position
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / 2, (p.getY(i) + (y0 + y1) / 2) / 3.2)
  const m = new THREE.Mesh(geo, mat); m.position.set(rotY ? z : (x0 + x1) / 2, (y0 + y1) / 2, rotY ? (x0 + x1) / 2 : z); m.rotation.y = rotY; return m
}
// ---- first person: a thin right hand in a dark sleeve holding a steel flashlight. The beam points down -z; parent it to the camera.
const STEEL = 0x6f7478, STEEL2 = 0x4c5054
function torchParts(t) {
  t.C(0.03, 0.03, 0.3, STEEL, 0, 0, 0.02, [PI / 2, 0, 0], 6); t.C(0.052, 0.032, 0.09, STEEL2, 0, 0, -0.17, [PI / 2, 0, 0], 6); t.C(0.055, 0.055, 0.02, STEEL, 0, 0, -0.222, [PI / 2, 0, 0], 6)
  t.C(0.033, 0.033, 0.03, STEEL2, 0, 0, 0.17, [PI / 2, 0, 0], 6); t.B(0.014, 0.008, 0.04, 0x2a0a08, 0, 0.031, -0.07)
  return t.D(0.044, '#e8dcae', 0, 0, -0.234, [PI, 0, 0])
}
export function makeHand() {
  const a = kit(), t = a.G(0, 0, 0, [0.06, 0.1, 0]); a.g.userData.lens = torchParts(t)
  t.B(0.062, 0.04, 0.1, 'skin', 0.014, -0.046, 0.03, [0, 0, -0.25]) // palm under the barrel
  for (let i = 0; i < 4; i++) { const z = -0.012 + i * 0.027, k = i === 3 ? 0.8 : 1 // four thin fingers over the barrel, knuckles up
    t.B(0.015, 0.06 * k, 0.019, 'skin', -0.037, -0.014, z, [0, 0, 0.22]); t.B(0.05, 0.014, 0.019, 'skin', -0.012, 0.037, z, [0, 0, 0.14]); t.B(0.016, 0.034, 0.021, 'skin', 0.027, 0.02, z, [0, 0, -0.75]) }
  t.B(0.019, 0.016, 0.08, 'skin', 0.034, 0.012, -0.06, [0.1, 0.3, 0]) // thumb along the barrel
  t.B(0.05, 0.3, 0.04, 'skin', 0.05, -0.13, 0.19, [0.95, 0, -0.22]); t.B(0.1, 0.4, 0.09, 'sleeve', 0.1, -0.3, 0.42, [0.95, 0, -0.22]); t.B(0.108, 0.03, 0.098, 0x0c0d10, 0.076, -0.2, 0.28, [0.95, 0, -0.22])
  return a.g
}
// the same flashlight lying on the floor after it is dropped (axis along z, lens at -z)
export function makeTorch() { const a = kit(); torchParts(a); return a.g }
