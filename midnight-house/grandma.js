// 자정 하숙집: the landlady. One state machine (DESIGN.md '할머니 상태 기계'):
//   up (upstairs, footsteps only) -> patrol -> check (went to a noise) -> suspect -> chase -> search -> catch
// She sees with one 2D ray against the house boxes, hears noise(x, z, radius), and walks a graph of points made from the area rectangles and doorways.
import { THREE, kit, R } from './models.js'
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pick = (a) => a[Math.floor(Math.random() * a.length)]
// every number of the table in one place. chaseK = times the player's walking speed.
// first: she comes down 41 s in (footsteps above from 35 s); away: seconds in her room after the upstairs round (footsteps only); retreat: seconds in her room after a chase she lost
export const GRAN = { walk: 0.9, chaseK: 0.95, seeOn: 12, seeOff: 4, cone: PI / 4, hear: 8, suspect: 1, lose: 5, search: 15, door: 2, look: 3, touch: 0.75, near: 2, first: 41, away: [30, 60], retreat: [40, 60] }
// her round (12-11 사용자 "피하는 루틴이라도 있는거니? 동선이나"): the same order every time. Ground floor round (down the stairs, back up them),
// away in her room, upstairs round (out of her room, back into it), away, and again. [x, z, seconds she stands there]; the long stops are
// the rooms she looks into. Each round takes 60-90 s (tools/route_check.mjs).
// No stop within 2.5 m of a hiding place (12-11 clear_sim: the corridor closet was 0.5 m from a 2 s stop, 6 s within 2 m = out of breath every time;
// route_check HIDE line checks all eight).
export const ROUND = {
  f1: [[6.85, 1.2, 2], [1.8, 1.6, 2], [-1.3, 5.0, 8], [-1.2, 1, 1], [-8.6, -0.3, 4], [-3.4, 1.4, 2], [1.2, 1, 2], [6.85, 2.0, 2], [9.6, 1, 0.5]],
  f2: [[17, 4, 2], [17.2, 1, 2], [11.6, 1, 3], [12.5, -2.9, 9], [18.2, 1, 4], [17, 1.5, 1.5], [17, 4, 10]],
}
const NAMES = { 위층: 'up', 순찰: 'patrol', 확인: 'check', 의심: 'suspect', 쫓기: 'chase', 수색: 'search', 잡기: 'catch' }
const MUFF = { gStep: 'gStepM', spoon: 'spoonM' }

// does the segment a-b touch the box [x0, z0, x1, z1] grown by inf
function segBox(ax, az, bx, bz, b, inf) {
  let t0 = 0, t1 = 1
  for (const [p, d, lo, hi] of [[ax, bx - ax, b[0] - inf, b[2] + inf], [az, bz - az, b[1] - inf, b[3] + inf]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue }
    let u = (lo - p) / d, v = (hi - p) / d; if (u > v) { const w = u; u = v; v = w }
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false
  }
  return true
}

