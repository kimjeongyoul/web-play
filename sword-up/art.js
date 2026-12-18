// Code drawings: the sword (six tiers by hand to +59, four made from data.js TIERS to +99, a little more every level) and Baekho as a jointed stick man that holds it.
// Baekho's head is the shared KRYPTOVYN mascot (gamedev-kit/characters/baekho.js): white + black only, ears, three stripes, dot eyes.
import { TIERS, tierOf } from './data.js'

export const INK = '#1c1a22'

// ---------------------------------------------------------------- sword
// Drawn along +x from the grip (the hand holds the origin). One unit = one px at scale 1. Length about 100 to 160.
// 11-16: inside the first tier the blade changes at +3 and +6 (shine, then a cold glow), so a new player sees the sword change in the first 30 seconds
export const subLook = (L) => (L < 10 ? (L >= 6 ? 2 : L >= 3 ? 1 : 0) : 0)
export const SUB = [null, { glow: '#cfe9ff', edge: '#ffffff', blade: '#dcefff', dark: '#93b6d6' }, { glow: '#5fd0ff', edge: '#f4fdff', blade: '#aee6ff', dark: '#4f9fd0' }]
// the level where the sword next looks different
export const nextLook = (L) => (L < 3 ? 3 : L < 6 ? 6 : (Math.floor(L / 10) + 1) * 10)
export function swordLength(L) { const tier = tierOf(L); return tier <= 5 ? 92 + tier * 9 + (L % 10) * 1.4 + (L >= 50 ? 12 : 0) : 161 + (tier - 6) * 3 + (L % 10) * 0.6 }
// made tiers (6+): blade shape and guard come from data.js, the rainbow crystal (+90) has its own
const shapeOf = (tier, c) => (tier <= 5 ? (tier === 3 ? 'wavy' : tier === 4 ? 'notch' : 'plain') : c.shape)
const guardOf = (tier, c) => (tier <= 5 ? tier : c.guardShape)
const rainbow = (tier, c) => tier === 5 || !!c.mythic
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})` }

export function drawSword(X, L, t, o = {}) {
  const tier = tierOf(L), c = TIERS[tier], sub = L % 10, sil = !!o.silhouette
  const len = swordLength(L), w = tier <= 5 ? 10 + tier * 1.6 + (L >= 50 ? 3 : 0) : 21 + Math.min(4, (tier - 6) * 0.05), ink = sil ? '#0d0b14' : INK
  const shape = shapeOf(tier, c), rb = rainbow(tier, c), gen = c.gen ?? -1
  const fill = (col) => (sil ? '#0d0b14' : col)
  X.save()
  X.lineJoin = 'round'; X.lineCap = 'round'
  // glow behind (tier 1+), stronger with every level inside the tier
  const sl = tier === 0 ? SUB[subLook(L)] : null, glowCol = c.glow || sl?.glow
  if (!sil && glowCol && o.glow !== false) {
    X.save()
    const g = 0.35 + sub * 0.05 + (tier >= 5 ? 0.3 : 0)
    X.shadowColor = rb ? `hsl(${(t * 80) % 360},100%,70%)` : glowCol; X.shadowBlur = (14 + sub * 2 + Math.min(tier, 5) * 3 + Math.max(0, gen) * 3) * (o.glowScale || 1)
    X.globalAlpha = Math.min(1, g)
    bladePath(X, shape, tier, len, w * 1.25, t); X.fillStyle = glowCol; X.fill()
    X.restore()
  }
  // flames (tier 3, 4) and halo sparks (5) along the blade
  if (!sil && tier >= 3 && o.fx !== false) flames(X, tier, c, len, w, t, sub)
  // made tiers: a ring of rune stars around the guard grows with the grade, mythic adds a turning rainbow circle
  if (!sil && tier >= 6 && o.fx !== false) halo(X, c, len, w, t)
  // grip
  X.lineWidth = 3
  X.fillStyle = fill(c.grip); X.strokeStyle = ink
  X.beginPath(); rr(X, -28, -4.5, 26, 9, 3); X.fill(); X.stroke() // beginPath: without it the grip colour also filled the path drawn just before (the leg)
  if (!sil) { X.strokeStyle = 'rgba(255,255,255,0.35)'; X.lineWidth = 1.6; for (let i = 0; i < 4; i++) { X.beginPath(); X.moveTo(-25 + i * 6, -4); X.lineTo(-21 + i * 6, 4); X.stroke() } }
  // pommel
  X.fillStyle = fill(c.gem); X.strokeStyle = ink; X.lineWidth = 3
  X.beginPath(); X.arc(-31, 0, 6 + Math.min(2, tier * 0.5), 0, 7); X.fill(); X.stroke()
  // blade
  const grad = sil ? null : X.createLinearGradient(0, -w / 2, 0, w / 2)
  if (grad) {
    if (rb) { const h = (t * 80) % 360; grad.addColorStop(0, `hsl(${h},100%,85%)`); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, `hsl(${(h + 120) % 360},100%,80%)`) }
    else { const m = sl || c; grad.addColorStop(0, m.edge); grad.addColorStop(0.45, m.blade); grad.addColorStop(1, m.dark) }
  }
  bladePath(X, shape, tier, len, w, t)
  X.fillStyle = grad || fill(c.blade); X.fill()
  X.strokeStyle = ink; X.lineWidth = 3.2; X.stroke()
  if (!sil) {
    // fuller (center groove)
    X.strokeStyle = tier === 4 ? 'rgba(224,168,255,0.8)' : tier >= 6 ? hexA(c.edge, 0.8) : 'rgba(0,0,0,0.22)'; X.lineWidth = 2
    X.beginPath(); X.moveTo(8, 0); X.lineTo(len - 26, 0); X.stroke()
    // one rune dot per level inside the tier (made tiers: diamonds, a second row from grade 2)
    for (let i = 0; i < sub; i++) {
      const x = 12 + i * ((len - 40) / 9)
      X.fillStyle = c.glow || '#ffffff'; X.globalAlpha = 0.9
      if (tier >= 6) { for (const y of gen >= 2 ? [-w * 0.22, w * 0.22] : [0]) { X.beginPath(); X.moveTo(x - 2.6, y); X.lineTo(x, y - 2.6); X.lineTo(x + 2.6, y); X.lineTo(x, y + 2.6); X.closePath(); X.fill() } }
      else { X.beginPath(); X.arc(x, 0, 1.9, 0, 7); X.fill() }
      X.globalAlpha = 1
    }
    // shine
    X.strokeStyle = 'rgba(255,255,255,0.75)'; X.lineWidth = 2
    X.beginPath(); X.moveTo(6, -w / 2 + 2.5); X.lineTo(len - 22, -w / 2 + 2.5); X.stroke()
  }
  // guard
  guard(X, tier, guardOf(tier, c), w, c, ink, fill, t)
  X.restore()
}

function bladePath(X, shape, tier, len, w, t) {
  const h = w / 2, tip = 18 + Math.min(tier, 5) * 2, c = TIERS[tier], spikes = tier >= 6 ? c.gen + 1 : 0
  X.beginPath()
  if (shape === 'leaf') {
    // broad leaf blade, widest at two thirds
    X.moveTo(2, -h * 0.8); X.quadraticCurveTo(len * 0.62, -h * 1.7, len, 0); X.quadraticCurveTo(len * 0.62, h * 1.7, 2, h * 0.8); X.closePath(); return
  }
  if (shape === 'crystal') {
    // mythic: a row of crystal points on both edges
    const n = 7, step = (len - tip - 2) / n
    X.moveTo(2, -h)
    for (let i = 0; i < n; i++) { const x0 = 2 + i * step; X.lineTo(x0 + step * 0.5, -h - 4.5); X.lineTo(x0 + step, -h) }
    X.lineTo(len + 4, 0)
    for (let i = n - 1; i >= 0; i--) { const x0 = 2 + i * step; X.lineTo(x0 + step, h); X.lineTo(x0 + step * 0.5, h + 4.5) }
    X.lineTo(2, h); X.closePath(); return
  }
  if (shape === 'wavy') {
    // wavy flame blade
    X.moveTo(2, -h)
    for (let x = 2; x <= len - tip; x += 6) X.lineTo(x, -h - Math.sin(x * 0.28) * 2.2)
    X.lineTo(len, 0)
    for (let x = len - tip; x >= 2; x -= 6) X.lineTo(x, h + Math.sin(x * 0.28 + 1) * 2.2)
    X.closePath(); return
  }
  if (shape === 'notch') {
    // notched dark blade with a hooked tip
    X.moveTo(2, -h); X.lineTo(len * 0.45, -h); X.lineTo(len * 0.5, -h - 3); X.lineTo(len * 0.55, -h); X.lineTo(len - tip, -h)
    X.quadraticCurveTo(len - 4, -h - 2, len + 2, -1); X.lineTo(len - tip, h); X.lineTo(2, h); X.closePath(); return
  }
  // plain blade; made tiers grow teeth on the back edge, grade + 1 of them
  X.moveTo(2, -h)
  for (let i = 0; i < spikes; i++) { const x = len * 0.2 + i * (len * 0.5 / spikes); X.lineTo(x, -h); X.lineTo(x + 5, -h - 5); X.lineTo(x + 9, -h) }
  X.lineTo(len - tip, -h); X.lineTo(len, 0); X.lineTo(len - tip, h); X.lineTo(2, h); X.closePath()
}

function guard(X, tier, shape, w, c, ink, fill, t) {
  X.fillStyle = fill(c.guard); X.strokeStyle = ink; X.lineWidth = 3
  const H = 16 + Math.min(tier, 5) * 3 + (tier >= 6 ? c.gen * 2 : 0)
  X.beginPath()
  if (shape === 0) { rr(X, -4, -H, 8, H * 2, 2.5) }
  else if (shape === 1) {
    X.moveTo(-4, -6); X.quadraticCurveTo(-6, -H, 8, -H - 6); X.quadraticCurveTo(2, -H + 4, 4, -6); X.lineTo(4, 6)
    X.quadraticCurveTo(2, H - 4, 8, H + 6); X.quadraticCurveTo(-6, H, -4, 6); X.closePath()
  } else if (shape === 2) { rr(X, -5, -H, 10, H * 2, 4) }
  else if (shape === 3) {
    X.moveTo(-4, -5); X.lineTo(-8, -H); X.lineTo(0, -H + 6); X.lineTo(6, -H - 6); X.lineTo(5, -6); X.lineTo(5, 6); X.lineTo(6, H + 6); X.lineTo(0, H - 6); X.lineTo(-8, H); X.lineTo(-4, 5); X.closePath()
  } else if (shape === 4) {
    X.moveTo(-6, 0); X.quadraticCurveTo(-8, -H, 12, -H - 8); X.quadraticCurveTo(0, -H + 2, 4, 0); X.quadraticCurveTo(0, H - 2, 12, H + 8); X.quadraticCurveTo(-8, H, -6, 0); X.closePath()
  } else {
    // wings
    for (const s of [-1, 1]) { X.moveTo(-2, 0); X.quadraticCurveTo(-14, s * H * 0.9, 6, s * (H + 12)); X.quadraticCurveTo(0, s * H * 0.5, 8, s * (H * 0.7)); X.quadraticCurveTo(2, s * H * 0.3, 4, 0) }
    X.closePath()
  }
  X.fill(); X.stroke()
  if (tier >= 2) { X.fillStyle = fill(c.gem); X.beginPath(); X.arc(0, 0, 4.5 + (tier >= 5 ? 1.5 : 0), 0, 7); X.fill(); X.stroke() }
  // made tiers: one small gem more on each arm per grade
  if (tier >= 6) for (let i = 1; i <= c.gen; i++) for (const s of [-1, 1]) { X.fillStyle = fill(c.gem); X.beginPath(); X.arc(0, s * (4 + i * (H - 6) / 5.5), 2.6, 0, 7); X.fill(); X.lineWidth = 2; X.stroke() }
}

function flames(X, tier, c, len, w, t, sub) {
  X.save()
  const n = 7 + sub + (tier >= 6 ? c.gen * 2 : 0)
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = 10 + u * (len - 24)
    const ph = t * (5 + (i % 3)) + i * 1.7, k = 0.6 + 0.4 * Math.sin(ph)
    const hgt = (8 + sub * 0.8 + Math.min(tier, 5) * 2 + (tier >= 6 ? c.gen * 2 : 0)) * k
    for (const s of [-1, 1]) {
      const col = tier >= 6 && !c.mythic ? hexA(s < 0 ? c.edge : c.glow, s < 0 ? 0.7 : 0.6) : tier === 3 ? (s < 0 ? 'rgba(255,190,60,0.75)' : 'rgba(255,90,40,0.65)') : tier === 4 ? (s < 0 ? 'rgba(200,120,255,0.7)' : 'rgba(255,90,255,0.55)') : `hsla(${(t * 90 + i * 40) % 360},100%,75%,0.6)`
      X.fillStyle = col
      X.beginPath()
      X.moveTo(x - 4, s * w / 2)
      X.quadraticCurveTo(x - 3 + Math.sin(ph) * 2, s * (w / 2 + hgt * 0.6), x + Math.sin(ph * 1.3) * 3, s * (w / 2 + hgt))
      X.quadraticCurveTo(x + 3, s * (w / 2 + hgt * 0.5), x + 4, s * w / 2)
      X.fill()
    }
  }
  X.restore()
}

function halo(X, c, len, w, t) {
  X.save()
  const n = 2 + c.gen * 2, R = 20 + c.gen * 3
  for (let i = 0; i < n; i++) {
    const a = t * (c.mythic ? 1.6 : 0.9) + i * Math.PI * 2 / n, x = Math.cos(a) * R, y = Math.sin(a) * R
    X.fillStyle = c.mythic ? `hsla(${(t * 90 + i * 360 / n) % 360},100%,72%,0.85)` : hexA(c.glow, 0.75)
    X.beginPath(); X.moveTo(x, y - 3.5); X.lineTo(x + 2.4, y); X.lineTo(x, y + 3.5); X.lineTo(x - 2.4, y); X.closePath(); X.fill()
  }
  if (c.mythic) { X.strokeStyle = `hsla(${(t * 80) % 360},100%,80%,0.55)`; X.lineWidth = 2.5; X.beginPath(); X.arc(0, 0, R + 6, 0, 7); X.stroke() }
  X.beginPath() // the grip after this is drawn without its own beginPath
  X.restore()
}

function rr(X, x, y, w, h, r) { X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath() }

// ---------------------------------------------------------------- Baekho rig
// A pose in 'facing space' (x forward, y up is negative, feet on y = 0):
// hx, hy hip; lean torso tilt (rad, + = forward); rh, lh hands; lf, rf feet; sa sword angle; two = both hands on the grip.
export const POSES = {
  guard: { hx: 0, hy: -44, lean: 0.08, rh: [22, -78], lh: null, sa: -1.2, lf: [-14, 0], rf: [15, 0], two: 1 },
  breathe: { hx: 0, hy: -42.5, lean: 0.1, rh: [18, -64], lh: null, sa: -1.15, lf: [-14, 0], rf: [15, 0], two: 1 },
  high: { hx: -3, hy: -43, lean: -0.08, rh: [4, -102], lh: null, sa: -2.6, lf: [-16, 0], rf: [14, 0], two: 1 },
  windup: { hx: -7, hy: -38, lean: -0.28, rh: [-8, -100], lh: null, sa: -3.0, lf: [-22, 0], rf: [16, 0], two: 1 },
  slash: { hx: 13, hy: -35, lean: 0.5, rh: [34, -50], lh: null, sa: 0.8, lf: [-24, 0], rf: [32, 0], two: 1 },
  pull: { hx: -4, hy: -41, lean: -0.05, rh: [2, -66], lh: [-10, -60], sa: -0.1, lf: [-16, 0], rf: [14, 0], two: 0 },
  thrust: { hx: 15, hy: -37, lean: 0.32, rh: [46, -70], lh: [-16, -64], sa: -0.05, lf: [-26, 0], rf: [34, 0], two: 0 },
  low: { hx: -4, hy: -38, lean: 0.18, rh: [20, -48], lh: null, sa: 0.3, lf: [-18, 0], rf: [18, 0], two: 1 },
  rest: { hx: 0, hy: -44, lean: 0.02, rh: [12, -52], lh: [-12, -52], sa: 1.35, lf: [-12, 0], rf: [13, 0], two: 0 },
  stagger: { hx: -8, hy: -41, lean: -0.3, rh: [10, -72], lh: null, sa: -1.6, lf: [-22, 0], rf: [10, 0], two: 1 },
  // bare hands
  fists: { hx: 0, hy: -43, lean: 0.12, rh: [14, -74], lh: [21, -80], sa: 0, lf: [-14, 0], rf: [15, 0], two: 0 },
  jabL: { hx: 5, hy: -42, lean: 0.25, rh: [12, -76], lh: [46, -80], sa: 0, lf: [-16, 0], rf: [18, 0], two: 0 },
  jabR: { hx: 7, hy: -42, lean: 0.3, rh: [48, -78], lh: [16, -80], sa: 0, lf: [-17, 0], rf: [18, 0], two: 0 },
  kickPrep: { hx: -2, hy: -45, lean: -0.05, rh: [10, -74], lh: [16, -78], sa: 0, lf: [-10, 0], rf: [10, -26], two: 0 },
  kick: { hx: -6, hy: -45, lean: -0.38, rh: [-4, -70], lh: [-14, -64], sa: 0, lf: [-10, 0], rf: [50, -60], two: 0 },
  grab: { hx: 4, hy: -42, lean: 0.25, rh: [34, -68], lh: [12, -66], sa: -1.2, lf: [-14, 0], rf: [17, 0], two: 0 },
  // break gags (11-26): bare-hand reactions after a sword breaks
  shrug: { hx: 0, hy: -45, lean: -0.05, rh: [30, -76], lh: [-28, -76], sa: 0, lf: [-14, 0], rf: [15, 0], two: 0 },
  point: { hx: 5, hy: -43, lean: 0.16, rh: [54, -88], lh: [-6, -54], sa: 0, lf: [-16, 0], rf: [20, 0], two: 0 },
  trip: { hx: -10, hy: -36, lean: -0.6, rh: [-4, -96], lh: [24, -92], sa: 0, lf: [-16, 0], rf: [26, -24], two: 0 },
  fallen: { hx: 10, hy: -11, lean: -1.42, rh: [-14, -52], lh: [-30, -46], sa: 0, lf: [34, -40], rf: [44, -28], two: 0 },
  sit: { hx: -2, hy: -23, lean: 0.38, rh: [22, -26], lh: [16, -22], sa: 0, lf: [9, 0], rf: [18, 0], two: 0 },
  cry: { hx: 0, hy: -42, lean: 0.06, rh: [14, -104], lh: [-1, -104], sa: 0, lf: [-14, 0], rf: [15, 0], two: 0 },
  throwBack: { hx: -6, hy: -42, lean: -0.26, rh: [-24, -102], lh: [14, -70], sa: -2.4, lf: [-22, 0], rf: [14, 0], two: 0 },
  throwFwd: { hx: 12, hy: -38, lean: 0.42, rh: [52, -82], lh: [-12, -60], sa: 0.4, lf: [-24, 0], rf: [32, 0], two: 0 },
  stompL: { hx: 0, hy: -47, lean: 0.04, rh: [24, -60], lh: [-20, -60], sa: 0, lf: [-12, -22], rf: [15, 0], two: 0 },
  stompR: { hx: 0, hy: -47, lean: 0.04, rh: [24, -60], lh: [-20, -60], sa: 0, lf: [-14, 0], rf: [14, -22], two: 0 },
  facepalm: { hx: 0, hy: -43, lean: 0.12, rh: [12, -104], lh: [-14, -56], sa: 0, lf: [-14, 0], rf: [15, 0], two: 0 },
}

export function lerpPose(a, b, k) {
  const o = {}
  for (const key in b) {
    const va = a[key], vb = b[key]
    if (Array.isArray(vb)) o[key] = va && Array.isArray(va) ? [va[0] + (vb[0] - va[0]) * k, va[1] + (vb[1] - va[1]) * k] : vb
    else if (typeof vb === 'number') o[key] = (typeof va === 'number' ? va : vb) + (vb - (typeof va === 'number' ? va : vb)) * k
    else o[key] = k < 0.5 && va !== undefined ? va : vb
  }
  return o
}

// two-bone IK: joint between root and target, bend s = +1 / -1
function ik(ax, ay, tx, ty, l1, l2, s) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy)
  const maxd = l1 + l2 - 0.01
  if (d > maxd) { tx = ax + dx / d * maxd; ty = ay + dy / d * maxd; dx = tx - ax; dy = ty - ay; d = maxd }
  d = Math.max(d, 1)
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
  const base = Math.atan2(dy, dx)
  return [[ax + Math.cos(base - s * a) * l1, ay + Math.sin(base - s * a) * l1], [tx, ty]]
}

// Joints of a pose in facing space (used by the drawing and to know where the sword is)
export function joints(p) {
  const hip = [p.hx, p.hy]
  const neck = [hip[0] + Math.sin(p.lean) * 42, hip[1] - Math.cos(p.lean) * 42]
  const sh = [hip[0] + Math.sin(p.lean) * 36, hip[1] - Math.cos(p.lean) * 36]
  const head = [neck[0] + Math.sin(p.lean * 0.7) * 24, neck[1] - Math.cos(p.lean * 0.7) * 24]
  const sa = p.sa
  const lh = p.lh || [p.rh[0] - Math.cos(sa) * 10, p.rh[1] - Math.sin(sa) * 10]
  const [re, rh] = ik(sh[0], sh[1], p.rh[0], p.rh[1], 22, 22, -1)
  const [le, lh2] = ik(sh[0], sh[1], lh[0], lh[1], 22, 22, -1)
  const [rk, rf] = ik(hip[0] + 2, hip[1], p.rf[0], p.rf[1], 24, 23, 1)
  const [lk, lf] = ik(hip[0] - 2, hip[1], p.lf[0], p.lf[1], 24, 23, 1)
  return { hip, neck, sh, head, re, rh, le, lh: lh2, rk, rf, lk, lf, sa }
}

// Draws Baekho at x, y (between the feet). o: face (1 right, -1 left), scale, sword (level or null for bare hands), t, blink, swordScale
export function drawFigure(X, x, y, p, o = {}) {
  const face = o.face || 1, k = o.scale || 1, j = joints(p)
  X.save(); X.translate(x, y); X.scale(k * face, k)
  X.lineCap = 'round'; X.lineJoin = 'round'; X.strokeStyle = INK
  const line = (pts, w) => { X.lineWidth = w; X.beginPath(); pts.forEach(([a, b], i) => (i ? X.lineTo(a, b) : X.moveTo(a, b))); X.stroke() }
  // white rim first (the figure stays readable on the dark forge), then ink
  const limbs = [[[j.hip[0] - 2, j.hip[1]], j.lk, j.lf, 7], [j.sh, j.le, j.lh, 6.5], [j.hip, j.neck, null, 7.5], [[j.hip[0] + 2, j.hip[1]], j.rk, j.rf, 7]]
  if (o.rim !== false) { X.strokeStyle = 'rgba(255,255,255,0.92)'; for (const [a, b, c, w] of limbs) line(c ? [a, b, c] : [a, b], w + 5); line([j.sh, j.re, j.rh], 11.5)
    X.fillStyle = 'rgba(255,255,255,0.92)'; X.beginPath(); X.arc(j.head[0], j.head[1], 27, 0, 7); X.fill() }
  X.strokeStyle = INK
  for (const [a, b, c, w] of limbs) line(c ? [a, b, c] : [a, b], w)
  // sword in the right hand
  if (o.sword !== null && o.sword !== undefined) {
    X.save(); X.translate(j.rh[0], j.rh[1]); X.rotate(j.sa); X.scale(o.swordScale || 0.6, o.swordScale || 0.6)
    if (o.swordAlpha !== undefined) X.globalAlpha = o.swordAlpha
    drawSword(X, o.sword, o.t || 0, { glowScale: 0.7 }); X.restore()
  }
  // front arm
  X.strokeStyle = INK; line([j.sh, j.re, j.rh], 6.5)
  // fists when bare
  if (o.sword === null || o.sword === undefined) {
    X.fillStyle = INK
    for (const h of [j.rh, j.lh]) { X.beginPath(); X.arc(h[0], h[1], 6, 0, 7); X.fill(); X.strokeStyle = '#fff'; X.lineWidth = 2; X.stroke() }
  }
  // head (shared mascot look; o.look 'rival' = the rival smith, 12-10)
  const [hx, hy] = j.head, R = 23
  if (o.look === 'rival') { rivalHead(X, hx, hy, p, o, R, o.t || 0); X.restore(); return j }
  X.save(); X.translate(hx, hy); X.rotate(p.lean * 0.35)
  X.fillStyle = '#ffffff'; X.strokeStyle = INK; X.lineWidth = 5
  for (const sx of [-1, 1]) { X.beginPath(); X.arc(sx * 14.5, -18, 6.8, 0, 7); X.fill(); X.stroke() }
  X.beginPath(); X.arc(0, 0, R, 0, 7); X.fill(); X.stroke()
  X.lineWidth = 3.4
  for (const sx of [-7, 0, 7]) { X.beginPath(); X.moveTo(sx, -R + 1); X.lineTo(sx * 0.8, -R + (sx ? 8 : 11)); X.stroke() }
  X.fillStyle = INK; X.lineWidth = 3
  const ex = 5, ey = 1
  if (o.face2 === 'happy') { for (const sx of [-7, 7]) { X.beginPath(); X.arc(sx + ex, ey + 2, 3.5, Math.PI + 0.3, -0.3); X.stroke() } }
  else if (o.face2 === 'shock') { for (const sx of [-7, 7]) { X.beginPath(); X.arc(sx + ex, ey, 4.2, 0, 7); X.fill() } X.lineWidth = 2.5; X.beginPath(); X.ellipse(ex, ey + 11, 2.6, 3.4, 0, 0, 7); X.stroke() }
  else if (o.face2 === 'fierce') { for (const sx of [-7, 7]) { X.beginPath(); X.arc(sx + ex, ey + 1, 3, 0, 7); X.fill(); X.beginPath(); X.moveTo(sx + ex - 5, ey - 7 + (sx < 0 ? -1 : 1) * 0); X.lineTo(sx + ex + 4, ey - 4 + (sx < 0 ? 1.5 : -1.5)); X.stroke() } }
  else { const blink = o.blink ? 0.25 : 1; for (const sx of [-7, 7]) { X.beginPath(); X.ellipse(sx + ex, ey, 3, 3 * blink, 0, 0, 7); X.fill() } }
  X.restore()
  X.restore()
  return j
}

// 12-10 the rival smith's head: a black panther with a red headband (its tails fly behind), yellow eyes, a smirk
function rivalHead(X, hx, hy, p, o, R, t) {
  X.save(); X.translate(hx, hy); X.rotate(p.lean * 0.35)
  X.fillStyle = '#3a3448'; X.strokeStyle = INK; X.lineWidth = 5
  for (const sx of [-1, 1]) { X.beginPath(); X.moveTo(sx * 8, -19); X.lineTo(sx * 17, -29); X.lineTo(sx * 21, -12); X.closePath(); X.fill(); X.stroke() }
  X.beginPath(); X.arc(0, 0, R, 0, 7); X.fill(); X.stroke()
  // headband and its two tails
  X.save(); X.beginPath(); X.arc(0, 0, R - 2.5, 0, 7); X.clip(); X.fillStyle = '#e0344f'; X.fillRect(-R, -13, R * 2, 7); X.restore()
  const w = Math.sin(t * 9) * 2.5
  X.fillStyle = '#e0344f'; X.lineWidth = 2.5
  for (const [dy, len] of [[-11, 15], [-7, 12]]) { X.beginPath(); X.moveTo(-R + 2, dy - 2); X.quadraticCurveTo(-R - len * 0.5, dy - 3 + w, -R - len, dy + 2 + w); X.lineTo(-R - len + 3, dy + 6 + w); X.quadraticCurveTo(-R - len * 0.4, dy + 2 + w * 0.5, -R + 2, dy + 3); X.closePath(); X.fill(); X.stroke() }
  const ex = 5, ey = 1, f2 = o.face2
  if (f2 === 'happy') { X.strokeStyle = '#ffd23f'; X.lineWidth = 3; for (const sx of [-7, 7]) { X.beginPath(); X.arc(sx + ex, ey + 2, 3.5, Math.PI + 0.3, -0.3); X.stroke() } }
  else if (f2 === 'shock') { for (const sx of [-7, 7]) { X.fillStyle = '#ffd23f'; X.beginPath(); X.arc(sx + ex, ey, 4.6, 0, 7); X.fill(); X.fillStyle = INK; X.beginPath(); X.arc(sx + ex, ey, 1.7, 0, 7); X.fill() } X.strokeStyle = '#f3e9ff'; X.lineWidth = 2.5; X.beginPath(); X.ellipse(ex, ey + 11, 2.6, 3.4, 0, 0, 7); X.stroke() }
  else {
    const half = o.blink ? 0.25 : f2 === 'fierce' ? 0.8 : 0.6
    for (const sx of [-7, 7]) { X.fillStyle = '#ffd23f'; X.beginPath(); X.ellipse(sx + ex, ey + 1, 3.8, 3.8 * half, 0, 0, 7); X.fill(); X.fillStyle = INK; X.beginPath(); X.arc(sx + ex + 1, ey + 1, 1.5 * half + 0.4, 0, 7); X.fill() }
    X.strokeStyle = '#f3e9ff'; X.lineWidth = 2.3
    if (f2 === 'fierce') for (const sx of [-7, 7]) { X.beginPath(); X.moveTo(sx + ex - 5, ey - 6.5); X.lineTo(sx + ex + 4, ey - 3.5); X.stroke() }
    X.beginPath(); X.moveTo(ex - 4, ey + 10); X.quadraticCurveTo(ex + 1, ey + 12, ex + 6, ey + 8); X.stroke()
  }
  X.restore()
}

// where the sword's base and tip are on screen for a pose drawn with drawFigure(…, x, y, p, { face, scale, swordScale })
export function swordLine(p, x, y, face, k, L, swordScale = 0.6) {
  const j = joints(p), len = swordLength(L) * swordScale
  const bx = j.rh[0], by = j.rh[1], tx = bx + Math.cos(j.sa) * len, ty = by + Math.sin(j.sa) * len
  return [[x + bx * k * face, y + by * k], [x + tx * k * face, y + ty * k]]
}
