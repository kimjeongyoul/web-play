// 자정 하숙집: the house you walk through, built in code. 1층 102호 (start) - 복도 - 현관 - 부엌 - 욕실 - 계단, 2층 복도 - 세탁실 - 할머니 방, 사다리 위 다락, 부엌 지하실 문 아래 보일러실, 바깥 계단 위 뒷마당 장독대와 대문.
// The second floor stands east of the first one in plan (never above it), 3 m up: walls and sight stay 2D, floorY gives the height. The attic, the boiler room and the yard are places apart, reached by kind climb only.
// x = east, z = south, 1 unit = 1 m. Every area is a rectangle with its own inner wall shell; doorways are cut where two shells meet.
// Things to search are in THINGS: kind empty | item | note | trap (death id) | fuse | stairs. Doors are things too (kind door).
import { THREE, kit, R, surfaceTex, doorTex, softTex, matOf, grimeMap } from './models.js'
import { ROOMS, addSign } from './rooms.js'
import { DEATHS } from './deaths.js'
import { makeLight } from './light.js'
const PI = Math.PI, Y2 = 3, HH = 2.7, DH = 2.1, T = 0.1, PAPER = 0xc9bd98
// tex = which v1 room gives wall / floor pattern, spawn = where you come back after a death [x, z, yaw], bulb = ceiling light
export const AREAS = {
  r102: { tex: 1, rects: [[-6, -4.5, -1.5, 0]], spawn: [-3.4, -1.6, PI], bulb: [-3.8, -2.3] },
  corr: { tex: 4, rects: [[-6, 0, 6, 2], [6, -0.5, 7, 2.5]], spawn: [-2.5, 1, -PI / 2], bulb: [2.5, 1] },
  entry: { tex: 0, rects: [[-9.5, -1, -6, 3]], spawn: [-6.6, 1, PI / 2], bulb: [-7.8, 1] },
  kitchen: { tex: 2, rects: [[-3, 2, 3, 6.5]], spawn: [1.5, 2.8, PI], bulb: [0.2, 4.2] },
  bath: { tex: 3, rects: [[-0.5, -3.6, 3.5, 0]], spawn: [0.5, -0.8, 0], bulb: [1.5, -1.8] },
  // y = floor height, top = ceiling height (stairwell), by = lamp height, alone = she never comes here
  stair: { tex: 7, top: Y2 + HH, by: 4.7, nofloor: 1, nobulb: 1, rects: [[7, 0, 10.9, 2]], spawn: [7.7, 1, -PI / 2], bulb: [9, 1] },
  f2corr: { tex: 4, y: Y2, rects: [[10.9, 0, 19, 2]], spawn: [11.8, 1, -PI / 2], bulb: [15, 1] },
  laundry: { tex: 5, y: Y2, rects: [[11.6, -4, 15.6, 0]], spawn: [12.6, -0.8, 0], bulb: [13.6, -1.6] },
  granny: { tex: 6, y: Y2, rects: [[13.5, 2, 18.5, 6.5]], spawn: [16, 2.8, PI], bulb: [16, 4.3] },
  attic: { tex: 7, y: 6, hh: 2.15, alone: 1, beams: 1, rects: [[30, -2.5, 36, 2.5]], spawn: [34.2, 0, PI / 2], bulb: [32.6, 0] },
  // swing = the one lamp hangs on a long cord and swings, open = outdoors: no ceiling, moonlight, rain
  boiler: { tex: 8, hh: 2.15, alone: 1, nobulb: 1, swing: 1, by: 1.5, rects: [[30, 8, 37, 13]], spawn: [31.5, 9, -PI / 2], bulb: [33.5, 10.5] },
  yard: { tex: 9, hh: 2.4, alone: 1, open: 1, nobulb: 1, rects: [[60, 30, 72, 39]], spawn: [61.4, 31.9, PI], bulb: [66, 34.5] },
}
// doorways: axis z = the wall runs along x at z = line. With an id it has a door slab that needs a key.
const WAYS = [
  { id: 'd102', axis: 'z', line: 0, at: -2.5, w: 0.95, key: 'roomKey', tex: 1, label: '102', n: 'o_door102', swing: 1 },
  { id: 'dBath', axis: 'z', line: 0, at: 0.5, w: 0.95, key: 'keyring', tex: 3, n: 'o_doorBath', swing: 1 },
  { id: 'dKit', axis: 'z', line: 2, at: 1.5, w: 0.95, key: 'keyring', tex: 2, n: 'o_doorKit', swing: -1 },
  { axis: 'x', line: -6, at: 1, w: 1.5 }, { axis: 'x', line: 6, at: 1, w: 1.6 },
  { axis: 'x', line: 7, at: 1, w: 2 }, { axis: 'x', line: 10.9, at: 1, w: 2, y: Y2 }, { axis: 'z', line: 0, at: 12.6, w: 0.95, y: Y2 },
  { id: 'dGran', axis: 'z', line: 2, at: 16, w: 0.95, y: Y2, key: 'grannyKey', tex: 6, n: 'o_doorGran', swing: -1 },
  { axis: 'z', line: 39, at: 66, w: 2.18 }, // the gate: its leaves are a thing, never a way through
]
const legs = (a, w, h, d, c) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.B(0.05, h, 0.05, c, sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05)) }
const paper = (a, x, y, z, rz = 0.06) => { a.B(0.26, 0.34, 0.008, PAPER, x, y, z, [0, 0, rz]); a.B(0.09, 0.03, 0.01, 0x8a8468, x, y + 0.17, z + 0.003, [0, 0, rz - 0.1]); for (let i = 0; i < 4; i++) a.B(0.18, 0.008, 0.002, 0x2a2218, x, y + 0.08 - i * 0.05, z + 0.005, [0, 0, rz]) }
const shutDoor = (a, c) => { a.B(0.93, 2.08, 0.05, c, 0, 1.04, 0); for (const y of [0.55, 1.5]) a.B(0.62, 0.7, 0.012, 0x241a12, 0, y, 0.024); for (const s of [-1, 1]) a.B(0.06, 2.14, 0.08, 0x241a12, s * 0.5, 1.07, 0); a.B(1.06, 0.06, 0.08, 0x241a12, 0, 2.13, 0); a.B(0.05, 0.14, 0.03, 'metal', 0.36, 1.0, 0.04) }
// places to hide (kind hide): hide = which gap you look through (v = between two doors, h = under a blanket, c = past a curtain), eye = how high your eyes are in there
const closet = (a) => { a.B(1.0, 2.0, 0.5, 0x2a1e14, 0, 1.0, -0.02); a.B(1.06, 0.06, 0.58, 0x33261a, 0, 2.0, 0); for (const s of [-1, 1]) { a.B(0.47, 1.8, 0.03, 0x40301f, s * 0.245, 1.02, 0.25, [0, s * -0.05, 0]); a.B(0.33, 0.7, 0.012, 0x35271a, s * 0.245, 1.45, 0.268); a.B(0.33, 0.7, 0.012, 0x35271a, s * 0.245, 0.6, 0.268); a.B(0.02, 0.1, 0.03, 0x7d6a34, s * 0.06, 1.05, 0.275) } a.B(0.018, 1.8, 0.02, '#000000', 0, 1.02, 0.262); a.B(1.0, 0.08, 0.5, 0x1c140d, 0, 0.04, 0) }
// a padlock with a three-wheel number dial: the exits of a floor need a key and a number as well (12-11 사용자 "플레이타임이 너무 적은데")
const padlock = (a, x, y, z, ry = 0) => { const p = a.G(x, y, z, [0, ry, 0]); p.B(0.1, 0.09, 0.045, 0x3a3c38, 0, 0, 0); p.T(0.032, 0.009, 'metal', 0, 0.062, 0); for (let i = 0; i < 3; i++) p.C(0.016, 0.016, 0.022, i === 1 ? 0x9a9070 : 0x7a7258, -0.03 + i * 0.03, -0.012, 0.028, [0, 0, PI / 2], 6); p.B(0.1, 0.004, 0.012, '#000000', 0, 0.006, 0.04); return p }
// a torn bit of the ledger's first page lying on the floor (the ten hidden scraps)
const scrap = (a) => { a.B(0.17, 0.004, 0.12, PAPER, 0, 0.004, 0, [0, 0.4, 0]); a.B(0.08, 0.004, 0.07, 0xb8ac88, 0.11, 0.005, 0.06, [0, -0.5, 0]); for (let i = 0; i < 3; i++) a.B(0.12 - i * 0.02, 0.002, 0.008, 0x2a2218, -0.01, 0.007, -0.03 + i * 0.025, [0, 0.4, 0]); a.B(0.03, 0.002, 0.03, 0x5a1a14, -0.05, 0.007, 0.04) }
const JAR = 0x54382c
// mother-of-pearl on black lacquer: a border, plum twigs and two cranes, w = half width, y0..y1 = height, z = the front
const SHELL = ['#5f8f86', '#8a6a8c', '#8c9678', '#5c789a'] // shines by itself a little, the way shell picks up any light in a dark room
const shell = (a, w, y0, y1, z) => {
  for (const y of [y0, y1]) for (let i = 0; i < 14; i++) a.B(w / 9, 0.014, 0.004, SHELL[i % 4], -w + (i + 0.5) * w / 7, y, z)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) a.B(0.012, 0.012, 0.004, SHELL[(i + 1) % 4], s * w, y0 + (i + 0.5) * (y1 - y0) / 6, z)
    const cx = s * w * 0.5, cy = (y0 + y1) / 2 + s * 0.06 // a crane: body, neck, wings, legs
    a.B(0.12, 0.035, 0.004, SHELL[0], cx, cy, z, [0, 0, s * 0.3]); a.B(0.014, 0.12, 0.004, SHELL[2], cx + s * 0.07, cy + 0.07, z, [0, 0, s * -0.5]); a.B(0.035, 0.01, 0.004, 0xd87060, cx + s * 0.11, cy + 0.125, z); a.B(0.16, 0.022, 0.004, SHELL[3], cx - s * 0.04, cy + 0.055, z + 0.001, [0, 0, s * -0.7]); a.B(0.12, 0.018, 0.004, SHELL[1], cx - s * 0.075, cy + 0.03, z + 0.001, [0, 0, s * -0.35]); for (const q of [0, 0.025]) a.B(0.006, 0.12, 0.004, SHELL[2], cx - s * (0.04 + q), cy - 0.075, z, [0, 0, s * -0.3])
    for (let i = 0; i < 5; i++) { const fx = s * (w * 0.16 + (i % 3) * 0.07), fy = y0 + 0.12 + i * (y1 - y0 - 0.2) / 5; for (const r of [0, 1.05, 2.1]) a.B(0.04, 0.011, 0.004, SHELL[(i + 2) % 4], fx, fy, z + 0.001, [0, 0, r]) }
  }
}
const jar = (a, x, y, z, r, h) => { a.C(r * 0.62, r * 0.55, h * 0.22, JAR, x, y + h * 0.11, z, null, 8); a.C(r, r * 0.62, h * 0.4, JAR, x, y + h * 0.42, z, null, 8); a.C(r * 0.6, r, h * 0.3, JAR, x, y + h * 0.77, z, null, 8); a.C(r * 0.7, r * 0.72, h * 0.06, 0x1c1410, x, y + h * 0.95, z, null, 8); a.C(r * 0.12, r * 0.5, h * 0.08, 0x1c1410, x, y + h * 1.02, z, null, 8); a.B(r * 0.14, h * 0.26, 0.012, 0x93a6c0, x + r * 0.33, y + h * 0.6, z + r * 0.9, [0, 0.35, 0]) }
// local space of a thing: origin on the floor (or at y for wall things), front = +z. w h d = size of the box you aim at and bump into.
// spot: 'key' = this thing can hold that key; the game picks one spot per key for each run (kind item), the others are empty. Traps never have a spot.
const THINGS = [
  // ---- 102호
  { id: 'quilt', area: 'r102', kind: 'hide', hide: 'h', eye: 0.36, x: -5.4, z: -0.68, ry: PI / 2, w: 1.1, h: 0.62, d: 0.8,
    build(a) { a.B(1.06, 0.14, 0.76, 0x5a4a44, 0, 0.07, 0); a.B(1.0, 0.13, 0.72, 0x46503f, 0.02, 0.2, 0, [0, 0.04, 0]); a.B(1.04, 0.12, 0.74, 0x6a5a40, -0.02, 0.32, 0.01, [0, -0.03, 0]); a.B(0.98, 0.12, 0.7, 0x54433f, 0.01, 0.44, 0, [0, 0.05, 0]); a.B(0.9, 0.1, 0.5, 0x7a735e, 0.04, 0.55, 0.16, [0.25, 0.06, 0.03]); a.B(0.5, 0.11, 0.3, 0x8a8370, -0.2, 0.56, -0.2, [0, 0.3, 0]); for (let i = 0; i < 4; i++) a.B(1.07, 0.012, 0.012, 0x2a2218, 0, 0.135 + i * 0.123, 0.385) } },
  { id: 'bed', area: 'r102', kind: 'trap', death: 4, x: -5.35, z: -3.2, ry: PI / 2, w: 2.0, h: 0.8, d: 1.1,
    build(a) { a.B(2.0, 0.25, 1.1, 0x40301f, 0, 0.13, 0); a.B(1.94, 0.14, 1.0, 0x7a735e, 0, 0.32, 0); a.B(1.3, 0.2, 1.04, 0x5c4a48, -0.3, 0.47, 0, [0, 0, 0.03]); a.B(0.7, 0.3, 0.62, 0x5c4a48, -0.35, 0.56, 0.08, [0.2, 0.4, 0.1]); a.B(0.5, 0.24, 0.5, 0x54433f, 0.05, 0.55, -0.15, [0.1, -0.3, -0.2]); a.B(0.42, 0.1, 0.7, 0x8a8370, 0.74, 0.44, 0, [0, 0, -0.08]) } },
  { id: 'wardrobe', area: 'r102', kind: 'trap', death: 3, x: -3.2, z: -4.1, w: 1.4, h: 2.1, d: 0.6,
    build(a) { a.B(1.4, 2.1, 0.6, 0x35261a, 0, 1.05, 0); for (const s of [-1, 1]) { a.B(0.66, 1.9, 0.03, 0x48331f, s * 0.35, 1.1, 0.305, [0, s * 0.03, 0]); a.B(0.025, 0.22, 0.03, 'metal', s * 0.07, 1.1, 0.33) } a.B(0.03, 1.9, 0.02, '#000000', 0, 1.1, 0.3); a.B(1.46, 0.08, 0.64, 0x2a1d12, 0, 2.1, 0) } },
  { id: 'desk', area: 'r102', kind: 'item', item: 'roomKey', spot: 'roomKey', x: -1.92, z: -2.6, ry: -PI / 2, w: 1.1, h: 0.85, d: 0.55,
    build(a, o) { a.B(1.1, 0.05, 0.55, 0x46351f, 0, 0.76, 0); legs(a, 1.1, 0.74, 0.55, 0x33261a); o.move = a.B(0.5, 0.15, 0.5, 0x3a2b1c, 0.25, 0.65, 0.02); o.by = [0, 0, 0.22]; a.B(0.08, 0.025, 0.03, 'metal', 0.25, 0.65, 0.28); a.B(0.2, 0.04, 0.28, 0x3a2224, -0.3, 0.8, 0, [0, 0.3, 0]); a.B(0.03, 0.2, 0.03, 0x15151a, -0.45, 0.88, -0.15); a.K(0.09, 0.12, 0x2e3a2c, -0.45, 1.02, -0.15, null, 6) } },
  { id: 'bin', area: 'r102', kind: 'empty', spot: 'roomKey', x: -1.9, z: -0.45, w: 0.34, h: 0.4, d: 0.34, build(a) { a.C(0.16, 0.12, 0.34, 0x394036, 0, 0.17, 0, null, 6); a.B(0.1, 0.06, 0.12, PAPER, 0.02, 0.34, 0, [0.4, 0.5, 0.2]) } },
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
  { id: 'pot', area: 'corr', kind: 'item', item: 'stairKey', spot: 'stairKey', x: 5.55, z: 0.42, w: 0.4, h: 1.0, d: 0.4, build(a) { a.C(0.19, 0.13, 0.32, 0x4a2e22, 0, 0.16, 0, null, 6); for (const [rx, rz, h] of [[0.2, 0.15, 0.7], [-0.25, -0.1, 0.55], [0.05, -0.3, 0.62]]) a.B(0.016, h, 0.016, 0x2a2a16, rz * 0.3, 0.3 + h / 2, rx * 0.3, [rx, 0, rz]) } },
  { id: 'fusebox', area: 'corr', kind: 'fuse', x: 4.7, y: 1.5, z: 0.16, w: 0.44, h: 0.52, d: 0.12, solid: false,
    build(a, o) { a.B(0.36, 0.46, 0.1, 0x45473f, 0, 0, 0); a.B(0.3, 0.4, 0.02, 0x54564c, 0, 0, 0.055); a.B(0.05, 0.11, 0.02, '#000000', 0.05, 0.02, 0.066); for (let i = 0; i < 3; i++) a.B(0.03, 0.06, 0.025, 0x1c1c1c, -0.1, 0.1 - i * 0.1, 0.066); o.lamp = a.B(0.04, 0.09, 0.03, '#c89a3a', 0.05, 0.02, 0.07); o.lamp.visible = false; a.C(0.012, 0.012, 1.2, 0x2a2a2a, 0.1, 0.83, 0, null, 4) } },
  { id: 'stairs', area: 'corr', kind: 'stairs', death: 9, x: 7.0, z: 1, w: 0.7, h: 1.5, d: 2.2, sign: { x: 0.02, z: 0, ry: -PI / 2 }, block: [7.0, 0, 7.25, 2],
    build(a) { for (let i = 0; i < 15; i++) { a.B(0.26, 0.2 * (i + 1), 1.8, 0x35281c, 0.13 + i * 0.26, 0.1 * (i + 1), 0); a.B(0.04, 0.025, 1.8, 0x4a3a26, 0.02 + i * 0.26, 0.2 * (i + 1) + 0.005, 0) } for (const s of [-1, 1]) a.B(4.95, 0.05, 0.05, 0x2a1d12, 1.95, 2.42, s * 0.86, [0, 0, 0.656]) } },
  { id: 'scrawl', area: 'corr', kind: 'note', note: 4, x: 6.55, y: 1.45, z: -0.38, w: 0.7, h: 0.5, d: 0.1, solid: false, build(a) { for (let i = 0; i < 9; i++) a.B(0.016, 0.2, 0.004, 0x3a0505, -0.3 + i * 0.07, (i % 3) * 0.01, 0, [0, 0, i % 5 === 4 ? 1.1 : 0.06]) } },
  // ---- 현관
  { id: 'shoes', area: 'entry', kind: 'trap', death: 2, x: -8.2, z: -0.67, w: 1.4, h: 1.1, d: 0.45,
    build(a) { a.B(1.4, 1.1, 0.45, 0x3c2c1c, 0, 0.55, 0); for (const s of [-1, 1]) { a.B(0.66, 0.95, 0.03, 0x4a3622, s * 0.35, 0.56, 0.23, [0, s * 0.04, 0]); a.B(0.03, 0.14, 0.03, 'metal', s * 0.08, 0.6, 0.25) } a.B(0.025, 0.95, 0.02, '#000000', 0, 0.56, 0.226); for (const [x, r] of [[0.95, 0.3], [1.1, -0.2]]) a.B(0.1, 0.07, 0.26, 0x16161a, x, 0.035, 0.1, [0, r, 0]) } },
  { id: 'keyhook', area: 'entry', kind: 'item', item: 'keyring', spot: 'keyring', x: -6.95, y: 1.5, z: -0.88, w: 0.5, h: 0.4, d: 0.12, solid: false,
    build(a, o) { a.B(0.42, 0.1, 0.03, 0x33261a, 0, 0.08, 0); for (let i = 0; i < 4; i++) a.B(0.012, 0.03, 0.04, 'metal', -0.15 + i * 0.1, 0.05, 0.03); const k = a.G(-0.05, 0, 0.04); k.T(0.035, 0.006, 'metal', 0, 0, 0); for (let i = 0; i < 3; i++) k.B(0.016, 0.1, 0.006, 'metal', -0.02 + i * 0.02, -0.08, 0.004 * i, [0, 0, -0.2 + i * 0.2]); o.take = k.g } },
  { id: 'coat', area: 'entry', kind: 'empty', spot: 'keyring', x: -6.7, y: 1.3, z: 2.88, ry: PI, w: 0.6, h: 1.1, d: 0.2, solid: false,
    build(a) { a.B(0.5, 0.06, 0.03, 0x33261a, 0, 0.5, 0); a.B(0.012, 0.03, 0.05, 'metal', 0, 0.47, 0.03); a.B(0.44, 0.14, 0.1, 0x2c3038, 0, 0.36, 0.06); a.B(0.4, 0.8, 0.09, 0x2c3038, 0, -0.1, 0.06, [0, 0, 0.02]); for (const s of [-1, 1]) a.B(0.11, 0.62, 0.09, 0x262a32, s * 0.25, 0.02, 0.06, [0, 0, s * 0.07]); a.B(0.012, 0.76, 0.005, 0x16181c, 0.02, -0.1, 0.108); a.B(0.12, 0.1, 0.01, 0x22262c, -0.1, -0.3, 0.108) } },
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
  { id: 'cupboard', area: 'kitchen', kind: 'empty', spot: 'stairKey', x: 0, z: 6.15, ry: PI, w: 1.2, h: 1.9, d: 0.5,
    build(a) { a.B(1.2, 1.9, 0.5, 0x3a2c1e, 0, 0.95, 0); for (const s of [-1, 1]) { a.B(0.54, 0.78, 0.02, 0x161c1e, s * 0.29, 1.42, 0.25); a.B(0.54, 0.8, 0.03, 0x48382a, s * 0.29, 0.46, 0.25, [0, s * 0.05, 0]) } a.B(1.2, 0.05, 0.54, 0x2a1d12, 0, 0.9, 0.02) } },
  { id: 'sink', area: 'kitchen', kind: 'item', item: 'code1', spot: 'code1', x: 2.6, z: 4.6, ry: -PI / 2, w: 1.6, h: 0.9, d: 0.6,
    build(a) { a.B(1.6, 0.85, 0.6, 0x55574f, 0, 0.425, 0); a.B(0.6, 0.02, 0.4, '#070909', 0.3, 0.86, 0); a.B(0.03, 0.26, 0.03, 'metal', 0.3, 0.98, -0.24); a.B(0.03, 0.03, 0.16, 'metal', 0.3, 1.1, -0.17); a.C(0.1, 0.07, 0.05, 0x8a8672, -0.4, 0.88, 0.05, null, 6); a.C(0.1, 0.07, 0.05, 0x8a8672, -0.42, 0.92, 0.04, [0.2, 0, 0], 6) } },
  { id: 'table', area: 'kitchen', kind: 'note', note: 2, x: 0.3, z: 4.2, w: 1.2, h: 0.8, d: 0.8,
    build(a) { a.B(1.2, 0.05, 0.8, 0x46351f, 0, 0.74, 0); legs(a, 1.2, 0.72, 0.8, 0x33261a); a.B(0.22, 0.006, 0.3, PAPER, 0.15, 0.77, 0.05, [0, 0.4, 0]); a.C(0.1, 0.06, 0.07, 0x8a8672, -0.3, 0.8, 0.1, null, 6); a.B(0.02, 0.01, 0.18, 'metal', -0.12, 0.775, 0.16, [0, 0.5, 0]) } },
  { id: 'rice', area: 'kitchen', kind: 'empty', spot: 'stairKey', x: 2.6, z: 6.1, w: 0.42, h: 0.66, d: 0.42, build(a, o) { a.B(0.4, 0.6, 0.4, 0x625a44, 0, 0.3, 0); o.move = a.B(0.43, 0.04, 0.43, 0x464032, 0, 0.62, 0); o.by = [0.12, 0, 0.1] } },
  // ---- 욕실
  { id: 'toilet', area: 'bath', kind: 'trap', death: 7, x: 2.9, z: -3.1, w: 0.5, h: 0.95, d: 0.75,
    build(a) { a.C(0.2, 0.14, 0.4, 0xa09e90, 0, 0.2, 0.08, null, 6); a.B(0.4, 0.04, 0.46, 0x94927f, 0, 0.42, 0.08); a.B(0.46, 0.5, 0.2, 0xa09e90, 0, 0.66, -0.26); a.B(0.5, 0.04, 0.24, 0x94927f, 0, 0.93, -0.26) } },
  { id: 'drain', area: 'bath', kind: 'trap', death: 8, x: 1.5, z: -1.7, w: 0.4, h: 0.3, d: 0.4, solid: false, sign: { z: 0 },
    build(a) { a.B(0.3, 0.012, 0.3, 0x383a36, 0, 0.006, 0); for (let i = 0; i < 3; i++) a.B(0.22, 0.014, 0.03, '#000000', 0, 0.008, -0.08 + i * 0.08) } },
  { id: 'mirror', area: 'bath', kind: 'item', item: 'fuse', spot: 'fuse', x: -0.15, z: -2.2, ry: PI / 2, w: 0.55, h: 1.9, d: 0.45,
    build(a, o) { a.B(0.5, 0.14, 0.4, 0xa09e90, 0, 0.8, 0); a.C(0.03, 0.03, 0.75, 0x55585a, 0, 0.38, -0.05, null, 5); a.B(0.03, 0.14, 0.03, 'metal', 0, 0.93, -0.15); a.B(0.5, 0.6, 0.12, 0x45473f, 0, 1.55, -0.14); o.move = a.B(0.42, 0.52, 0.012, 0x26302f, 0, 1.55, -0.073); o.by = [0.3, 0, 0.02]; a.B(0.006, 0.3, 0.004, 0x9aa09a, 0.05, 1.6, -0.066, [0, 0, 0.5]); a.B(0.006, 0.2, 0.004, 0x9aa09a, 0.0, 1.45, -0.066, [0, 0, -0.7]) } },
  { id: 'bucket', area: 'bath', kind: 'empty', spot: 'fuse', x: -0.12, z: -3.2, ry: PI / 2, w: 0.4, h: 0.75, d: 0.4,
    build(a) { a.C(0.16, 0.12, 0.3, 0x3a5a6a, 0, 0.15, 0, null, 8); a.C(0.145, 0.145, 0.01, '#070909', 0, 0.296, 0, null, 8); a.B(0.03, 0.75, 0.03, 0x5a4a32, 0.05, 0.4, -0.05, [0.12, 0, -0.1]); a.B(0.2, 0.05, 0.14, 0x6a6a5c, 0.03, 0.3, 0.02, [0.2, 0.4, 0.1]) } },
  { id: 'tub', area: 'bath', kind: 'hide', hide: 'c', eye: 0.8, x: 3.0, z: -1.2, ry: -PI / 2, w: 1.6, h: 0.62, d: 0.75,
    build(a) { a.B(1.6, 0.58, 0.75, 0x94927f, 0, 0.29, 0); a.B(1.44, 0.02, 0.6, 0x101615, 0, 0.585, 0); a.B(0.03, 0.2, 0.03, 'metal', 0.7, 0.7, -0.3); a.B(0.03, 0.03, 0.14, 'metal', 0.7, 0.8, -0.24); a.B(1.62, 0.025, 0.025, 'metal', 0, 2.02, 0.36); for (let i = 0; i < 9; i++) a.B(0.13, 1.5 - (i % 3) * 0.02, 0.02 + (i % 2) * 0.03, i % 2 ? 0x6d6a58 : 0x5a5848, -0.74 + i * 0.125, 1.26, 0.36, [0, (i % 2 ? 0.3 : -0.3), 0]) } },
  { id: 'towel', area: 'bath', kind: 'note', note: 3, x: 0.9, y: 1.5, z: -3.46, w: 0.7, h: 0.6, d: 0.2, solid: false,
    build(a) { a.B(0.6, 0.03, 0.18, 0x55585a, 0, 0, 0.03); a.B(0.3, 0.4, 0.03, 0x7a6a5c, -0.12, -0.22, 0.1); a.B(0.18, 0.24, 0.006, PAPER, 0.18, 0.14, 0.02, [-0.15, 0, -0.1]) } },
  // ---- 2층 복도 (y = Y2)
  { id: 'closet2', n: 'o_closet', area: 'f2corr', kind: 'hide', hide: 'v', eye: 1.42, x: 14.3, z: 1.64, ry: PI, w: 1.0, h: 2.0, d: 0.56, build: closet },
  { id: 'door201', area: 'f2corr', kind: 'empty', msg: 'roomMsg', again: 1, x: 16.6, z: 0.14, w: 0.95, h: 2.1, d: 0.12, solid: false, build(a) { shutDoor(a, 0x3a2e22) ; a.B(0.2, 0.1, 0.012, PAPER, 0, 1.62, 0.04); for (let i = 0; i < 3; i++) a.B(0.03, 0.06, 0.004, 0x1c1c1c, -0.06 + i * 0.06, 1.62, 0.048) } },
  { id: 'door202', area: 'f2corr', kind: 'empty', msg: 'roomMsg', again: 1, x: 18.1, z: 0.14, w: 0.95, h: 2.1, d: 0.12, solid: false, build(a) { shutDoor(a, 0x33302a); a.B(0.2, 0.1, 0.012, PAPER, 0, 1.62, 0.04, [0, 0, -0.2]); for (let i = 0; i < 4; i++) a.B(0.5 - i * 0.08, 0.05, 0.03, 0x4a3a26, 0.05 * i - 0.1, 0.5 + i * 0.36, 0.05, [0, 0, 0.5 - i * 0.3]) } },
  { id: 'photo', area: 'f2corr', kind: 'empty', spot: 'atticKey', msg: 'photoMsg', x: 15.2, y: 1.55, z: 0.13, w: 0.8, h: 0.6, d: 0.1, solid: false,
    build(a) { a.B(0.74, 0.54, 0.03, 0x2a1e14, 0, 0, 0); a.B(0.64, 0.44, 0.01, 0x6a6452, 0, 0, 0.018); for (let i = 0; i < 6; i++) { a.B(0.07, 0.16, 0.006, 0x2c2a26, -0.25 + i * 0.1, -0.08, 0.025); a.B(0.05, 0.05, 0.006, 0x8a8068, -0.25 + i * 0.1, 0.04, 0.025); a.B(0.07, 0.012, 0.004, 0x1a0606, -0.25 + i * 0.1, 0.04, 0.03, [0, 0, 0.5 - i * 0.2]) } } },
  { id: 'stand', area: 'f2corr', kind: 'item', item: 'atticKey', spot: 'atticKey', x: 17.4, z: 1.66, ry: PI, w: 0.5, h: 1.1, d: 0.4,
    build(a) { a.B(0.5, 0.04, 0.4, 0x46351f, 0, 0.7, 0); legs(a, 0.5, 0.68, 0.4, 0x33261a); a.B(0.44, 0.1, 0.34, 0x3a2b1c, 0, 0.62, 0); a.C(0.05, 0.08, 0.22, 0x5a6a62, 0, 0.83, 0, null, 6); for (const [r, h] of [[0.2, 0.3], [-0.25, 0.26], [0.05, 0.34]]) { a.C(0.006, 0.006, h, 0x3a3a22, r * 0.2, 0.94 + h / 2, 0, [0, 0, -r], 4); a.S(0.03, 0x4a2a1a, r * 0.2 - r * h * 0.5, 0.94 + h, 0) } } },
  { id: 'ladder', area: 'f2corr', kind: 'climb', need: ['hook', 'atticKey', 'code2'], to: 'attic', at: [34.2, 0, PI / 2], x: 18.3, z: 1, ry: -PI / 2, w: 0.9, h: 2.7, d: 0.9, solid: false,
    build(a, o) { a.B(1.0, 0.05, 1.0, 0x2a1e14, 0, 2.67, 0); a.B(0.84, 0.02, 0.84, 0x40301f, 0, 2.64, 0); a.B(0.03, 0.06, 0.03, 'metal', 0, 2.6, 0.3); a.T(0.035, 0.008, 'metal', 0, 2.55, 0.3)
      const dn = a.G(0, 0, 0), l = dn.G(0, 0, 0.5, [-0.2, 0, 0]); for (const s of [-1, 1]) l.B(0.05, 2.9, 0.07, 0x4a3a26, s * 0.24, 1.42, 0); for (let i = 0; i < 9; i++) l.B(0.46, 0.035, 0.05, 0x5a4830, 0, 0.25 + i * 0.3, 0); dn.B(0.8, 0.03, 0.8, '#000000', 0, 2.625, 0); o.down = dn.g
      const lk = a.G(0, 0, 0); lk.B(0.04, 0.1, 0.16, 'metal', 0.3, 2.6, 0.22); padlock(lk, 0.3, 2.5, 0.3); o.take = lk.g } },
  // ---- 세탁실
  { id: 'washer', area: 'laundry', kind: 'trap', death: 11, x: 12.45, z: -3.55, w: 0.7, h: 0.95, d: 0.65,
    build(a) { a.B(0.7, 0.86, 0.65, 0x85877c, 0, 0.43, 0); a.B(0.7, 0.1, 0.2, 0x6c6e64, 0, 0.9, -0.22); a.C(0.23, 0.23, 0.03, 0x55585a, 0, 0.45, 0.325, [PI / 2, 0, 0], 12); a.C(0.18, 0.18, 0.035, '#06090a', 0, 0.45, 0.33, [PI / 2, 0, 0], 12); for (let i = 0; i < 3; i++) a.C(0.025, 0.025, 0.03, 0x2a2c2a, -0.22 + i * 0.1, 0.9, -0.11, [PI / 2, 0, 0], 6); a.B(0.5, 0.012, 0.3, 0x4a3a2a, 0.05, 0.866, 0.1, [0, 0.2, 0]); a.B(0.06, 0.5, 0.004, 0x3a2c22, 0.3, 0.3, 0.327, [0, 0, 0.08]) } },
  { id: 'line', area: 'laundry', kind: 'trap', death: 12, x: 14.1, z: -2.5, w: 2.4, h: 1.2, d: 0.3, hy: 1.4, solid: false,
    build(a) { a.B(2.9, 0.012, 0.012, 0x8a8468, 0, 1.98, 0, [0, 0, 0.01]); const cl = [[-1.0, 0.5, 0.7, 0xa8a290], [-0.4, 0.42, 0.55, 0x7a8a96], [0.15, 0.34, 0.95, 0x8a7468], [0.7, 0.5, 0.62, 0xb0aa98], [1.15, 0.26, 0.4, 0x9a5a5a]]
      for (const [x, w, h, c] of cl) { a.B(w, h, 0.015, c, x, 1.97 - h / 2, 0, [0.03, 0, 0]); for (const s of [-1, 1]) a.B(0.02, 0.06, 0.03, 0x8a7a55, x + s * w * 0.35, 1.97, 0) } a.B(0.16, 0.3, 0.015, 0x4a5a66, -0.69, 1.67, 0, [0, 0, 0.5]); a.B(0.16, 0.3, 0.015, 0x4a5a66, -0.11, 1.67, 0, [0, 0, -0.5]); a.B(0.03, 0.5, 0.016, 0x3a0808, 0.72, 1.6, 0.004) } },
  { id: 'basket', area: 'laundry', kind: 'item', item: 'grannyKey', spot: 'grannyKey', x: 15.12, z: -1.5, ry: -PI / 2, w: 0.55, h: 0.55, d: 0.55,
    build(a, o) { a.C(0.26, 0.2, 0.42, 0x6a5a3a, 0, 0.21, 0, null, 8); a.C(0.27, 0.27, 0.03, 0x54462c, 0, 0.42, 0, null, 8); o.move = a.B(0.34, 0.14, 0.3, 0x7a735e, 0.02, 0.46, 0, [0.1, 0.4, 0.1]); o.by = [0.1, 0.02, 0.2]; a.B(0.2, 0.1, 0.2, 0x55473f, -0.06, 0.44, 0.05, [0.2, -0.3, 0]) } },
  { id: 'shelf', area: 'laundry', kind: 'empty', spot: 'grannyKey', x: 14.7, z: -3.7, w: 1.0, h: 1.7, d: 0.34,
    build(a) { for (const s of [-1, 1]) a.B(0.04, 1.7, 0.34, 0x33261a, s * 0.48, 0.85, 0); for (let i = 0; i < 4; i++) a.B(0.96, 0.03, 0.34, 0x40301f, 0, 0.2 + i * 0.47, 0); a.B(0.22, 0.3, 0.14, 0x3a5a6a, -0.28, 0.83, 0); a.B(0.2, 0.26, 0.14, 0x7a5a2a, 0, 0.81, 0.02, [0, 0.2, 0]); a.C(0.06, 0.07, 0.24, 0x8a8672, 0.3, 0.8, 0, null, 6); a.B(0.5, 0.12, 0.26, 0x7a735e, -0.15, 1.22, 0); a.B(0.5, 0.1, 0.26, 0x5c4a48, -0.13, 1.33, 0, [0, 0.06, 0]); a.C(0.07, 0.07, 0.2, 0x4a2a22, 0.28, 1.25, 0, null, 6); a.C(0.16, 0.12, 0.14, 0x394036, 0.1, 0.28, 0, null, 7) } },
  { id: 'basin', area: 'laundry', kind: 'empty', spot: 'grannyKey', x: 12.1, z: -2.0, ry: PI / 2, w: 0.7, h: 0.4, d: 0.7,
    build(a) { a.C(0.34, 0.26, 0.2, 0x7a2e26, 0, 0.1, 0, null, 10); a.C(0.31, 0.31, 0.01, '#070909', 0, 0.185, 0, null, 10); a.B(0.3, 0.1, 0.2, 0x6a6a5c, 0.05, 0.2, 0.02, [0.2, 0.4, 0.1]); a.B(0.34, 0.04, 0.22, 0x5a4a32, -0.05, 0.32, 0.36, [0.5, 0, 0]); for (let i = 0; i < 5; i++) a.B(0.3, 0.012, 0.02, 0x3a2e1e, -0.05, 0.3 + i * 0.012, 0.3 + i * 0.03, [0.5, 0, 0]) } },
  { id: 'note201', area: 'laundry', kind: 'note', note: 5, n: 'o_note', x: 13.7, y: 1.5, z: -0.12, ry: PI, w: 0.4, h: 0.5, d: 0.12, solid: false, build(a) { paper(a, 0, 0, 0, -0.05) } },
  { id: 'pile', area: 'laundry', kind: 'hide', hide: 'h', eye: 0.36, x: 14.85, z: -0.55, ry: PI, w: 1.1, h: 0.62, d: 0.8,
    build(a) { a.B(1.06, 0.16, 0.76, 0x6a6a5c, 0, 0.08, 0); a.B(1.0, 0.14, 0.7, 0x55473f, 0.02, 0.22, 0, [0, 0.06, 0]); a.B(0.96, 0.13, 0.72, 0x7a735e, -0.02, 0.35, 0.01, [0, -0.05, 0]); a.B(0.9, 0.12, 0.6, 0x4a5a66, 0.03, 0.46, 0, [0, 0.08, 0.02]); a.B(0.8, 0.1, 0.5, 0x7a735e, 0.02, 0.55, 0.12, [0.25, 0.05, 0.03]); a.B(0.3, 0.1, 0.24, 0x7a4a4a, -0.3, 0.56, -0.2, [0, 0.4, 0]) } },
  // ---- 할머니 방
  { id: 'ledger', area: 'granny', kind: 'note', note: 6, x: 16.6, z: 5.95, ry: PI, w: 1.0, h: 0.5, d: 0.5,
    build(a) { a.B(1.0, 0.04, 0.5, 0x3a1e16, 0, 0.3, 0); legs(a, 1.0, 0.28, 0.5, 0x2a140e); for (const s of [-1, 1]) a.B(0.2, 0.012, 0.28, PAPER, s * 0.1, 0.33, 0.02, [0, 0, s * -0.06]); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { a.B(0.15, 0.004, 0.012, 0x2a2218, s * 0.1, 0.342, -0.07 + i * 0.045); if (i < 4 || s < 0) a.B(0.16, 0.005, 0.006, 0x8a0a0a, s * 0.1, 0.344, -0.07 + i * 0.045, [0, 0.05, 0]) } a.C(0.012, 0.012, 0.2, 0x8a0a0a, 0.36, 0.33, 0.1, [PI / 2, 0, 0.6], 5); a.B(0.12, 0.08, 0.1, 0x1c1c22, -0.38, 0.36, -0.1) } },
  { id: 'knit', area: 'granny', kind: 'trap', death: 13, x: 15.5, z: 5.95, ry: PI, w: 0.5, h: 0.5, d: 0.5,
    build(a) { a.C(0.24, 0.18, 0.26, 0x6a5232, 0, 0.13, 0, null, 8); a.T(0.24, 0.02, 0x54402a, 0, 0.26, 0, [PI / 2, 0, 0]); a.S(0.1, 0x6a2424, -0.06, 0.3, 0.02); a.S(0.085, 0x39485a, 0.1, 0.29, -0.05); a.S(0.07, 0x7a735e, 0.03, 0.31, 0.11); for (const s of [-1, 1]) a.C(0.006, 0.006, 0.42, 'metal', s * 0.05, 0.42, 0, [0.2, 0, s * 0.35], 4); a.B(0.26, 0.012, 0.3, 0x6a2424, 0.2, 0.27, 0.16, [0.5, 0.3, 0.3]) } },
  { id: 'cake', area: 'granny', kind: 'trap', death: 14, x: 17.95, z: 3.1, ry: -PI / 2, w: 0.6, h: 0.62, d: 0.5,
    build(a) { a.B(0.6, 0.03, 0.46, 0x3a1e16, 0, 0.3, 0); legs(a, 0.56, 0.29, 0.42, 0x2a140e); a.B(0.44, 0.13, 0.32, 0x1c1410, 0, 0.38, 0); a.B(0.44, 0.13, 0.32, 0x241812, 0, 0.515, 0, [0, 0.05, 0]); a.B(0.46, 0.02, 0.34, 0x7a2a3a, 0, 0.59, 0, [0, 0.05, 0]); a.B(0.12, 0.08, 0.12, 0x7a2a3a, 0, 0.63, 0, [0, 0.8, 0]); for (const s of [-1, 1]) a.B(0.14, 0.02, 0.06, 0x8a3444, s * 0.09, 0.66, 0, [0, 0, s * 0.5]) } },
  { id: 'chest', area: 'granny', kind: 'item', item: 'hook', spot: 'hook', x: 13.92, z: 3.5, ry: PI / 2, w: 1.2, h: 1.0, d: 0.5,
    build(a, o) { a.B(1.2, 0.95, 0.5, 0x3a2620, 0, 0.52, 0); a.B(1.24, 0.04, 0.54, 0x4a3026, 0, 1.0, 0); for (const s of [-1, 1]) a.B(0.05, 0.06, 0.05, 0x1e1410, s * 0.55, 0.03, 0.2); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const d = a.B(0.54, 0.26, 0.03, 0x4e342a, s * 0.29, 0.22 + i * 0.3, 0.25); a.C(0.025, 0.025, 0.02, 0x7d6a34, s * 0.29, 0.22 + i * 0.3, 0.27, [PI / 2, 0, 0], 6); a.B(0.1, 0.04, 0.008, 0x8a9a92, s * 0.29 - 0.15, 0.3 + i * 0.3, 0.268, [0, 0, 0.5]); if (i === 2 && s > 0) { o.move = d; o.by = [0, 0, 0.2] } } shell(a, 0.53, 0.06, 0.94, 0.272); a.C(0.09, 0.12, 0.22, 0x8a8672, -0.3, 1.13, 0, null, 7); a.B(0.3, 0.22, 0.02, 0x2a1e14, 0.25, 1.13, -0.1, [-0.2, 0, 0]) } },
  { id: 'bedding', area: 'granny', kind: 'empty', spot: 'hook', x: 17.9, z: 5.3, ry: -PI / 2, w: 1.9, h: 0.4, d: 0.9,
    build(a) { a.B(1.9, 0.1, 0.9, 0x7a735e, 0, 0.05, 0); a.B(1.3, 0.1, 0.92, 0xa02438, 0.28, 0.15, 0, [0, 0, 0.02]); a.B(0.5, 0.16, 0.5, 0xa02438, 0.2, 0.24, 0.05, [0, 0.3, 0]); a.B(0.24, 0.112, 0.94, 0x2c7a54, -0.3, 0.152, 0); a.B(0.1, 0.114, 0.95, 0xd8ccb0, -0.14, 0.153, 0); a.B(0.28, 0.14, 0.56, 0xd8ccb0, -0.74, 0.17, 0); for (const s of [-1, 1]) { a.B(0.2, 0.1, 0.01, 0xa02438, -0.74, 0.17, s * 0.284); a.B(0.07, 0.07, 0.012, 0xd8a840, -0.74, 0.17, s * 0.286, [0, 0, PI / 4]) } for (let i = 0; i < 4; i++) a.B(0.02, 0.012, 0.92, 0xd8a840, 0.05 + i * 0.25, 0.208, 0) } },
  { id: 'screen', area: 'granny', kind: 'hide', hide: 'c', eye: 1.3, x: 14.35, z: 6.1, ry: PI, w: 1.5, h: 1.7, d: 0.5,
    build(a) { for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; a.B(0.4, 1.7, 0.03, 0x2a1c14, -0.57 + i * 0.38, 0.85, 0.08 * s, [0, s * 0.35, 0]); a.B(0.32, 1.1, 0.012, 0x5a5440, -0.57 + i * 0.38, 0.95, 0.08 * s + 0.02, [0, s * 0.35, 0]); a.C(0.004, 0.004, 0.8, 0x2a2a22, -0.57 + i * 0.38, 0.95, 0.08 * s + 0.035, [0, 0, 0.2 * s], 4); a.S(0.03, 0x4a1c1c, -0.5 + i * 0.36, 1.3, 0.08 * s + 0.03) } } },
  { id: 'portrait', area: 'granny', kind: 'empty', spot: 'atticKey', msg: 'portraitMsg', x: 13.63, y: 1.7, z: 5.0, ry: PI / 2, w: 0.6, h: 0.75, d: 0.1, solid: false,
    build(a) { a.B(0.5, 0.64, 0.03, 0x1c120c, 0, 0, 0); a.B(0.4, 0.54, 0.01, 0x5a5648, 0, 0, 0.018); a.B(0.22, 0.24, 0.006, 0x2a2824, 0, -0.14, 0.025); a.S(0.075, 0x8a8068, 0, 0.06, 0.02); a.B(0.16, 0.05, 0.02, 0x6a6a62, 0, 0.13, 0.03); for (const s of [-1, 1]) a.B(0.3, 0.03, 0.01, 0x0c0c0c, s * 0.14, 0.26, 0.03, [0, 0, s * -0.7]) } },
  // ---- 다락 (떨어진 곳, 사다리로만)
  { id: 'hatch', area: 'attic', kind: 'climb', to: 'f2corr', at: [17.2, 1, PI / 2], x: 35.1, z: 0, ry: -PI / 2, w: 0.9, h: 0.7, d: 0.9, solid: false,
    build(a) { a.B(0.86, 0.02, 0.86, '#000000', 0, 0.012, 0); for (const [x, z, w, d] of [[0, 0.45, 1.0, 0.08], [0, -0.45, 1.0, 0.08], [0.45, 0, 0.08, 0.9], [-0.45, 0, 0.08, 0.9]]) a.B(w, 0.05, d, 0x2a1e14, x, 0.025, z); for (const s of [-1, 1]) a.B(0.05, 0.6, 0.07, 0x4a3a26, s * 0.24, 0.28, -0.36, [0.3, 0, 0]); a.B(0.46, 0.035, 0.05, 0x5a4830, 0, 0.3, -0.33); a.B(0.84, 0.03, 0.84, 0x40301f, 0, 0.42, 0.62, [1.2, 0, 0]) } },
  { id: 'web', area: 'attic', kind: 'trap', death: 15, x: 31.2, z: -1.95, w: 0.8, h: 0.65, d: 0.6,
    build(a) { a.B(0.8, 0.55, 0.6, 0x5a4a32, 0, 0.275, 0); a.B(0.4, 0.012, 0.6, 0x64533a, -0.22, 0.57, 0, [0, 0, 0.25]); a.B(0.4, 0.012, 0.6, 0x64533a, 0.2, 0.56, 0, [0, 0, -0.1]); a.B(0.5, 0.06, 0.012, 0x8a7a55, 0, 0.3, 0.303); for (let i = 0; i < 7; i++) a.B(0.9 - i * 0.07, 0.004, 0.004, 0xa0a096, -0.3 + i * 0.04, 0.5 + i * 0.09, 0.2 - i * 0.07, [0, 0.3 * i, 0.5 + i * 0.37]); for (let i = 0; i < 4; i++) a.B(0.004, 0.5, 0.004, 0xa0a096, -0.5 + i * 0.12, 0.85, -0.1, [0.2, 0, 0.3 - i * 0.2]); a.S(0.03, 0x121212, -0.42, 0.72, 0.05) } },
  { id: 'dolls', area: 'attic', kind: 'trap', death: 16, x: 30.32, z: 0.5, ry: PI / 2, w: 1.5, h: 1.6, d: 0.36,
    build(a) { for (const s of [-1, 1]) a.B(0.04, 1.6, 0.34, 0x2a1d12, s * 0.73, 0.8, 0); for (const y of [0.45, 0.95, 1.45]) a.B(1.46, 0.03, 0.34, 0x35281c, 0, y, 0); const cs = [0x6a2a34, 0x39485a, 0x7a735e, 0x55473f, 0x5a6a52, 0x7a4a4a, 0x46503f, 0x6a5a40]
      for (let i = 0; i < 8; i++) { const x = -0.54 + (i % 4) * 0.36 + (i > 3 ? 0.05 : 0), y = i > 3 ? 0.965 : 0.465, t = (i * 37 % 7 - 3) * 0.05; a.C(0.03, 0.08, 0.2, cs[i], x, y + 0.1, 0.02, [0, 0, t], 6); const hd = a.G(x - t * 0.2, y + 0.25, 0.02, [0, 0, t * 2.5]); hd.S(0.06, 0xb4ae9e, 0, 0, 0, [0.9 + (i % 3) * 0.06, 1.12, 0.95]); hd.S(0.062, 0x14100c, 0, 0.022, -0.02); for (const s of [-1, 1]) hd.S(0.019, '#050404', s * 0.024, 0.008, 0.047, [1, 1.25, 0.5]); if (i % 3) hd.S(0.008, 0xd8d4c0, (i % 2 ? 1 : -1) * 0.024, 0.006, 0.056); hd.B(0.04, 0.003, 0.02, '#120606', 0, -0.032, 0.045); for (let j = 0; j < 4; j++) hd.B(0.003, 0.012, 0.02, '#120606', -0.015 + j * 0.01, -0.032, 0.046, [0, 0, j % 2 ? 0.35 : -0.35]); hd.B(0.003, 0.05, 0.02, '#0a0808', 0.012 - (i % 2) * 0.03, 0.035, 0.045, [0, 0, 0.4 - (i % 3) * 0.4]); a.B(0.09, 0.05, 0.004, PAPER, x, y + 0.04, 0.172, [0, 0, t]) } a.B(0.3, 0.2, 0.22, 0x3a2a22, -0.3, 1.58, 0) } },
  { id: 'trunk', area: 'attic', kind: 'item', item: 'boilerKey', spot: 'boilerKey', x: 32.8, z: 2.05, ry: PI, w: 0.9, h: 0.6, d: 0.5,
    build(a, o) { a.B(0.9, 0.4, 0.5, 0x3a2a22, 0, 0.2, 0); o.move = a.B(0.92, 0.12, 0.52, 0x46332a, 0, 0.46, 0); o.by = [0, 0.1, -0.12]; for (const s of [-1, 1]) { a.B(0.05, 0.42, 0.52, 0x2a1d12, s * 0.3, 0.21, 0.004); a.B(0.06, 0.08, 0.02, 0x7d6a34, s * 0.3, 0.36, 0.26) } a.B(0.14, 0.03, 0.03, 0x1c1c1c, 0, 0.25, 0.26) } },
  { id: 'sewing', area: 'attic', kind: 'empty', spot: 'boilerKey', x: 33.6, z: -2.0, w: 0.9, h: 1.05, d: 0.5,
    build(a) { a.B(0.9, 0.04, 0.46, 0x46351f, 0, 0.72, 0); for (const s of [-1, 1]) { a.B(0.03, 0.7, 0.4, 0x1c1c1c, s * 0.4, 0.35, 0); a.B(0.03, 0.03, 0.4, 0x1c1c1c, s * 0.4, 0.02, 0) } a.B(0.6, 0.03, 0.2, 0x1c1c1c, 0, 0.12, 0, [0.3, 0, 0]); a.B(0.5, 0.1, 0.16, 0x121216, 0, 0.79, 0); a.B(0.1, 0.24, 0.14, 0x121216, 0.2, 0.9, 0); a.B(0.42, 0.09, 0.12, 0x121216, 0.02, 1.0, 0); a.B(0.06, 0.14, 0.08, 0x121216, -0.18, 0.9, 0); a.C(0.07, 0.07, 0.03, 0x55585a, 0.27, 0.95, 0, [0, 0, PI / 2], 8); a.B(0.3, 0.012, 0.3, 0x6a5a40, -0.2, 0.745, 0.05, [0, 0.3, 0]) } },
  { id: 'papers', area: 'attic', kind: 'empty', spot: 'boilerKey', x: 31.4, z: 2.05, ry: PI, w: 0.6, h: 0.5, d: 0.5,
    build(a) { for (let i = 0; i < 6; i++) a.B(0.5, 0.07, 0.38, i % 2 ? 0x8a8468 : 0x7a745c, (i % 3 - 1) * 0.02, 0.035 + i * 0.07, 0, [0, (i * 13 % 5 - 2) * 0.06, 0]); a.B(0.52, 0.01, 0.02, 0x3a2e1e, 0, 0.3, 0.19); a.B(0.02, 0.44, 0.02, 0x3a2e1e, 0, 0.22, 0.2) } },
  { id: 'note202', area: 'attic', kind: 'note', note: 7, n: 'o_note', x: 32.4, y: 1.3, z: -2.28, w: 0.4, h: 0.5, d: 0.12, solid: false, build(a) { paper(a, 0, 0, 0, 0.1) } },
  // ---- 지하 보일러실 (떨어진 곳, 부엌 지하실 문으로만). climb: lockMsg / openMsg = what the toast says, act = the word on the button
  { id: 'cellar', area: 'kitchen', kind: 'climb', need: 'boilerKey', lockMsg: 'locked', openMsg: 'unlocked', act: 'actGoDown', to: 'boiler', at: [31.5, 9, -PI / 2], x: -2.94, z: 5.0, ry: PI / 2, w: 1.0, h: 2.1, d: 0.14, solid: false,
    build(a, o) { const shut = a.G(0, 0, 0); shutDoor(shut, 0x3a302a); shut.B(0.3, 0.1, 0.012, 0x8a8468, 0, 1.62, 0.035); shut.B(0.12, 0.16, 0.05, 0x2a2c2c, 0.36, 1.18, 0.05); o.take = shut.g
      const dn = a.G(0, 0, 0); dn.B(0.93, 2.08, 0.02, '#000000', 0, 1.04, 0); for (const s of [-1, 1]) dn.B(0.06, 2.14, 0.08, 0x241a12, s * 0.5, 1.07, 0); dn.B(1.06, 0.06, 0.08, 0x241a12, 0, 2.13, 0); dn.B(0.05, 2.0, 0.9, 0x3a302a, -0.5, 1.02, 0.47, [0, 0.2, 0]); dn.B(0.9, 0.05, 0.12, 0x2c2a26, 0, 0.03, 0.03); o.down = dn.g } },
  { id: 'cellarUp', area: 'boiler', kind: 'climb', act: 'actGoUp', to: 'kitchen', at: [-2.1, 5.0, -PI / 2], x: 30.5, z: 9, ry: PI / 2, w: 1.0, h: 1.9, d: 0.9, solid: false,
    build(a) { for (let i = 0; i < 5; i++) a.B(0.96, 0.2, 0.26, 0x3c3a36, 0, 0.1 + i * 0.2, 0.3 - i * 0.2); a.B(0.96, 2.1, 0.02, '#000000', 0, 1.05, -0.42); for (const s of [-1, 1]) a.B(0.05, 1.3, 0.05, 0x2a2c2c, s * 0.5, 0.75, 0.1, [0.75, 0, 0]) } },
  { id: 'boiler', area: 'boiler', kind: 'trap', death: 17, x: 36.25, z: 10.5, ry: -PI / 2, w: 1.5, h: 1.9, d: 1.3,
    build(a) { a.B(1.1, 0.25, 1.1, 0x33312d, 0, 0.125, 0); a.C(0.6, 0.6, 1.5, 0x4a2e22, 0, 1.0, 0, null, 10); for (const y of [0.45, 1.0, 1.55]) a.C(0.62, 0.62, 0.07, 0x2a2c2c, 0, y, 0, null, 10); a.C(0.42, 0.6, 0.2, 0x3a241a, 0, 1.85, 0, null, 10); a.C(0.12, 0.12, 0.3, 0x2a2c2c, 0.1, 2.02, -0.2, null, 6)
      a.B(0.46, 0.4, 0.06, 0x1c1c1c, 0, 0.72, 0.6); for (const [y, c] of [[0.62, '#c8541a'], [0.7, '#c8541a'], [0.78, '#8a3410'], [0.84, '#5a2008']]) a.B(0.34, 0.03, 0.02, c, 0, y, 0.635); a.B(0.06, 0.1, 0.05, 'metal', 0.19, 0.72, 0.65)
      a.C(0.1, 0.1, 0.03, 0xb0a888, -0.25, 1.3, 0.58, [PI / 2, 0, 0], 8); a.B(0.008, 0.07, 0.008, 0x3a0505, -0.25, 1.32, 0.6, [0, 0, -0.7]); a.C(0.05, 0.05, 1.3, 0x4a4038, -0.72, 1.5, 0.1, null, 6); a.T(0.09, 0.02, 0x6a1a12, -0.72, 1.1, 0.17); a.C(0.05, 0.05, 0.5, 0x4a4038, 0.5, 0.3, 0.55, [0, 0, 0.5], 6) } },
  { id: 'planks', area: 'boiler', kind: 'trap', death: 18, x: 33.4, z: 11.9, w: 1.3, h: 0.3, d: 1.0, hy: 0.12, solid: false, sign: { z: 0 },
    build(a) { a.B(1.34, 0.012, 1.04, '#000000', 0, 0.006, 0); for (let i = 0; i < 5; i++) a.B(0.22, 0.035, 1.04 - (i % 2) * 0.08, i % 2 ? 0x4a3a26 : 0x3e3020, -0.52 + i * 0.26 + (i === 3 ? 0.04 : 0), 0.03, (i % 2) * 0.03, [0, (i - 2) * 0.02, i === 3 ? 0.05 : 0]); a.B(1.3, 0.03, 0.08, 0x2c2218, 0, 0.055, 0.3, [0, 0.05, 0]) } },
  { id: 'memo', area: 'boiler', kind: 'note', note: 8, x: 33.2, y: 1.4, z: 8.12, w: 0.4, h: 0.5, d: 0.12, solid: false, build(a) { paper(a, 0, 0, 0, -0.08) } },
  { id: 'toolbox', area: 'boiler', kind: 'item', item: 'gateKey', spot: 'gateKey', x: 31.3, z: 12.68, ry: PI, w: 1.2, h: 1.0, d: 0.55,
    build(a, o) { a.B(1.2, 0.06, 0.55, 0x3a2c1e, 0, 0.8, 0); legs(a, 1.2, 0.78, 0.55, 0x2a2c2c); a.B(1.1, 0.04, 0.45, 0x33261a, 0, 0.3, 0); a.B(0.5, 0.2, 0.26, 0x4a2a22, -0.2, 0.93, 0); o.move = a.B(0.52, 0.04, 0.28, 0x5a3228, -0.2, 1.05, 0); o.by = [0, 0.1, -0.12]; a.B(0.08, 0.03, 0.02, 'metal', -0.2, 0.95, 0.14); a.B(0.3, 0.05, 0.06, 0x2a2c2c, 0.3, 0.86, 0.05, [0, 0.4, 0]); a.C(0.07, 0.07, 0.16, 0x5a5a4a, 0.42, 0.91, -0.12, null, 6); a.B(0.34, 0.3, 0.3, 0x33312d, 0.3, 0.47, 0) } },
  { id: 'crate', area: 'boiler', kind: 'empty', spot: 'gateKey', x: 34.05, z: 8.3, w: 0.6, h: 0.45, d: 0.5,
    build(a) { a.B(0.6, 0.42, 0.46, 0x4a3a28, 0, 0.21, 0); for (const y of [0.08, 0.34]) a.B(0.62, 0.05, 0.48, 0x3a2c1e, 0, y, 0); for (const s of [-1, 1]) a.B(0.05, 0.42, 0.48, 0x33261a, s * 0.28, 0.21, 0); a.B(0.5, 0.02, 0.4, 0x5a4a32, 0.02, 0.43, 0, [0, 0.12, 0]) } },
  { id: 'locker', n: 'o_closet', area: 'boiler', kind: 'hide', hide: 'v', eye: 1.42, x: 35.2, z: 8.36, w: 1.0, h: 2.0, d: 0.56, build: closet },
  { id: 'valve', area: 'boiler', kind: 'empty', msg: 'valveMsg', x: 31.7, y: 1.25, z: 8.16, w: 0.5, h: 0.5, d: 0.2, solid: false,
    build(a) { a.C(0.05, 0.05, 0.3, 0x4a4038, 0, 0, 0, [PI / 2, 0, 0], 6); a.T(0.14, 0.022, 0x6a1a12, 0, 0, 0.1); a.B(0.26, 0.025, 0.02, 0x6a1a12, 0, 0, 0.1); a.B(0.025, 0.26, 0.02, 0x6a1a12, 0, 0, 0.1) } },
  { id: 'hatchOut', area: 'boiler', kind: 'climb', act: 'actGoUp', to: 'yard', at: [61.4, 31.9, PI], x: 35.9, z: 12.5, ry: PI, w: 1.1, h: 1.7, d: 0.9, solid: false,
    build(a) { for (let i = 0; i < 4; i++) a.B(1.0, 0.22, 0.24, 0x44423c, 0, 0.11 + i * 0.22, 0.3 - i * 0.2); a.B(1.0, 1.0, 0.03, 0x2e261c, 0, 1.45, -0.32, [-0.5, 0, 0]); a.B(0.03, 0.9, 0.012, '#5a6a80', 0, 1.45, -0.29, [-0.5, 0, 0]); for (const s of [-1, 1]) a.B(0.06, 1.7, 0.9, 0x3a3834, s * 0.55, 0.85, 0) } },
  // ---- 뒷마당 장독대 (바깥, 지하실 바깥 계단으로만). 대문 = kind gate: the key lifts the bar and the run ends
  { id: 'cellarOut', area: 'yard', kind: 'climb', act: 'actGoDown', to: 'boiler', at: [35.9, 11.5, 0], x: 61.3, z: 30.62, w: 1.3, h: 0.8, d: 1.1, solid: false,
    build(a) { a.B(1.3, 0.3, 1.1, 0x44423c, 0, 0.15, 0); a.B(1.1, 0.02, 0.9, '#000000', 0, 0.305, 0.02); for (const s of [-1, 1]) a.B(0.54, 0.04, 0.95, 0x2e261c, s * 0.52, 0.6, 0.02, [0, 0, -s * 1.2]); for (let i = 0; i < 2; i++) a.B(0.9, 0.04, 0.2, 0x3a3834, 0, 0.26 - i * 0.1, 0.3 - i * 0.25) } },
  { id: 'backdoor', area: 'yard', kind: 'empty', msg: 'backMsg', again: 1, x: 66, z: 30.06, w: 1.0, h: 2.1, d: 0.12, solid: false,
    build(a, o) { shutDoor(a, 0x33291f); a.B(1.5, 0.12, 0.5, 0x33312d, 0, 0.06, 0.3); a.B(1.8, 0.06, 0.8, 0x1c1e20, 0, 2.32, 0.34, [0.2, 0, 0])
      const s = a.G(0, 0, 0), K = '#020203'; s.B(0.93, 2.08, 0.012, '#8a6230', 0, 1.04, 0.06); s.B(0.9, 0.012, 1.6, '#3a2a14', 0, 0.125, 1.0); s.C(0.15, 0.24, 1.3, K, 0, 0.65, 0.1); s.S(0.15, K, 0.03, 1.42, 0.18, [0.9, 1.15, 0.9]); s.B(0.3, 0.3, 0.2, K, 0, 1.2, 0.12, [0.4, 0, 0]); for (const m of [-1, 1]) s.C(0.035, 0.025, 1.0, K, m * 0.22, 0.8, 0.14, [0, 0, m * 0.06], 5); o.sil = s.g; s.g.visible = false } },
  { id: 'jars', area: 'yard', kind: 'item', item: 'lockKey', spot: 'lockKey', x: 70.95, z: 33.4, ry: -PI / 2, w: 3.2, h: 1.1, d: 1.6,
    build(a) { a.B(3.2, 0.22, 1.6, 0x4c4a44, 0, 0.11, 0); for (const [x, z, r, h] of [[-1.2, -0.4, 0.3, 0.75], [-0.5, -0.45, 0.24, 0.6], [0.15, -0.4, 0.32, 0.85], [0.95, -0.42, 0.27, 0.66], [-0.9, 0.3, 0.2, 0.45], [-0.25, 0.35, 0.22, 0.5], [0.5, 0.32, 0.18, 0.4], [1.2, 0.3, 0.24, 0.55]]) jar(a, x, 0.22, z, r, h) } },
  { id: 'jar', area: 'yard', kind: 'trap', death: 20, x: 69.5, z: 36.3, ry: -PI / 2, w: 1.0, h: 1.25, d: 1.0, build(a) { jar(a, 0, 0, 0, 0.46, 1.1); a.B(0.5, 0.06, 0.4, 0x4c4a44, 0.1, 1.2, 0, [0, 0.4, 0.05]) } },
  { id: 'shed', area: 'yard', kind: 'trap', death: 19, x: 60.8, z: 35.6, ry: PI / 2, w: 1.8, h: 2.1, d: 1.3,
    build(a) { a.B(1.8, 2.0, 1.3, 0x2c241a, 0, 1.0, 0); a.B(2.0, 0.08, 1.6, 0x3a3c3c, 0, 2.08, 0.1, [0.12, 0, 0]); for (let i = 0; i < 7; i++) a.B(0.02, 2.0, 0.02, 0x1a140e, -0.78 + i * 0.26, 1.0, 0.655); a.B(0.8, 1.8, 0.04, 0x3a2e20, 0.1, 0.92, 0.7, [0, -0.14, 0]); a.B(0.07, 1.8, 0.03, '#000000', -0.33, 0.92, 0.66); a.B(0.04, 0.12, 0.04, 'metal', 0.42, 0.95, 0.76) } },
  { id: 'lastNote', n: 'o_note', area: 'yard', kind: 'note', note: 9, x: 67.75, y: 1.4, z: 38.88, ry: PI, w: 0.4, h: 0.5, d: 0.12, solid: false, build(a) { paper(a, 0, 0, 0, 0.07) } },
  { id: 'tap', area: 'yard', kind: 'empty', spot: 'lockKey', x: 63.0, z: 38.45, ry: PI, w: 1.0, h: 0.9, d: 0.7,
    build(a) { a.B(1.0, 0.3, 0.7, 0x4c4a44, 0, 0.15, 0); a.B(0.84, 0.02, 0.54, '#05080c', 0, 0.3, 0); a.C(0.02, 0.02, 0.9, 0x4a4038, -0.3, 0.45, -0.25, null, 6); a.B(0.16, 0.03, 0.03, 0x4a4038, -0.24, 0.86, -0.25); a.C(0.16, 0.12, 0.26, 0x5a2a22, 0.25, 0.44, 0.05, null, 7) } },
  { id: 'broom', area: 'yard', kind: 'empty', msg: 'broomMsg', x: 68.4, z: 30.2, w: 0.4, h: 1.4, d: 0.3, solid: false,
    build(a) { a.C(0.015, 0.015, 1.3, 0x4a3a26, 0, 0.75, 0, [0.14, 0, 0.1], 5); a.K(0.14, 0.4, 0x5a4a2a, -0.07, 0.2, 0.1, [PI + 0.14, 0, 0.1], 6) } },
  { id: 'gate', area: 'yard', kind: 'gate', key: 'gateKey', keys: ['gateKey', 'lockKey', 'code3'], x: 66, z: 38.9, ry: PI, w: 2.3, h: 2.2, d: 0.24,
    build(a, o) { for (const s of [-1, 1]) a.B(0.22, 2.5, 0.26, 0x2a1d12, s * 1.2, 1.25, 0); a.B(2.9, 0.16, 0.5, 0x2a1d12, 0, 2.5, 0); a.B(3.3, 0.1, 1.0, 0x1c1e20, 0, 2.66, 0); a.B(3.0, 0.1, 0.5, 0x232527, 0, 2.78, 0)
      o.leaves = [-1, 1].map((s) => { const p = a.G(s * 1.09, 0, 0.02); p.B(1.07, 2.3, 0.06, 0x3a2a1a, -s * 0.545, 1.17, 0); for (const y of [0.35, 1.17, 2.0]) p.B(1.07, 0.1, 0.02, 0x241a12, -s * 0.545, y, 0.04); for (let i = 0; i < 4; i++) p.C(0.025, 0.025, 0.02, 0x1c1c1c, -s * (0.2 + i * 0.22), 2.0, 0.055, [PI / 2, 0, 0], 6); p.g.userData.s = s; return p.g })
      o.bar = a.B(1.5, 0.11, 0.07, 0x4a3a26, 0, 1.1, 0.1); o.lock = a.B(0.12, 0.16, 0.05, 0x2a2c2c, 0.5, 1.02, 0.14); o.pad = padlock(a, -0.42, 1.0, 0.17).g; a.B(0.16, 0.04, 0.03, 'metal', -0.42, 1.1, 0.15); o.sw = 0 },
    tick(o) { o.sw += ((o.open ? 1 : 0) - o.sw) * 0.05; for (const p of o.leaves) p.rotation.y = p.userData.s * o.sw * 1.25; o.bar.visible = o.lock.visible = o.pad.visible = !o.open } },
  // ---- new pieces (12-11): the stair chain, the number spots, the ten scraps of the ledger's first page
  { id: 'stairLock', area: 'corr', kind: 'lock', need: ['stairKey', 'code1'], lockMsg: 'chainMsg', x: 6.5, z: 1, ry: -PI / 2, w: 2.0, h: 1.2, d: 0.2, solid: false, block: [6.45, -0.5, 6.55, 2.5], pass: 1,
    build(a, o) { const c = a.G(0, 0, 0); for (const s of [-1, 1]) { c.B(0.06, 1.15, 0.06, 0x2a2c2c, s * 0.98, 0.575, 0); c.B(0.22, 0.04, 0.22, 0x2a2c2c, s * 0.98, 0.02, 0) }
      for (const h of [0.6, 1.02]) for (let i = 0; i < 20; i++) { const x = -0.95 + i * 0.1, k = x / 0.95; c.B(0.085, 0.024, 0.012, 'metal', x, h - 0.13 * (1 - k * k), 0, [i % 2 ? PI / 2 : 0, 0, 0]) }
      padlock(c, 0, 0.84, 0.04); c.B(0.5, 0.14, 0.01, PAPER, 0, 0.36, 0.01, [0, 0, 0.03]); c.B(0.36, 0.02, 0.004, 0x5a1a14, 0, 0.36, 0.017); o.take = c.g } },
  { id: 'calendar', area: 'kitchen', kind: 'empty', spot: 'code1', x: 2.86, y: 1.5, z: 3.0, ry: -PI / 2, w: 0.42, h: 0.56, d: 0.08, solid: false,
    build(a) { a.B(0.36, 0.5, 0.012, PAPER, 0, 0, 0); a.B(0.36, 0.12, 0.014, 0x6a2a24, 0, 0.19, 0.002); for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) a.B(0.03, 0.025, 0.004, (r * 6 + c) % 7 === 3 ? 0x6a2a24 : 0x4a4232, -0.13 + c * 0.052, 0.08 - r * 0.06, 0.008); a.B(0.012, 0.03, 0.02, 'metal', 0, 0.26, 0.01) } },
  { id: 'washboard', area: 'laundry', kind: 'item', item: 'code2', spot: 'code2', x: 11.75, z: -0.95, ry: PI / 2, w: 0.42, h: 0.66, d: 0.16, solid: false,
    build(a) { const b = a.G(0, 0, 0, [-0.22, 0, 0]); b.B(0.36, 0.62, 0.025, 0x6a5a3a, 0, 0.31, 0); for (let i = 0; i < 9; i++) b.B(0.28, 0.018, 0.02, 0x8a7a55, 0, 0.12 + i * 0.045, 0.014); for (const s of [-1, 1]) b.B(0.035, 0.66, 0.04, 0x4a3a26, s * 0.18, 0.33, 0) } },
  { id: 'radio', area: 'granny', kind: 'empty', spot: 'code2', x: 14.8, z: 2.32, w: 0.46, h: 0.32, d: 0.24,
    build(a) { a.B(0.42, 0.26, 0.2, 0x4a2e1c, 0, 0.13, 0); a.B(0.2, 0.18, 0.01, 0x1c1610, -0.08, 0.14, 0.1); for (let i = 0; i < 5; i++) a.B(0.18, 0.008, 0.004, 0x5a4a30, -0.08, 0.07 + i * 0.035, 0.106); a.B(0.1, 0.05, 0.01, 0xa89a6a, 0.12, 0.18, 0.1); a.C(0.018, 0.018, 0.02, 0x8a8468, 0.1, 0.08, 0.11, [PI / 2, 0, 0], 6); a.C(0.018, 0.018, 0.02, 0x8a8468, 0.15, 0.08, 0.11, [PI / 2, 0, 0], 6); a.B(0.006, 0.4, 0.006, 'metal', 0.16, 0.45, -0.05, [0.3, 0, -0.4]) } },
  { id: 'coal', area: 'boiler', kind: 'item', item: 'code3', spot: 'code3', x: 32.3, z: 12.7, ry: PI, w: 0.5, h: 0.55, d: 0.5,
    build(a) { a.C(0.22, 0.18, 0.46, 0x2a2c2c, 0, 0.23, 0, null, 8); a.C(0.225, 0.225, 0.03, 0x3a3c3a, 0, 0.46, 0, null, 8); for (let i = 0; i < 7; i++) a.B(0.08, 0.06, 0.07, '#0a0a0a', R(-0.12, 0.12), 0.47 + R(0, 0.04), R(-0.12, 0.12), [R(0, 1), R(0, 1), 0]); a.B(0.04, 0.5, 0.04, 0x4a3a26, 0.12, 0.6, 0.1, [0.3, 0, -0.3]) } },
  { id: 'treeHole', area: 'yard', kind: 'empty', spot: 'code3', x: 63.9, y: 0.95, z: 33.72, ry: PI, w: 0.3, h: 0.36, d: 0.12, solid: false,
    build(a) { a.B(0.13, 0.2, 0.04, '#020202', 0, 0, 0.01); a.B(0.19, 0.035, 0.05, 0x6a5238, 0, 0.115, 0); a.B(0.19, 0.035, 0.05, 0x6a5238, 0, -0.115, 0); for (const s of [-1, 1]) a.B(0.035, 0.24, 0.05, 0x5a4430, s * 0.08, 0, 0); a.B(0.07, 0.012, 0.03, PAPER, 0.01, -0.09, 0.03, [0, 0, 0.2]) } },
  ...[['r102', -2.0, -4.2], ['corr', -5.0, 1.8], ['entry', -9.3, -0.8], ['kitchen', -2.7, 2.3], ['bath', 3.3, -0.2], ['f2corr', 11.3, 1.85], ['laundry', 15.4, -3.8], ['granny', 18.3, 2.2], ['attic', 35.6, 2.2], ['boiler', 30.25, 12.7]]
    .map(([area, x, z], i) => { const r = AREAS[area].rects[0]; return { id: 's' + i, n: 'o_scrap', area, kind: 'secret', secret: i, x, z, ry: Math.atan2((r[0] + r[2]) / 2 - x, (r[1] + r[3]) / 2 - z), w: 0.34, h: 0.08, d: 0.3, solid: false, build: scrap } }), // turned toward the middle of the room
]
// things you only look at, in world space. build may give back a tick(t); cols = boxes you bump into
const DECOR = [
  { build(a) { // 보일러실: pipes under the low ceiling, briquettes, steam, the one bulb on a long cord
    a.C(0.07, 0.07, 7, 0x4a4038, 33.5, 1.98, 9.2, [0, 0, PI / 2], 6); a.C(0.05, 0.05, 7, 0x5a3424, 33.5, 1.84, 9.5, [0, 0, PI / 2], 6); a.C(0.06, 0.06, 5, 0x4a4038, 35.3, 2.0, 10.5, [PI / 2, 0, 0], 6); a.C(0.05, 0.05, 2.15, 0x4a4038, 30.2, 1.07, 12.3, null, 6); a.C(0.05, 0.05, 2.15, 0x5a3424, 36.8, 1.07, 12.2, null, 6)
    for (const x of [31, 32.8, 34.6, 36.2]) { a.C(0.1, 0.1, 0.06, 0x2a2c2c, x, 1.98, 9.2, [0, 0, PI / 2], 6); a.B(0.03, 0.2, 0.03, 0x2a2c2c, x + 0.3, 2.06, 9.35) }
    for (let i = 0; i < 30; i++) a.C(0.075, 0.075, 0.14, 0x101010, 30.25 + (i % 3) * 0.16, 0.07 + Math.floor(i / 9) * 0.14, 10.9 + (Math.floor(i / 3) % 3) * 0.16 + (i % 2) * 0.01, null, 7)
    for (const [x, z, r] of [[34.6, 9.6, 0.5], [32.2, 10.9, 0.35], [36.1, 12.1, 0.4]]) a.D(r, '#06080a', x, 0.012, z)
    const piv = a.G(33.5, 2.15, 10.5); piv.C(0.006, 0.006, 0.6, 0x151515, 0, -0.3, 0, null, 4); piv.K(0.13, 0.1, 0x2a2c2c, 0, -0.56, 0, null, 7); piv.S(0.05, 0x4a4436, 0, -0.63, 0)
    const puffs = []; for (const [x, y, z] of [[31.7, 1.3, 8.45], [34.6, 1.95, 9.5], [36.6, 0.5, 9.7]]) for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0x9a9a8c, transparent: true, depthWrite: false })); sp.userData = { x, y, z, p: i / 4, dn: y > 1.8 }; a.g.add(sp); puffs.push(sp) }
    return (t) => {
      piv.g.rotation.z = Math.sin(t * 1.3) * 0.4
      for (const sp of puffs) { const u = sp.userData, p = (t * 0.45 + u.p) % 1; sp.position.set(u.x + Math.sin(t + u.p * 9) * 0.08 * p, u.y + (u.dn ? -0.6 : 0.8) * p, u.z + 0.15 * p); sp.scale.setScalar(0.18 + p * 0.7); sp.material.opacity = 0.3 * (1 - p) }
    } }, cols: [[30.1, 10.8, 30.7, 11.5]] },
  { build(a) { // 102호: a school uniform on a nail, a film poster, a row of books, a ramen pot and a cassette player
    const u = a.G(-1.63, 1.5, -1.5, [0, -PI / 2, 0]); u.B(0.4, 0.5, 0.06, 0x20242e, 0, -0.1, 0); for (const s of [-1, 1]) u.B(0.11, 0.48, 0.06, 0x20242e, s * 0.24, -0.12, 0, [0, 0, s * 0.12]); for (let i = 0; i < 4; i++) u.S(0.012, 0xb08a40, 0, 0.05 - i * 0.1, 0.035); u.B(0.12, 0.05, 0.065, 0xcfc9b8, 0, 0.14, 0.002)
    const p = a.G(-5.885, 1.6, -2.0, [0, PI / 2, 0]); p.B(0.5, 0.7, 0.006, 0xb89a60, 0, 0, 0); p.B(0.44, 0.4, 0.004, 0x7a2a24, 0, 0.1, 0.004); p.S(0.09, 0xd8c0a0, 0, 0.14, 0.004, [1, 1.2, 0.1]); p.B(0.36, 0.07, 0.004, 0x1c1c22, 0, -0.2, 0.005)
    for (let i = 0; i < 8; i++) a.B(0.16, 0.2 + (i % 3) * 0.03, 0.03, [0x7a2a24, 0x2c5a4c, 0x3a4a7a, 0x8a6a34][i % 4], -1.72, 0.9 + (i % 3) * 0.015, -2.62 + i * 0.035)
    a.C(0.12, 0.1, 0.1, 0xb8a050, -2.6, 0.05, -4.05, null, 8); a.B(0.06, 0.02, 0.03, 0xb8a050, -2.46, 0.08, -4.05); a.B(0.34, 0.2, 0.1, 0x4a4c52, -2.15, 0.1, -4.2); for (const s of [-1, 1]) a.C(0.06, 0.06, 0.01, 0x18181c, -2.15 + s * 0.09, 0.1, -4.145, [PI / 2, 0, 0], 9)
  } },
  { build(a) { // 1층 · 2층 복도: rubber shoes and slippers by the door, framed family motto, a fire bucket
    for (const [x, z, c, r] of [[-3.2, 0.3, 0xd8d4c8, 0.1], [-3.06, 0.32, 0xd8d4c8, -0.05], [-1.85, 0.28, 0x7a3a30, 0.2], [-1.7, 0.31, 0x7a3a30, 0.1], [0.0, 0.28, 0x3a5a7a, 0], [0.13, 0.3, 0x3a5a7a, 0.15]]) { a.B(0.09, 0.03, 0.24, c, x, 0.015, z, [0, r, 0]); a.B(0.095, 0.05, 0.09, c, x, 0.045, z + 0.05, [0, r, 0]) }
    const f = a.G(-0.9, 1.85, 1.89, [0, PI, 0]); f.B(0.9, 0.32, 0.03, 0x2a1a0e, 0, 0, 0); f.B(0.82, 0.24, 0.01, 0xd0c49c, 0, 0, 0.018); for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.2; f.B(0.12, 0.014, 0.004, 0x18120c, x, 0.05, 0.025); f.B(0.014, 0.16, 0.004, 0x18120c, x + (i % 2) * 0.03, 0, 0.025); f.B(0.09, 0.014, 0.004, 0x18120c, x, -0.05, 0.025, [0, 0, 0.3]) }
    a.C(0.13, 0.1, 0.24, 0xa02c20, 5.5, 0.12, 1.72, null, 8); a.C(0.11, 0.11, 0.01, 0x8a7a5a, 5.5, 0.235, 1.72, null, 8)
  } },
  { build(a) { // 현관: door mat, slippers, a mirror, an umbrella drying, a bare coat rail
    a.B(0.6, 0.02, 0.9, 0x5a4a30, -8.85, 0.01, 1.0); for (const [x, z, r] of [[-8.2, 0.75, 1.5], [-8.2, 0.92, 1.7], [-8.1, 1.4, 1.4], [-8.14, 1.56, 1.3]]) { a.B(0.1, 0.025, 0.25, 0x2c5a6a, x, 0.013, z, [0, r, 0]); a.B(0.105, 0.04, 0.09, 0x8a3a30, x, 0.04, z, [0, r, 0]) }
    const m = a.G(-9.385, 1.55, 0.02, [0, PI / 2, 0]); m.B(0.36, 0.6, 0.03, 0x4a3018, 0, 0, 0); m.B(0.3, 0.54, 0.01, 0x8aa0a8, 0, 0, 0.018); m.B(0.006, 0.4, 0.004, 0x1c2024, 0.05, 0, 0.025, [0, 0, 0.5])
  } },
  { build(a) { // 부엌: ladles on a rail, garlic strings, a kimchi crock, soju bottles, a briquette stove with a kettle
    a.B(1.3, 0.02, 0.02, 0x6a6e66, -1.35, 1.75, 2.13); for (let i = 0; i < 5; i++) { const x = -1.85 + i * 0.25; a.B(0.016, 0.26 + (i % 2) * 0.06, 0.012, 0x9a9e96, x, 1.6, 2.14); a.S(0.05, i % 2 ? 0x9a9e96 : 0x7a5a34, x, 1.44 - (i % 2) * 0.05, 2.15, [1, 0.8, 0.5]) }
    for (const x of [-0.45, -0.28]) for (let i = 0; i < 6; i++) a.S(0.035, 0xd0c4a8, x + (i % 2) * 0.03, 1.8 - i * 0.07, 2.15)
    jar(a, 1.05, 0, 6.15, 0.2, 0.5); for (let i = 0; i < 4; i++) { const x = 1.5 + i * 0.11; a.C(0.033, 0.035, 0.2, 0x2c6a44, x, 0.1, 6.28, null, 7); a.C(0.013, 0.03, 0.08, 0x2c6a44, x, 0.24, 6.28, null, 6) }
    a.C(0.17, 0.17, 0.36, 0x6a6258, -2.65, 0.18, 2.85, null, 9); a.C(0.11, 0.11, 0.01, '#8a2a0c', -2.65, 0.365, 2.85, null, 9); a.C(0.09, 0.13, 0.14, 0xb8a050, -2.65, 0.45, 2.85, null, 8); a.C(0.012, 0.02, 0.12, 0xb8a050, -2.5, 0.48, 2.85, [0, 0, -0.8], 5)
  }, cols: [[-2.84, 2.66, -2.46, 3.04, 0.5]] },
  { build(a) { // 욕실: a red rubber basin, a blue gourd dipper, wooden-soled slippers, soap and toothbrushes under the lamp
    a.C(0.3, 0.22, 0.2, 0xa83426, 0.95, 0.1, -3.15, null, 11); a.C(0.27, 0.27, 0.01, '#0a1216', 0.95, 0.19, -3.15, null, 11); a.S(0.1, 0x3a6aa0, 1.0, 0.2, -3.1, [1, 0.5, 1]); a.B(0.03, 0.02, 0.16, 0x3a6aa0, 1.12, 0.22, -3.0, [0, 0.8, 0])
    for (const x of [1.1, 1.25]) { a.B(0.1, 0.03, 0.25, 0x3a7a5a, x, 0.02, -0.35, [0, x, 0]); a.B(0.11, 0.04, 0.08, 0x3a7a5a, x, 0.05, -0.33, [0, x, 0]) }
    a.C(0.03, 0.025, 0.09, 0xc07080, -0.2, 0.93, -2.02, null, 7); for (const [c, r] of [[0x3a7ac0, 0.2], [0xd0c040, -0.25]]) a.B(0.008, 0.16, 0.008, c, -0.2 + r * 0.05, 1.0, -2.02, [r, 0, r]); a.B(0.08, 0.025, 0.05, 0x8ab070, -0.12, 0.885, -2.38)
  } },
  { build(a) { // 세탁실: soap powder, blue soap bars, an iron on its board, a hose on the wall
    const y = Y2; a.B(0.2, 0.28, 0.1, 0xc8502c, 12.95, y + 0.14, -3.72); a.B(0.16, 0.08, 0.104, 0xe0d8b0, 12.95, y + 0.17, -3.72); for (let i = 0; i < 3; i++) a.B(0.1, 0.05, 0.06, 0x4a8ab0, 13.15 + i * 0.02, y + 0.025 + i * 0.05, -3.74, [0, i * 0.3, 0])
    for (const r of [0.17, 0.14, 0.11]) a.T(r, 0.014, 0x2c6a50, 15.48, y + 1.3, -0.5, [0, PI / 2, 0])
  } },
  { build(a) { // 다락: a dead television, tied boxes, a paper lantern
    const y = 6; a.B(0.62, 0.5, 0.45, 0x5a3c22, 30.5, y + 0.25, 2.05, [0, 0.5, 0]); a.B(0.4, 0.34, 0.02, 0x2c3a3c, 30.53, y + 0.27, 1.83, [0, 0.5 + PI, 0]); for (const s of [-1, 1]) a.B(0.008, 0.5, 0.008, 0x9a9e96, 30.5, y + 0.72, 2.05, [0, 0, s * 0.5])
    for (const [x, z, w, h, r] of [[35.5, -2.05, 0.5, 0.4, 0.1], [35.45, -2.05, 0.42, 0.3, -0.2]]) { const b = y + (w < 0.45 ? 0.4 : 0); a.B(w, h, w * 0.8, 0x8a6c42, x, b + h / 2, z, [0, r, 0]); a.B(w + 0.01, h + 0.01, 0.03, 0xc8b890, x, b + h / 2, z, [0, r, 0]) }
    a.S(0.17, 0xa84030, 34.2, y + 1.4, -1.9, [1, 1.2, 1]); a.C(0.06, 0.06, 0.03, 0x2a1a0e, 34.2, y + 1.6, -1.9, null, 7); a.C(0.004, 0.004, 0.4, 0x151515, 34.2, y + 1.8, -1.9, null, 4)
  } },
  { build(a) { // 보일러실: stacked briquettes with their holes, burnt-out pale ones, tongs, a shovel
    const bri = (x, y, z, c, hot) => { a.C(0.085, 0.085, 0.14, c, x, y, z, null, 10); for (let i = 0; i < 6; i++) a.C(0.012, 0.012, 0.004, hot ? '#ff7a20' : '#060504', x + Math.cos(i * 1.05) * 0.045, y + 0.071, z + Math.sin(i * 1.05) * 0.045, null, 5) }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5 - (j > 2 ? 2 : 0); i++) bri(36.75, 0.07 + j * 0.142, 8.5 + i * 0.18, 0x2c2826); for (const [x, z, y] of [[36.4, 8.45, 0.07], [36.45, 8.65, 0.07], [36.42, 8.55, 0.212]]) bri(x, y, z, 0xb89a7c); bri(35.35, 0.07, 11.35, 0x5a2410, 1)
    a.C(0.012, 0.012, 1.1, 0x7a5a34, 36.82, 0.6, 9.55, [0, 0, -0.1], 5); a.B(0.03, 0.26, 0.2, 0x5a5e60, 36.76, 0.14, 9.55, [0, 0, -0.1])
  } },
  { build(a) { // 할머니 방: a low cabinet under the portrait with the red lamp on it, incense, a wall clock stopped at midnight, yellow charms, a brass chamber pot, a calendar, silk cushions
    const y = Y2; a.B(0.34, 0.4, 0.96, 0x241610, 13.79, y + 0.22, 4.62); a.B(0.38, 0.03, 1.02, 0x3a241a, 13.79, y + 0.435, 4.62); { const f = a.G(13.97, y, 4.62, [0, PI / 2, 0]); shell(f, 0.42, 0.07, 0.38, 0); for (const s of [-1, 1]) f.C(0.018, 0.018, 0.015, 0xb08a40, s * 0.03, 0.22, 0.004, [PI / 2, 0, 0], 6) }
    a.C(0.05, 0.035, 0.06, 0xb08a40, 13.8, y + 0.48, 4.98, null, 7); for (const q of [-0.015, 0.012]) { a.C(0.003, 0.003, 0.16, 0x6a3a20, 13.8 + q, y + 0.58, 4.98 + q, [q * 4, 0, q * 6], 4); a.S(0.006, '#ff7a30', 13.8 + q * 1.5, y + 0.66, 4.98 + q * 1.6) }
    const c = a.G(16.9, y + 1.75, 6.385, [0, PI, 0]); c.B(0.34, 0.78, 0.1, 0x3a2012, 0, 0, 0); c.K(0.26, 0.14, 0x3a2012, 0, 0.45, 0, [0, PI / 4, 0], 4); c.C(0.135, 0.135, 0.02, 0xcabf9c, 0, 0.17, 0.052, [PI / 2, 0, 0], 12); c.B(0.012, 0.1, 0.006, 0x14100c, 0, 0.215, 0.066); c.B(0.016, 0.07, 0.006, 0x14100c, 0.004, 0.2, 0.067); c.B(0.2, 0.3, 0.01, 0x0c0a08, 0, -0.18, 0.052); c.B(0.01, 0.2, 0.006, 0xb08a40, 0.02, -0.14, 0.06, [0, 0, 0.12]); c.C(0.04, 0.04, 0.01, 0xb08a40, 0.034, -0.25, 0.062, [PI / 2, 0, 0], 8)
    for (const [x, z, r, ry] of [[15.35, 6.385, 0.05, PI], [13.615, 2.62, -0.06, PI / 2]]) { const t = a.G(x, y + 1.95, z, [0, ry, 0]); t.B(0.13, 0.34, 0.004, 0xe0b848, 0, 0, 0, [0, 0, r]); for (let i = 0; i < 5; i++) t.B(0.07 - (i % 2) * 0.03, 0.014, 0.003, 0xc02818, 0, 0.12 - i * 0.055, 0.004, [0, 0, r + (i % 2 ? 0.5 : -0.2)]); t.B(0.012, 0.28, 0.003, 0xc02818, 0.01, -0.01, 0.004, [0, 0, r]) }
    a.C(0.11, 0.13, 0.16, 0xb08a40, 15.0, y + 0.09, 2.95, null, 9); a.C(0.12, 0.1, 0.04, 0xc89c4c, 15.0, y + 0.19, 2.95, null, 9); a.S(0.022, 0xc89c4c, 15.0, y + 0.23, 2.95)
    const k = a.G(17.75, y + 1.5, 6.39, [0, PI, 0]); k.B(0.4, 0.56, 0.008, 0xcfc4a4, 0, 0, 0); k.B(0.38, 0.22, 0.004, 0x3a6a72, 0, 0.15, 0.006); k.K(0.11, 0.14, 0x2c4434, -0.05, 0.12, 0.004, null, 3); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) k.B(0.028, 0.022, 0.003, i ? 0x2a2420 : 0xb02820, -0.156 + i * 0.052, -0.02 - r * 0.062, 0.006)
    for (const [x, z, c2, r] of [[16.5, 5.25, 0x9a2436, 0.2], [15.7, 5.2, 0x2c6a4c, -0.3]]) { a.B(0.5, 0.07, 0.5, c2, x, y + 0.04, z, [0, r, 0]); a.B(0.3, 0.012, 0.3, 0xd0a848, x, y + 0.08, z, [0, r + PI / 4, 0]) }
  }, cols: [[13.6, 4.12, 13.98, 5.12, 0.45]] },
  { build(a) { // 뒷마당: the back of the house, wall copings, a bare tree, a low platform, stepping stones, puddles, the moon behind the rain
    a.B(12.6, 4.2, 0.3, 0x2c2826, 66, 4.5, 29.86); a.B(13.2, 0.14, 1.3, 0x1c1e20, 66, 3.1, 30.5, [0.2, 0, 0])
    for (const x of [62.9, 69.7]) { a.B(1.1, 1.0, 0.05, 0x241a12, x, 1.6, 30.12); a.B(0.94, 0.84, 0.06, '#04060a', x, 1.6, 30.125); for (let i = 0; i < 4; i++) a.B(0.025, 0.9, 0.025, 0x1c1c1c, x - 0.36 + i * 0.24, 1.6, 30.17) }
    a.B(0.3, 0.1, 9.2, 0x1c1e20, 60.02, 2.45, 34.5); a.B(0.3, 0.1, 9.2, 0x1c1e20, 71.98, 2.45, 34.5); a.B(4.6, 0.1, 0.3, 0x1c1e20, 62.4, 2.45, 38.98); a.B(4.6, 0.1, 0.3, 0x1c1e20, 69.6, 2.45, 38.98)
    a.C(0.11, 0.2, 2.5, 0x1a1410, 63.9, 1.25, 34.0, [0.04, 0, 0.07], 6); for (const [dx, dy, dz, l, rx, rz] of [[0.5, 2.7, 0.1, 1.5, 0.2, -0.9], [-0.5, 2.8, -0.2, 1.6, -0.3, 0.8], [0.1, 3.0, 0.5, 1.4, 0.9, -0.1], [-0.1, 2.6, -0.6, 1.3, -1.0, 0.2], [0.9, 3.3, 0.3, 0.9, 0.4, -0.4], [-1.0, 3.4, -0.3, 0.9, -0.2, 0.3]]) a.C(0.02, 0.05, l, 0x1a1410, 63.9 + dx, dy, 34.0 + dz, [rx, 0, rz], 5)
    a.B(1.8, 0.07, 1.2, 0x3a2c1e, 68.2, 0.42, 32.3); for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.B(0.08, 0.4, 0.08, 0x2a1d12, 68.2 + sx * 0.8, 0.2, 32.3 + sz * 0.5); a.C(0.2, 0.15, 0.12, 0x5a5a4a, 68.5, 0.52, 32.2, null, 8)
    for (let i = 0; i < 10; i++) a.B(0.5 + (i % 3) * 0.06, 0.03, 0.42, 0x4c4a44, 66 + ((i * 7) % 3 - 1) * 0.07, 0.015, 31.0 + i * 0.8, [0, (i % 4 - 1.5) * 0.08, 0])
    for (const [x, z, r, sx] of [[64.8, 33.2, 0.6, 1.5], [67.0, 36.4, 0.45, 1.2], [62.6, 32.6, 0.4, 1], [69.2, 34.9, 0.5, 1.6], [64.2, 37.3, 0.55, 1.3]]) a.D(r, '#101822', x, 0.012, z).scale.x = sx
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xb8c8de, fog: false, transparent: true, depthWrite: false })); moon.position.set(76, 13, 50); moon.scale.setScalar(3.4); a.g.add(moon)
  }, cols: [[63.7, 33.8, 64.1, 34.2], [67.3, 31.7, 69.1, 32.9]] },
]

