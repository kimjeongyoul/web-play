// 자정 하숙집: the twenty deaths. Each one has
//   kill(a)  : what comes out of the door for half a second (built at the origin, facing +z)
//   after(a) : what is left to see from the floor afterwards: the trap or the killer, never a body (floor y = 0, back wall z = -2, the camera lies near z = 2).
//              May return tick(t, S); S(at, name) plays a sound once.
//   mode     : lunge (comes at you) | drop (falls on you) | fall (you fall) | suck (you are pulled in)
//   cam      : how the view ends up: side (lying sideways) | up (flat on the back) | hang (upside down) | drag (pulled along the floor)
//   lens     : what covers the lens: blood | ice | fire | hair | web | water | shadow
//   sfx      : what is heard in the dark between the two
import { THREE, kit, M, R, softTex } from './models.js'
const PI = Math.PI, H = PI / 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }
function knife(a, x, y, z, rot) { const k = a.G(x, y, z, rot); k.B(0.09, 0.5, 0.02, 'metal', 0, 0.25, 0); k.B(0.06, 0.2, 0.04, 'dark', 0, -0.1, 0); return k.g }
function cabinet(a, x, y, z) {
  const c = a.G(x, y, z); c.B(1.5, 0.55, 0.6, 'wood', 0, 0.28, 0); c.S(0.3, 'flesh', 0, 0.58, 0.2, [1.3, 0.25, 1.5])
  for (let i = 0; i < 7; i++) c.K(0.06, 0.18, 'white', -0.6 + i * 0.2, 0.63, 0.24)
  const j = c.G(0, 0.6, -0.3); j.B(1.5, 0.5, 0.6, 'wood', 0, 0.27, 0.3); for (let i = 0; i < 7; i++) j.K(0.06, 0.18, 'white', -0.6 + i * 0.2, -0.05, 0.54, [PI, 0, 0])
  for (const s of [-1, 1]) { j.S(0.09, '#ffd040', s * 0.35, 0.35, 0.6); j.S(0.04, '#000000', s * 0.35, 0.35, 0.68) }
  return j.g
}
function longArm(a, x, y, z, len, rot) {
  const g = a.G(x, y, z, rot), c = 0x8a9088; g.C(0.045, 0.04, len, c, 0, 0, len / 2, [H, 0, 0]); g.S(0.09, c, 0, 0, len)
  for (let i = 0; i < 4; i++) g.K(0.022, 0.24, 0xd8d8c8, -0.07 + i * 0.047, 0, len + 0.16, [H, 0, (i - 1.5) * -0.22])
  return g
}
function cooker(a, x, y, z, lid = true) { const g = a.G(x, y, z); g.C(0.3, 0.33, 0.36, 0x23252b, 0, 0.18, 0); g.S(0.03, '#ff2a1a', 0, 0.16, 0.32); if (lid) { g.C(0.31, 0.31, 0.05, 'metal', 0, 0.385, 0); g.S(0.05, 0x23252b, 0, 0.43, 0) } else g.D(0.28, 'blood', 0, 0.365, 0); return g }
function fridge(a, x, y, z) { const g = a.G(x, y, z); g.B(0.9, 1.9, 0.8, 0xcfd4d0, 0, 0.95, 0); g.B(0.8, 1.8, 0.02, '#9fdcff', 0, 0.95, 0.405); for (let i = 0; i < 3; i++) g.B(0.8, 0.03, 0.3, 0xe8f4ff, 0, 0.5 + i * 0.45, 0.3); const d = g.G(-0.45, 0, 0.42, [0, -1.9, 0]); d.B(0.9, 1.9, 0.08, 0xcfd4d0, 0.45, 0.95, 0); return g }
function toilet(a, x, y, z) { const g = a.G(x, y, z); g.C(0.3, 0.2, 0.42, 'white', 0, 0.21, 0); g.T(0.27, 0.05, 'white', 0, 0.43, 0, [H, 0, 0]); g.B(0.5, 0.6, 0.22, 'white', 0, 0.6, -0.36); g.B(0.5, 0.55, 0.05, 'white', 0, 0.74, -0.22, [-0.15, 0, 0]); g.D(0.25, 'blood', 0, 0.44, 0); return g }
function lamp(a, x, y, z, rot) { const g = a.G(x, y, z, rot); g.C(0.75, 0.75, 0.08, 0x2a2a30, 0, 0, 0, null, 16); g.T(0.75, 0.05, 0x3a3a42, 0, 0, 0, [H, 0, 0]); g.C(0.1, 0.2, 0.3, 0x2a2a30, 0, 0.18, 0); for (let i = 0; i < 4; i++) g.S(0.09, '#ffe0a0', Math.cos(i * H) * 0.5, -0.1, Math.sin(i * H) * 0.5); return g }
function washer(a, x, y, z, open) {
  const g = a.G(x, y, z); g.B(0.9, 1.1, 0.8, 0xd3d7d2, 0, 0.55, 0); g.T(0.27, 0.05, 'metal', 0, 0.55, 0.41); g.D(0.26, open ? '#000000' : 'blood', 0, 0.55, 0.405, [0, 0, 0]); g.B(0.8, 0.12, 0.02, 0x8a9096, 0, 1.0, 0.405); g.S(0.03, '#ff2a1a', 0.3, 1.0, 0.42)
  return g
}
function needle(a, x, y, z, rot, len = 2.4) { const g = a.G(x, y, z, rot); g.C(0.035, 0.035, len, 'metal', 0, 0, 0); g.K(0.035, 0.2, 'metal', 0, len / 2 + 0.1, 0); g.S(0.07, 0xd04a7a, 0, -len / 2, 0); return g }
function mallet(a, x, y, z, rot) { const g = a.G(x, y, z, rot); g.C(0.22, 0.22, 0.6, 0x7a5a3a, 0, 0, 0, [0, 0, H]); g.C(0.035, 0.035, 1.5, 0x9a7a4a, 0, 0.75, 0); g.D(0.2, 'blood', 0, -0.221, 0, [H, 0, 0]); return g }
function spider(a, x, y, z, rot, s = 1) {
  const g = a.G(x, y, z, rot), c = 0x121216, legs = []; g.g.scale.setScalar(s); g.S(0.35, c, 0, 0, -0.1, [1, 0.8, 1.2]); g.S(0.2, c, 0, 0, 0.36)
  for (const [ex, ey] of [[-0.09, 0.07], [0.09, 0.07], [-0.04, 0.13], [0.04, 0.13]]) g.S(0.035, '#ff2a1a', ex, ey, 0.52)
  g.K(0.03, 0.16, 'white', -0.06, -0.08, 0.52, [PI, 0, 0]); g.K(0.03, 0.16, 'white', 0.06, -0.08, 0.52, [PI, 0, 0])
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const l = g.G(sd * 0.25, 0.05, -0.35 + i * 0.22); l.C(0.03, 0.03, 0.6, c, sd * 0.26, 0.2, 0, [0, 0, -sd * 0.95]); l.C(0.025, 0.012, 0.75, c, sd * 0.66, 0.08, 0, [0, 0, sd * 0.5]); legs.push(l.g) }
  g.g.userData.legs = legs; return g.g
}
// attic dolls: old porcelain heads on cloth bodies. Uneven pale heads, hollow sockets (one glass eye left at most), a mouth sewn shut, cracks. v makes each one different.
function doll(a, x, y, z, ry, color, v = 0) {
  const g = a.G(x, y, z, [0, ry, 0]), P = 0xb9b3a3, INK = '#070505', k = (n) => ((v * 7 + n * 13) % 5 - 2) * 0.5
  g.K(0.2, 0.46, color, 0, 0.23, 0, null, 7); g.C(0.05, 0.08, 0.1, 0x16120f, 0, 0.45, 0); g.B(0.1, 0.16, 0.02, 0x16120f, 0.03, 0.2, 0.12, [-0.4, 0, 0.2])
  for (const s of [-1, 1]) if (s < 0 || v % 3 !== 1) g.C(0.02, 0.014, 0.3, P, s * 0.14, 0.3, 0.03, [0.15, 0, s * 0.4]); else g.C(0.02, 0.02, 0.07, P, s * 0.11, 0.41, 0.03, [0, 0, s * 0.9])
  const h = g.G(k(1) * 0.02, 0.6, 0, [0, 0, k(2) * 0.3]); h.S(0.16, P, 0, 0, 0, [0.9 + k(3) * 0.07, 1.12, 0.95]); h.S(0.165, 0x14100c, 0, 0.05, -0.05, [0.95, 1.05, 0.95])
  for (const s of [-1, 1]) { h.B(0.014, 0.3 + k(4) * 0.06, 0.012, 0x14100c, s * 0.135, -0.08, 0.05, [0, 0, s * 0.12]); h.S(0.047, INK, s * 0.062, 0.02, 0.128, [1, 1.3, 0.5]) }
  if (v % 3 !== 2) { const e = v % 2 ? 1 : -1; h.S(0.02, 0xd8d4c0, e * 0.062, 0.012, 0.146); h.S(0.009, '#000000', e * 0.062, 0.012, 0.163) }
  h.B(0.11, 0.006, 0.04, '#140606', 0, -0.085, 0.125); for (let i = 0; i < 5; i++) h.B(0.005, 0.034, 0.04, '#140606', -0.044 + i * 0.022, -0.085, 0.126, [0, 0, i % 2 ? 0.35 : -0.35])
  h.B(0.006, 0.12, 0.05, INK, 0.035 * (v % 2 ? -1 : 1), 0.1, 0.11, [0, 0, 0.45 * (v % 2 ? -1 : 1)]); h.B(0.005, 0.07, 0.05, INK, 0.07 * (v % 2 ? -1 : 1), 0.06, 0.1, [0, 0, -0.3]); h.B(0.005, 0.09, 0.05, INK, -0.085 * (v % 2 ? -1 : 1), -0.03, 0.1, [0, 0, 0.25])
  if (v % 2) h.S(0.05, INK, -0.09, 0.11, 0.085, [1, 1, 0.5])
  g.g.userData.head = h.g; return g.g
}
// the one in the shed: far too tall for the door, thin, a long pale face with holes for eyes and mouth, arms down to the knees
function tallOne(a, x, y, z) {
  const g = a.G(x, y, z), c = 0x1c1e25, p = 0x9aa09a; g.C(0.16, 0.25, 1.5, c, 0, 0.75, 0, null, 6); g.C(0.21, 0.15, 0.75, c, 0, 1.85, 0, null, 6); g.B(0.64, 0.1, 0.2, c, 0, 2.22, 0)
  const h = g.G(0, 2.47, 0.06, [0.3, 0, 0.32]); h.S(0.15, p, 0, 0, 0, [0.8, 1.5, 0.85]); h.S(0.155, 0x08080a, 0, 0.07, -0.045, [0.85, 1.45, 0.9]); h.S(0.05, '#000000', 0, -0.12, 0.095, [0.8, 2.3, 0.5])
  for (const s of [-1, 1]) { h.S(0.04, '#000000', s * 0.05, 0.05, 0.1, [1, 1.6, 0.5]); h.S(0.009, '#d8e0e8', s * 0.05, 0.045, 0.122) }
  const arms = [-1, 1].map((s) => { const m = g.G(s * 0.32, 2.2, 0, [0, 0, s * 0.06]); m.C(0.04, 0.03, 1.3, c, 0, -0.65, 0); m.S(0.06, p, 0, -1.34, 0, [1, 1.6, 0.6]); for (let i = 0; i < 4; i++) m.K(0.013, 0.24, p, (i - 1.5) * 0.028, -1.52, 0, [PI, 0, (i - 1.5) * 0.12]); return m.g })
  g.g.userData = { head: h.g, arms }; return g.g
}
// lightning: one cold light, off except for the flashes
const bolt = (a, x, y, z, v = 0) => { const l = new THREE.PointLight(0xc4d6ff, v, 16, 1.2); l.position.set(x, y, z); a.g.add(l); return l }
function jar(a, x, z, s) { const g = a.G(x, 0, z); g.S(0.5 * s, 0x5a3424, 0, 0.5 * s, 0, [1, 1.15, 1]); g.T(0.3 * s, 0.05 * s, 0x4a2a1c, 0, 1.05 * s, 0, [H, 0, 0]); g.D(0.28 * s, '#000000', 0, 1.07 * s, 0); return g }
function shadowHand(a, x, y, z, s) {
  const g = a.G(x, y, z), c = 0x0c0a14; g.g.scale.setScalar(s); g.S(0.4, c, 0, 0, 0, [1, 1.2, 0.5])
  for (let i = 0; i < 5; i++) { const an = (i - 2) * 0.38, f = g.G(Math.sin(an) * 0.3, 0.3 + Math.cos(an) * 0.15, 0.05, [0.5, 0, -an]); f.C(0.05, 0.075, 0.8, c, 0, 0.4, 0); f.K(0.045, 0.3, 0xd8d0c0, 0, 0.93, 0) }
  return g.g
}
const drop = (a, x, y, z) => a.S(0.03, 'blood', x, y, z, [1, 1.6, 1])
const fall = (m, t, top, period = 1.1) => { const k = (t / period) % 1; m.position.y = top - k * k * top; m.visible = k < 0.96 }
// the killer's feet walking away: all that is seen of it from the floor. walk(t, start, S) lifts the shoes in turn.
function feet(a, x, z, ry, c) {
  const g = a.G(x, 0, z, [0, ry, 0]), sh = [-1, 1].map((s) => { const f = g.G(s * 0.14, 0, 0); f.S(0.11, c, 0, 0.06, 0.05, [0.9, 0.55, 1.7]); f.C(0.06, 0.07, 0.9, 0x0a0a0c, 0, 0.5, -0.03); return f.g })
  g.walk = (t, start, S) => { const q = Math.max(0, t - start) * 3.2; sh.forEach((f, i) => { f.position.y = t > start ? Math.max(0, Math.sin(q + i * PI)) * 0.09 : 0 }); if (t > start && S) S(start + Math.floor(q / PI) * PI / 3.2, 'step') }
  return g
}

