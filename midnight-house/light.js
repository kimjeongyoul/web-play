// 자정 하숙집: the light that belongs to the rooms. Every area has one shining thing of its own colour (LAMPS).
// Its light is worked out once when the house is built and kept in the corners of every wall, floor and piece of furniture (attribute bake), shadows of the furniture included,
// so a room costs a phone no real-time light at all. What moves (hand, cat, the thing that kills) takes the light of the place it is in (probe).
import { THREE, kit, glowTex } from './models.js'

// how the two kinds reach the shader. bake = rgb + w: w 1 (no attribute at all) = use probe 0 (where the player is), w -1 = probe 1 (the landlady), w -2 = probe 2 (your own hands: the room's light and what spills back from the flashlight), w >= 2 = baked, w is the area's flicker channel
const U = { mhCh: { value: new Float32Array(16).fill(1) }, mhProbe: { value: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)] } }
THREE.MeshLambertMaterial.prototype.onBeforeCompile = function (s) {
  s.uniforms.mhCh = U.mhCh; s.uniforms.mhProbe = U.mhProbe
  s.vertexShader = 'attribute vec4 bake;\nvarying vec4 vBake;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvBake = bake;')
  s.fragmentShader = 'varying vec4 vBake;\nuniform float mhCh[16];\nuniform vec3 mhProbe[3];\n' + s.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
  vec3 mhB = vBake.w > 1.5 ? vBake.rgb * mhCh[int(vBake.w + 0.5)] : mhProbe[vBake.w < -1.5 ? 2 : vBake.w < 0.0 ? 1 : 0] * (0.7 + 0.3 * normal.y);
  reflectedLight.indirectDiffuse += mhB * diffuseColor.rgb;`)
}

// at: where the light comes from, c: its colour, i: strength, fill: the colour left in the corners (never quite black), kind: how it flickers, look: the thing you see shining
export const LAMPS = {
  r102: { fill: [0x35507a, 0.2], kind: 'bulb', keys: [{ at: [-1.95, 0.95, -3.05], c: 0xffc070, i: 0.75, look: 'shade' }, { at: [-5.0, 1.6, -4.1], c: 0x5f8fe0, i: 1.5, look: 'moon', size: [0.84, 0.95], pane: [-5.0, 1.55, -4.332, 0] }] },
  corr: { fill: [0x6a4a1c, 0.16], kind: 'bulb', keys: [{ at: [2.5, 1.95, 1], c: 0xffb040, i: 1.7, look: 'glow' }, { at: [-4.0, 2.2, 1], c: 0xffa838, i: 0.9, look: 'bulb' }] },
  entry: { fill: [0x3c3a78, 0.2], kind: 'still', keys: [{ at: [-8.95, 1.6, 1], c: 0x8c86ff, i: 1.9, look: 'pane', size: [0.8, 0.5], pane: [-9.308, 1.55, 1, Math.PI / 2] }] },
  kitchen: { fill: [0x2c5a38, 0.2], kind: 'tube', keys: [{ at: [0.2, 2.45, 4.2], c: 0x8effa0, i: 2.2, look: 'tube' }] },
  bath: { fill: [0x2c4c66, 0.2], kind: 'tube2', keys: [{ at: [-0.1, 2.05, -2.2], c: 0x9cd4ff, i: 1.6, look: 'tubeWall', pane: [-0.34, 2.05, -2.2, Math.PI / 2] }] },
  stair: { fill: [0x5a3a14, 0.14], kind: 'fuse', keys: [{ at: [8.6, 4.5, 1], c: 0xffa038, i: 2.6, look: 'bulb' }] },
  f2corr: { fill: [0x5a2c14, 0.15], kind: 'dying', keys: [{ at: [15, 5.2, 1], c: 0xff8a30, i: 1.9, look: 'bulb' }] },
  laundry: { fill: [0x1c4c50, 0.2], kind: 'still', keys: [{ at: [13.45, 4.75, -3.6], c: 0x68d8d8, i: 1.9, look: 'moon', size: [0.8, 0.8], pane: [13.45, 4.75, -3.885, 0] }] },
  granny: { fill: [0x6a2030, 0.2], kind: 'bulb', keys: [{ at: [14.25, 3.95, 4.62], c: 0xff3a30, i: 2.0, look: 'redLamp', pane: [13.83, 3.45, 4.62, 0] }] },
  attic: { fill: [0x44405c, 0.2], kind: 'still', keys: [{ at: [30.6, 7.35, -1.15], c: 0xc0b8f0, i: 1.5, look: 'moon', size: [0.6, 0.6], pane: [30.115, 7.35, -1.15, Math.PI / 2] }] },
  boiler: { fill: [0x58280c, 0.17], kind: 'fire', keys: [{ at: [35.3, 0.62, 10.5], c: 0xff6a18, i: 2.6, look: 'glow' }] },
  yard: { fill: [0x000000, 0], kind: 'still', keys: [{ at: [62.9, 1.6, 30.8], c: 0xff9a40, i: 1.0, look: 'pane', size: [0.94, 0.84], pane: [62.9, 1.6, 30.158, 0] }] },
}

// the shining thing itself. Returns the materials whose brightness follows the flicker
function fixture(k, L) {
  const c = new THREE.Color(L.c), hot = c.clone().lerp(new THREE.Color(0xffffff), 0.55), mat = (col) => { const m = new THREE.MeshBasicMaterial({ color: col }); m.userData.full = col.clone(); return m }, out = []
  const [x, y, z] = L.at, on = (m) => { out.push(m); return m }
  if (L.look === 'bulb') { const top = y + 0.4; k.C(0.006, 0.006, 0.36, 0x151515, x, top - 0.1, z, null, 4); k.K(0.17, 0.1, 0x3a3c38, x, y + 0.09, z, null, 8); k.S(0.055, on(mat(hot)), x, y + 0.02, z) }
  if (L.look === 'shade') k.S(0.03, on(mat(hot)), x + 0.18, y, z)
  if (L.look === 'tube') { k.B(1.3, 0.05, 0.16, 0x6a6e66, x, y + 0.2, z); k.B(1.2, 0.035, 0.035, on(mat(hot)), x, y + 0.15, z - 0.04); k.B(1.2, 0.035, 0.035, 0x3a4438, x, y + 0.15, z + 0.04) }
  if (L.look === 'redLamp') { const p = k.G(...L.pane); p.C(0.07, 0.09, 0.03, 0x2a1c14, 0, 0.015, 0, null, 8); p.C(0.018, 0.026, 0.2, 0x7d6a34, 0, 0.12, 0, null, 6); p.C(0.075, 0.14, 0.2, on(mat(new THREE.Color(0xffd0a0))), 0, 0.31, 0, null, 8); p.C(0.078, 0.078, 0.012, 0x3a1410, 0, 0.415, 0, null, 8); p.C(0.145, 0.145, 0.014, 0x3a1410, 0, 0.21, 0, null, 8) }
  if (L.pane && L.look !== 'redLamp') {
    const p = k.G(L.pane[0], L.pane[1], L.pane[2], [0, L.pane[3], 0])
    if (L.look === 'tubeWall') { p.B(0.62, 0.06, 0.05, 0x6a6e70, 0, 0, 0); p.B(0.56, 0.035, 0.03, on(mat(hot)), 0, 0, 0.04) }
    else { const [w, h] = L.size; p.B(w, h, 0.006, on(mat(c.clone().multiplyScalar(L.look === 'moon' ? 0.75 : 0.6))), 0, 0, 0) }
    if (L.look === 'moon') { const [w, h] = L.size; for (const s of [-1, 1]) { p.B(0.05, h + 0.1, 0.05, 0x2a2016, s * (w / 2 + 0.02), 0, 0.01); p.B(w + 0.14, 0.05, 0.05, 0x2a2016, 0, s * (h / 2 + 0.02), 0.01) } p.B(0.03, h, 0.02, 0x1c1610, 0, 0, 0.012); p.B(w, 0.03, 0.02, 0x1c1610, 0, 0, 0.012) }
  }
  if (L.pane && L.look !== 'redLamp') { // a window's halo lies flat on its wall (a sprite would be cut by the wall it leans into)
    const m = new THREE.MeshBasicMaterial({ map: glowTex, color: L.c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.userData.op = 0.6; out.push(m)
    k.G(L.pane[0], L.pane[1], L.pane[2], [0, L.pane[3], 0]).add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), m), 0, 0, 0.07); return out
  }
  const gl = k.sprite(glowTex, L.c, ...(L.look === 'redLamp' ? [L.pane[0] + 0.06, L.pane[1] + 0.31, L.pane[2]] : L.at), 2.0, 0.4)
  gl.material.blending = THREE.AdditiveBlending; gl.material.userData.op = L.look === 'shade' ? 0.35 : 0.6; out.push(gl.material)
  return out
}

// a segment against a box on the floor plan (walls), and against a box with a height (furniture)
// (asked hundreds of thousands of times while the house is built: no arrays, and the two ends on the same side of the box = no). The answer is in HIT.
const HIT = [0, 1]
function seg2(ax, az, bx, bz, b) {
  if ((ax < b[0] && bx < b[0]) || (ax > b[2] && bx > b[2]) || (az < b[1] && bz < b[1]) || (az > b[3] && bz > b[3])) return false
  let t0 = 0, t1 = 1, d = bx - ax, p, q
  if (Math.abs(d) < 1e-9) { if (ax < b[0] || ax > b[2]) return false } else { p = (b[0] - ax) / d; q = (b[2] - ax) / d; if (p > q) { const r = p; p = q; q = r } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false }
  d = bz - az
  if (Math.abs(d) < 1e-9) { if (az < b[1] || az > b[3]) return false } else { p = (b[1] - az) / d; q = (b[3] - az) / d; if (p > q) { const r = p; p = q; q = r } if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false }
  HIT[0] = t0; HIT[1] = t1; return true
}
const inside = (b, x, z, e) => x > b[0] - e && x < b[2] + e && z > b[1] - e && z < b[3] + e

export function makeLight(g, AREAS, cols, areaAt) {
  const walls = cols.filter((c) => c.h === undefined), boxes = cols.filter((c) => c.h !== undefined && !c.pass).map((c) => { const a = areaAt((c.b[0] + c.b[2]) / 2, (c.b[1] + c.b[3]) / 2), y = (a && AREAS[a].y) || 0; return { b: c.b, y0: y, y1: y + c.h } })
  const ids = Object.keys(AREAS), ch = {}, keys = [], shine = {}, k = kit(); ids.forEach((id, i) => (ch[id] = i + 2)); g.add(k.g)
  for (const id of ids) { const A = LAMPS[id]; shine[id] = []; for (const L of A.keys) { keys.push({ ...L, col: new THREE.Color(L.c) }); shine[id].push(...fixture(k, L)) } A.fillCol = new THREE.Color(A.fill[0]).multiplyScalar(A.fill[1] * 2) }
  // light that reaches a point: every lamp in reach that no wall hides, weaker behind furniture
  const sum = new THREE.Color(), far = (b, L) => { const x = Math.max(b[0] - L.at[0], 0, L.at[0] - b[2]), z = Math.max(b[1] - L.at[2], 0, L.at[2] - b[3]); return x * x + z * z > 80 } // only what stands within a lamp's reach can hide it
  for (const L of keys) { L.walls = walls.filter((c) => !far(c.b, L) && !inside(c.b, L.at[0], L.at[2], 0)); L.boxes = boxes.filter((B) => !far(B.b, L) && !inside(B.b, L.at[0], L.at[2], 0)) }
  function at(x, y, z, nx, ny, nz, id) {
    const F = LAMPS[id].fillCol, up = 0.8 + 0.2 * ny; sum.setRGB(F.r * up, F.g * up, F.b * up)
    for (const L of keys) {
      const lx = L.at[0], ly = L.at[1], lz = L.at[2], dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 80) continue
      const d = Math.sqrt(d2) || 1e-4, face = nx === 0 && ny === 0 && nz === 0 ? 0.75 : 0.34 + 0.66 * (nx * dx + ny * dy + nz * dz) / d; if (face <= 0) continue
      let v = L.i * face / (0.45 + d2); if (v < 0.004) continue
      let hid = false; for (const c of L.walls) if (seg2(x, z, lx, lz, c.b)) { hid = true; break } if (hid) continue
      for (const B of L.boxes) { if (inside(B.b, x, z, 0.05) && y < B.y1 + 0.05 && y > B.y0 - 0.1) continue; if (seg2(x, z, lx, lz, B.b) && Math.min(y + dy * HIT[0], y + dy * HIT[1]) < B.y1 && Math.max(y + dy * HIT[0], y + dy * HIT[1]) > B.y0) { v *= 0.28; break } }
      sum.r += L.col.r * v; sum.g += L.col.g * v; sum.b += L.col.b * v
    }
    return sum
  }
  // ---- once, after the house is built: every mesh that is lit at all gets its light per corner
  function bake() {
    const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Vector3(); g.updateMatrixWorld(true)
    g.traverse((m) => {
      if (!m.isMesh || !m.material.isMeshLambertMaterial) return
      const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal, out = new Float32Array(pos.count * 4); nm.getNormalMatrix(m.matrixWorld)
      m.geometry.computeBoundingSphere(); c.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld); const home = m.userData.area || areaAt(c.x, c.z)
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()
        const x = p.x + n.x * 0.06, y = p.y + n.y * 0.06, z = p.z + n.z * 0.06, id = home || areaAt(x, z) || 'yard', s = at(x, y, z, n.x, n.y, n.z, id), A = AREAS[id]
        let k = 1; if (m.userData.area && !A.open) { const yb = A.y || 0, top = A.top ?? yb + (A.hh || 2.7), wx = Math.abs(n.x) > 0.5, wz = Math.abs(n.z) > 0.5; let e = Math.abs(n.y) > 0.5 ? 9 : Math.min(p.y - yb, top - p.y); for (const r of A.rects) if (inside(r, p.x, p.z, 0.01)) { if (!wx) e = Math.min(e, p.x - r[0], r[2] - p.x); if (!wz) e = Math.min(e, p.z - r[1], r[3] - p.z) } k = 0.55 + 0.45 * Math.min(1, e / 0.7) } // corners are darker
        k *= m.userData.area ? 1.7 : 3.2 // furniture colours are much darker than the walls: without this the pieces are black holes
        const o = i * 4; out[o] = s.r * k; out[o + 1] = s.g * k; out[o + 2] = s.b * k; out[o + 3] = ch[id]
      }
      m.geometry.setAttribute('bake', new THREE.BufferAttribute(out, 4))
    })
  }
  const hash = (a) => { const v = Math.sin(a * 127.1) * 43758.5453; return v - Math.floor(v) }
  const FL = {
    still: () => 1, bulb: (t) => 1 + Math.sin(t * 13) * 0.03 - (Math.sin(t * 2.3) + Math.sin(t * 5.1) > 1.8 ? 0.55 : 0),
    dying: (t) => 0.9 + Math.sin(t * 17) * 0.05 - (Math.sin(t * 1.1) + Math.sin(t * 3.7) > 1.45 ? 0.3 + 0.45 * hash(Math.floor(t * 18)) : 0),
    tube: (t) => (Math.sin(t * 0.9) + Math.sin(t * 2.3) > 1.35 ? 0.3 + 0.7 * hash(Math.floor(t * 16)) : 1 + Math.sin(t * 60) * 0.02), tube2: (t) => (hash(Math.floor(t * 0.35)) > 0.8 && hash(Math.floor(t * 12)) > 0.5 ? 0.45 : 1),
    fire: (t) => 0.86 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 17.1) * 0.06 + Math.sin(t * 3.1) * 0.05,
  }
  const me = { fuse: false, bake, at,
    // scare = the lights of the whole house stutter
    tick(t, scare) { for (const id of ids) { const A = LAMPS[id], f = A.kind === 'fuse' ? (me.fuse ? FL.bulb(t) : 0.0) : FL[A.kind](t), v = scare && Math.random() < 0.55 ? 0.06 : f; U.mhCh.value[ch[id]] = A.kind === 'fuse' && !me.fuse ? 0.12 : v; for (const m of shine[id]) if (m.userData.full) m.color.copy(m.userData.full).multiplyScalar(0.15 + 0.85 * v); else m.opacity = m.userData.op * v } },
    probe(i, x, y, z, k = 1) { const id = areaAt(x, z), c = U.mhProbe.value[i]; if (!id || !k) { c.setRGB(0, 0, 0); return } const s = at(x, y, z, 0, 0, 0, id), f = U.mhCh.value[ch[id]] * k * 1.7; c.setRGB(s.r * f, s.g * f, s.b * f) },
    hands(torch) { const a = U.mhProbe.value[0], s = torch ? 0.16 : 0.05; U.mhProbe.value[2].setRGB(a.r * 2.4 + s, a.g * 2.4 + s * 0.9, a.b * 2.4 + s * 0.7) },
    // her body asks for the light of her own place, your hands for theirs
    mark(o, w = -1) { o.traverse((m) => { if (m.isMesh) { const n = m.geometry.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a[i * 4 + 3] = w; m.geometry.setAttribute('bake', new THREE.BufferAttribute(a, 4)) } }) },
  }
  return me
}
