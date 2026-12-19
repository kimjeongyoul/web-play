// 자정 하숙집: the way out. Seen from the street outside the gate: the house you left, the sky turning light, and one lit window upstairs with her in it.
import { THREE, kit, surfaceTex, glowTex } from './models.js'
const PI = Math.PI
export function makeOutro() {
  const g = new THREE.Group(), a = kit(g); g.position.set(0, -80, 0); g.visible = false
  const lam = (map, rx, ry) => { map.magFilter = THREE.NearestFilter; map.repeat.set(rx, ry); return new THREE.MeshLambertMaterial({ map }) }
  // dawn: night above, a burning line behind the roofs
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); for (const [k, c] of [[0, '#0a1230'], [0.3, '#24285a'], [0.48, '#6a3c6c'], [0.62, '#c8604c'], [0.76, '#f0a05a'], [1, '#f8cc84']]) gr.addColorStop(k, c); x.fillStyle = gr; x.fillRect(0, 0, 4, 128)
  const sky = new THREE.CanvasTexture(cv); sky.colorSpace = THREE.SRGBColorSpace; a.add(new THREE.Mesh(new THREE.PlaneGeometry(150, 46, 30, 12), new THREE.MeshBasicMaterial({ map: sky, fog: false })), 0, 21, -46)
  for (const [sx, sy] of [[-19, 31], [-9, 36], [7, 33], [15, 37], [24, 30], [-27, 37], [1, 39]]) a.B(0.16, 0.16, 0.02, '#c8d0f0', sx, sy, -45.6)
  for (let i = 0; i < 11; i++) { const bx = -38 + i * 7.6, h = 3 + (i * 37 % 11) * 0.5; a.B(7, h, 1, '#150f20', bx, h / 2, -41); a.K(5.2, 1.8, '#150f20', bx, h + 0.8, -41, [0, PI / 4, 0], 4) } // the neighbourhood
  a.B(0.22, 2.2, 0.1, '#e03838', 13, 10.4, -40); a.B(1.2, 0.22, 0.1, '#e03838', 13, 10.8, -40); a.B(1.1, 5, 1, '#150f20', 13, 6.8, -41)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 30, 30, 15), lam(surfaceTex('dirt', '#5c5860', '#2c2a30'), 12, 6)); a.add(ground, 0, 0, 4, [-PI / 2, 0, 0])
  // the wall and the gate standing open
  const wall = lam(surfaceTex('block', '#7c7068', '#2c2622'), 4, 1); for (const s of [-1, 1]) { a.add(new THREE.Mesh(new THREE.BoxGeometry(12, 2.3, 0.3, 12, 2, 1), wall), s * 7.4, 1.15, 0); a.B(12.2, 0.12, 0.5, 0x3a3c44, s * 7.4, 2.36, 0); a.B(0.34, 2.8, 0.4, 0x5a3a22, s * 1.3, 1.4, 0); const l = a.G(s * 1.12, 0, -0.1, [0, s * -1.25, 0]); l.B(1.08, 2.2, 0.07, 0x4a3018, -s * 0.54, 1.15, 0); for (let i = 0; i < 3; i++) l.B(1.0, 0.07, 0.09, 0x7a7468, -s * 0.54, 0.5 + i * 0.65, 0) }
  a.B(3.5, 0.14, 0.9, 0x2c3440, 0, 2.95, 0.22, [0.45, 0, 0]); a.B(3.5, 0.14, 0.9, 0x2c3440, 0, 2.95, -0.42, [-0.45, 0, 0]); a.B(3.6, 0.12, 0.2, 0x3c4654, 0, 3.14, -0.1)
  a.B(0.22, 0.6, 0.04, 0xcfc4a4, 1.3, 1.75, 0.22) // the sign: room to let
  for (let i = 0; i < 3; i++) a.B(0.1, 0.1, 0.01, 0x2a1810, 1.3, 1.92 - i * 0.17, 0.245, [0, 0, i * 0.4])
  // the house: two floors, tiled roof, dark windows but one
  const plaster = lam(surfaceTex('cement', '#8c8478', '#4a443c'), 4, 2); a.add(new THREE.Mesh(new THREE.BoxGeometry(11, 5.8, 5, 11, 5, 4), plaster), 0, 2.9, -10); a.B(11.4, 0.14, 1.1, 0x2c3440, 0, 3.0, -7.2, [0.28, 0, 0])
  for (const s of [1, -1]) { a.B(12.4, 0.16, 3.7, 0x2c3440, 0, 6.6, -10 + s * 1.55, [s * 0.5, 0, 0]); for (let i = 0; i < 16; i++) a.B(0.1, 0.1, 3.7, 0x414c5c, -6 + i * 0.8, 6.7, -10 + s * 1.55, [s * 0.5, 0, 0]) } a.B(12.6, 0.24, 0.3, 0x465264, 0, 7.5, -10)
  const pane = (px, py, c) => { a.B(1.7, 1.4, 0.08, 0x2a1c12, px, py, -7.46); a.B(1.5, 1.2, 0.04, c, px, py, -7.41); a.B(0.06, 1.2, 0.06, 0x2a1c12, px, py, -7.37); a.B(1.5, 0.05, 0.06, 0x2a1c12, px, py + 0.2, -7.37) }
  for (const [px, py] of [[-3.7, 1.7], [3.7, 1.7], [0.4, 4.5], [3.7, 4.5]]) pane(px, py, '#262a48'); a.B(1.3, 2.2, 0.08, 0x1c120c, 0, 1.1, -7.46)
  a.B(2.1, 1.7, 0.08, 0x2a1c12, -4.3, 4.5, -7.46); const lit = a.B(1.9, 1.5, 0.04, new THREE.MeshBasicMaterial({ color: 0xffa048, fog: false }), -4.3, 4.5, -7.41)
  a.add(new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff8030, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), -4.3, 4.5, -7.3)
  // her: bent shoulders, the knot of hair with its pin, one hand that comes up and waves
  const K = '#140806', w = a.G(-4.42, 3.76, -7.36); w.C(0.22, 0.46, 0.62, K, 0, 0.3, 0, null, 8).scale.z = 0.1; w.S(0.23, K, 0.1, 0.74, 0, [0.9, 1.08, 0.1]); w.S(0.12, K, -0.1, 0.92, 0, [1.1, 0.9, 0.1]); w.B(0.36, 0.022, 0.01, K, -0.12, 0.96, 0, [0, 0, 0.5]); w.S(0.018, '#fff2b0', 0.07, 0.76, 0.04); w.S(0.018, '#fff2b0', 0.18, 0.76, 0.04)
  const arm = w.G(0.34, 0.42, 0); arm.B(0.09, 0.46, 0.01, K, 0, 0.2, 0); arm.S(0.075, K, 0, 0.46, 0, [1, 1.2, 0.1]); for (let i = 0; i < 4; i++) arm.B(0.022, 0.12, 0.01, K, -0.048 + i * 0.032, 0.58, 0)
  for (const s of [-1, 1]) a.B(0.34, 1.5, 0.03, 0x7a3a30, -4.3 + s * 0.8, 4.5, -7.33); a.B(0.05, 1.5, 0.05, 0x2a1c12, -3.7, 4.5, -7.32)
  // a bare persimmon tree over the wall, a power pole with its lamp still on
  a.C(0.12, 0.22, 4.4, 0x241c18, -7.4, 2.2, -2.6, [0, 0, 0.06], 6); for (const [dx, dy, l, r] of [[0.7, 4.4, 2, -0.9], [-0.8, 4.2, 2.1, 0.9], [0.2, 5, 1.7, -0.2], [1.3, 5.1, 1.1, -0.4], [-1.4, 5, 1.2, 0.3]]) a.C(0.02, 0.06, l, 0x241c18, -7.5 + dx, dy, -2.6, [0, 0, r], 5); for (const [dx, dy] of [[1.5, 5], [-1.6, 4.8], [0.5, 5.5]]) a.S(0.11, 0xd8602c, -7.5 + dx, dy, -2.6)
  a.C(0.11, 0.15, 7, 0x3a3a40, 4.6, 3.5, 1.2, null, 7); a.B(1.5, 0.1, 0.1, 0x3a3a40, 4.6, 6.4, 1.2); a.B(0.5, 0.1, 0.2, 0x3a3a40, 4.3, 5.2, 1.2); a.S(0.1, '#fff0c0', 4.1, 5.1, 1.2); a.sprite(glowTex, 0xffd890, 4.1, 5.1, 1.25, 3, 0.7); for (const s of [-0.6, 0, 0.6]) a.C(0.012, 0.012, 34, 0x101014, 4.6 + s, 6.5, 1.2, [0, 0, PI / 2 + 0.04], 3)
  return { g,
    // t = seconds since the gate: you back away down the street, then stop
    tick(t, cam) { const k = 1 - Math.pow(1 - Math.min(1, t / 9), 3), up = cam.aspect < 1; cam.position.set(0.5 - k * 0.5, -80 + 1.55 + Math.sin(t * 3.4) * 0.025 * (1 - k), 3.6 + k * (up ? 5.2 : 3.0)); cam.rotation.set(up ? -0.02 : 0.17, (up ? 0.1 : -0.05) * k, 0); const v = Math.max(0, Math.min(1, (t - 2.4) / 1.6)); arm.g.rotation.z = -1.9 + v * 1.8 + Math.sin(t * 2.6) * 0.22 * v; w.g.rotation.z = Math.sin(t * 0.9) * 0.02; lit.material.color.setHex(0xffa048).multiplyScalar(0.94 + Math.sin(t * 11) * 0.03) },
  }
}