export const DEATHS = [
  { id: 1, sign: 'blood', mode: 'lunge', cam: 'side', lens: 'blood', sfx: [['slice', 0], ['slice', 0.08], ['squish', 0.12], ['slice', 0.2], ['splat', 0.32]],
    kill(a) { for (let i = 0; i < 8; i++) knife(a, R(-0.42, 0.42), R(0.5, 1.9), R(-0.6, 0.3), [H, 0, R(-0.5, 0.5)]) },
    after(a) {
      a.splat(0, 1.35, 0.6); a.pool(0, -1.3, 0.75); a.pool(0.3, 0.9, 0.5); a.drops(0, 0.2, 14, 1.6)
      const ks = [[-0.12, 1.28], [0.2, 1.05], [0.02, 0.95], [-0.25, 1.0], [0.1, 1.5], [-0.8, 1.7], [0.75, 1.3], [-0.6, 0.6], [0.55, 2.0], [1.0, 0.8]].map(([x, y]) => knife(a, x, y, -1.78, [-H + R(-0.2, 0.2), 0, R(-0.8, 0.8)]))
      for (const [x, z, r] of [[0.5, 1.5, 0.15], [-0.3, 1.1, -0.2], [0.1, 0.4, 0.3]]) knife(a, x, 0.45, z, [PI, 0, r])
      const late = knife(a, 0.3, 3.3, 1.25, [PI, 0, -0.1]), d = drop(a, 0.05, 0.7, -1.9), d2 = drop(a, -0.2, 0.7, -1.9)
      return (t, S) => { ks.forEach((k, i) => { k.rotation.y = Math.sin(t * 38 + i) * Math.exp(-t * 1.6) * 0.12 }); late.position.y = t < 2.2 ? 3.3 : Math.max(0.45, 3.3 - (t - 2.2) * 16); if (t > 2.38) S(2.38, 'slice'); fall(d, t, 0.72, 1.3); fall(d2, t + 0.5, 0.72, 1.7) }
    } },
  { id: 2, sign: 'blood', mode: 'lunge', cam: 'up', lens: 'blood', sfx: [['chomp', 0], ['crunch', 0.2], ['chomp', 0.45], ['splat', 0.62]],
    kill(a) { cabinet(a, 0, 0.5, 0).rotation.x = -0.9 },
    after(a) {
      const jaw = cabinet(a, -0.1, 0, -0.5); a.splat(-0.3, 1.9, 0.45); a.pool(0, 0.3, 0.8); a.drops(0.2, 0.6, 14, 1.4)
      for (const [x, z, c] of [[-1.4, 0.5, 0x2a3a5a], [1.1, -0.6, 0x5a2a2a], [-1.0, 0.9, 0x222222], [0.9, 1.2, 0x6a5a2a]]) a.S(0.12, c, x, 0.07, z, [1, 0.6, 1.6])
      const spit = a.S(0.12, 0x7a1f1f, -0.1, 0.8, -0.3, [1, 0.6, 1.6])
      return (t, S) => { const chew = t < 2.6; jaw.rotation.x = chew ? -0.12 - Math.abs(Math.sin(t * 6)) * 0.3 : -0.1 - ease((t - 2.8) / 0.15) * 0.7 * clamp(1 - (t - 3.1) / 0.6); if (chew && t > 0.3) S(Math.floor(t / 0.52), 'crunch'); if (t > 2.8) S(2.8, 'thump'); const k = clamp((t - 2.85) / 0.5); spit.visible = t > 2.85; spit.position.set(-0.1 + k * 0.5, 0.8 + Math.sin(k * PI) * 0.7 - k * 0.73, -0.3 + k * 1.3); spit.rotation.x = t * 9 * (1 - k) }
    } },
  { id: 3, sign: 'breath', mode: 'lunge', cam: 'drag', lens: 'web', sfx: [['whoosh', 0], ['drag', 0.15], ['slam', 1.25]],
    kill(a) { longArm(a, -0.25, 1.3, -0.9, 1.3, [0.05, 0.12, 0]); longArm(a, 0.25, 1.0, -0.9, 1.3, [-0.05, -0.12, 0]) },
    after(a) {
      a.B(1.7, 2.5, 0.7, 0x3a2a1e, 0, 1.25, -1.6); a.B(0.56, 2.2, 0.02, '#000000', 0.2, 1.2, -1.245); a.B(0.62, 2.3, 0.05, 0x4a3626, -0.5, 1.2, -1.22)
      const dr = a.G(0.82, 0, -1.24, [0, 0.9, 0]); dr.B(0.62, 2.3, 0.05, 0x4a3626, -0.31, 1.2, 0)
      a.trail(0.4, 2.0, 0.2, -1.2, 0.4); for (let i = 0; i < 4; i++) a.B(0.014, 0.004, 1.6, 0xc9ae8c, 0.3 + i * 0.07, 0.016, 0.3 + i * 0.05, [0, -0.1, 0])
      const arm = longArm(a, 0.2, 0.3, -1.3, 2.2, [0.08, 0, 0]), arm2 = longArm(a, 0.45, 0.5, -1.3, 1.9, [0.02, -0.1, 0])
      const e1 = a.S(0.03, '#ffffff', 0.12, 1.9, -1.24), e2 = a.S(0.03, '#ffffff', 0.28, 1.9, -1.24)
      return (t, S) => { const k = ease((t - 0.3) / 3); arm.g.position.z = -1.3 - k * 1.6; arm2.g.position.z = -1.3 - k * 1.5; dr.g.rotation.y = 0.9 - ease((t - 3.0) / 0.9) * 0.8; if (t > 0.4) S(0.4, 'drag'); if (t > 1.8) S(1.8, 'drag'); if (t > 3.2) S(3.2, 'creak'); e1.visible = e2.visible = t > 0.8 && Math.sin(t * 2.3) > -0.7 }
    } },
  { id: 4, sign: 'knock', mode: 'lunge', cam: 'side', lens: 'blood', sfx: [['whoosh', 0], ['squish', 0.25], ['crunch', 0.5], ['splat', 0.72]],
    kill(a) { a.B(1.15, 1.7, 0.1, 0xc86a8a, 0, 1.1, 0, [0.2, 0, 0.1]); for (let i = 0; i < 9; i++) a.S(0.07, 0xf0d0da, -0.4 + (i % 3) * 0.4, 0.5 + Math.floor(i / 3) * 0.55, 0.08, [1, 1, 0.3]) },
    after(a) {
      const r = a.G(0, 0.42, -0.2, [0, 0.25, 0]); r.C(0.42, 0.42, 1.7, 0xc86a8a, 0, 0, 0, [0, 0, H], 16); for (const x of [-0.55, 0, 0.55]) r.T(0.425, 0.035, 0xf0d0da, x, 0, 0, [0, H, 0])
      const e1 = r.D(0.3, 'blood', -0.852, 0, 0, [0, -H, 0]), e2 = r.D(0.3, 'blood', 0.852, 0, 0, [0, H, 0]); for (let i = 0; i < 9; i++) r.S(0.06, 0xf0d0da, -0.7 + (i % 5) * 0.35, 0.3, 0.3 * (i % 2 ? 1 : -1), [1, 1, 0.5])
      a.pool(-1.35, 0.1, 0.6); a.pool(1.3, -0.4, 0.5); a.drops(-1.4, 0.2, 12, 1); a.drops(1.3, -0.2, 8, 0.8); a.splat(-1.5, 0.7, 0.3); a.B(0.5, 0.14, 0.34, 0xe8e0d0, 1.2, 0.07, -1.2, [0, 0.4, 0])
      const sq = a.C(0.03, 0.05, 0.4, 'blood', -1.05, 0.45, 0.06, [0, 0, 1.2])
      return (t, S) => { const k = t < 3.4 ? Math.abs(Math.sin(t * 3)) : 0; r.g.scale.set(1, 1 - k * 0.1, 1 - k * 0.1); e1.scale.setScalar(1 + k * 0.25); e2.scale.setScalar(1 + k * 0.25); sq.scale.y = 0.2 + k; sq.visible = k > 0.5; if (t > 1.0) S(1.0, 'squish'); if (t > 2.1) S(2.1, 'squish'); if (t > 3.1) S(3.1, 'squish') }
    } },
  { id: 5, sign: 'smell', mode: 'lunge', cam: 'up', lens: 'fire', sfx: [['boom', 0], ['splat', 0.25], ['splat', 0.5], ['roll', 0.9]],
    kill(a) { cooker(a, 0, 0.9, 0).g.scale.setScalar(1.7); for (let i = 0; i < 4; i++) a.sprite(softTex, 0xffffff, R(-0.4, 0.4), R(1.4, 2), 0.3, 0.9, 0.5) },
    after(a) {
      a.B(1.1, 0.5, 0.7, 'wood', 0, 0.25, -0.9); cooker(a, 0, 0.5, -0.9, false); a.splat(-1.1, 1.5, 0.5); a.splat(0.95, 1.9, 0.4); a.splat(0.1, 2.6, 0.35); a.pool(0, 0.2, 0.7); a.drops(0, 0.4, 20, 2)
      const lid = a.G(0.7, 0.31, 1.0); lid.C(0.31, 0.31, 0.05, 'metal', 0, 0, 0, [H, 0, 0]); lid.S(0.05, 0x23252b, 0, 0, 0.05)
      for (let i = 0; i < 40; i++) a.S(0.022, 'white', R(-1.6, 1.6), 0.02, R(-1, 1.8)); const st = [0, 1, 2, 3].map(() => a.sprite(softTex, 0xdddddd, 0, 1, -0.9, 0.9, 0.3))
      const wt = a.C(0.03, 0.03, 0.06, 'metal', 0, 3, 1.3)
      return (t, S) => { const k = clamp(1 - t / 3.2), q2 = (1 - k) * (1 - k); lid.g.rotation.y = t * 7 * k + 20 * q2; lid.g.rotation.x = q2 * H; lid.g.position.y = 0.31 - q2 * 0.28; if (t > 0.2) S(0.2, 'roll'); if (t > 1.2) S(1.2, 'sizzle'); wt.position.y = Math.max(0.03, 3 - Math.max(0, t - 1.6) * 9); if (t > 1.93) S(1.93, 'click'); st.forEach((s, i) => { const q = (t * 0.3 + i / 4) % 1; s.position.y = 0.9 + q * 1.6; s.position.x = Math.sin(q * 4 + i) * 0.3; s.material.opacity = 0.34 * Math.sin(q * PI) }) }
    } },
  { id: 6, sign: 'frost', mode: 'lunge', cam: 'side', lens: 'ice', sfx: [['whoosh', 0], ['ice', 0.2], ['crunch', 0.5], ['ice', 0.75]],
    kill(a) { fridge(a, 0, 0, -0.3); a.sprite(softTex, 0xbfe6ff, 0, 1, 0.5, 2.4, 0.5) },
    after(a) {
      fridge(a, -1.0, 0, -1.35); a.pool(0.2, 0.3, 1.0, 0x86b8cc); const mist = a.sprite(softTex, 0xcfeaff, -0.6, 0.4, -0.4, 2.8, 0.25)
      const cube = (x, z, s, ry, c) => { const g = a.G(x, 0.17 * s, z, [0, ry, 0]); g.g.scale.setScalar(s); g.S(0.09, c, 0, 0, 0, [1.2, 0.8, 1]); g.B(0.34, 0.34, 0.34, 'ice', 0, 0, 0); return g.g }
      cube(-0.3, 0.5, 1, 0.3, 'flesh'); cube(0.4, 0.9, 1, 0.8, 'blood'); cube(0.9, 0.2, 1.3, 0.2, 'flesh'); cube(-0.9, 1.0, 1, 1.2, 'blood'); cube(0.1, -0.3, 1.1, 0.5, 'flesh'); cube(1.5, 1.2, 0.9, 0.1, 'blood'); cube(-1.5, 0.3, 1, 0.6, 'flesh')
      const big = a.G(0.45, 0, -0.75, [0, 0.3, 0]); big.S(0.3, 'blood', 0, 0.3, 0, [1, 0.9, 1]); big.B(1.0, 0.62, 1.0, 'ice', 0, 0.31, 0); const sl = cube(0.2, 1.5, 1, 0, 'flesh')
      for (let i = 0; i < 18; i++) a.K(0.04, 0.09, 'ice', R(-1.6, 1.6), 0.045, R(-0.6, 1.9), null, 4)
      return (t, S) => { sl.position.x = 0.2 + (1 - Math.exp(-t * 0.8)) * 0.6; sl.rotation.y = t * 2 * Math.exp(-t * 0.8); mist.material.opacity = 0.22 + Math.sin(t * 1.3) * 0.08; mist.position.x = -0.6 + Math.sin(t * 0.5) * 0.4; if (t > 1.5) S(1.5, 'ice'); if (t > 3) S(3, 'c_frost') }
    } },
  { id: 7, sign: 'water', mode: 'suck', cam: 'up', lens: 'water', sfx: [['flush', 0], ['squish', 0.6], ['splat', 1.25]],
    kill(a) { const g = toilet(a, 0, 0.35, 0, [0.5, 0, 0]); g.g.scale.setScalar(1.5); g.g.rotation.x = 0.7; g.T(0.16, 0.03, 'flesh', 0, 0.45, 0, [H, 0, 0]) },
    after(a) {
      const tl = toilet(a, 0, 0, -0.5); a.pool(0, -0.3, 1.0, 0x2c5066); a.pool(0.5, 0.7, 0.5); a.drops(0, 0.3, 16, 1.7); a.splat(0.1, 2.2, 0.4); a.drip(-0.25, 0.42, -0.26, 0.4); a.drip(0.2, 0.42, -0.22, 0.42); a.drip(0, 0.42, -0.2, 0.3)
      const ring = tl.T(0.14, 0.035, 'blood', 0, 0.47, 0, [H, 0, 0]), bub = [0, 1, 2, 3].map((i) => tl.S(0.05, 'blood', Math.cos(i * 1.7) * 0.12, 0.47, Math.sin(i * 1.7) * 0.12))
      const roll = a.C(0.09, 0.09, 0.12, 'white', 0.8, 0.09, 1.0, [0, 0.4, H]), strip = a.B(0.11, 0.004, 1.0, 'white', 0.75, 0.015, 0.6, [0, 1.1, 0])
      return (t, S) => { ring.scale.setScalar(1 + Math.sin(t * 9) * 0.25); bub.forEach((b, i) => { const q = (t * 1.4 + i * 0.3) % 1; b.position.y = 0.47 + q * 0.22; b.scale.setScalar(Math.sin(q * PI)) }); roll.position.x = 0.8 + (1 - Math.exp(-t)) * 0.7; roll.rotation.x = t * 3 * Math.exp(-t); strip.scale.z = 1 + (1 - Math.exp(-t)) * 0.6; if (t > 0.3) S(0.3, 'c_water'); if (t > 1.4) S(1.4, 'c_water'); if (t > 2.4) S(2.4, 'flush') }
    } },
  { id: 8, sign: 'hair', mode: 'lunge', cam: 'hang', lens: 'hair', sfx: [['c_hair', 0], ['whoosh', 0.2], ['crunch', 0.55], ['squish', 0.75]],
    kill(a) { a.S(0.4, 0x070709, 0, 1.2, -0.5); for (let i = 0; i < 14; i++) a.K(0.07, 1.6, 0x070709, R(-0.3, 0.3), R(0.6, 1.8), 0.1, [H + R(-0.3, 0.3), 0, R(-0.4, 0.4)]) },
    after(a) {
      a.D(0.26, 0x101014, 0, 0.013, -0.3); a.T(0.26, 0.02, 0x8a9096, 0, 0.015, -0.3, [H, 0, 0]); a.pool(0, -0.3, 0.55); a.drops(0, -0.3, 8, 0.9); a.splat(0.9, 2.1, 0.3, -1.975, 0x070709)
      const hs = []; for (let i = 0; i < 12; i++) { const l = R(0.5, 1.7); hs.push(a.C(0.012, 0.012, l, 0x070709, R(-1.6, 1.6), 3.2 - l / 2, R(-1.5, 1.4))) }
      const p = a.G(0, 0.01, -0.3); p.C(0.06, 0.035, 2.3, 0x070709, 0, 1.15, 0); for (let i = 0; i < 4; i++) p.T(0.2 + i * 0.03, 0.03, 0x070709, 0, 2.25 + i * 0.07, 0.1, [H + (i % 2 ? 0.3 : -0.2), 0, 0])
      const cr = [0, 1, 2, 3, 4, 5].map((i) => { const g = a.G(0, 0.014 + i * 0.001, -0.3, [0, (i - 2.5) * 0.35, 0]); g.B(0.025, 0.006, 1, 0x070709, 0, 0, 0.5); return g.g }), d = drop(a, 0, 1, -0.3)
      return (t, S) => { p.g.rotation.z = Math.sin(t * 1.3) * 0.13; p.g.rotation.x = Math.sin(t * 0.9) * 0.08; hs.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.2 + i) * 0.05 }); cr.forEach((c, i) => { c.scale.z = 0.3 + ease(t / (2.5 + i * 0.3)) * 2.3 }); if (t > 0.5) S(0.5, 'c_hair'); if (t > 2.2) S(2.2, 'c_hair'); fall(d, t, 0.95, 1.2) }
    } },
  { id: 9, sign: 'shadow', mode: 'fall', cam: 'side', lens: 'blood', sfx: [['tumble', 0], ['crunch', 0.55], ['splat', 1.0]],
    kill(a) { for (let i = 0; i < 4; i++) a.B(1.2, 0.2, 0.4, 'wood', 0, 0.3 - i * 0.2, 0.2 + i * 0.4) },
    after(a) {
      const top = (i) => (5 - i) * 0.3, zc = (i) => -1.7 + i * 0.6
      for (let i = 0; i < 5; i++) { a.B(3.4, top(i), 0.6, i % 2 ? 0x5a3a22 : 0x523420, 0, top(i) / 2, zc(i)); a.B(R(0.3, 0.7), 0.012, 0.3, 'blood', R(-0.5, 0.5), top(i) + 0.007, zc(i) + 0.12); a.B(R(0.2, 0.5), R(0.1, 0.25), 0.012, 'blood', R(-0.4, 0.4), top(i) - 0.1, zc(i) + 0.306) }
      a.pool(-0.3, 1.7, 0.7); a.drops(0, 1.6, 10, 1.2); a.B(0.5, 0.03, 0.12, 'dark', -1.2, 0.02, 1.5, [0, 0.7, 0])
      const e = a.G(1.0, 2, 0); e.C(0.05, 0.05, 0.14, 0x8a3a2a, 0, 0, 0, [0, 0, H]); e.C(0.051, 0.051, 0.05, 'white', 0, 0, 0, [0, 0, H])
      const f = feet(a, -0.9, -1.6, 0, 0x1a1a1e); f.g.position.y = top(0)
      return (t, S) => { const s = Math.min(5, Math.floor(t / 0.55)), q0 = (t / 0.55) % 1; if (s < 5) { e.g.position.set(0.55, top(s) + 0.06 + Math.sin(q0 * PI) * 0.22, zc(s) - 0.1 + q0 * 0.6); e.g.rotation.x = t * 6; if (s > 0) S(s * 0.55, 'roll') } else { const q = 1 - Math.exp(-(t - 2.75) * 1.2); e.g.position.set(0.55 + q * 0.2, 0.06, 1.3 + q * 0.5); e.g.rotation.x = 16 + q * 4 } f.walk(t, 0.5, S); f.g.position.z = -1.6 - Math.max(0, t - 0.5) * 0.12 }
    } },
  { id: 10, sign: 'scratch', mode: 'drop', cam: 'up', lens: 'blood', sfx: [['boom', 0], ['glass', 0.05], ['squish', 0.15], ['splat', 0.32]],
    kill(a) { lamp(a, 0, 0, 0).g.scale.setScalar(0.9) },
    after(a) {
      a.pool(0, 0.5, 1.3); a.splat(0, 0.55, 0.4); a.drops(0, 0.6, 18, 2); lamp(a, -0.15, 0.2, 0.75, [0.16, 0, 0.1])
      for (let i = 0; i < 16; i++) a.K(0.04, 0.1, 'ice', R(-1.7, 1.7), 0.05, R(-0.6, 1.9), [R(0, 3), 0, R(0, 3)], 4)
      const ch = a.G(0.1, 3.2, 1.0); ch.C(0.02, 0.02, 1.5, 0x2a2a30, 0, -0.75, 0); ch.S(0.04, 0x2a2a30, 0, -1.5, 0); a.D(0.3, '#000000', 0.1, 3.19, 1.0, [H, 0, 0]); const fl = new THREE.MeshBasicMaterial({ color: 0xffe0a0 }); a.S(0.1, fl, 0.45, 0.2, 1.0)
      const dust = [0, 1, 2].map(() => a.sprite(softTex, 0x998877, 0.1, 3, 1.0, 0.5, 0.3))
      return (t, S) => { ch.g.rotation.z = Math.sin(t * 2.2) * 0.4 * Math.exp(-t * 0.25); const on = Math.sin(t * 31) + Math.sin(t * 17) > 0.2; fl.color.setHex(on ? 0xffe0a0 : 0x2a2014); if (t > 0.6) S(0.6, 'flick'); if (t > 2.3) S(2.3, 'flick'); dust.forEach((s, i) => { const q = (t * 0.35 + i / 3) % 1; s.position.y = 3.1 - q * 2.6; s.material.opacity = 0.3 * Math.sin(q * PI) }) }
    } },
  { id: 11, sign: 'water', mode: 'suck', cam: 'side', lens: 'water', sfx: [['whoosh', 0], ['spin', 0.2], ['squish', 0.6], ['crunch', 1.0]],
    kill(a) { const w = washer(a, 0, 0.1, 0, true); w.g.scale.setScalar(1.5); w.T(0.2, 0.03, 'flesh', 0, 0.55, 0.42) },
    after(a) {
      const w = washer(a, 0, 0, -0.8), sw = w.G(0, 0.55, 0.408); sw.S(0.09, 'flesh', 0.12, 0.02, 0.02, [1, 1, 0.3]); sw.S(0.07, 'white', -0.1, -0.09, 0.02, [1, 1, 0.3]); sw.S(0.06, 'flesh', -0.04, 0.14, 0.02, [1, 1, 0.3]); sw.S(0.05, 'white', 0.05, -0.15, 0.02, [1, 1, 0.3])
      a.pool(0, 0, 0.85); a.drip(0.1, 0.3, -0.39, 0.3); a.drip(-0.15, 0.3, -0.39, 0.22); a.B(0.3, 0.4, 0.14, 0x3a6ab0, -1.2, 0.07, 0.4, [H, 0, 0.5])
      const foam = []; for (let i = 0; i < 18; i++) foam.push(a.S(R(0.07, 0.17), i % 3 ? 0xf2e4e6 : 0xe0a0a8, R(-0.9, 0.9), R(0.04, 0.12), R(-0.35, 1.2)))
      return (t, S) => { sw.g.rotation.z = -t * 10; w.g.position.x = Math.sin(t * 43) * 0.014; w.g.rotation.z = Math.sin(t * 37) * 0.008; foam.forEach((f, i) => f.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.12)); if (t > 0.2) S(0.2, 'spin'); if (t > 2.0) S(2.0, 'spin'); if (t > 3.6) S(3.6, 'spin') }
    } },
  { id: 12, sign: 'shadow', mode: 'lunge', cam: 'side', lens: 'blood', sfx: [['twang', 0], ['slice', 0.05], ['splat', 0.3]],
    kill(a) { a.C(0.012, 0.012, 3, 0xdddddd, 0, 1.0, 0.3, [0, 0, H]); a.B(0.7, 0.8, 0.02, 0xe8e0d0, -0.1, 0.55, 0.25, [0.4, 0, 0]); a.B(0.05, 0.12, 0.03, 'wood', -0.3, 1.0, 0.3); a.B(0.05, 0.12, 0.03, 'wood', 0.15, 1.0, 0.3) },
    after(a) {
      a.C(0.008, 0.008, 5, 0xaaaaaa, 0, 1.0, 0.1, [0, 0, H]); a.C(0.015, 0.015, 0.9, 'blood', 0.2, 1.0, 0.1, [0, 0, H]); a.B(0.09, 2.4, 0.09, 'wood', -2.3, 1.2, 0.1); a.B(0.09, 2.4, 0.09, 'wood', 2.3, 1.2, 0.1)
      const sh = [[-1.25, 0.55, 0.6, 0xe8e0d0], [1.3, 0.16, 0.4, 0x8a6a7a], [1.55, 0.16, 0.4, 0x8a6a7a], [-0.45, 0.5, 0.7, 0xd8d2c2]].map(([x, w2, h2, c]) => { const g = a.G(x, 1.0, 0.1); g.B(w2, h2, 0.02, c, 0, -h2 / 2, 0); return g })
      const st = sh[3].D(0.1, 'blood', 0.1, -0.2, 0.012, [0, 0, 0]); sh[0].D(0.12, 'blood', 0.1, -0.3, 0.012, [0, 0, 0]); a.pool(0.1, 0.7, 0.95); a.splat(0.3, 1.25, 0.4); a.drops(0, 0.8, 14, 1.5)
      const d = drop(a, 0.2, 1, 0.1), d2 = drop(a, 0.45, 1, 0.1), pin = a.B(0.05, 0.12, 0.03, 'wood', 0.6, 1.0, 0.1)
      return (t, S) => { fall(d, t, 0.98, 0.9); fall(d2, t + 0.4, 0.98, 1.25); sh.forEach((g, i) => { g.g.rotation.x = Math.sin(t * 1.4 + i) * 0.12 }); st.scale.setScalar(1 + ease(t / 4) * 1.6); pin.position.y = t < 1.6 ? 1.0 : Math.max(0.02, 1.0 - (t - 1.6) * (t - 1.6) * 5); if (t > 2.05) S(2.05, 'click'); if (t > 0.3) S(0.3, 'twang') }
    } },
  { id: 13, sign: 'eye', mode: 'lunge', cam: 'hang', lens: 'blood', sfx: [['slice', 0], ['squish', 0.1], ['slice', 0.3], ['squish', 0.42]],
    kill(a) { needle(a, -0.2, 1.2, 0, [H, 0, 0.05]); needle(a, 0.22, 1.0, 0, [H, 0, -0.05]) },
    after(a) {
      const c = a.G(0, 0, -0.5); c.B(0.95, 0.08, 0.8, 'wood', 0, 0.5, 0); c.B(0.95, 1.1, 0.08, 'wood', 0, 1.05, -0.4); for (const s of [-1, 1]) { c.B(0.08, 0.08, 1.3, 'dark', s * 0.42, 0.05, 0); c.B(0.07, 0.45, 0.07, 'dark', s * 0.42, 0.28, 0.3); c.B(0.07, 0.45, 0.07, 'dark', s * 0.42, 0.28, -0.3) }
      c.B(0.6, 0.02, 0.5, 0x9a5fd0, 0, 0.55, 0.05); c.D(0.2, 'blood', 0, 0.565, 0.05)
      needle(a, -0.5, 1.1, 0.7, [0, 0, 0.3]); needle(a, -0.2, 1.1, 0.75, [0, 0, -0.3]); a.K(0.04, 0.4, 'blood', -0.37, 1.9, 0.72); a.drip(-0.36, 1.6, 0.74, 0.5)
      a.pool(-0.3, 0.7, 0.75); a.splat(-0.5, 1.9, 0.3); const yarn = a.S(0.2, 0x9a5fd0, 0.6, 0.2, 0.9), line = a.B(0.02, 0.01, 1, 0x9a5fd0, 0.6, 0.02, 0.9); const d = drop(a, -0.36, 1, 0.74)
      const f = feet(a, 0.9, 0.4, PI, 0x8a3a4a)
      return (t, S) => { c.g.rotation.x = Math.sin(t * 1.6) * 0.09; if (t > 0.4) S(0.4, 'creak'); yarn.position.x = 0.6 + (1 - Math.exp(-t * 0.7)) * 0.8; yarn.rotation.z = -t * 2; line.scale.x = 1 + (yarn.position.x - 0.6) * 40; line.position.x = 0.6 + (yarn.position.x - 0.6) / 2; fall(d, t, 1.1, 1.4); f.walk(t, 0.8, S); f.g.position.z = 0.4 - Math.max(0, t - 0.8) * 0.35 }
    } },
  { id: 14, sign: 'knock', mode: 'drop', cam: 'up', lens: 'blood', sfx: [['whoosh', 0], ['boom', 0.15], ['squish', 0.17], ['squish', 0.6], ['squish', 1.0]],
    kill(a) { mallet(a, 0, 0, 0, [0, 0, 0.2]).g.scale.setScalar(1.5) },
    after(a) {
      a.C(0.62, 0.45, 0.6, 0x77777c, -0.3, 0.3, 0.6, null, 16); a.D(0.56, 0x4a4a50, -0.3, 0.602, 0.6); a.pool(0, 0.6, 1.15); a.splat(0, 1.6, 0.5); a.drops(0, 0.6, 18, 1.9)
      const dough = a.G(-0.3, 0.62, 0.6); dough.S(0.5, 'white', 0, 0, 0, [1, 0.22, 1]); dough.S(0.36, 'flesh', 0.12, 0.03, 0.1, [1, 0.2, 0.9]); dough.S(0.2, 'blood', -0.2, 0.04, -0.1, [1, 0.2, 1])
      for (let i = 0; i < 40; i++) { const an = R(0, 6.3), d = R(0.6, 1.7); a.D(0.03, 0xd9c27a, -0.3 + Math.cos(an) * d, 0.013, 0.6 + Math.sin(an) * d * 0.8) }
      const m = mallet(a, -0.2, 0.92, 0.6, [0, 0, -0.45]), str = a.C(0.02, 0.03, 1, 'flesh', -0.25, 0.8, 0.6), pw = a.sprite(softTex, 0xd9c27a, -0.3, 0.8, 0.6, 1.2, 0)
      return (t, S) => { const k = (t % 1.3) / 1.3, y = k < 0.75 ? 0.92 + ease(k / 0.75) * 0.95 : 1.87 - Math.pow((k - 0.75) / 0.25, 2) * 0.95, n = Math.floor(t / 1.3); m.g.position.y = y; str.scale.y = Math.max(0.01, y - 0.9); str.position.y = 0.7 + (y - 0.9) / 2 + 0.1; str.visible = y < 1.5; dough.g.scale.y = 1 - Math.max(0, 1 - (y - 0.92) * 6) * 0.25; pw.material.opacity = Math.max(0, 0.5 - k * 2); pw.scale.setScalar(1 + k * 3); if (n > 0) S(n * 1.3, 'squish') }
    } },
  { id: 15, sign: 'scratch', mode: 'lunge', cam: 'hang', lens: 'web', sfx: [['skitter', 0], ['squish', 0.3], ['skitter', 0.6], ['squeak', 1.0]],
    kill(a) { spider(a, 0, 1.1, -0.2, [0.3, 0, 0], 1.25) },
    after(a) {
      const W = 0xdcdcdc; for (let i = 0; i < 11; i++) a.B(0.012, 3.4, 0.004, W, 0.3, 1.9, -1.96 + i * 0.0005, [0, 0, i * PI / 11]); for (const r of [0.35, 0.75, 1.2, 1.65]) a.T(r, 0.006, W, 0.3, 1.9, -1.955, [0, 0, 0])
      const coc = [[-0.9, -0.6, 1.9, 1], [0.9, 0.2, 1.5, 0.8], [-0.2, -1.2, 2.2, 0.7]].map(([x, z, len, s]) => { const p = a.G(x, 3.2, z); p.C(0.012, 0.012, len, 0xe8e8e8, 0, -len / 2, 0); p.S(0.45 * s, 0xe4e2da, 0, -len - 0.5 * s, 0, [0.85, 1.35, 0.85]); for (let i = 0; i < 5; i++) p.T((0.375 - Math.abs(i - 2) * 0.05) * s, 0.018, 0xc8c5ba, 0, -len - 0.5 * s + (i - 2) * 0.17 * s, 0, [H + (i % 2 ? 0.2 : -0.2), 0, 0]); return p.g })
      for (const [x1, z1] of [[-1.5, 1.5], [1.6, 1.2], [0, 1.8]]) a.B(0.006, 0.006, 3.6, W, x1 / 2, 1.6, z1 / 2 - 0.5, [0.9, Math.atan2(x1, z1 + 1), 0])
      const sp = spider(a, 0.75, 2.45, -1.6, [H, 0, 0.6], 1.1); a.pool(-0.25, -0.5, 0.3); a.drops(-0.25, -0.5, 6, 0.6); const d = drop(a, -0.9, 0.5, -0.6)
      return (t, S) => { coc.forEach((p, i) => { p.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.08 + (Math.sin(t * 17 + i * 5) > 0.92 ? 0.05 : 0) }); const k = ease((t - 0.8) / 3.4); sp.position.set(0.75 - k * 0.3, 2.45 - k * 0.45, -1.6 + k * 2.6); sp.rotation.x = H - k * 1.2; sp.userData.legs.forEach((l, i) => { l.rotation.y = Math.sin(t * 9 + i * 1.3) * 0.2 }); if (t > 0.8) S(0.8, 'skitter'); if (t > 2.2) S(2.2, 'skitter'); if (t > 3.4) S(3.4, 'squeak'); fall(d, t, 0.6, 1.8) }
    } },
  { id: 16, sign: 'giggle', mode: 'lunge', cam: 'up', lens: 'blood', sfx: [['c_giggle', 0], ['crunch', 0.3], ['squish', 0.5], ['c_giggle', 0.95]],
    dim: 0.4, kill(a) { [[-0.3, 0.3, 0x47242a], [0.3, 0.2, 0x242c3a], [0, 0.9, 0x2e3626]].forEach(([x, y, c], i) => doll(a, x, y, 0, (i - 1) * 0.15, c, i + 1).scale.setScalar(1.7)) },
    after(a) {
      a.pool(0.1, 0.9, 0.9); a.drops(0, 0.8, 12, 1.6); a.splat(-1.0, 1.4, 0.3)
      const ds = [[-0.55, 1.15, 1.2, 0x47242a], [0.95, 1.25, -1.2, 0x242c3a], [0.15, 0.55, 0.1, 0x2e3626], [-0.7, 0.2, 0.6, 0x463c24]].map(([x, z, ry, c], i) => { const g = doll(a, x, 0, z, ry, c, i); g.scale.setScalar(1.7); g.userData.head.rotation.x = 0.45; return g })
      for (const [x, z] of [[-0.1, 1.05], [0.55, 0.9], [0.3, 1.9]]) { a.C(0.07, 0.05, 0.08, 'white', x, 0.04, z); a.D(0.06, 'blood', x, 0.082, z); a.D(0.11, 'white', x, 0.012, z) }
      a.S(0.13, 'white', 0.75, 0.1, 0.3, [1, 0.9, 1]); a.C(0.02, 0.03, 0.2, 'white', 0.9, 0.12, 0.3, [0, 0, -1]); const kn = a.B(0.03, 0.4, 0.01, 'metal', 0.05, 1.05, 0.72, [0.4, 0, 0])
      return (t, S) => { const k = ease((t - 1.6) / 0.5); ds.forEach((g, i) => { g.userData.head.rotation.x = -0.5 + k * 1.0; g.userData.head.rotation.z = Math.sin(t * 2 + i) * 0.1 * k; g.position.y = Math.abs(Math.sin(t * 5 + i)) * 0.05 * k }); kn.rotation.x = 0.4 + Math.sin(t * 6) * 0.3 * k; if (t > 1.6) S(1.6, 'creak'); if (t > 2.4) S(2.4, 'c_giggle'); if (t > 3.5) S(3.5, 'c_giggle') }
    } },
  { id: 17, sign: 'heat', mode: 'lunge', cam: 'side', lens: 'fire', sfx: [['boom', 0], ['sizzle', 0.2]],
    kill(a) { a.S(0.45, '#ffe07a', 0, 1.1, -0.3); for (let i = 0; i < 12; i++) a.K(R(0.12, 0.25), R(0.8, 1.6), i % 2 ? '#ff7a1a' : '#ffb02a', R(-0.4, 0.4), R(0.4, 1.9), 0, [H + R(-0.4, 0.4), 0, R(-0.5, 0.5)]) },
    after(a) {
      a.C(0.6, 0.6, 1.9, 0x5a3a2e, -1.1, 0.95, -1.2, null, 14); const glow = a.D(0.3, new THREE.MeshBasicMaterial({ color: 0xff6a1a }), -1.1, 0.8, -0.595, [0, 0, 0]); const dr = a.G(-0.8, 0.8, -0.58, [0, 1.2, 0]); dr.B(0.5, 0.5, 0.04, 0x3a2620, 0.25, 0, 0); a.C(0.07, 0.07, 1.4, 0x55504a, -1.1, 2.5, -1.2); a.C(0.07, 0.07, 3.4, 0x55504a, 0.5, 2.9, -1.6, [0, 0, H])
      a.pool(0.2, 0.4, 1.3, 0x0a0908); a.S(0.4, 0x14110f, 0.2, 0.03, 0.4, [1.2, 0.25, 1]); a.S(0.3, 0x2a2826, 1.1, 0.03, 0.9, [1, 0.2, 1])
      const fls = [0, 1, 2, 3, 4].map((i) => a.K(0.07 + i * 0.012, 0.3 + i * 0.07, i % 2 ? '#ff8a1a' : '#ffc02a', -0.15 + i * 0.17, 0.2, 0.4 + (i % 2) * 0.15)), sm = [0, 1, 2, 3].map(() => a.sprite(softTex, 0x666666, 0.3, 1, 0.4, 0.8, 0.3)), em = []; for (let i = 0; i < 16; i++) em.push(a.S(0.02, '#ff5a1a', R(-1.2, 1.5), 0.02, R(-0.8, 1.8)))
      return (t, S) => { glow.material.color.setHSL(0.05, 1, 0.45 + Math.sin(t * 11) * 0.08); dr.g.rotation.y = 1.2 + Math.sin(t * 2) * 0.3 * Math.exp(-t * 0.4); const dim = clamp(1.15 - t / 4.2); fls.forEach((f, i) => { f.scale.y = dim * (0.7 + Math.abs(Math.sin(t * 13 + i * 2)) * 0.7); f.position.y = 0.05 + f.scale.y * 0.15; f.visible = dim > 0.05 }); em.forEach((e, i) => { e.visible = Math.sin(t * 5 + i * 2.1) > -0.2 }); sm.forEach((s, i) => { const q = (t * 0.25 + i / 4) % 1; s.position.set(0.3 + Math.sin(q * 5 + i) * 0.15, 0.6 + q * 1.9, 0.4); s.material.opacity = 0.34 * Math.sin(q * PI); s.scale.setScalar(0.6 + q) }); if (t > 0.3) S(0.3, 'sizzle'); if (t > 1.8) S(1.8, 'c_heat'); if (t > 3.2) S(3.2, 'c_heat') }
    } },
  { id: 18, sign: 'breath', mode: 'fall', cam: 'up', lens: 'blood', sfx: [['whoosh', 0], ['tumble', 0.2], ['squish', 0.9], ['slice', 0.9]],
    kill(a) { for (let i = 0; i < 7; i++) a.K(0.09, 0.9, 0x8a8a90, R(-0.45, 0.45), -0.2, 0.3 + R(0, 0.9)) },
    after(a) {
      for (const [x, z, w, ry] of [[-1.45, 0.9, 3.2, H], [1.6, 0.9, 3.2, H], [0, 2.4, 3.2, 0], [0, -0.7, 3.2, 0]]) a.B(w, 3.2, 0.1, 0x2a221c, x, 1.6, z, [0, ry, 0])
      const sp = [[-0.8, 0.3], [0.1, -0.1], [0.9, 0.2], [-0.95, 1.2], [1.05, 1.3], [-0.5, 1.9], [0.7, 1.9], [-0.25, 1.15], [0.55, 1.05]]
      const dr = []; sp.forEach(([x, z], i) => { const h = i > 6 ? 1.6 : R(0.8, 1.2); a.K(0.1, h, 0x8a8a90, x, h / 2, z); if (i > 6) { a.K(0.035, 0.4, 'blood', x, h - 0.19, z); a.drip(x + 0.03, h - 0.6, z + 0.07, 0.5); dr.push(drop(a, x + 0.03, 1, z + 0.07)) } })
      for (const [x, w, rz] of [[-1.0, 1.1, 0.1], [1.15, 1.0, -0.15]]) a.B(w, 0.06, 2.6, 'wood', x, 3.0, 0.9, [0, 0, rz]); const pl = a.G(0.55, 3.0, 0.9); pl.B(0.24, 0.05, 1.2, 'wood', 0, -0.6, 0, [H * 0.9, 0, 0]); a.D(0.5, '#3a3428', 0.1, 3.3, 0.9, [H, 0, 0])
      a.pool(0.1, 1.1, 0.9); const dust = [0, 1, 2].map(() => a.sprite(softTex, 0x8a7a66, 0.1, 3, 0.9, 0.6, 0.3))
      return (t, S) => { pl.g.rotation.z = Math.sin(t * 2.4) * 0.5 * Math.exp(-t * 0.5); dr.forEach((d, i) => fall(d, t + i * 0.5, 1.0, 1.3)); dust.forEach((s, i) => { const q = (t * 0.3 + i / 3) % 1; s.position.set(0.1 + i * 0.2, 3 - q * 2.6, 0.9); s.material.opacity = 0.3 * Math.sin(q * PI) }); if (t > 0.5) S(0.5, 'creak'); if (t > 1.2) S(1.2, 'squish'); if (t > 2.6) S(2.6, 'drip') }
    } },
  { id: 19, sign: 'eye', mode: 'lunge', cam: 'drag', lens: 'shadow', sfx: [['whoosh', 0], ['drag', 0.2], ['thump', 1.25]],
    dim: 0.3, kill(a) { shadowHand(a, 0, 0.9, 0, 1.35); const f = tallOne(a, 0, -0.78, 2.05); f.rotation.x = 0.18; f.userData.arms.forEach((m) => { m.rotation.x = -1.0 }); bolt(a, 0.9, 2.3, 3.3, 14) }, // already out of the shed door, stooped to your height, lit by the lightning
    after(a) {
      a.B(2.4, 2.7, 0.05, '#000000', 0, 1.35, -1.94); a.B(0.9, 2.6, 0.08, 0x3a4a52, -1.5, 1.3, -1.8, [0, 0.7, 0]); a.B(0.9, 2.6, 0.08, 0x3a4a52, 1.5, 1.3, -1.8, [0, -0.7, 0])
      const tn = [0, 1, 2, 3, 4, 5, 6].map((i) => { const g = a.G((i - 3) * 0.3, 0.013 + i * 0.0006, -1.9, [0, (i - 3) * -0.09, 0]); g.B(0.1, 0.004, 1, 0x030304, 0, 0, 0.5); g.K(0.05, 0.3, 0x030304, 0, 0, 1.1, [H, 0, 0]); return g.g }); a.drops(0, 0.6, 9, 1.0)
      const fig = tallOne(a, 0, 0, -1.72), li = bolt(a, 0.8, 1.2, 2.2), hand = shadowHand(a, 0, 0.5, -1.5, 1.2), fl = (t, at, len, v) => (t > at && t < at + len ? v * (0.6 + 0.4 * Math.sin((t - at) * 90)) : 0)
      hand.rotation.x = 1.2
      return (t, S) => { tn.forEach((g, i) => { g.scale.z = 0.4 + ease(t / (2.2 + (i % 3) * 0.5)) * 3.2 }); const k = ease((t - 1.0) / 0.9); li.intensity = 0.5 + fl(t, 0.25, 0.5, 16) + fl(t, 1.45, 0.5, 16) + fl(t, 2.9, 0.15, 10); fig.position.z = -1.72 + k * 0.25; fig.rotation.x = k * 1.25; fig.userData.arms.forEach((m) => { m.rotation.x = -k * 1.15 }); fig.userData.head.rotation.x = 0.3 - k * 0.9; fig.userData.head.rotation.z = 0.32 + Math.sin(t * 23) * 0.04 * k; if (t > 0.25) S(0.25, 'bang'); hand.position.z = -1.5 + ease((t - 0.8) / 2.6) * 2.6; hand.position.y = 0.5 + Math.sin(t * 5) * 0.03; if (t > 0.5) S(0.5, 'drag'); if (t > 2.0) S(2.0, 'whisper'); if (t > 3.2) S(3.2, 'thump') }
    } },
  { id: 20, sign: 'smell', mode: 'suck', cam: 'hang', lens: 'water', sfx: [['whoosh', 0], ['flush', 0.15], ['squish', 0.9]],
    kill(a) { const j = jar(a, 0, 0, 1.3); j.g.rotation.x = 1.15; j.g.position.set(0, 0.9, -0.9); for (let i = 0; i < 5; i++) j.S(0.14, i % 2 ? 'flesh' : 0x9fc85a, R(-0.2, 0.2), 1.45, R(-0.2, 0.2), [1, 1.6, 0.5]) },
    after(a) {
      jar(a, -1.3, -1.0, 0.8); jar(a, 1.35, -1.1, 0.9); jar(a, 0, -0.3, 1.15); a.pool(0, -0.3, 1.0); a.pool(0.1, 0.5, 0.5); a.drops(0, 0.2, 16, 1.7)
      for (const [x, z, l] of [[-0.2, 0.26, 0.5], [0.05, 0.3, 0.7], [0.28, 0.24, 0.4], [-0.38, 0.12, 0.3]]) a.drip(x, 1.2, -0.3 + z * 1.6, l)
      for (const [x, z, c] of [[-0.9, 0.6, 0xcfe0a8], [0.8, 0.8, 0x8fc05a], [0.3, 1.2, 0xcfe0a8], [-0.4, 1.0, 0x8fc05a], [1.2, 0.2, 0xcfe0a8]]) { a.S(0.16, c, x, 0.05, z, [1.3, 0.25, 0.9]); a.D(0.07, 'blood', x + 0.03, 0.095, z) }
      const bub = [0, 1, 2].map((i) => a.S(0.09, 'flesh', (i - 1) * 0.12, 1.25, -0.3 + (i % 2) * 0.1)), lid = a.G(0.85, 0.3, 0.2, [0, 0, 1.1]); lid.C(0.4, 0.4, 0.07, 0x4a2a1c, 0, 0, 0, null, 14); lid.S(0.15, 0x77777c, 0, 0.14, 0, [1, 0.7, 1])
      return (t, S) => { const k = ease((t - 2.1) / 0.28), w = 1 - k; bub.forEach((b, i) => { const q = (t * 1.6 + i * 0.33) % 1; b.position.y = 1.2 + q * 0.2; b.scale.setScalar(Math.sin(q * PI) * w + 0.01) }); lid.g.position.set(0.85 * w, 0.3 + k * 1.2 + Math.sin(k * PI) * 0.5, 0.2 - k * 0.5); lid.g.rotation.z = 1.1 * w; if (t > 0.3) S(0.3, 'c_water'); if (t > 1.2) S(1.2, 'c_smell'); if (t > 2.35) S(2.35, 'slam') }
    } },
]