// One mesh per room and material instead of a thousand little boxes: the number of draws is what a phone chokes on.
function mergeStill(g, areaAt) {
  const bags = new Map(), gone = [], c = new THREE.Vector3(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), fixed = new Set(['blood', 'flesh', 'ice', 'void'].map((n) => matOf(n))); g.updateMatrixWorld(true)
  const walk = (o) => {
    if (!o.visible || o.userData.live) return
    if (o.isMesh) {
      const m = o.material, prop = m.isMeshLambertMaterial && m.map === grimeMap, flat = m.isMeshBasicMaterial && !m.map && !m.userData.full
      if (!m.transparent && !fixed.has(m) && m.side === THREE.FrontSide && (prop || flat || m.isMeshLambertMaterial)) {
        o.geometry.computeBoundingSphere(); c.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld)
        const key = (o.userData.area || areaAt(c.x, c.z) || 'yard') + (prop ? ' prop' : flat ? ' flat' : ' ' + m.uuid); if (!bags.has(key)) bags.set(key, { m, prop, flat, list: [] }); bags.get(key).list.push(o); gone.push(o)
      }
    }
    for (const k of o.children) walk(k)
  }
  walk(g)
  const still = { prop: new THREE.MeshLambertMaterial({ map: grimeMap, flatShading: true, vertexColors: true }), flat: new THREE.MeshBasicMaterial({ vertexColors: true }) }
  for (const b of bags.values()) {
    const P = [], N = [], T2 = [], C = [], K = [], I = []
    for (const o of b.list) {
      const a = o.geometry.attributes, at = P.length / 3, col = o.material.color, ix = o.geometry.index; nm.getNormalMatrix(o.matrixWorld)
      for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); T2.push(a.uv.getX(i), a.uv.getY(i)); C.push(col.r, col.g, col.b); if (a.bake) K.push(a.bake.getX(i), a.bake.getY(i), a.bake.getZ(i), a.bake.getW(i)) }
      if (ix) for (let i = 0; i < ix.count; i++) I.push(at + ix.getX(i)); else for (let i = 0; i < a.position.count; i++) I.push(at + i)
    }
    const geo = new THREE.BufferGeometry(), put = (n, arr, s) => geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(arr), s)); put('position', P, 3); put('normal', N, 3); put('uv', T2, 2); if (b.prop || b.flat) put('color', C, 3); if (K.length) put('bake', K, 4); geo.setIndex(I)
    const m = new THREE.Mesh(geo, b.prop ? still.prop : b.flat ? still.flat : b.m); m.matrixAutoUpdate = false; g.add(m)
  }
  for (const o of gone) { o.parent.remove(o); o.geometry.dispose() }
}