// ---- the body: tall, thin, bent forward, long dark clothes, the face a black hole under grey hair
function buildBody() {
  const g = new THREE.Group(), a = kit(), CL = 0x4a4652, CL2 = 0x5e5660, SK = 0x8d846f, HAIR = 0x5e5b53, BR = 0x7d6a34; g.add(a.g)
  a.C(0.12, 0.26, 1.14, CL, 0, 0.6, 0, null, 6); a.C(0.265, 0.285, 0.07, CL2, 0, 0.045, 0, null, 6)
  for (const [x, l] of [[-0.12, 0.7], [0.03, 0.9], [0.15, 0.6]]) a.B(0.018, l, 0.02, CL2, x, 0.08 + l / 2, 0.2 - l * 0.085, [-0.12, 0, 0])
  const feet = [-1, 1].map((s) => a.B(0.085, 0.05, 0.25, SK, s * 0.09, 0.025, 0.12))
  const torso = a.G(0, 1.12, 0, [0.55, 0, 0])
  torso.C(0.16, 0.12, 0.74, CL2, 0, 0.36, 0, null, 6); torso.B(0.46, 0.09, 0.19, CL, 0, 0.69, 0); torso.B(0.3, 0.3, 0.2, CL, 0, 0.52, -0.1, [0.5, 0, 0])
  torso.B(0.5, 0.2, 0.05, CL, 0, 0.6, 0.09, [0.2, 0, 0]); torso.B(0.07, 0.5, 0.03, CL, -0.1, 0.36, 0.13, [0, 0, 0.1]); torso.B(0.07, 0.42, 0.03, CL, 0.09, 0.4, 0.13, [0, 0, -0.12])
  const head = torso.G(0, 0.76, 0.05, [-0.2, 0, 0])
  head.C(0.045, 0.05, 0.14, SK, 0, 0.02, 0, null, 5); head.B(0.17, 0.24, 0.17, '#020202', 0, 0.17, 0.04)
  head.B(0.24, 0.16, 0.26, HAIR, 0, 0.3, -0.01); head.B(0.25, 0.32, 0.12, HAIR, 0, 0.17, -0.1); head.K(0.06, 0.11, HAIR, 0, 0.36, -0.14, [-1.9, 0, 0])
  for (const [x, l, z] of [[-0.11, 0.44, 0.06], [0.11, 0.52, 0.05], [-0.06, 0.3, 0.135], [0.07, 0.36, 0.135], [0, 0.2, 0.14]]) head.B(0.035, l, 0.02, HAIR, x, 0.32 - l / 2, z, [0, 0, x])
  const arms = [-1, 1].map((s) => {
    const sh = torso.G(s * 0.24, 0.66, 0, [-0.55, 0, 0]); sh.C(0.035, 0.03, 0.56, CL, 0, -0.28, 0, null, 5)
    const el = sh.G(0, -0.56, 0, [-0.5, 0, 0]); el.C(0.028, 0.022, 0.5, CL2, 0, -0.25, 0, null, 5); el.B(0.06, 0.1, 0.03, SK, 0, -0.54, 0)
    for (let i = 0; i < 4; i++) el.B(0.011, 0.14, 0.011, SK, -0.024 + i * 0.016, -0.65, 0.01, [0.12 * i - 0.1, 0, 0])
    return { sh: sh.g, el: el.g, k: el, s }
  })
  arms[0].k.C(0.095, 0.05, 0.075, BR, 0, -0.63, 0.08, null, 7); arms[1].k.B(0.014, 0.3, 0.008, BR, 0, -0.7, 0.05, [0.6, 0, 0]); arms[1].k.S(0.022, BR, 0, -0.83, 0.14, [1, 0.4, 1.4])
  return {
    g,
    // t = clock, ph = metres walked, mode = state name, hy = head turn
    pose(t, ph, mode, hy) {
      const q = ph * 4.2, s = Math.sin(q), chase = mode === 'chase' || mode === 'catch', sus = mode === 'suspect'
      a.g.position.y = Math.abs(s) * 0.025; a.g.rotation.z = s * 0.06 + Math.sin(t * 0.7) * 0.015
      feet[0].position.z = 0.12 + s * 0.15; feet[1].position.z = 0.1 - Math.max(-0.3, s) * 0.1; feet[1].rotation.y = -0.35
      torso.g.rotation.x = (chase ? 0.72 : 0.55) + Math.sin(q * 2) * 0.03 + Math.sin(t * 1.1) * 0.015
      head.g.rotation.set((chase ? -0.6 : -0.2) + Math.sin(t * 0.8) * 0.03, hy, Math.sin(t * 0.5) * 0.07 + (sus ? 0.38 : 0))
      for (const m of arms) { m.sh.rotation.x = -0.55 + (chase ? -1.2 + Math.sin(t * 9 + m.s) * 0.05 : s * 0.12 * m.s); m.el.rotation.x = chase ? -0.25 : -0.5; m.sh.rotation.z = chase ? m.s * 0.12 : 0 }
    },
  }
}
// ---- the face: shown once, when she has you. Long, hollow, uneven; lit from below by its own small light.
function buildFace() {
  const a = kit(), SK = 0xb9b095, SK2 = 0x8a8168, SH = 0x3a342b, HAIR = 0x77746a, K = '#000000', TOOTH = 0xb0a474
  a.B(3.2, 3.2, 0.1, K, 0, 0, -0.34); a.B(0.6, 0.86, 0.3, 0x121114, 0, 0.1, -0.2)
  const sk = a.C(0.17, 0.085, 0.54, SK, 0, 0, 0, null, 6); sk.scale.z = 0.6
  a.B(0.27, 0.13, 0.1, SK, 0, 0.27, 0.01, [-0.35, 0, 0]); a.B(0.3, 0.03, 0.06, SK2, 0, 0.118, 0.092, [0.5, 0, 0.05])
  // sockets: one wider than the other, pin pupils that do not match
  a.B(0.08, 0.06, 0.05, K, -0.078, 0.07, 0.078, [0, -0.5, 0.12]); a.B(0.066, 0.044, 0.05, K, 0.08, 0.064, 0.078, [0, 0.5, -0.18])
  a.S(0.0065, '#f2ead0', -0.07, 0.066, 0.107); a.S(0.005, '#f2ead0', 0.088, 0.058, 0.105)
  a.K(0.024, 0.15, SK2, 0, 0, 0.115, [0.3, 0, 0], 4); a.B(0.026, 0.01, 0.02, K, 0, -0.072, 0.118)
  for (const s of [-1, 1]) { a.B(0.008, 0.15, 0.01, SH, s * 0.085, -0.07, 0.083, [0, 0, s * 0.3]); a.B(0.007, 0.09, 0.01, SH, s * 0.055, -0.1, 0.098, [0, 0, s * 0.5]); a.B(0.05, 0.006, 0.01, SH, s * 0.08, 0.025, 0.09, [0, 0, s * -0.25]) }
  for (let i = 0; i < 4; i++) a.B(0.19 - i * 0.03, 0.005, 0.01, SH, R(-0.01, 0.01), 0.165 + i * 0.026, 0.092 - i * 0.012, [0, 0, R(-0.05, 0.05)])
  // mouth: too wide; the hole grows downward and the lower teeth go with it
  const hole = a.B(0.17, 0.03, 0.04, K, 0, -0.15, 0.078), low = a.G(0, -0.165, 0.098)
  for (let i = 0; i < 9; i++) { if (i === 2 || i === 6) continue; a.B(0.011, R(0.012, 0.022), 0.008, TOOTH, -0.068 + i * 0.017, -0.143, 0.1, [0, 0, R(-0.15, 0.15)]) }
  for (let i = 0; i < 7; i++) { if (i === 4) continue; low.B(0.01, R(0.01, 0.018), 0.008, TOOTH, -0.054 + i * 0.018, 0.006, 0, [0, 0, R(-0.2, 0.2)]) }
  const jaw = a.B(0.14, 0.06, 0.06, SK, 0, -0.235, 0.04, [0.25, 0, 0])
  for (const [x, l, z, r] of [[-0.185, 0.75, 0.05, 0.05], [-0.14, 0.5, 0.09, -0.04], [0.175, 0.8, 0.06, -0.04], [0.13, 0.42, 0.1, 0.07], [-0.03, 0.27, 0.125, 0.12], [0.225, 0.6, 0, 0], [-0.235, 0.66, 0, 0]]) a.B(0.022, l, 0.012, HAIR, x, 0.36 - l / 2, z, [0, 0, r])
  a.B(0.4, 0.1, 0.24, HAIR, 0, 0.335, -0.03, [-0.2, 0, 0]); a.C(0.045, 0.06, 0.3, SK2, 0, -0.42, -0.05, null, 5); a.B(0.9, 0.5, 0.3, 0x1c1a20, 0, -0.8, -0.12)
  const light = new THREE.PointLight(0xe0c898, 1.5, 2.4, 1.6); light.position.set(0.08, -0.3, 0.45); a.g.add(light)
  // k = 0..1 how far the mouth is open
  const open = (k) => { hole.scale.y = 1 + k * 3.2; hole.position.y = -0.15 - k * 0.048; low.g.position.y = -0.165 - k * 0.096; jaw.position.y = -0.235 - k * 0.07 }
  return { g: a.g, light, open }
}
// what is left afterwards: her low table, two bowls, and her back
export const GDEATH = {
  id: 21, room: 2, sign: 'breath', mode: 'lunge', cam: 'over', lens: 'blood', quick: true, cut: 0.18, hold: 2, sfx: [['chomp', 0], ['crunch', 0.2], ['squish', 0.4]],
  // the face was the kill: a quick cut, then two seconds from the floor with her standing over you, bowl and spoon in hand
  after(a) {
    a.pool(0.35, 1.25, 0.45); a.drops(0.2, 0.9, 12, 0.8)
    const b = buildBody(); b.g.position.set(0.05, 0, -0.35); a.g.add(b.g)
    const rim = new THREE.PointLight(0x8f9aa8, 2.5, 4.5, 1.4), low = new THREE.PointLight(0xd8b080, 3.2, 4, 1.2); rim.position.set(-0.7, 2.2, -1.3); low.position.set(0.25, 0.45, 1.0); a.g.add(rim, low) // lit from the floor: her bent front and the hole of her face
    return (tt, S) => { b.pose(tt, 0, 'suspect', Math.sin(tt * 0.9) * 0.12); b.g.rotation.x = 0.05 + Math.min(0.2, tt * 0.1); if (tt > 0.3) S(Math.floor(tt / 0.7) * 0.7, 'spoon') }
  },
}

