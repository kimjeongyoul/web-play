// 자정 하숙집: wall / floor / door colours of the ten looks (areas pick one with tex, the after-death stage uses the same), and the signs a trap gives off.
// Rule of the house: a thing that kills always shows or sounds one sign. A safe thing shows nothing and is silent.
import { THREE, kit, R, softTex, waveTex, frostTex } from './models.js'
const PI = Math.PI
// wall: [pattern, base, line]  floor: [pattern, base, line]  door: slab colour  deaths: the two deaths that wake up on this look  open: outdoors (no ceiling on the stage)
export const ROOMS = [
  { key: 'r1', wall: ['stripe', '#6e6652', '#4f4839'], floor: ['plank', '#4b3625', '#2a1c12'], door: '#5d3f29', deaths: [1, 2], bulb: 1 },
  { key: 'r2', wall: ['stripe', '#5f6a5c', '#465044'], floor: ['plank', '#514030', '#2c2016'], door: '#4a4f3a', deaths: [3, 4], bulb: 1 },
  { key: 'r3', wall: ['tile', '#7a7a6a', '#55554a'], floor: ['tile', '#5a5548', '#3a362e'], door: '#6b5a3a', deaths: [5, 6], bulb: 1 },
  { key: 'r4', wall: ['tile', '#6d8a8a', '#4a6464'], floor: ['tile', '#73807c', '#4c5855'], door: '#7a7f78', deaths: [7, 8], bulb: 1 },
  { key: 'r5', wall: ['plank', '#5a4a3a', '#33281e'], floor: ['plank', '#3f2f22', '#221810'], door: '#4a3324', deaths: [9, 10], bulb: 1 },
  { key: 'r6', wall: ['tile', '#84847a', '#5c5c54'], floor: ['tile', '#4f5354', '#33373a'], door: '#58606a', deaths: [11, 12], bulb: 1 },
  { key: 'r7', wall: ['stripe', '#6a4a52', '#4a3238'], floor: ['plank', '#46301f', '#24170e'], door: '#5a2f2a', deaths: [13, 14], bulb: 1 },
  { key: 'r8', wall: ['plank', '#4c4034', '#2a221a'], floor: ['plank', '#3a2e24', '#1e1610'], door: '#3e3028', deaths: [15, 16], bulb: 1 },
  { key: 'r9', wall: ['brick', '#4a4440', '#2c2826'], floor: ['dirt', '#3a3836', '#2a2826'], door: '#4a3a34', deaths: [17, 18], bulb: 1 },
  { key: 'r10', wall: ['brick', '#5a4e44', '#33302c'], floor: ['dirt', '#3c342a', '#2a241c'], door: '#3a4a52', deaths: [19, 20], bulb: 0, open: 1 },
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