export function buildHouse() {
  const g = new THREE.Group(), cols = [], things = [], hits = [], ticks = [], mats = {}
  const lam = (map) => { map.magFilter = THREE.NearestFilter; return new THREE.MeshLambertMaterial({ map }) }
  const areaMat = (i) => mats[i] || (mats[i] = { w: lam(surfaceTex(...ROOMS[i].wall)), f: lam(surfaceTex(...ROOMS[i].floor)) })
  const ceil = lam(surfaceTex('dirt', '#2c281f', '#141109')), HIT = new THREE.MeshBasicMaterial()
  const flat = (mat, [x0, z0, x1, z1], y, up, area) => { const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 0.35), Math.ceil((z1 - z0) / 0.35)), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2, uv.getY(i) * (z1 - z0) / 2); const m = new THREE.Mesh(geo, mat); m.rotation.x = up ? -PI / 2 : PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.userData.area = area; g.add(m) }
  for (const id in AREAS) {
    const A = AREAS[id], mat = areaMat(A.tex), yb = A.y || 0, top = A.top ?? yb + (A.hh || HH)
    for (const rect of A.rects) {
      const [x0, z0, x1, z1] = rect; if (!A.nofloor) flat(mat.f, rect, yb, true, id); if (!A.open) flat(ceil, rect, top, false, id)
      for (const [axis, line, a, b, inn] of [['z', z0, x0, x1, 1], ['z', z1, x0, x1, -1], ['x', x0, z0, z1, 1], ['x', x1, z0, z1, -1]]) {
        const gaps = WAYS.filter((w) => w.axis === axis && Math.abs(w.line - line) < 0.01 && w.at > a && w.at < b).sort((p, q) => p.at - q.at), c = line + inn * T / 2, alongX = axis === 'z'
        const piece = (p, q, y0, y1, solid) => {
          if (q - p < 0.01 || y1 - y0 < 0.01) return; const n = Math.ceil((q - p) / 0.35), geo = new THREE.BoxGeometry(alongX ? q - p : T, y1 - y0, alongX ? T : q - p, alongX ? n : 1, Math.ceil((y1 - y0) / 0.35), alongX ? 1 : n), uv = geo.attributes.uv
          for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (q - p) / 2 + p / 2, (uv.getY(i) * (y1 - y0) + y0 - yb) / (A.hh || HH))
          const m = new THREE.Mesh(geo, mat.w); m.position.set(alongX ? (p + q) / 2 : c, (y0 + y1) / 2, alongX ? c : (p + q) / 2); m.userData.area = id; g.add(m)
          if (solid) cols.push({ b: alongX ? [p, c - T / 2, q, c + T / 2] : [c - T / 2, p, c + T / 2, q] })
        }
        let from = a; for (const w of gaps) { const lo = w.at - w.w / 2, hi = w.at + w.w / 2, wy = w.y || 0; piece(from, lo, yb, top, 1); piece(lo, hi, yb, wy); piece(lo, hi, wy + DH, top); from = hi } piece(from, b, yb, top, 1)
      }
    }
    if (A.beams) { const k = kit(), [x0, z0, x1, z1] = A.rects[0]; for (let x = x0 + 0.5; x < x1; x += 1.25) { k.B(0.12, 0.16, z1 - z0, 0x2a1d12, x, top - 0.08, (z0 + z1) / 2); for (const s of [-1, 1]) k.B(0.1, 0.1, 1.5, 0x2a1d12, x, top - 0.5, (z0 + z1) / 2 + s * ((z1 - z0) / 2 - 0.5), [s * 0.72, 0, 0]) } g.add(k.g) }
  }
  const hitBox = (o, w, h, d, parent, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT); m.visible = false; m.position.y = y; m.userData.o = o; parent.add(m); hits.push(m); return m }
  const cross = (k, y, z) => { const c = k.G(0, y, z); c.B(0.05, 0.46, 0.012, 'blood', 0, 0, 0, [0, 0, 0.8]); c.B(0.05, 0.46, 0.012, 'blood', 0, 0, 0.002, [0, 0, -0.75]); c.g.visible = false; return c.g }
  for (const w of WAYS) if (w.id) { // doors: all sit in walls that run along x
    const piv = new THREE.Group(), k = kit(piv); piv.position.set(w.at - w.w / 2, w.y || 0, w.line); g.add(piv)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w.w - 0.03, DH - 0.03, 0.05), lam(doorTex(ROOMS[w.tex].door, w.label))); slab.position.set(w.w / 2, DH / 2, 0); piv.add(slab)
    for (const s of [-1, 1]) { k.B(0.05, 0.14, 0.03, 'metal', w.w - 0.12, 1.0, s * 0.04); k.B(0.1, 0.025, 0.03, 'metal', w.w - 0.16, 1.03, s * 0.065) }
    const col = { b: [w.at - w.w / 2, w.line - 0.1, w.at + w.w / 2, w.line + 0.1] }; cols.push(col)
    const o = { id: w.id, kind: 'door', n: w.n, key: w.key, x: w.at, z: w.line, piv, col, swing: w.swing, open: 0, shake: 0 }; hitBox(o, w.w, DH, 0.3, g, DH / 2).position.set(w.at, (w.y || 0) + DH / 2, w.line); things.push(o)
  }
  for (const d of THINGS) {
    const o = { ...d, n: d.n || 'o_' + d.id }, k = kit(); d.build(k, o); k.g.position.set(d.x, (d.y || 0) + (AREAS[d.area].y || 0), d.z); k.g.rotation.y = d.ry || 0; g.add(k.g); o.g = k.g
    const turned = Math.abs(Math.sin(d.ry || 0)) > 0.5, wx = turned ? d.d : d.w, wz = turned ? d.w : d.d
    if (d.block) cols.push(o.col = { b: d.block, h: 0.5, pass: true }); // the stairs before the fuse, the chain before its key and number: she walks through else if (d.solid !== false) cols.push({ b: [d.x - wx / 2, d.z - wz / 2, d.x + wx / 2, d.z + wz / 2], h: d.h })
    const cy = d.hy ?? (d.y ? 0 : d.h / 2); hitBox(o, d.w + 0.08, d.h, d.d + 0.08, k.g, cy)
    if (d.death) { // the clue that tells a trap from a safe thing, and the mark left on it once it has killed you
      const s = d.sign || {}, dk = k.G(s.x || 0, 0, s.z ?? d.d / 2 + 0.01, [0, s.ry || 0, 0]), pk = dk.G(-0.6 * (s.sx || 1), 0, 0); pk.g.scale.set(s.sx || 1, s.sy || 1, 1)
      const tk = addSign(DEATHS[d.death - 1].sign, dk, pk, d.x * 3 + d.z); if (tk) ticks.push(tk); o.signG = dk.g
      if (d.solid !== false && !d.block) o.mark = cross(k, cy, d.d / 2 + 0.03)
    }
    if (d.tick) ticks.push(() => d.tick(o))
    things.push(o)
  }
  for (const d of DECOR) { const k = kit(), tk = d.build(k); if (tk) { ticks.push(tk); k.g.userData.live = true } g.add(k.g); for (const b of d.cols || []) cols.push(b.length > 4 ? { b: b.slice(0, 4), h: b[4] } : { b }) }
  const where = []; for (const id in AREAS) for (const r of AREAS[id].rects) where.push([r, id])
  const areaAt = (x, z) => { for (const [r, id] of where) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return id; return null }
  const light = makeLight(g, AREAS, cols, areaAt); light.bake()
  // what a thing keeps a handle on (drawer, key, sign, door leaf ...) moves or hides later and stays by itself; all the rest is glued together room by room
  for (const o of things) for (const n in o) if (n !== 'g') for (const v of Array.isArray(o[n]) ? o[n] : [o[n]]) if (v && v.isObject3D) v.userData.live = true
  mergeStill(g, areaAt)
  return {
    group: g, cols, things, hits, light, areaAt, ways: WAYS, byId: Object.fromEntries(things.map((o) => [o.id, o])),
    tick(t) { for (const f of ticks) f(t) },
    floorY(x, z) { const a = areaAt(x, z); return a === 'stair' ? Math.max(0, Math.min(1, (x - 7) / 3.9)) * Y2 : a ? AREAS[a].y || 0 : 0 },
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
