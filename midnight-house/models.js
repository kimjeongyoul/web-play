// 자정 하숙집: every model and texture is made in code. Shared building kit for rooms, the first-person hand, and the death scenes.
import * as THREE from './vendor/three.module.min.js'
export { THREE }
const PI = Math.PI, PI2 = PI * 2
export const R = (a, b) => a + Math.random() * (b - a)
// every surface carries the same stain map (clean flat colour is banned) and every colour is pulled toward faded brown
export const grimeMap = tex(64, 64, (x, w, h) => {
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
  skin: L(0xd8ab88, { map: null }), sleeve: L(0x2a3040, { map: null }), cuff: L(0x465068, { map: null }), nail: L(0xf0d0b8, { map: null }), near: L(0xe8a070, { map: null }), near2: L(0x7a4426, { map: null }), nail2: L(0xffd8b8, { map: null }), near3: L(0x2a3040, { map: null }), knuckle: L(0xb88668, { map: null }), white: L(0xcfc9b8), black: L(0x0c0c10),
  blood: L(0x4a0505, { emissive: 0x0c0000 }), flesh: L(0x7a1c14, { emissive: 0x100200 }), char: L(0x15120f), metal: L(0x8e9296), wood: L(0x5a3a22), dark: L(0x2a1c12),
  ice: L(0xbfe6ff, { transparent: true, opacity: 0.5, emissive: 0x16303a }), void: new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide }),
}
for (const n of ['near', 'near2', 'near3', 'nail2']) M[n].color.multiplyScalar(0.15) // the hand on your mouth lies right at the hiding light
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
// ---- what a Korean boarding house is made of. A wall texture is 2 m wide and exactly one wall high, so the bottom band of the paper sits on the floor.
function blossom(x, px, py, r, c, heart, rot) { x.fillStyle = c; for (let i = 0; i < 5; i++) { const a = rot + i / 5 * PI2; x.beginPath(); x.ellipse(px + Math.cos(a) * r * 0.62, py + Math.sin(a) * r * 0.62, r * 0.52, r * 0.4, a, 0, PI2); x.fill() } x.fillStyle = heart; x.beginPath(); x.arc(px, py, r * 0.28, 0, PI2); x.fill() }
function paperWall(x, w, h, line) {
  x.globalAlpha = 0.16; x.fillStyle = '#ffffff'; for (let i = 0; i < 16; i++) x.fillRect(i * 16, 0, 5, h)
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { // big faded roses in a staggered grid, small ones and leaves between
    const px = i * 64 + (j % 2) * 32 + 16, py = j * 48 + 20, r = 12
    for (const ox of px > w - 20 ? [px, px - w] : [px]) {
      x.globalAlpha = 0.6; x.fillStyle = '#3c4a2a'; for (const a of [0.5, 2.5, 4.2]) { x.beginPath(); x.ellipse(ox + Math.cos(a) * r * 1.35, py + Math.sin(a) * r * 1.2, r * 0.6, r * 0.24, a, 0, PI2); x.fill() }
      x.globalAlpha = 0.85; blossom(x, ox, py, r, line, '#d9b26a', j + i); x.globalAlpha = 0.5; blossom(x, ox, py, r * 0.62, '#f0c8c0', line, j * 2 + i)
    }
    x.globalAlpha = 0.6; blossom(x, (px + 32) % w, py + 4, 4, line, '#d9b26a', i)
  }
  x.globalAlpha = 0.3; x.fillStyle = '#1a0c08'; x.fillRect(127, 0, 1, h); x.fillRect(0, 0, 1, h) // seams of the paper rolls
  const b = h * 0.9; x.globalAlpha = 1; x.fillStyle = '#4a3320'; x.fillRect(0, b, w, h - b); x.fillStyle = '#8a6c3c'; x.fillRect(0, b, w, 3); x.globalAlpha = 0.5; for (let i = 0; i < 16; i++) { x.strokeStyle = '#8a6c3c'; x.lineWidth = 1.5; x.strokeRect(i * 16 + 3, b + 8, 10, 10) }
}
function jangpan(x, w, h, line) { // oiled yellow floor paper in overlapping sheets, scorched where the heat comes up
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { x.globalAlpha = 0.12 + ((i + j) % 2) * 0.1; x.fillStyle = (i + j) % 2 ? '#ffe9a0' : '#3a2408'; x.fillRect(i * 128, j * 128, 128, 128) }
  x.globalAlpha = 0.75; x.fillStyle = line; for (const v of [0, 128]) { x.fillRect(v, 0, 3, h); x.fillRect(0, v, w, 3) } x.globalAlpha = 0.25; x.fillStyle = '#fff0b8'; for (const v of [3, 131]) { x.fillRect(v, 0, 3, h); x.fillRect(0, v, w, 3) }
  for (let i = 0; i < 90; i++) { x.globalAlpha = R(0.05, 0.2); x.fillStyle = Math.random() < 0.5 ? '#ffe9a0' : line; x.fillRect(R(0, w), R(0, h), R(6, 40), 1) }
  for (const [px, py, r] of [[70, 80, 40], [190, 200, 28]]) { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(40,18,4,.75)'); g.addColorStop(0.6, 'rgba(60,30,6,.4)'); g.addColorStop(1, 'rgba(60,30,6,0)'); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2) }
}
// a water stain: pale inside, a brown rim where it dried, runs below it. mould gathers low
function damp(x, w, h, n, mould = 170) {
  x.globalAlpha = 1; for (let i = 0; i < n; i++) { const px = R(30, w - 30), py = R(0, h * 0.35), r = R(16, 34); for (const [k, c] of [[1, 'rgba(58,34,12,.34)'], [0.86, 'rgba(120,92,52,.2)'], [0.6, 'rgba(58,34,12,.16)']]) { x.fillStyle = c; x.beginPath(); for (let a = 0; a < 12; a++) { const an = a / 12 * PI2, rr = r * k * (0.85 + 0.3 * Math.abs(Math.sin(a * 2.3 + i))); x.lineTo(px + Math.cos(an) * rr, py + Math.sin(an) * rr * 0.8) } x.closePath(); x.fill() }
    for (let j = 0; j < 4; j++) { const l = R(30, 110), rx = px + R(-r, r) * 0.7, g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, 'rgba(50,28,8,.45)'); g.addColorStop(1, 'rgba(50,28,8,0)'); x.fillStyle = g; x.fillRect(rx, py, R(1, 4), l) } }
  for (let i = 0; i < mould; i++) { const k = Math.pow(Math.random(), 2); x.fillStyle = `rgba(16,24,12,${R(0.15, 0.5)})`; const r = R(1, 4); x.fillRect(R(0, w), h * 0.9 - k * 70, r, r) }
}
function peel(x, w, h, n) { // paper torn down in a strip: grey plaster, a dark edge, the curl hanging from it
  x.globalAlpha = 1; for (let i = 0; i < n; i++) { const px = R(20, w - 50), py = R(h * 0.1, h * 0.55), pw = R(14, 30), ph = R(30, 70); x.fillStyle = '#8a8272'; x.strokeStyle = 'rgba(20,10,4,.7)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + pw, py + R(-4, 4)); x.lineTo(px + pw * 0.9, py + ph * 0.5); x.lineTo(px + pw * 0.6, py + ph); x.lineTo(px + pw * 0.1, py + ph * 0.7); x.closePath(); x.fill(); x.stroke(); x.fillStyle = 'rgba(214,196,170,.9)'; x.beginPath(); x.moveTo(px + pw * 0.1, py + ph * 0.7); x.lineTo(px + pw * 0.6, py + ph); x.lineTo(px + pw * 0.35, py + ph * 1.35); x.closePath(); x.fill() }
}
function crack(x, px, py, len, an) { x.strokeStyle = 'rgba(12,8,4,.75)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < 9; i++) { an += R(-0.6, 0.6); px += Math.cos(an) * len / 9; py += Math.sin(an) * len / 9; x.lineTo(px, py); if (i === 4) { const b = an + R(0.6, 1.1); x.lineTo(px + Math.cos(b) * len * 0.2, py + Math.sin(b) * len * 0.2); x.moveTo(px, py) } } x.stroke() }
function boards(x, x0, y0, w, h, n, line, upright) { // planks with grain and knots
  const s = (upright ? w : h) / n; for (let i = 0; i < n; i++) { const a = i * s, box = upright ? [x0 + a, y0, s, h] : [x0, y0 + a, w, s]; x.globalAlpha = R(0.02, 0.2); x.fillStyle = i % 2 ? '#000' : '#ffdca0'; x.fillRect(...box); x.globalAlpha = 0.28; x.strokeStyle = line; x.lineWidth = 1
    for (let k = 1; k < 5; k++) { const o = a + s * k / 5, f = R(0, 6); x.beginPath(); for (let t = 0; t <= 16; t++) { const u = t / 16, q = o + Math.sin(u * 7 + f) * 1.6; if (upright) x.lineTo(x0 + q, y0 + u * h); else x.lineTo(x0 + u * w, y0 + q) } x.stroke() }
    x.globalAlpha = 0.5; x.beginPath(); if (upright) x.ellipse(x0 + a + s / 2, y0 + R(0.1, 0.9) * h, 2, 4, 0, 0, PI2); else x.ellipse(x0 + R(0.1, 0.9) * w, y0 + a + s / 2, 4, 2, 0, 0, PI2); x.stroke(); x.globalAlpha = 0.85; x.fillStyle = line; if (upright) x.fillRect(x0 + a, y0, 2, h); else { x.fillRect(x0, y0 + a, w, 2); x.fillRect(x0 + (i * 97) % w, y0 + a, 2, s) } } x.globalAlpha = 1
}
const squares = (x, x0, y0, w, h, n, line, white) => { const s = w / n; for (let j = 0; j * s < h - 1; j++) for (let i = 0; i < n; i++) { const r = Math.random(); x.globalAlpha = r < 0.04 ? 0.8 : R(0.02, 0.16); x.fillStyle = r < 0.04 ? '#4a443a' : Math.random() < 0.5 ? '#000' : white; x.fillRect(x0 + i * s, y0 + j * s, s, s); x.globalAlpha = 0.3; x.fillStyle = '#fff'; x.fillRect(x0 + i * s + 2, y0 + j * s + 2, s - 5, 1) } x.globalAlpha = 0.9; x.fillStyle = line; for (let i = 0; i <= n; i++) x.fillRect(x0 + i * s - 1, y0, 2, h); for (let j = 0; j * s <= h; j++) x.fillRect(x0, y0 + j * s - 1, w, 2); x.globalAlpha = 1 }
const WALLS = {
  // plaster above, dark boards below with a rail: corridors and the entrance
  wains(x, w, h, line) { grime(x, w, h, 14); damp(x, w, h * 0.6, 2, 0); for (let i = 0; i < 3; i++) crack(x, R(0, w), R(0, h * 0.2), R(50, 110), R(0.6, 2.4)); const y = h * 0.6; x.fillStyle = '#4a3018'; x.fillRect(0, y, w, h - y); boards(x, 0, y, w, h - y, 10, '#1a0e06', true); x.fillStyle = '#6a4826'; x.fillRect(0, y - 5, w, 7); x.fillStyle = line; x.fillRect(0, y + 2, w, 2); x.fillStyle = '#2a180c'; x.fillRect(0, h - 10, w, 10) },
  wood(x, w, h, line) { boards(x, 0, 0, w, h, 8, line); grime(x, w, h, 12) },
  planks(x, w, h, line) { boards(x, 0, 0, w, h, 9, line, true); grime(x, w, h, 20); damp(x, w, h, 1) },
  // greasy plaster above, white tiles below: kitchen
  ktile(x, w, h, line) { grime(x, w, h, 16); damp(x, w, h * 0.45, 3, 0); const y = h * 0.44; x.fillStyle = '#a8aa98'; x.fillRect(0, y, w, h - y); squares(x, 0, y, w, h - y, 8, line, '#fff'); x.fillStyle = '#4c6a52'; x.fillRect(0, y - 6, w, 8); grime(x, w, h, 8, 'rgba(40,26,4,'); crack(x, R(40, 200), y + 30, 70, 1) },
  btile(x, w, h, line) { squares(x, 0, 0, w, h, 10, line, '#e8ffff'); damp(x, w, h, 3); for (let i = 0; i < 3; i++) crack(x, R(0, w), R(0, h), 60, R(0, 6)) },
  lino(x, w, h, line) { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2) { x.globalAlpha = 0.6; x.fillStyle = line; x.fillRect(i * 32, j * 32, 32, 32) } x.globalAlpha = 1; grime(x, w, h, 26) },
  terrazzo(x, w, h, line) { for (let i = 0; i < 900; i++) { x.globalAlpha = R(0.2, 0.6); x.fillStyle = ['#d8ccb8', line, '#8a4a3a', '#2a2a2a'][i % 4]; x.fillRect(R(0, w), R(0, h), R(1, 5), R(1, 4)) } x.globalAlpha = 0.8; x.fillStyle = '#8a7a4a'; for (const v of [0, 128]) { x.fillRect(v, 0, 2, h); x.fillRect(0, v, w, 2) } x.globalAlpha = 1; grime(x, w, h, 16) },
  cement(x, w, h, line) { for (let i = 0; i < 500; i++) { x.globalAlpha = R(0.05, 0.25); x.fillStyle = Math.random() < 0.5 ? line : '#d8d8c8'; x.fillRect(R(0, w), R(0, h), R(1, 7), R(1, 3)) } x.globalAlpha = 1; grime(x, w, h, 22); damp(x, w, h, 3); for (let i = 0; i < 4; i++) crack(x, R(0, w), R(0, h * 0.5), R(60, 140), R(0.5, 2.6)) },
  block(x, w, h, line) { for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const px = i * 64 + (j % 2) * 32, py = j * 32; x.globalAlpha = R(0.03, 0.22); x.fillStyle = Math.random() < 0.5 ? '#000' : '#ffd0a0'; x.fillRect(px, py, 64, 32); x.globalAlpha = 0.9; x.fillStyle = line; x.fillRect(px, py, 3, 32); x.globalAlpha = 0.25; x.fillStyle = '#fff'; x.fillRect(px + 4, py + 4, 56, 1) } x.globalAlpha = 0.9; x.fillStyle = line; for (let j = 0; j < 8; j++) x.fillRect(0, j * 32, w, 3); x.globalAlpha = 1; grime(x, w, h, 30); damp(x, w, h, 2) },
}
export function surfaceTex(kind, base, line, rx = 1, ry = 1) {
  return tex(256, 256, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = line; x.fillStyle = line; x.lineWidth = 2
    if (kind === 'stripe') for (let i = 0; i < 8; i++) { x.globalAlpha = 0.5; x.fillRect(i * 32 + 12, 0, 8, h); x.globalAlpha = 0.7; for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(i * 32 + 16 + 16, j * 32 + (i % 2) * 16 + 8, 3, 0, PI2); x.fill() } }
    if (kind === 'tile') for (let i = 0; i <= 4; i++) { x.fillRect(i * 64 - 1, 0, 3, h); x.fillRect(0, i * 64 - 1, w, 3) }
    if (kind === 'brick') for (let j = 0; j < 8; j++) { x.fillRect(0, j * 32, w, 3); for (let i = 0; i < 4; i++) x.fillRect(i * 64 + (j % 2) * 32, j * 32, 3, 32) }
    if (kind === 'plank') for (let i = 0; i < 6; i++) { x.fillRect(0, i * 43, w, 2); x.globalAlpha = 0.35; for (let k = 0; k < 5; k++) x.fillRect(R(0, w), i * 43 + R(4, 38), R(20, 70), 1); x.globalAlpha = 1; x.fillRect((i * 97) % w, i * 43, 2, 43) }
    if (kind === 'dirt') { x.globalAlpha = 0.5; for (let i = 0; i < 300; i++) x.fillRect(R(0, w), R(0, h), R(1, 4), R(1, 3)) }
    if (kind === 'flower') paperWall(x, w, h, line)
    if (WALLS[kind]) { WALLS[kind](x, w, h, line, base); x.globalAlpha = 1; return }
    if (kind === 'jangpan') jangpan(x, w, h, line)
    x.globalAlpha = 1
    if (kind === 'flower') { grime(x, w, h, 14); damp(x, w, h, 3); peel(x, w, h, 2); return }
    if (kind === 'jangpan') { grime(x, w, h, 10); return }
    grime(x, w, h, 40); wear(x, w, h)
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
// a lamp's halo: falls off fast so it never shows a rim after the video look lifts the dark tones
export const glowTex = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 10; i++) { const r = i / 10; g.addColorStop(r, `rgba(255,255,255,${(Math.pow(1 - r, 3.2) * 0.9).toFixed(4)})`) } x.fillStyle = g; x.fillRect(0, 0, 64, 64) })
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
// ---- the left hand: pushes a key in, takes a handle, and covers your own mouth while you hide
export function makeLeft() {
  const root = new THREE.Group(), a = kit(root), fist = a.G(0, 0, 0), m = a.G(0, 0, 0), SK = 'skin'
  fist.B(0.07, 0.066, 0.075, SK, 0, 0, 0.02, [0, 0, 0.1]); for (let i = 0; i < 4; i++) { fist.B(0.024, 0.02, 0.05, SK, 0.032, 0.026 - i * 0.02, -0.03, [0, 0.5, 0]); fist.B(0.044, 0.019, 0.02, SK, 0.012, 0.026 - i * 0.02, -0.052) } fist.B(0.022, 0.022, 0.07, SK, -0.012, 0.042, -0.03, [0.15, -0.25, 0])
  for (let i = 0; i < 4; i++) fist.B(0.018, 0.017, 0.012, 'knuckle', 0.036, 0.027 - i * 0.02, -0.004)
  const fa = fist.G(-0.01, -0.02, 0.05, [0.95, 0, -0.45]); fa.B(0.05, 0.16, 0.044, SK, 0, -0.07, 0); fa.B(0.088, 0.03, 0.08, 'cuff', 0, -0.135, 0); fa.B(0.08, 0.4, 0.074, 'sleeve', 0, -0.34, 0)
  const key = fist.G(0.004, 0.034, -0.075); key.C(0.007, 0.007, 0.13, '#c89a3c', 0, 0, -0.05, [PI / 2, 0, 0], 5); key.B(0.006, 0.034, 0.013, '#c89a3c', 0, 0.018, -0.105); key.B(0.006, 0.024, 0.012, '#a87c2c', 0, 0.014, -0.082); key.T(0.026, 0.007, '#c89a3c', 0, 0.024, 0.04, [0, PI / 2, 0])
  // over the mouth: seen through the gap you hide behind, so the whole hand has to fit in it (game.js leftTick scales it to the gap)
  m.B(0.13, 0.126, 0.012, 'near3', 0.01, -0.002, -0.012); [0.098, 0.112, 0.104, 0.082].forEach((l, i) => { const y = 0.047 - i * 0.032, z = 0.006 - Math.abs(i - 1) * 0.004; m.B(l, 0.027, 0.03, 'near', -0.045 + l / 2, y, z); m.B(0.014, 0.02, 0.026, 'near', -0.045 + l + 0.006, y, z); m.B(0.016, 0.015, 0.006, 'nail2', -0.045 + l - 0.002, y + 0.002, z + 0.016); for (const k of [0.36, 0.68]) m.B(0.004, 0.02, 0.006, 'near2', -0.045 + l * k, y, z + 0.0145) })
  m.B(0.062, 0.128, 0.034, 'near', -0.074, -0.004, 0.004); for (let i = 0; i < 4; i++) m.B(0.013, 0.015, 0.008, 'near2', -0.05, 0.046 - i * 0.031, 0.02)
  m.B(0.028, 0.085, 0.03, 'near', -0.058, 0.088, 0.008, [0, 0, -0.5]); m.B(0.014, 0.018, 0.006, 'nail2', -0.04, 0.12, 0.024, [0, 0, -0.5]); m.B(0.075, 0.2, 0.05, 'near3', -0.128, -0.1, 0, [0, 0, -0.6])
  root.userData = { fist: fist.g, key: key.g, mouth: m.g }; root.visible = false; return root
}
