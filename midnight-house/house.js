// 자정 하숙집: the first floor you walk through, built in code. 102호 (start) - 복도 - 현관 - 부엌 - 욕실 - 계단 앞.
// x = east, z = south, 1 unit = 1 m. Every area is a rectangle with its own inner wall shell; doorways are cut where two shells meet.
// Things to search are in THINGS: kind empty | item | note | trap (death id) | fuse | stairs. Doors are things too (kind door).
import { THREE, kit, surfaceTex, doorTex } from './models.js'
import { ROOMS, addSign } from './rooms.js'
import { DEATHS } from './deaths.js'
const PI = Math.PI, HH = 2.7, DH = 2.1, T = 0.1, PAPER = 0xc9bd98
// tex = which v1 room gives wall / floor pattern, spawn = where you come back after a death [x, z, yaw], bulb = ceiling light
export const AREAS = {
  r102: { tex: 1, rects: [[-6, -4.5, -1.5, 0]], spawn: [-3.4, -1.6, PI], bulb: [-3.8, -2.3] },
  corr: { tex: 4, rects: [[-6, 0, 6, 2], [6, -0.5, 9, 2.5]], spawn: [-2.5, 1, -PI / 2], bulb: [2.5, 1] },
  entry: { tex: 0, rects: [[-9.5, -1, -6, 3]], spawn: [-6.6, 1, PI / 2], bulb: [-7.8, 1] },
  kitchen: { tex: 2, rects: [[-3, 2, 3, 6.5]], spawn: [1.5, 2.8, PI], bulb: [0.2, 4.2] },
  bath: { tex: 3, rects: [[-0.5, -3.6, 3.5, 0]], spawn: [0.5, -0.8, 0], bulb: [1.5, -1.8] },
}
// doorways: axis z = the wall runs along x at z = line. With an id it has a door slab that needs a key.
const WAYS = [
  { id: 'd102', axis: 'z', line: 0, at: -2.5, w: 0.95, key: 'roomKey', tex: 1, label: '102', n: 'o_door102', swing: 1 },
  { id: 'dBath', axis: 'z', line: 0, at: 0.5, w: 0.95, key: 'keyring', tex: 3, n: 'o_doorBath', swing: 1 },
  { id: 'dKit', axis: 'z', line: 2, at: 1.5, w: 0.95, key: 'keyring', tex: 2, n: 'o_doorKit', swing: -1 },
  { axis: 'x', line: -6, at: 1, w: 1.5 }, { axis: 'x', line: 6, at: 1, w: 1.6 },
]
const legs = (a, w, h, d, c) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.B(0.05, h, 0.05, c, sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05)) }
const paper = (a, x, y, z, rz = 0.06) => { a.B(0.26, 0.34, 0.008, PAPER, x, y, z, [0, 0, rz]); a.B(0.09, 0.03, 0.01, 0x8a8468, x, y + 0.17, z + 0.003, [0, 0, rz - 0.1]); for (let i = 0; i < 4; i++) a.B(0.18, 0.008, 0.002, 0x2a2218, x, y + 0.08 - i * 0.05, z + 0.005, [0, 0, rz]) }
// places to hide (kind hide): hide = which gap you look through (v = between two doors, h = under a blanket, c = past a curtain), eye = how high your eyes are in there
const closet = (a) => { a.B(1.0, 2.0, 0.5, 0x2a1e14, 0, 1.0, -0.02); a.B(1.06, 0.06, 0.58, 0x33261a, 0, 2.0, 0); for (const s of [-1, 1]) { a.B(0.47, 1.8, 0.03, 0x40301f, s * 0.245, 1.02, 0.25, [0, s * -0.05, 0]); a.B(0.33, 0.7, 0.012, 0x35271a, s * 0.245, 1.45, 0.268); a.B(0.33, 0.7, 0.012, 0x35271a, s * 0.245, 0.6, 0.268); a.B(0.02, 0.1, 0.03, 0x7d6a34, s * 0.06, 1.05, 0.275) } a.B(0.018, 1.8, 0.02, '#000000', 0, 1.02, 0.262); a.B(1.0, 0.08, 0.5, 0x1c140d, 0, 0.04, 0) }
// local space of a thing: origin on the floor (or at y for wall things), front = +z. w h d = size of the box you aim at and bump into.
const THINGS = [
  // ---- 102호
  { id: 'quilt', area: 'r102', kind: 'hide', hide: 'h', eye: 0.36, x: -5.4, z: -0.68, ry: PI / 2, w: 1.1, h: 0.62, d: 0.8,
    build(a) { a.B(1.06, 0.14, 0.76, 0x5a4a44, 0, 0.07, 0); a.B(1.0, 0.13, 0.72, 0x46503f, 0.02, 0.2, 0, [0, 0.04, 0]); a.B(1.04, 0.12, 0.74, 0x6a5a40, -0.02, 0.32, 0.01, [0, -0.03, 0]); a.B(0.98, 0.12, 0.7, 0x54433f, 0.01, 0.44, 0, [0, 0.05, 0]); a.B(0.9, 0.1, 0.5, 0x7a735e, 0.04, 0.55, 0.16, [0.25, 0.06, 0.03]); a.B(0.5, 0.11, 0.3, 0x8a8370, -0.2, 0.56, -0.2, [0, 0.3, 0]); for (let i = 0; i < 4; i++) a.B(1.07, 0.012, 0.012, 0x2a2218, 0, 0.135 + i * 0.123, 0.385) } },
  { id: 'bed', area: 'r102', kind: 'trap', death: 4, x: -5.35, z: -3.2, ry: PI / 2, w: 2.0, h: 0.8, d: 1.1,
    build(a) { a.B(2.0, 0.25, 1.1, 0x40301f, 0, 0.13, 0); a.B(1.94, 0.14, 1.0, 0x7a735e, 0, 0.32, 0); a.B(1.3, 0.2, 1.04, 0x5c4a48, -0.3, 0.47, 0, [0, 0, 0.03]); a.B(0.7, 0.3, 0.62, 0x5c4a48, -0.35, 0.56, 0.08, [0.2, 0.4, 0.1]); a.B(0.5, 0.24, 0.5, 0x54433f, 0.05, 0.55, -0.15, [0.1, -0.3, -0.2]); a.B(0.42, 0.1, 0.7, 0x8a8370, 0.74, 0.44, 0, [0, 0, -0.08]) } },
  { id: 'wardrobe', area: 'r102', kind: 'trap', death: 3, x: -3.2, z: -4.1, w: 1.4, h: 2.1, d: 0.6,
    build(a) { a.B(1.4, 2.1, 0.6, 0x35261a, 0, 1.05, 0); for (const s of [-1, 1]) { a.B(0.66, 1.9, 0.03, 0x48331f, s * 0.35, 1.1, 0.305, [0, s * 0.03, 0]); a.B(0.025, 0.22, 0.03, 'metal', s * 0.07, 1.1, 0.33) } a.B(0.03, 1.9, 0.02, '#000000', 0, 1.1, 0.3); a.B(1.46, 0.08, 0.64, 0x2a1d12, 0, 2.1, 0) } },
  { id: 'desk', area: 'r102', kind: 'item', item: 'roomKey', x: -1.92, z: -2.6, ry: -PI / 2, w: 1.1, h: 0.85, d: 0.55,
    build(a, o) { a.B(1.1, 0.05, 0.55, 0x46351f, 0, 0.76, 0); legs(a, 1.1, 0.74, 0.55, 0x33261a); o.move = a.B(0.5, 0.15, 0.5, 0x3a2b1c, 0.25, 0.65, 0.02); o.by = [0, 0, 0.22]; a.B(0.08, 0.025, 0.03, 'metal', 0.25, 0.65, 0.28); a.B(0.2, 0.04, 0.28, 0x3a2224, -0.3, 0.8, 0, [0, 0.3, 0]); a.B(0.03, 0.2, 0.03, 0x15151a, -0.45, 0.88, -0.15); a.K(0.09, 0.12, 0x2e3a2c, -0.45, 1.02, -0.15, null, 6) } },
  { id: 'bin', area: 'r102', kind: 'empty', x: -1.9, z: -0.45, w: 0.34, h: 0.4, d: 0.34, build(a) { a.C(0.16, 0.12, 0.34, 0x394036, 0, 0.17, 0, null, 6); a.B(0.1, 0.06, 0.12, PAPER, 0.02, 0.34, 0, [0.4, 0.5, 0.2]) } },
  { id: 'note102', area: 'r102', kind: 'note', note: 1, n: 'o_note', x: -4.6, y: 1.5, z: -0.12, ry: PI, w: 0.4, h: 0.5, d: 0.12, solid: false, build(a) { paper(a, 0, 0, 0) } },
  { id: 'window', area: 'r102', kind: 'empty', msg: 'winMsg', x: -5.0, y: 1.55, z: -4.38, w: 1.0, h: 1.1, d: 0.12, solid: false,
    build(a) { a.B(1.0, 1.1, 0.06, 0x2a2016, 0, 0, 0); for (const s of [-1, 1]) a.B(0.42, 0.95, 0.02, '#04060a', s * 0.23, 0, 0.03); for (let i = 0; i < 4; i++) a.B(0.025, 1.0, 0.025, 0x1c1c1c, -0.36 + i * 0.24, 0, 0.06) } },
  // ---- 복도 · 계단 앞
  { id: 'closet', area: 'corr', kind: 'hide', hide: 'v', eye: 1.42, x: 4.2, z: 0.36, w: 1.0, h: 2.0, d: 0.56, build: closet },
  { id: 'closetE', n: 'o_closet', area: 'entry', kind: 'hide', hide: 'v', eye: 1.42, x: -8.85, z: 2.62, ry: PI, w: 1.0, h: 2.0, d: 0.56, build: closet },
  { id: 'cord', area: 'corr', kind: 'trap', death: 10, x: 2.5, z: 1, w: 0.5, h: 0.9, d: 0.5, hy: 1.85, solid: false, sign: { z: -0.89 },
    build(a) { a.C(0.006, 0.006, 0.55, 0x151515, 0, 2.42, 0, null, 4); a.C(0.06, 0.26, 0.16, 0x30332b, 0, 2.1, 0, null, 6); a.S(0.05, '#d8b878', 0, 2.03, 0); a.C(0.004, 0.004, 0.42, 0x8a8468, 0.12, 1.84, 0, null, 4); a.B(0.025, 0.05, 0.025, 0x8a8468, 0.12, 1.62, 0) } },
  { id: 'phone', area: 'corr', kind: 'empty', msg: 'phoneMsg', x: -4.2, y: 1.3, z: 1.82, ry: PI, w: 0.5, h: 0.5, d: 0.16, solid: false,
    build(a) { a.B(0.3, 0.42, 0.14, 0x363b32, 0, 0, 0); a.B(0.07, 0.3, 0.07, 0x121216, -0.2, 0.02, 0.03); a.C(0.08, 0.08, 0.02, 0x8a8672, 0.02, 0.05, 0.08, [PI / 2, 0, 0], 8); a.B(0.012, 0.3, 0.012, 0x121216, -0.2, -0.28, 0.03, [0, 0, 0.2]) } },
  { id: 'pot', area: 'corr', kind: 'empty', x: 5.55, z: 0.42, w: 0.4, h: 1.0, d: 0.4, build(a) { a.C(0.19, 0.13, 0.32, 0x4a2e22, 0, 0.16, 0, null, 6); for (const [rx, rz, h] of [[0.2, 0.15, 0.7], [-0.25, -0.1, 0.55], [0.05, -0.3, 0.62]]) a.B(0.016, h, 0.016, 0x2a2a16, rz * 0.3, 0.3 + h / 2, rx * 0.3, [rx, 0, rz]) } },
  { id: 'fusebox', area: 'corr', kind: 'fuse', x: 4.7, y: 1.5, z: 0.16, w: 0.44, h: 0.52, d: 0.12, solid: false,
    build(a, o) { a.B(0.36, 0.46, 0.1, 0x45473f, 0, 0, 0); a.B(0.3, 0.4, 0.02, 0x54564c, 0, 0, 0.055); a.B(0.05, 0.11, 0.02, '#000000', 0.05, 0.02, 0.066); for (let i = 0; i < 3; i++) a.B(0.03, 0.06, 0.025, 0x1c1c1c, -0.1, 0.1 - i * 0.1, 0.066); o.lamp = a.B(0.04, 0.09, 0.03, '#c89a3a', 0.05, 0.02, 0.07); o.lamp.visible = false; a.C(0.012, 0.012, 1.2, 0x2a2a2a, 0.1, 0.83, 0, null, 4) } },
  { id: 'stairs', area: 'corr', kind: 'stairs', death: 9, x: 7.0, z: 1, w: 0.7, h: 1.5, d: 2.2, sign: { x: 0.02, z: 0, ry: -PI / 2 }, block: [7.0, -0.5, 9, 2.5],
    build(a, o) { for (let i = 0; i < 7; i++) a.B(0.3, 0.19 * (i + 1), 1.9, 0x35281c, 0.15 + i * 0.3, 0.095 * (i + 1), 0); a.B(0.06, 0.9, 0.06, 0x2a1d12, 0.05, 0.6, 0.98); a.B(2.2, 0.06, 0.06, 0x2a1d12, 1.1, 1.4, 0.98, [0, 0, 0.56])
      const b = a.G(0, 0, 0); for (let i = 0; i < 3; i++) b.B(0.04, 0.16, 2.0, 0x4a3a26, -0.03, 0.5 + i * 0.5, 0, [0.12 * (i - 1), 0, 0]); o.boards = b.g; b.g.visible = false } },
  { id: 'scrawl', area: 'corr', kind: 'note', note: 4, x: 6.55, y: 1.45, z: -0.38, w: 0.7, h: 0.5, d: 0.1, solid: false, build(a) { for (let i = 0; i < 9; i++) a.B(0.016, 0.2, 0.004, 0x3a0505, -0.3 + i * 0.07, (i % 3) * 0.01, 0, [0, 0, i % 5 === 4 ? 1.1 : 0.06]) } },
  // ---- 현관
  { id: 'shoes', area: 'entry', kind: 'trap', death: 2, x: -8.2, z: -0.67, w: 1.4, h: 1.1, d: 0.45,
    build(a) { a.B(1.4, 1.1, 0.45, 0x3c2c1c, 0, 0.55, 0); for (const s of [-1, 1]) { a.B(0.66, 0.95, 0.03, 0x4a3622, s * 0.35, 0.56, 0.23, [0, s * 0.04, 0]); a.B(0.03, 0.14, 0.03, 'metal', s * 0.08, 0.6, 0.25) } a.B(0.025, 0.95, 0.02, '#000000', 0, 0.56, 0.226); for (const [x, r] of [[0.95, 0.3], [1.1, -0.2]]) a.B(0.1, 0.07, 0.26, 0x16161a, x, 0.035, 0.1, [0, r, 0]) } },
  { id: 'keyhook', area: 'entry', kind: 'item', item: 'keyring', x: -6.95, y: 1.5, z: -0.88, w: 0.5, h: 0.4, d: 0.12, solid: false,
    build(a, o) { a.B(0.42, 0.1, 0.03, 0x33261a, 0, 0.08, 0); for (let i = 0; i < 4; i++) a.B(0.012, 0.03, 0.04, 'metal', -0.15 + i * 0.1, 0.05, 0.03); const k = a.G(-0.05, 0, 0.04); k.T(0.035, 0.006, 'metal', 0, 0, 0); for (let i = 0; i < 3; i++) k.B(0.016, 0.1, 0.006, 'metal', -0.02 + i * 0.02, -0.08, 0.004 * i, [0, 0, -0.2 + i * 0.2]); o.take = k.g } },
  { id: 'umbrella', area: 'entry', kind: 'trap', death: 1, x: -9.1, z: 2.6, w: 0.4, h: 1.0, d: 0.4,
    build(a) { a.C(0.17, 0.14, 0.5, 0x2c322e, 0, 0.25, 0, null, 6); for (const [x, z, r] of [[0.05, 0, 0.12], [-0.06, 0.04, -0.14], [0, -0.06, 0.05]]) { a.C(0.022, 0.012, 0.8, 0x121216, x, 0.6, z, [r, 0, r], 5); a.B(0.02, 0.1, 0.02, 0x3a2a1c, x + r * 0.4, 1.03, z + r * 0.4) } } },
  { id: 'front', area: 'entry', kind: 'empty', msg: 'frontMsg', again: 1, x: -9.36, z: 1, ry: PI / 2, w: 1.0, h: 2.1, d: 0.1, solid: false,
    build(a) { a.B(1.0, 2.1, 0.06, 0x2a2f2b, 0, 1.05, 0); a.B(0.8, 0.5, 0.02, 0x0c1012, 0, 1.55, 0.035); a.B(0.03, 0.5, 0.03, 0x1c1c1c, 0, 1.55, 0.05); a.B(0.34, 0.03, 0.03, 'metal', 0.3, 1.15, 0.06, [0, 0, -0.3]); a.B(0.06, 0.16, 0.05, 'metal', 0.38, 1.0, 0.05) } },
  { id: 'mail', area: 'entry', kind: 'note', note: 0, x: -7.8, y: 1.35, z: 2.84, ry: PI, w: 0.44, h: 0.4, d: 0.14, solid: false,
    build(a) { a.B(0.34, 0.24, 0.12, 0x4e2620, 0, 0, 0); a.B(0.24, 0.025, 0.02, '#000000', 0, 0.06, 0.06); a.B(0.16, 0.12, 0.006, PAPER, 0.02, 0.1, 0.066, [0, 0, 0.12]) } },
  // ---- 부엌
  { id: 'fridge', area: 'kitchen', kind: 'trap', death: 6, x: -2.3, z: 6.0, ry: PI, w: 0.9, h: 1.9, d: 0.8, sign: { sx: 0.75, sy: 0.82 },
    build(a) { a.B(0.9, 1.9, 0.8, 0x80847a, 0, 0.95, 0); a.B(0.9, 0.025, 0.02, '#000000', 0, 1.25, 0.4); for (const y of [1.45, 0.95]) a.B(0.035, 0.3, 0.05, 'metal', -0.36, y, 0.42) } },
  { id: 'cooker', area: 'kitchen', kind: 'trap', death: 5, x: -2.6, z: 3.9, ry: PI / 2, w: 0.9, h: 1.15, d: 0.6,
    build(a) { a.B(0.9, 0.75, 0.6, 0x40322a, 0, 0.375, 0); a.B(0.94, 0.04, 0.64, 0x5a5c56, 0, 0.77, 0); a.C(0.2, 0.22, 0.26, 0x22242a, 0, 0.92, 0, null, 7); a.C(0.16, 0.2, 0.07, 0x55585a, 0, 1.08, 0, null, 7); a.B(0.05, 0.04, 0.05, 0x15151a, 0, 1.13, 0); a.S(0.02, '#8a1a0c', 0, 0.9, 0.21) } },
  { id: 'cupboard', area: 'kitchen', kind: 'empty', x: 0, z: 6.15, ry: PI, w: 1.2, h: 1.9, d: 0.5,
    build(a) { a.B(1.2, 1.9, 0.5, 0x3a2c1e, 0, 0.95, 0); for (const s of [-1, 1]) { a.B(0.54, 0.78, 0.02, 0x161c1e, s * 0.29, 1.42, 0.25); a.B(0.54, 0.8, 0.03, 0x48382a, s * 0.29, 0.46, 0.25, [0, s * 0.05, 0]) } a.B(1.2, 0.05, 0.54, 0x2a1d12, 0, 0.9, 0.02) } },
  { id: 'sink', area: 'kitchen', kind: 'empty', x: 2.6, z: 4.6, ry: -PI / 2, w: 1.6, h: 0.9, d: 0.6,
    build(a) { a.B(1.6, 0.85, 0.6, 0x55574f, 0, 0.425, 0); a.B(0.6, 0.02, 0.4, '#070909', 0.3, 0.86, 0); a.B(0.03, 0.26, 0.03, 'metal', 0.3, 0.98, -0.24); a.B(0.03, 0.03, 0.16, 'metal', 0.3, 1.1, -0.17); a.C(0.1, 0.07, 0.05, 0x8a8672, -0.4, 0.88, 0.05, null, 6); a.C(0.1, 0.07, 0.05, 0x8a8672, -0.42, 0.92, 0.04, [0.2, 0, 0], 6) } },
  { id: 'table', area: 'kitchen', kind: 'note', note: 2, x: 0.3, z: 4.2, w: 1.2, h: 0.8, d: 0.8,
    build(a) { a.B(1.2, 0.05, 0.8, 0x46351f, 0, 0.74, 0); legs(a, 1.2, 0.72, 0.8, 0x33261a); a.B(0.22, 0.006, 0.3, PAPER, 0.15, 0.77, 0.05, [0, 0.4, 0]); a.C(0.1, 0.06, 0.07, 0x8a8672, -0.3, 0.8, 0.1, null, 6); a.B(0.02, 0.01, 0.18, 'metal', -0.12, 0.775, 0.16, [0, 0.5, 0]) } },
  { id: 'rice', area: 'kitchen', kind: 'empty', x: 2.6, z: 6.1, w: 0.42, h: 0.66, d: 0.42, build(a, o) { a.B(0.4, 0.6, 0.4, 0x625a44, 0, 0.3, 0); o.move = a.B(0.43, 0.04, 0.43, 0x464032, 0, 0.62, 0); o.by = [0.12, 0, 0.1] } },
  // ---- 욕실
  { id: 'toilet', area: 'bath', kind: 'trap', death: 7, x: 2.9, z: -3.1, w: 0.5, h: 0.95, d: 0.75,
    build(a) { a.C(0.2, 0.14, 0.4, 0xa09e90, 0, 0.2, 0.08, null, 6); a.B(0.4, 0.04, 0.46, 0x94927f, 0, 0.42, 0.08); a.B(0.46, 0.5, 0.2, 0xa09e90, 0, 0.66, -0.26); a.B(0.5, 0.04, 0.24, 0x94927f, 0, 0.93, -0.26) } },
  { id: 'drain', area: 'bath', kind: 'trap', death: 8, x: 1.5, z: -1.7, w: 0.4, h: 0.3, d: 0.4, solid: false, sign: { z: 0 },
    build(a) { a.B(0.3, 0.012, 0.3, 0x383a36, 0, 0.006, 0); for (let i = 0; i < 3; i++) a.B(0.22, 0.014, 0.03, '#000000', 0, 0.008, -0.08 + i * 0.08) } },
  { id: 'mirror', area: 'bath', kind: 'item', item: 'fuse', x: -0.15, z: -2.2, ry: PI / 2, w: 0.55, h: 1.9, d: 0.45,
    build(a, o) { a.B(0.5, 0.14, 0.4, 0xa09e90, 0, 0.8, 0); a.C(0.03, 0.03, 0.75, 0x55585a, 0, 0.38, -0.05, null, 5); a.B(0.03, 0.14, 0.03, 'metal', 0, 0.93, -0.15); a.B(0.5, 0.6, 0.12, 0x45473f, 0, 1.55, -0.14); o.move = a.B(0.42, 0.52, 0.012, 0x26302f, 0, 1.55, -0.073); o.by = [0.3, 0, 0.02]; a.B(0.006, 0.3, 0.004, 0x9aa09a, 0.05, 1.6, -0.066, [0, 0, 0.5]); a.B(0.006, 0.2, 0.004, 0x9aa09a, 0.0, 1.45, -0.066, [0, 0, -0.7]) } },
  { id: 'tub', area: 'bath', kind: 'hide', hide: 'c', eye: 0.8, x: 3.0, z: -1.2, ry: -PI / 2, w: 1.6, h: 0.62, d: 0.75,
    build(a) { a.B(1.6, 0.58, 0.75, 0x94927f, 0, 0.29, 0); a.B(1.44, 0.02, 0.6, 0x101615, 0, 0.585, 0); a.B(0.03, 0.2, 0.03, 'metal', 0.7, 0.7, -0.3); a.B(0.03, 0.03, 0.14, 'metal', 0.7, 0.8, -0.24); a.B(1.62, 0.025, 0.025, 'metal', 0, 2.02, 0.36); for (let i = 0; i < 9; i++) a.B(0.13, 1.5 - (i % 3) * 0.02, 0.02 + (i % 2) * 0.03, i % 2 ? 0x6d6a58 : 0x5a5848, -0.74 + i * 0.125, 1.26, 0.36, [0, (i % 2 ? 0.3 : -0.3), 0]) } },
  { id: 'towel', area: 'bath', kind: 'note', note: 3, x: 0.9, y: 1.5, z: -3.46, w: 0.7, h: 0.6, d: 0.2, solid: false,
    build(a) { a.B(0.6, 0.03, 0.18, 0x55585a, 0, 0, 0.03); a.B(0.3, 0.4, 0.03, 0x7a6a5c, -0.12, -0.22, 0.1); a.B(0.18, 0.24, 0.006, PAPER, 0.18, 0.14, 0.02, [-0.15, 0, -0.1]) } },
]

