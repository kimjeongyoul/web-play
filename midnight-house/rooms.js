// 자정 하숙집: the ten rooms, their three doors, and the signs a dangerous door gives off.
// Rule of the house: a door that is dangerous always shows or sounds one sign. The safe door shows nothing and is silent.
import { THREE, kit, M, R, surfaceTex, doorTex, wallPiece, softTex, waveTex, frostTex, handTex } from './models.js'
const PI = Math.PI
export const DOOR_X = [-1.75, 0, 1.75]
// wall: [pattern, base, line]  floor: [pattern, base, line]  deaths: the two death ids behind the wrong doors
export const ROOMS = [
  { key: 'r1', wall: ['stripe', '#6e6652', '#4f4839'], floor: ['plank', '#4b3625', '#2a1c12'], door: '#5d3f29', deaths: [1, 2], bulb: 1,
    props(a) { a.B(0.5, 1.1, 1.5, 'wood', -3.2, 0.55, 1.6); for (let i = 0; i < 3; i++) a.B(0.02, 0.02, 1.4, 'dark', -2.94, 0.3 + i * 0.3, 1.6); a.C(0.16, 0.13, 0.6, 0x3b4a44, 3.1, 0.3, 1.0); a.C(0.015, 0.015, 0.9, 0x1c1c22, 3.08, 0.7, 1.0, [0.15, 0, 0.1]); a.B(0.03, 0.5, 0.7, 0x8a7a55, 3.47, 1.7, 2.2) } },
  { key: 'r2', wall: ['stripe', '#5f6a5c', '#465044'], floor: ['plank', '#514030', '#2c2016'], door: '#4a4f3a', deaths: [3, 4], bulb: 1,
    props(a) { a.B(1.0, 0.25, 1.8, 0x8c6f7c, -2.95, 0.13, 1.8); a.B(0.9, 0.16, 0.5, 0xd8d0c0, -2.95, 0.33, 1.2); a.B(0.5, 0.5, 0.5, 'wood', 3.1, 0.25, 1.2); a.C(0.1, 0.14, 0.3, 0x9a8a5a, 3.1, 0.65, 1.2); a.B(0.03, 0.7, 0.5, 0x2a2622, 3.47, 1.8, 2.4) } },
  { key: 'r3', wall: ['tile', '#7a7a6a', '#55554a'], floor: ['tile', '#5a5548', '#3a362e'], door: '#6b5a3a', deaths: [5, 6], bulb: 1,
    props(a) { a.B(0.8, 1.8, 0.8, 0xb9bdb6, -3.05, 0.9, 1.1); a.B(0.03, 0.5, 0.05, 0x77797a, -2.63, 1.2, 1.4); a.B(0.7, 0.75, 1.6, 'wood', 3.1, 0.38, 1.8); a.C(0.2, 0.22, 0.28, 0x22242a, 3.05, 0.9, 1.5); a.C(0.16, 0.16, 0.04, 0xaab0b6, 3.05, 1.06, 1.5); a.C(0.14, 0.14, 0.2, 0x8a3a2a, 3.1, 0.86, 2.2) } },
  { key: 'r4', wall: ['tile', '#6d8a8a', '#4a6464'], floor: ['tile', '#73807c', '#4c5855'], door: '#7a7f78', deaths: [7, 8], bulb: 1,
    props(a) { a.B(0.9, 0.6, 2.0, 0xd5d9d6, -3.0, 0.3, 1.9); a.B(0.7, 0.05, 1.8, 0x1a2224, -3.0, 0.6, 1.9); a.B(0.5, 0.15, 0.6, 0xd5d9d6, 3.15, 0.9, 1.3); a.C(0.04, 0.04, 0.8, 0x9aa0a4, 3.25, 0.45, 1.3); a.B(0.03, 0.7, 0.5, 0x2c3a3c, 3.47, 1.6, 1.3) } },
  { key: 'r5', wall: ['plank', '#5a4a3a', '#33281e'], floor: ['plank', '#3f2f22', '#221810'], door: '#4a3324', deaths: [9, 10], bulb: 1,
    props(a) { for (let i = 0; i < 6; i++) a.B(1.1, 0.25, 0.5, 'wood', 2.95, 0.125 + i * 0.25, 0.4 + i * 0.5).scale.y = 1 + i * 2 * 0 ; for (let i = 0; i < 6; i++) a.B(0.05, 0.9, 0.05, 'dark', 2.42, 0.6 + i * 0.25, 0.4 + i * 0.5); a.B(0.06, 0.06, 3.3, 'dark', 2.42, 1.7, 1.7, [0.46, 0, 0]); a.B(0.03, 0.9, 0.6, 0x3a3020, -3.47, 1.7, 2.0) } },
  { key: 'r6', wall: ['tile', '#84847a', '#5c5c54'], floor: ['tile', '#4f5354', '#33373a'], door: '#58606a', deaths: [11, 12], bulb: 1,
    props(a) { a.B(0.8, 1.0, 0.8, 0xc9cdc8, -3.05, 0.5, 1.2); a.T(0.22, 0.04, 0x8a9096, -2.64, 0.55, 1.2, [0, PI / 2, 0]); a.C(0.006, 0.006, 7, 0x888888, 0, 2.5, 2.6, [0, 0, PI / 2]); for (const [x, c] of [[-2.4, 0xd8d2c2], [-1.2, 0x8a6a7a], [1.5, 0xc9c9c9], [2.5, 0x6a7a8a]]) a.B(0.6, 0.7, 0.02, c, x, 2.14, 2.6); a.C(0.3, 0.25, 0.4, 0x7a4a3a, 3.05, 0.2, 1.4) } },
  { key: 'r7', wall: ['stripe', '#6a4a52', '#4a3238'], floor: ['plank', '#46301f', '#24170e'], door: '#5a2f2a', deaths: [13, 14], bulb: 1,
    props(a) { a.B(0.7, 0.5, 1.0, 'wood', -3.1, 0.25, 1.4); a.B(0.55, 0.5, 0.7, 0x24262a, -3.1, 0.75, 1.4); a.B(0.02, 0.36, 0.5, 0x3a4648, -2.82, 0.76, 1.4); a.B(0.04, 0.9, 0.7, 0x2a2018, 3.46, 1.8, 1.6); a.B(0.02, 0.7, 0.5, 0x8a8478, 3.43, 1.8, 1.6); a.S(0.13, 0x3a3a3a, 3.41, 1.9, 1.6, [0.2, 1.2, 1]); a.S(0.3, 0x9a5fd0, 3.0, 0.3, 0.9); a.C(0.012, 0.012, 0.9, 0xc9d0d8, 3.0, 0.55, 0.9, [0.6, 0, 0.5]) } },
  { key: 'r8', wall: ['plank', '#4c4034', '#2a221a'], floor: ['plank', '#3a2e24', '#1e1610'], door: '#3e3028', deaths: [15, 16], bulb: 1,
    props(a) { a.B(0.18, 0.18, 5, 'dark', -2.4, 2.6, 2, [0, 0, 0.5]); a.B(0.18, 0.18, 5, 'dark', 2.4, 2.6, 2, [0, 0, -0.5]); a.B(0.8, 0.6, 0.8, 0x6a5a3a, -3.0, 0.3, 1.2); a.B(0.6, 0.45, 0.6, 0x5a4a30, -2.9, 0.83, 1.3, [0, 0.4, 0]); a.S(0.16, 0xe8d8c4, 3.05, 0.62, 1.2); a.K(0.22, 0.5, 0x8a3a4a, 3.05, 0.25, 1.2); a.S(0.025, '#000000', 3.0, 0.65, 1.35); a.S(0.025, '#000000', 3.1, 0.65, 1.33) } },
  { key: 'r9', wall: ['brick', '#4a4440', '#2c2826'], floor: ['dirt', '#3a3836', '#2a2826'], door: '#4a3a34', deaths: [17, 18], bulb: 1,
    props(a) { a.C(0.55, 0.55, 1.8, 0x6a4a3a, -2.9, 0.9, 1.3); a.C(0.08, 0.08, 2.6, 0x55504a, -2.9, 2.2, 1.3); a.C(0.07, 0.07, 3, 0x55504a, -2.0, 2.9, 1.3, [0, 0, PI / 2]); a.S(0.06, '#ff3a1a', -2.4, 1.3, 1.6); a.C(0.07, 0.07, 6, 0x55504a, 3.3, 0.5, 3, [PI / 2, 0, 0]); a.B(0.5, 0.5, 0.5, 0x1a1816, 3.0, 0.25, 1.1) } },
  { key: 'r10', wall: ['brick', '#5a4e44', '#33302c'], floor: ['dirt', '#3c342a', '#2a241c'], door: '#3a4a52', deaths: [19, 20], bulb: 0, open: 1,
    props(a) { for (const [x, z, s] of [[-2.9, 1.2, 1], [-2.7, 2.1, 0.75], [3.0, 1.4, 0.9]]) { a.S(0.45 * s, 0x5a3424, x, 0.45 * s, z, [1, 1.15, 1]); a.C(0.3 * s, 0.3 * s, 0.06, 0x4a2a1c, x, 0.98 * s, z) } a.B(7, 0.14, 0.3, 0x2a2a2e, 0, 3.2, 0.05); for (let i = 0; i < 12; i++) a.B(0.5, 0.08, 0.4, 0x24262a, -3.2 + i * 0.58, 3.3, 0.1, [0.3, 0, 0]); a.S(0.5, '#cfd6e6', -5, 9, -14) } },
]
const texCache = new Map()
const T = (key, make) => { let t = texCache.get(key); if (!t) { t = make(); texCache.set(key, t) } return t }