export function makeGrandma(house, AREAS, audio, speed, on) {
  const body = buildBody(), g = body.g, faceKit = buildFace(), cols = house.cols; g.visible = false; faceKit.g.visible = false
  const doors = house.things.filter((o) => o.kind === 'door'); for (const d of doors) d.col.door = d
  // so the whole figure reads in the dark: a cold light behind her (seen from the player), a long shadow on the floor toward the player, a weak fill that grows when the player hides within three metres
  // the lights stay in the scene with intensity 0 while she is away (a light count change would recompile every material)
  const lamp = new THREE.Group(), back = new THREE.PointLight(0x8f9aa8, 0, 5, 1.4), fill = new THREE.PointLight(0xd8b888, 0, 2.2, 1.2); back.position.set(0, 1.95, -1.15); fill.position.set(0, 1.45, 0.9)
  const shGeo = new THREE.PlaneGeometry(0.5, 2.8); shGeo.rotateX(-PI / 2); shGeo.translate(0, 0, 1.5); const pp = shGeo.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getZ(i) > 2) pp.setX(i, pp.getX(i) * 0.5)
  const shadow = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false })); shadow.position.y = 0.016; lamp.add(back, fill, shadow)
  const lampTick = () => {
    const P = G.P, on = g.visible, dx = P ? P.x - G.x : Math.sin(G.yaw), dz = P ? P.z - G.z : Math.cos(G.yaw), d = P ? Math.hypot(dx, dz) : 9
    lamp.position.set(G.x, house.floorY(G.x, G.z), G.z); lamp.rotation.y = Math.atan2(dx, dz); shadow.visible = on
    const k = on && P && P.hidden ? clamp((3.4 - d) / 1.4, 0, 1) : 0 // from the hiding slit: she is lit, the wall behind her is not
    back.intensity = on ? 2.4 - k * 2 : 0; fill.intensity = on ? 0.5 + k * 5 : 0
  }
  const clear = (ax, az, bx, bz, inf = 0.28) => { for (const c of cols) if (!c.door && !c.pass && segBox(ax, az, bx, bz, c.b, inf)) return false; return true }
  // sight: walls and tall things stop it, an open door does not, low furniture does not
  const los = (ax, az, bx, bz) => { for (const c of cols) { if (c.off || (c.h !== undefined && c.h < 1.3)) continue; if (segBox(ax, az, bx, bz, c.b, 0)) return false } return true }
  // ---- the points she walks between: area lamps, the middle line of long areas, both sides of every doorway
  const nodes = [], link = (a, b) => { const d = Math.hypot(a.x - b.x, a.z - b.z); a.e.push([b, d]); b.e.push([a, d]) }
  const add = (x, z, tag) => { const [cx, cz] = house.collide(x, z, 0.3), ar = house.areaAt(x, z); if (!ar || Math.hypot(cx - x, cz - z) > 0.02) return null; const n = { x, z, area: ar, tag, e: [] }; nodes.push(n); return n }
  for (const id in AREAS) {
    const A = AREAS[id]; if (A.alone) continue; add(A.bulb[0], A.bulb[1], 'room')
    for (const [x0, z0, x1, z1] of A.rects) { const lx = x1 - x0, lz = z1 - z0, n = Math.ceil(Math.max(lx, lz) / 3.2); if (n < 2) continue; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; if (lx > lz) add(x0 + lx * k, (z0 + z1) / 2, 'mid'); else add((x0 + x1) / 2, z0 + lz * k, 'mid') } }
  }
  const inner = nodes.length
  for (const w of house.ways) { const o = 0.65, z = w.axis === 'z', a = z ? add(w.at, w.line - o, 'door') : add(w.line - o, w.at, 'door'), b = z ? add(w.at, w.line + o, 'door') : add(w.line + o, w.at, 'door'); if (a && b) link(a, b) }
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j]; if (a.area === b.area && !(i >= inner && a.e.some((e) => e[0] === b)) && clear(a.x, a.z, b.x, b.z)) link(a, b) }
  for (let i = nodes.length - 1; i >= 0; i--) if (!nodes[i].e.length) nodes.splice(i, 1)
  const nearest = (x, z, ok) => { let best = null, bd = 1e9; for (const n of nodes) { if (ok && !ok(n)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n } } return best }
  const st = house.byId.stairs, stairNode = nearest(st ? st.x : 6, st ? st.z : 1)
  const HALL = { corr: 1, entry: 1, kitchen: 1, stair: 1, f2corr: 1 }, rounds = nodes.filter((n) => n.tag !== 'door' && HALL[n.area]) // after a death she starts from the farthest of these
  const UP2 = { f2corr: 1, laundry: 1, granny: 1 }, floorOf = (x, z) => (UP2[house.areaAt(x, z)] ? 'f2' : 'f1')
  const route = (ax, az, bx, bz) => {
    if (clear(ax, az, bx, bz)) return [[bx, bz]]
    const dist = new Map(), prev = new Map(), open = []
    for (const n of nodes) if (clear(ax, az, n.x, n.z, 0.2)) { dist.set(n, Math.hypot(n.x - ax, n.z - az)); open.push(n) }
    if (!open.length) { const n = nearest(ax, az); dist.set(n, 0); open.push(n) }
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[bi])) bi = i
      const n = open.splice(bi, 1)[0], dn = dist.get(n)
      for (const [m, d] of n.e) if (!dist.has(m) || dn + d < dist.get(m)) { if (!dist.has(m)) open.push(m); dist.set(m, dn + d); prev.set(m, n) }
    }
    let end = null, bd = 1e9, direct = true
    for (const n of nodes) if (dist.has(n) && clear(n.x, n.z, bx, bz, 0.2)) { const d = dist.get(n) + Math.hypot(n.x - bx, n.z - bz); if (d < bd) { bd = d; end = n } }
    if (!end) { direct = false; end = nearest(bx, bz, (n) => dist.has(n)) }
    const path = direct ? [[bx, bz]] : []; for (let n = end; n; n = prev.get(n)) path.unshift([n.x, n.z]); return path
  }

  const G = {
    g, lamp, face: faceKit.g, nodes, state: 'off', x: 0, z: 0, yaw: 0, headYaw: 0, t: 0, walked: 0, path: [], dwell: 0, fear: 0, seeing: false, present: false,
    sawT: 99, lastX: 0, lastZ: 0, susT: 0, lookT: 0, searchT: 0, repT: 0, doorT: 0, doorO: null, relock: null, upT: 0, stepT: 0, first: false, back: null, goUp: false, spoonT: 3, stepAt: 0, P: null,
    floor: 'f1', ri: 0, lapT: -1, laps: [], chased: false, retreat: false, chases: 0,
  }
  const sound = (name, v = 1) => {
    const P = G.P; if (!P) return; const dx = G.x - P.x, dz = G.z - P.z, d = Math.hypot(dx, dz) || 0.01; let vol = v * Math.pow(Math.max(0, 1 - d / 15), 1.5); if (vol < 0.02) return
    const walled = !los(G.x, G.z, P.x, P.z); if (walled) vol *= 0.6
    audio.play(walled && MUFF[name] ? MUFF[name] : name, vol, clamp((dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d, -1, 1))
  }
  const sees = (P, d) => {
    if (P.hidden) return false
    if (d > 0.9) { if (d > (P.torch ? GRAN.seeOn : GRAN.seeOff)) return false; if (Math.abs(wrap(Math.atan2(P.x - G.x, P.z - G.z) - G.yaw - G.headYaw)) > GRAN.cone) return false }
    return los(G.x, G.z, P.x, P.z)
  }
  const turn = (to, rate, dt) => { const d = wrap(to - G.yaw); G.yaw += clamp(d, -rate * dt, rate * dt) }
  const openDoor = (o) => { o.open = 1; o.col.off = true; if (o.done) o.shut = false; else G.relock = o; sound('creak', 1.2) }
  // one step along the path. true = arrived
  const step = (dt, sp) => {
    if (G.doorT > 0) { G.doorT -= dt; if (G.doorT <= 0) openDoor(G.doorO); return false }
    const p = G.path[0]; if (!p) return true
    const dx = p[0] - G.x, dz = p[1] - G.z, d = Math.hypot(dx, dz)
    if (d < 0.12) { G.path.shift(); return !G.path.length }
    for (const o of doors) if (!o.open && Math.hypot(o.x - G.x, o.z - G.z) < 1 && segBox(G.x, G.z, G.x + dx / d * 0.8, G.z + dz / d * 0.8, o.col.b, 0.05)) { G.doorT = GRAN.door; G.doorO = o; o.shake = 0.6; sound('rattle', 1.2); return false }
    const m = Math.min(d, sp * dt); G.x += dx / d * m; G.z += dz / d * m; G.walked += m; turn(Math.atan2(dx, dz), sp > 1.5 ? 9 : 4, dt)
    if (G.walked - G.stepAt > (sp > 1.5 ? 0.8 : 0.6)) { G.stepAt = G.walked; sound('gStep', sp > 1.5 ? 1.25 : 1) }
    return false
  }
  const goTo = (x, z) => { G.path = route(G.x, G.z, x, z) }
  const set = (s) => {
    const was = G.state; G.state = s; G.present = s !== 'off' && s !== 'up'; g.visible = G.present; G.dwell = 0; G.goUp = false
    if (was === 'chase' && s !== 'chase') audio.chase(false)
    if (s === 'suspect') { G.susT = 0; G.path = []; sound('gWho', 1.3); on.say('gWho') }
    else if (s === 'chase') { if (was !== 'chase' && !G.chased) G.chases++; G.chased = true; G.repT = 0; audio.chase(true); sound('gEat', 1.4); on.say('gEat') }
    else if (s === 'search') { G.searchT = GRAN.search; G.lookT = 0; G.path = [] }
    else if (s === 'check') { G.lookT = GRAN.look; goTo(G.lastX, G.lastZ) }
    else if (s === 'catch') G.path = []
    else if (s === 'patrol') nextPatrol()
  }
  const goUpstairs = (sec) => { G.state = 'up'; G.present = false; g.visible = false; G.upT = sec; G.stepT = R(3, 6); G.path = [] }
  // the next stop of her round (a noise or a chase in between does not lose her place)
  function nextPatrol() {
    G.goUp = false; const r = ROUND[G.floor]; if (G.ri === 0 && G.lapT < 0) G.lapT = G.t
    const p = r[Math.min(G.ri, r.length - 1)]; goTo(p[0], p[1])
  }
  // a stop is over: the next one, or at the end of the round the other floor (f1 -> up the stairs to f2) or her room (f2 -> away)
  function stopDone() {
    G.ri++; if (G.ri < ROUND[G.floor].length) { nextPatrol(); return }
    if (G.lapT >= 0) G.laps.push([G.floor, G.t - G.lapT]); G.lapT = -1; G.ri = 0; G.floor = G.floor === 'f1' ? 'f2' : 'f1'; leave(R(GRAN.away[0], GRAN.away[1]))
  }
  const startAt = () => (G.floor === 'f2' ? { x: ROUND.f2[0][0], z: ROUND.f2[0][1], yaw: 0 } : { x: stairNode.x, z: stairNode.z, yaw: -PI / 2 }) // where the next round begins: her door upstairs, the foot of the stairs downstairs
  // into her room (or up the stairs) and gone for sec seconds; never while the player watches from close by
  function leave(sec) { const P = G.P; if (P && !P.hidden && Math.hypot(P.x - G.x, P.z - G.z) < 8 && los(G.x, G.z, P.x, P.z)) { G.dwell = 1.5; G.goUp = sec; return } G.chased = G.retreat = false; goUpstairs(sec) }
  // nothing found: back to the round where she left it, sometimes a fake leave (walk off, then come back to the same spot once).
  // After a chase she gives up for a while: back to her room (from upstairs) or up the stairs (from downstairs), 40-60 s away.
  const nothing = () => {
    const fx = G.lastX, fz = G.lastZ; set('patrol')
    if (G.chased) { G.retreat = true; const f2 = floorOf(G.x, G.z) === 'f2', p = f2 ? ROUND.f2[ROUND.f2.length - 1] : ROUND.f1[ROUND.f1.length - 1]; goTo(p[0], p[1]); G.floor = f2 ? 'f1' : 'f2'; G.ri = 0; G.lapT = -1; return } // the next round is on the other floor
    if (Math.random() < 0.3) { const far = rounds.filter((n) => { const d = Math.hypot(n.x - fx, n.z - fz); return d > 3.5 && d < 8 }); if (far.length) { const n = pick(far); goTo(n.x, n.z); G.back = [fx, fz] } }
  }
  function searchPoint() { for (let i = 0; i < 8; i++) { const x = G.lastX + R(-4, 4), z = G.lastZ + R(-4, 4), [cx, cz] = house.collide(x, z, 0.3); if (house.areaAt(x, z) && Math.hypot(cx - x, cz - z) < 0.02) { goTo(x, z); return } } const n = nearest(G.lastX + R(-3, 3), G.lastZ + R(-3, 3)); goTo(n.x, n.z) }

  Object.assign(G, {
    los, route,
    // start of a run: upstairs for sec seconds, footsteps a little before she comes down
    begin(sec) { G.first = true; G.floor = 'f1'; G.ri = 0; G.lapT = -1; G.chased = G.retreat = false; G.back = null; G.relock = null; G.doorT = 0; audio.chase(false); goUpstairs(Math.max(sec, 5)); G.stepT = Math.max(0.4, G.upT - 6) },
    // after a death: back on her round, as far from the player as the house allows
    reset(px, pz) { let bd = -1; for (const f in ROUND) ROUND[f].forEach((p, i) => { const d = Math.hypot(p[0] - px, p[1] - pz); if (d > bd) { bd = d; G.x = p[0]; G.z = p[1]; G.floor = f; G.ri = i } }); G.lapT = -1; G.chased = G.retreat = false; G.sawT = 99; G.back = null; G.doorT = 0; G.headYaw = 0; faceKit.g.visible = false; set('patrol') },
    off() { set('off'); G.path = []; faceKit.g.visible = false },
    place(x, z, yaw = 0) { G.x = x; G.z = z; G.yaw = yaw; G.headYaw = 0; G.path = []; G.doorT = 0; G.state = 'stand'; G.present = true; g.visible = true; G.pose() },
    setState(name) { const s = NAMES[name] || name; if (s === 'up') goUpstairs(R(GRAN.away[0], GRAN.away[1])); else { if (G.P) { G.lastX = G.P.x; G.lastZ = G.P.z; G.sawT = 0 } set(s); if (s === 'catch') on.caught() } },
    // a sound within r: she comes to look (on.heard shows the ear at the screen edge, 12-11 사용자 "소리나면 온다던가")
    noise(x, z, r = GRAN.hear) { if ((G.state === 'patrol' || G.state === 'check' || G.state === 'search') && Math.hypot(x - G.x, z - G.z) <= r) { G.lastX = x; G.lastZ = z; G.back = null; set('check'); if (on.heard) on.heard(G.x, G.z) } },
    dist(x, z) { return G.present ? Math.hypot(x - G.x, z - G.z) : 99 },
    // found in a hiding place, or seen going in: she is on you at once
    grab() { G.state = 'catch'; G.path = [] },
    heart() { const s = G.state, d = G.P ? Math.hypot(G.P.x - G.x, G.P.z - G.z) : 99; return s === 'chase' ? 2.7 : s === 'suspect' ? 1.8 : s === 'search' ? 1.4 : G.present && d < 5 ? 1.2 : 0 },
    pose() { lampTick(); g.position.set(G.x, house.floorY(G.x, G.z), G.z); g.rotation.y = G.yaw; body.pose(G.t, G.walked, G.state, G.headYaw) },
    // the close-up: t seconds since she got you
    faceTick(t) { const k = clamp(t / 0.28, 0, 1), e = 1 - (1 - k) * (1 - k), f = faceKit; f.g.position.set(Math.sin(t * 31) * 0.003, 0.075 + Math.sin(t * 23) * 0.003, -1.56 + e * 0.86 + Math.min(0.08, t * 0.06)); f.g.rotation.set(0.05, Math.sin(t * 2.1) * 0.05, -0.17 + e * 0.1 + Math.sin(t * 17) * 0.008); f.open(clamp((t - 0.35) / 0.6, 0, 1)) },
    tick(dt, P) {
      G.P = P; const s = G.state; G.t += dt; lampTick()
      const want = s === 'chase' ? 1 : s === 'suspect' ? 0.42 : s === 'search' ? 0.25 : 0; G.fear = want
      if (s === 'off' || s === 'stand' || s === 'catch') { G.seeing = s === 'catch'; if (s !== 'off') G.pose(); return }
      if (s === 'up') {
        G.seeing = false; G.upT -= dt; G.stepT -= dt
        if (G.stepT <= 0) { audio.play('stepsAbove', 0.9, R(-0.6, 0.6)); G.stepT = R(6, 12) }
        if (G.upT > 0) return
        const at = startAt(); if (Math.hypot(P.x - at.x, P.z - at.z) < 9 && los(P.x, P.z, at.x, at.z)) { G.upT = 2; return } // never pops up in front of you
        G.first = false; G.ri = 0; G.lapT = -1; G.x = at.x; G.z = at.z; G.yaw = at.yaw; G.sawT = 99; set('patrol'); sound('creakSlow', 1.3); return
      }
      const d = Math.hypot(P.x - G.x, P.z - G.z), see = sees(P, d)
      if (see) { G.lastX = P.x; G.lastZ = P.z; G.sawT = 0 } else G.sawT += dt
      G.seeing = see || ((s === 'chase' || s === 'suspect') && G.sawT < 0.4)
      if (G.relock && Math.hypot(G.relock.x - G.x, G.relock.z - G.z) > 1.3) { const o = G.relock; G.relock = null; if (!o.done) { o.open = 0; o.col.off = false; sound('slam', 0.8) } }
      let hy = 0
      if (s === 'patrol') {
        if (see) set('suspect')
        else if (G.dwell > 0) {
          G.dwell -= dt; hy = Math.sin(G.t * 0.9) * 0.75
          if (G.dwell <= 0) { if (G.back) { G.lastX = G.back[0]; G.lastZ = G.back[1]; G.back = null; set('check') } else if (G.goUp) leave(G.goUp); else if (G.retreat) leave(R(GRAN.retreat[0], GRAN.retreat[1])); else stopDone() }
        } else if (step(dt, GRAN.walk)) G.dwell = G.back ? 1 : G.retreat ? 0.6 : ROUND[G.floor][Math.min(G.ri, ROUND[G.floor].length - 1)][2]
        G.spoonT -= dt; if (G.spoonT <= 0) { G.spoonT = R(2.2, 4.6); sound('spoon', 1) }
      } else if (s === 'check') {
        if (see) set('suspect')
        else if (step(dt, GRAN.walk * 1.25)) { G.lookT -= dt; hy = Math.sin((GRAN.look - G.lookT) * 2.2) * 1.1; turn(G.yaw + 1, 0.5, dt); if (G.lookT <= 0) nothing() }
      } else if (s === 'suspect') {
        const to = Math.atan2(G.lastX - G.x, G.lastZ - G.z); turn(to, 1.6, dt); hy = clamp(wrap(to - G.yaw), -1, 1)
        if (see) { G.susT += dt; if (G.susT > GRAN.suspect) set('chase') } else if (G.sawT > 0.5) set('check')
      } else if (s === 'chase') {
        G.repT -= dt; if (G.repT <= 0) { G.repT = 0.3; goTo(G.lastX, G.lastZ) }
        if (step(dt, speed * GRAN.chaseK)) { hy = Math.sin(G.t * 3) * 0.9; turn(G.yaw + 1, 1.2, dt) }
        if (!P.hidden && d < GRAN.touch && los(G.x, G.z, P.x, P.z)) { G.state = 'catch'; G.path = []; on.caught() }
        else if (G.sawT > GRAN.lose) set('search')
      } else if (s === 'search') {
        G.searchT -= dt
        if (see) set('chase')
        else if (G.searchT <= 0) nothing()
        else if (G.lookT > 0) { G.lookT -= dt; hy = Math.sin(G.lookT * 3) * 1.1 }
        else if (!G.path.length) { searchPoint(); G.lookT = 0 }
        else if (step(dt, GRAN.walk * 1.4)) G.lookT = 1.5
      }
      G.headYaw += (hy - G.headYaw) * Math.min(1, dt * 5); G.pose()
    },
  })
  return G
}