export function buildHouse() {
  const g = new THREE.Group(), cols = [], things = [], hits = [], ticks = [], mats = {}
  const lam = (map) => { map.magFilter = THREE.NearestFilter; return new THREE.MeshLambertMaterial({ map }) }
  const areaMat = (i) => mats[i] || (mats[i] = { w: lam(surfaceTex(...ROOMS[i].wall)), f: lam(surfaceTex(...ROOMS[i].floor)) })
  const ceil = lam(surfaceTex('dirt', '#2c281f', '#141109')), HIT = new THREE.MeshBasicMaterial()
  const flat = (mat, [x0, z0, x1, z1], y, up) => { const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2, uv.getY(i) * (z1 - z0) / 2); const m = new THREE.Mesh(geo, mat); m.rotation.x = up ? -PI / 2 : PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); g.add(m) }
  for (const id in AREAS) {
    const A = AREAS[id], mat = areaMat(A.tex)
    for (const rect of A.rects) {
      const [x0, z0, x1, z1] = rect; flat(mat.f, rect, 0, true); flat(ceil, rect, HH, false)
      for (const [axis, line, a, b, inn] of [['z', z0, x0, x1, 1], ['z', z1, x0, x1, -1], ['x', x0, z0, z1, 1], ['x', x1, z0, z1, -1]]) {
        const gaps = WAYS.filter((w) => w.axis === axis && Math.abs(w.line - line) < 0.01 && w.at > a && w.at < b).sort((p, q) => p.at - q.at), c = line + inn * T / 2, alongX = axis === 'z'
        const piece = (p, q, y0, y1) => {
          if (q - p < 0.01) return; const geo = new THREE.BoxGeometry(alongX ? q - p : T, y1 - y0, alongX ? T : q - p), uv = geo.attributes.uv
          for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (q - p) / 2 + p / 2, uv.getY(i) * (y1 - y0) / HH + y0 / HH)
          const m = new THREE.Mesh(geo, mat.w); m.position.set(alongX ? (p + q) / 2 : c, (y0 + y1) / 2, alongX ? c : (p + q) / 2); g.add(m)
          if (y0 === 0) cols.push({ b: alongX ? [p, c - T / 2, q, c + T / 2] : [c - T / 2, p, c + T / 2, q] })
        }
        let from = a; for (const w of gaps) { piece(from, w.at - w.w / 2, 0, HH); piece(w.at - w.w / 2, w.at + w.w / 2, DH, HH); from = w.at + w.w / 2 } piece(from, b, 0, HH)
      }
    }
    if (id !== 'corr') { const k = kit(); k.C(0.006, 0.006, 0.4, 0x151515, 0, 2.5, 0, null, 4); k.S(0.05, '#d8b878', 0, 2.28, 0); k.g.position.set(A.bulb[0], 0, A.bulb[1]); g.add(k.g) }
  }
  const hitBox = (o, w, h, d, parent, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT); m.visible = false; m.position.y = y; m.userData.o = o; parent.add(m); hits.push(m); return m }
  const cross = (k, y, z) => { const c = k.G(0, y, z); c.B(0.05, 0.46, 0.012, 'blood', 0, 0, 0, [0, 0, 0.8]); c.B(0.05, 0.46, 0.012, 'blood', 0, 0, 0.002, [0, 0, -0.75]); c.g.visible = false; return c.g }
  for (const w of WAYS) if (w.id) { // doors: all sit in walls that run along x
    const piv = new THREE.Group(), k = kit(piv); piv.position.set(w.at - w.w / 2, 0, w.line); g.add(piv)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w.w - 0.03, DH - 0.03, 0.05), lam(doorTex(ROOMS[w.tex].door, w.label))); slab.position.set(w.w / 2, DH / 2, 0); piv.add(slab)
    for (const s of [-1, 1]) { k.B(0.05, 0.14, 0.03, 'metal', w.w - 0.12, 1.0, s * 0.04); k.B(0.1, 0.025, 0.03, 'metal', w.w - 0.16, 1.03, s * 0.065) }
    const col = { b: [w.at - w.w / 2, w.line - 0.1, w.at + w.w / 2, w.line + 0.1] }; cols.push(col)
    const o = { id: w.id, kind: 'door', n: w.n, key: w.key, x: w.at, z: w.line, piv, col, swing: w.swing, open: 0, shake: 0 }; hitBox(o, w.w, DH, 0.3, g, DH / 2).position.set(w.at, DH / 2, w.line); things.push(o)
  }
  for (const d of THINGS) {
    const o = { ...d, n: d.n || 'o_' + d.id }, k = kit(); d.build(k, o); k.g.position.set(d.x, d.y || 0, d.z); k.g.rotation.y = d.ry || 0; g.add(k.g); o.g = k.g
    const turned = Math.abs(Math.sin(d.ry || 0)) > 0.5, wx = turned ? d.d : d.w, wz = turned ? d.w : d.d
    if (d.block) cols.push({ b: d.block, h: d.h }); else if (d.solid !== false) cols.push({ b: [d.x - wx / 2, d.z - wz / 2, d.x + wx / 2, d.z + wz / 2], h: d.h })
    const cy = d.hy ?? (d.y ? 0 : d.h / 2); hitBox(o, d.w + 0.08, d.h, d.d + 0.08, k.g, cy)
    if (d.death) { // the clue that tells a trap from a safe thing, and the mark left on it once it has killed you
      const s = d.sign || {}, dk = k.G(s.x || 0, 0, s.z ?? d.d / 2 + 0.01, [0, s.ry || 0, 0]), pk = dk.G(-0.6 * (s.sx || 1), 0, 0); pk.g.scale.set(s.sx || 1, s.sy || 1, 1)
      const tk = addSign(DEATHS[d.death - 1].sign, dk, pk, d.x * 3 + d.z); if (tk) ticks.push(tk); o.signG = dk.g
      if (d.solid !== false && !d.block) o.mark = cross(k, cy, d.d / 2 + 0.03)
    }
    things.push(o)
  }
  const stairLight = new THREE.PointLight(0xd8a868, 0, 7, 1.6); stairLight.position.set(7.4, 2.3, 1); g.add(stairLight)
  const where = []; for (const id in AREAS) for (const r of AREAS[id].rects) where.push([r, id])
  return {
    group: g, cols, things, hits, stairLight, ways: WAYS, byId: Object.fromEntries(things.map((o) => [o.id, o])),
    tick(t) { for (const f of ticks) f(t) },
    areaAt(x, z) { for (const [r, id] of where) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return id; return null },
    // keep a circle of radius r out of every box
    collide(x, z, r = 0.27) {
      for (let n = 0; n < 2; n++) for (const c of cols) {
        if (c.off) continue; const b = c.b, cx = Math.max(b[0], Math.min(b[2], x)), cz = Math.max(b[1], Math.min(b[3], z)), dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz
        if (d2 >= r * r) continue
        if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r }
        else { const e = [x - b[0], b[2] - x, z - b[1], b[3] - z], m = Math.min(...e); if (m === e[0]) x = b[0] - r; else if (m === e[1]) x = b[2] + r; else if (m === e[2]) z = b[1] - r; else z = b[3] + r }
      }
      return [x, z]
    },
  }
}