// One sign on one door. d = kit of the fixed door group, p = kit of the swinging slab. Returns a tick(t) or null.
export function addSign(kind, d, p, ph) {
  if (kind === 'blood') {
    const pool = d.pool(0, 0.2, 0.36); pool.scale.z = 0.62; d.drops(0, 0.45, 5, 0.5)
    return (t) => { const s = 0.7 + 0.3 * Math.min(1, t / 25) + Math.sin(t * 0.8 + ph) * 0.015; pool.scale.set(s, 1, s * 0.62) }
  }
  if (kind === 'smell') {
    const sp = [0, 1, 2, 3, 4].map((i) => d.sprite(waveTex, 0x9fc23a, -0.4 + i * 0.2, 0.2, 0.2, 0.42, 0.5)), fl = [0, 1, 2].map(() => d.S(0.022, '#000000', 0, 1, 0.3))
    return (t) => {
      sp.forEach((s, i) => { const k = (t * 0.22 + i * 0.37 + ph) % 1; s.position.y = 0.12 + k * 1.25; s.position.x = -0.4 + i * 0.2 + Math.sin(t * 1.3 + i) * 0.06; s.material.opacity = 0.5 * Math.sin(k * PI) })
      fl.forEach((f, i) => f.position.set(Math.sin(t * (2.1 + i * 0.7) + i * 2) * 0.45, 0.8 + Math.sin(t * 3.3 + i) * 0.3 + i * 0.2, 0.25 + Math.cos(t * (1.7 + i)) * 0.14))
    }
  }
  if (kind === 'frost') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.28), new THREE.MeshLambertMaterial({ map: frostTex, transparent: true, opacity: 0.9, emissive: 0x1c2a30, depthWrite: false })); p.add(m, 0.6, 1.15, 0.04)
    const mist = d.sprite(softTex, 0xcfeaff, 0, 0.18, 0.3, 1.5, 0.12); mist.scale.y = 0.5
    return (t) => { mist.material.opacity = 0.1 + Math.sin(t * 0.9 + ph) * 0.05; mist.position.x = Math.sin(t * 0.4 + ph) * 0.2 }
  }
  if (kind === 'water') {
    const pool = d.pool(0, 0.22, 0.38, 0x2c5066); pool.scale.z = 0.6; const ring = d.T(0.1, 0.006, 0x6f9ab0, 0.1, 0.03, 0.3, [PI / 2, 0, 0])
    return (t) => { const k = (t * 0.5 + ph) % 1; ring.scale.setScalar(0.3 + k * 2.4); ring.visible = k < 0.8 }
  }
  if (kind === 'hair') {
    const st = []; for (let i = 0; i < 9; i++) { const len = R(0.25, 0.7), g = d.G(-0.5 + i * 0.125, 0.014 + i * 0.0006, 0.03, [0, R(-0.5, 0.5), 0]); g.B(0.022, 0.006, len, 0x070709, 0, 0, len / 2); g.B(0.014, 0.006, len * 0.5, 0x070709, 0.02, 0, len * 1.2, [0, 0.5, 0]); st.push(g.g) }
    return (t) => st.forEach((s, i) => { s.rotation.y += Math.sin(t * 1.1 + i * 1.7 + ph) * 0.0016; s.scale.z = 0.85 + 0.15 * Math.sin(t * 0.5 + i) })
  }
  if (kind === 'shadow') {
    d.B(1.12, 0.035, 0.01, '#7a6636', 0, 0.028, 0.045); const glow = d.sprite(softTex, 0xa08040, 0, 0.03, 0.2, 1.3, 0.16); glow.scale.y = 0.3
    const f = [d.B(0.2, 0.04, 0.012, '#000000', 0, 0.028, 0.05), d.B(0.2, 0.04, 0.012, '#000000', 0, 0.028, 0.05)], per = 5 + ph % 3
    return (t) => { const k = ((t + ph * 2) % per) / 1.8, dir = Math.floor((t + ph * 2) / per) % 2 ? -1 : 1; f.forEach((b, i) => { b.visible = k < 1; b.position.x = dir * (-0.46 + k * 0.92) + i * 0.26 * dir - 0.13 * dir; if (Math.abs(b.position.x) > 0.46) b.visible = false }) }
  }
  if (kind === 'scratch') { for (let i = 0; i < 4; i++) p.B(0.022, 0.62 - i * 0.05, 0.004, 0xc7a377, 0.42 + i * 0.09, 1.42 - i * 0.03, 0.038, [0, 0, 0.32]); return null }
  if (kind === 'eye') {
    const e = p.G(1.05, 0.92, 0.042), w = e.S(0.034, '#f4eeb8', 0, 0, 0, [1, 1, 0.3]), pu = e.S(0.016, '#000000', 0, 0, 0.012, [1, 1, 0.3])
    return (t) => { const on = Math.sin(t * 0.9 + ph) > -0.35 && (t * 0.37 + ph) % 1 > 0.08; w.visible = pu.visible = on; pu.position.x = Math.sin(t * 1.9 + ph) * 0.012 }
  }
  if (kind === 'heat') {
    const s = d.B(1.12, 0.04, 0.01, '#ff5a1a', 0, 0.03, 0.045), glow = d.sprite(softTex, 0xff5a1a, 0, 0.05, 0.25, 1.7, 0.4); glow.scale.y = 0.45
    return (t) => { const k = 0.7 + Math.sin(t * 9 + ph) * 0.12 + Math.sin(t * 23) * 0.1; glow.material.opacity = 0.34 * k; s.scale.y = k }
  }
  return null
}

// layout: three entries { death: id | 0, sign: string | null, mark: bool }. Returns the group, the doors, and a tick.
export function buildRoom(idx, layout) {
  const def = ROOMS[idx], a = kit(), g = a.g, ticks = []
  const wallMat = new THREE.MeshLambertMaterial({ map: T('w' + idx, () => surfaceTex(def.wall[0], def.wall[1], def.wall[2])) })
  const floorMat = new THREE.MeshLambertMaterial({ map: T('f' + idx, () => surfaceTex(def.floor[0], def.floor[1], def.floor[2], 3.5, 6)) })
  for (const [x0, x1, y0, y1] of [[-3.5, -2.35, 0, 2.3], [-1.15, -0.6, 0, 2.3], [0.6, 1.15, 0, 2.3], [2.35, 3.5, 0, 2.3], [-3.5, 3.5, 2.3, 3.2]]) g.add(wallPiece(wallMat, x0, x1, y0, y1, 0))
  g.add(wallPiece(wallMat, 0, 12, 0, 3.2, -3.5, PI / 2), wallPiece(wallMat, 0, 12, 0, 3.2, 3.5, -PI / 2))
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 12), floorMat); floor.rotation.x = -PI / 2; floor.position.z = 6; g.add(floor)
  if (!def.open) { const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 12), M.dark); ceil.rotation.x = PI / 2; ceil.position.set(0, 3.2, 6); g.add(ceil) }
  a.B(7, 0.14, 0.04, 'dark', 0, 0.07, 0.02).visible = false
  def.props(a)
  let bulb = null
  if (def.bulb) { a.C(0.008, 0.008, 0.5, 0x111111, 0, 2.95, 2.4); bulb = a.S(0.07, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0, 2.68, 2.4) }
  const doors = layout.map((slot, i) => {
    const d = a.G(DOOR_X[i], 0, 0), label = String(101 + idx * 3 + i)
    d.B(0.1, 2.4, 0.16, 'dark', -0.65, 1.2, 0.02); d.B(0.1, 2.4, 0.16, 'dark', 0.65, 1.2, 0.02); d.B(1.4, 0.1, 0.16, 'dark', 0, 2.35, 0.02)
    d.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 2.4), M.void), 0, 1.15, -1.21)
    d.B(1.18, 0.02, 0.02, '#000000', 0, 0.011, 0.03)
    const p = d.G(-0.6, 0, 0), slabMat = new THREE.MeshLambertMaterial({ map: T('d' + idx + '_' + i, () => doorTex(def.door, label)) })
    const slab = p.B(1.18, 2.28, 0.07, slabMat, 0.6, 1.15, 0); p.S(0.05, 0xb89a4a, 1.05, 1.05, 0.07); p.D(0.04, '#000000', 1.05, 0.92, 0.037, [0, 0, 0])
    const tick = slot.sign ? addSign(slot.sign, d, p, i * 2.3 + idx) : null; if (tick) ticks.push(tick)
    const door = { i, x: DOOR_X[i], group: d.g, pivot: p.g, slab, death: slot.death, sign: slot.sign, open: 0, shake: 0, mark: null }
    door.addMark = () => { if (door.mark) return; door.mark = p.add(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshLambertMaterial({ map: handTex, transparent: true, depthWrite: false, emissive: 0x200000 })), 0.6, 1.5, 0.04, [0, 0, R(-0.3, 0.3)]) }
    if (slot.mark) door.addMark()
    return door
  })
  return { def, group: g, doors, bulb, tick(t) { for (const f of ticks) f(t) } }
}
export function disposeRoom(room) { room.group.traverse((o) => { if (o.geometry) o.geometry.dispose() }) }
