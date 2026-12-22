// Mochi Baseball: the kids. Round chibi players about 2.5 heads tall, soft shading, painted faces and a rim light.
// A kid faces +z in its own space (its left hand is +x). Everything is built from a few shared shapes; a team only brings colours.
import * as THREE from './vendor/three.module.min.js?v=dd7e3a6'
export { THREE }
import { seamPoint } from './grip.js?v=dd7e3a6'
// 2026-12-22 the look (사용자 "모찌도 퀄리티 높일수 없어?"; the way the IT session refined 단우's face): soft shading, no ink outline, and the
// surface of each part painted in the shader from its own coordinates: no picture files, no extra draw calls.
const PAINT = {
  plain: '',
  // the head: blush, a small lit nose, the shade of the cap brim, warmer towards the chin
  face: `vec2 cq = (vec2(abs(vO.x), vO.y) - vec2(0.62, -0.42)) / vec2(0.23, 0.15); float front = smoothstep(0.1, 0.5, vO.z);
    c = mix(c, c * vec3(1.04, 0.56, 0.56), 0.85 * exp(-dot(cq, cq)) * front);
    c *= mix(vec3(1.0), vec3(0.84, 0.66, 0.64), smoothstep(0.08, 0.36, vO.y) * 0.7 * front);
    c *= mix(vec3(1.0), vec3(0.98, 0.86, 0.82), smoothstep(-0.7, -1.0, vO.y));
    vec2 nq = (vO.xy - vec2(0.0, -0.3)) / vec2(0.075, 0.05); c = mix(c, c * vec3(0.93, 0.66, 0.6), 0.7 * exp(-dot(nq, nq)) * front);
    vec2 nl = (vO.xy - vec2(-0.012, -0.262)) / vec2(0.03, 0.026); c += 0.16 * exp(-dot(nl, nl)) * front;`,
  // hair: fine strands and one bright band that breaks up along them
  hair: `float a = atan(vO.x, vO.z), st = sin(a * 46.0 + sin(vO.y * 5.0) * 1.6) * 0.5 + sin(a * 23.0 + 1.3) * 0.5;
    c *= 0.9 + 0.11 * st; c *= mix(0.72, 1.06, smoothstep(-0.9, 0.35, vO.y));
    float bd = (vO.y - 0.12 - 0.07 * st) / 0.13; c += (c * 0.7 + 0.08) * exp(-bd * bd);`,
  // the cap dome: six panels, a stitched seam between them, darker by the rim
  cap: `float a6 = atan(vO.x, vO.z) / 6.2831853 * 6.0 + 0.5, sm = abs(fract(a6) - 0.5) * length(vO.xz), hi = smoothstep(0.98, 0.8, vO.y);
    c *= 1.0 - 0.34 * smoothstep(0.022, 0.006, sm) * hi; c *= 1.0 + 0.12 * smoothstep(0.05, 0.03, abs(sm - 0.055)) * step(0.45, fract(vO.y * 16.0)) * hi;
    c *= mix(0.72, 1.0, smoothstep(0.0, 0.2, vO.y));`,
  // cloth: the head's shade on the shoulders, a few soft folds above the belt
  cloth: `c *= mix(1.0, 0.78, smoothstep(0.1, 0.22, vO.y)); float an = atan(vO.x, vO.z), low = smoothstep(0.04, -0.12, vO.y);
    c *= 1.0 - 0.13 * low * smoothstep(0.35, 0.95, sin(an * 9.0 + vO.y * 14.0));`,
}
const LIFT = { face: 0.62, skin: 0.62, cloth: 0.42, hair: 0.3, cap: 0.3, plain: 0.3 } // how much of its own colour a part keeps in the shade (skin most: a grey shadow makes a face look dirty)
const softShade = (kind) => (sh) => {
  sh.vertexShader = 'varying vec3 vO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;')
  sh.fragmentShader = 'varying vec3 vO;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 c = diffuseColor.rgb;\n${PAINT[kind] || ''}\ndiffuseColor.rgb = c; }`)
    .replace('#include <opaque_fragment>', `vec3 nn = normalize(vNormal); float rimK = 1.0 - max(dot(normalize(vViewPosition), nn), 0.0);
outgoingLight = mix(outgoingLight, diffuseColor.rgb * mix(vec3(0.86, 0.74, 0.8), vec3(1.06, 1.03, 1.0), smoothstep(-0.7, 0.5, nn.y + nn.z * 0.4)), ${LIFT[kind].toFixed(2)});
outgoingLight = mix(outgoingLight, outgoingLight * diffuseColor.rgb * 1.15, 0.45 * smoothstep(0.35, 0.85, rimK) * smoothstep(0.5, -0.6, nn.y)); // the edge that turns away goes deeper in its own colour: it parts him from the field without a line
outgoingLight += vec3(1.0, 0.96, 0.88) * smoothstep(0.55, 1.0, rimK) * smoothstep(0.0, 0.8, nn.y) * 0.22;
#include <opaque_fragment>`)
}
export const soft = (color, kind = 'plain') => { const m = new THREE.MeshLambertMaterial({ color }); m.onBeforeCompile = softShade(kind); m.customProgramCacheKey = () => 'soft-' + kind; return m }
export const toon = soft
export const basic = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra })
export const lam = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra })
export const OUT = basic(0x2b2438, { side: THREE.BackSide })
export const BALL = new THREE.SphereGeometry(1, 24, 16), BALL_S = new THREE.SphereGeometry(1, 16, 11), CYL = new THREE.CylinderGeometry(1, 1, 1, 14), BOX = new THREE.BoxGeometry(1, 1, 1)
export const LINE = 0.026
// a mesh at a place and size. (The other numbers were the ink outline's; the poses and the extras still pass them.)
export function tp(geo, mat, x, y, z, sx, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz)
  return m
}
const V2 = (x, y) => new THREE.Vector2(x, y)
const PEAR = new THREE.LatheGeometry([[0, 0], [0.16, 0.004], [0.245, 0.05], [0.27, 0.14], [0.262, 0.24], [0.225, 0.34], [0.16, 0.42], [0.07, 0.465], [0, 0.47]].map(([r, y]) => V2(r, y - 0.235)), 22)
const LEG = new THREE.CapsuleGeometry(0.085, 0.16, 3, 10), ARM = new THREE.CapsuleGeometry(0.062, 0.15, 3, 10).rotateX(Math.PI / 2)
const DOME = new THREE.SphereGeometry(1, 24, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)
const ARC = new THREE.TorusGeometry(0.058, 0.016, 6, 12, Math.PI), SMILE = new THREE.TorusGeometry(0.05, 0.014, 6, 12, Math.PI)
const BROW = new THREE.CapsuleGeometry(0.014, 0.07, 2, 6).rotateZ(Math.PI / 2), RING = new THREE.TorusGeometry(1, 0.13, 6, 18), CONE = new THREE.ConeGeometry(1, 1, 10)
const BATG = new THREE.CylinderGeometry(0.055, 0.024, 0.78, 12).translate(0, 0.39, 0)
const softShadow = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(0.55, 'rgba(0,0,0,.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx })()
export const SHADOW_MAT = basic(0x0b2412, { map: softShadow, transparent: true, opacity: 0.8, depthWrite: false })
export const DISC = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)

const SKIN_C = [0xffdcc6, 0xf7cba8, 0xdda878, 0xa9744f], SKINS = SKIN_C.map((c) => soft(c, 'skin')), FACES = SKIN_C.map((c) => soft(c, 'face')), HAIRS = [0x7a4a2a, 0x2a2430, 0xf2c14e, 0xe0703a, 0x3b4a8c, 0xc98bd8].map((c) => soft(c, 'hair'))
const DARK = basic(0x2a1e30), WHITE_B = basic(0xffffff), PINK = basic(0xff8f9a, { transparent: true, opacity: 0.6 }), TONGUE = basic(0xff7a8a)
// painted eyes: lash line with a flick, an iris that lightens downwards with fine rays, two glints. One picture per eye colour and side.
const EYE_C = [['#2c1c52', '#6a48b0', '#c3a4f2'], ['#0e2f5e', '#2b7ad0', '#97dcff'], ['#12402a', '#3a9a5c', '#b0ec9c'], ['#46200f', '#a2592a', '#f3bc74']]
const eyeTex = (c, side) => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const g = cv.getContext('2d'), ov = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7) }
  g.fillStyle = '#fffaf6'; ov(64, 86, 45, 58); g.fill()
  g.save(); ov(64, 86, 45, 58); g.clip()
  const ir = g.createLinearGradient(0, 32, 0, 146); ir.addColorStop(0, c[0]); ir.addColorStop(0.5, c[1]); ir.addColorStop(1, c[2]); g.fillStyle = ir; ov(64, 90, 39, 53); g.fill()
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.17)' : 'rgba(0,0,0,.13)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(64 + Math.cos(a) * 17, 92 + Math.sin(a) * 22); g.lineTo(64 + Math.cos(a) * 37, 92 + Math.sin(a) * 50); g.stroke() }
  g.strokeStyle = c[0]; g.lineWidth = 5; ov(64, 90, 38, 52); g.stroke()
  g.fillStyle = '#160d20'; ov(64, 86, 17, 25); g.fill()
  const lid = g.createLinearGradient(0, 26, 0, 74); lid.addColorStop(0, 'rgba(24,12,34,.75)'); lid.addColorStop(1, 'rgba(24,12,34,0)'); g.fillStyle = lid; g.fillRect(0, 20, 128, 60)
  g.restore()
  g.strokeStyle = '#23162b'; g.lineCap = 'round'; g.lineWidth = 11; g.beginPath(); g.ellipse(64, 86, 45, 57, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke()
  g.lineWidth = 8; g.beginPath(); g.moveTo(64 + side * 40, 60); g.lineTo(64 + side * 55, 47); g.stroke()
  g.strokeStyle = 'rgba(60,34,50,.55)'; g.lineWidth = 3; g.beginPath(); g.ellipse(64, 86, 44, 58, 0, Math.PI * 0.22, Math.PI * 0.78); g.stroke()
  g.fillStyle = '#fff'; ov(48, 63, 13, 16); g.fill(); g.globalAlpha = 0.85; ov(82, 118, 6.5, 8); g.fill()
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
const EYES = [-1, 1].map((side) => EYE_C.map((c) => basic(0xffffff, { map: eyeTex(c, side), transparent: true, depthWrite: false })))
const EYEG = (() => { const g = new THREE.PlaneGeometry(0.2, 0.25, 6, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -1.35 * (p.getX(i) ** 2 + p.getY(i) ** 2)); return g })()
const WOOD = toon(0xc9803a), LEATHER = toon(0xa5612f), SHOE = toon(0x333a4d), WHITE_T = toon(0xffffff), GEAR = toon(0x39425a)
const numTex = {}
// shared by every kid (a new one per kid was never freed when a rival team left: +2 geometries a match, 11-29 mem_check)
const NUMG = new THREE.CylinderGeometry(0.268, 0.25, 0.2, 10, 1, true, Math.PI - 0.62, 1.24), MASKG = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38)
export const numberTextures = () => Object.keys(numTex).length // a cache: one per shirt number and colour seen, never more
export function numberTexture(n, color) {
  const key = n + ':' + color; if (numTex[key]) return numTex[key]
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const g = cv.getContext('2d')
  g.font = '900 84px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(n, 64, 52); g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.fillText(n, 64, 52)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return numTex[key] = t
}
// the colours a team wears, made once per team
export function teamMats(look) {
  const dark = (look.jersey & 0xff) + (look.jersey >> 8 & 0xff) + (look.jersey >> 16 & 0xff) < 300
  return { look, cap: toon(look.cap), dome: soft(look.cap, 'cap'), jersey: soft(look.jersey, 'cloth'), trim: toon(look.trim), pants: toon(look.pants), num: dark ? 0xffffff : look.trim }
}
export const UMP_LOOK = { cap: 0x23283a, jersey: 0x39507a, trim: 0x23283a, pants: 0x8f97a8, extra: '' }

const RX = 0.37, RY = 0.345, RZ = 0.355
const F = (x, y) => RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2 - (y / RY) ** 2))
export function makeKid(M, role = 'field') {
  const k = { root: new THREE.Group(), role, t: Math.random() * 10, mood: '', blink: 1 + Math.random() * 3, blinkT: 0, skin: [], hair: [], styles: [], M }
  const body = k.body = new THREE.Group(); k.root.add(body)
  const sh = k.shadow = new THREE.Mesh(DISC, SHADOW_MAT); sh.scale.set(0.5, 1, 0.42); sh.position.y = 0.03; k.root.add(sh)
  const torso = k.torso = new THREE.Group(); torso.position.y = 0.38; body.add(torso)
  const skin = (m) => { k.skin.push(m); return m }
  // legs: short, white socks, chunky shoes
  k.legs = [1, -1].map((s) => {
    const g = new THREE.Group(); g.position.set(0.115 * s, 0.4, 0)
    g.add(tp(LEG, M.pants, 0, -0.15, 0, 1, 1, 1, 1, 0.085, 0.165, 0.085))
    g.add(tp(CYL, M.trim, 0, -0.27, 0, 0.088, 0.06, 0.088, 0))
    g.add(k.shoe = tp(BALL_S, SHOE, 0, -0.345, 0.045, 0.105, 0.075, 0.16)); (k.shoes ||= []).push(k.shoe)
    body.add(g); return g
  })
  // pear body in the jersey, a belt, a trim stripe down the front, the number on the back
  torso.add(tp(PEAR, M.jersey, 0, 0.235, 0, 1, 1, 1, 1, 0.27, 0.235, 0.27))
  { const belt = new THREE.Mesh(RING, M.trim); belt.rotation.x = Math.PI / 2; belt.scale.set(0.262, 0.262, 0.2); belt.position.y = 0.085; torso.add(belt) }
  for (const y of [0.3, 0.2]) torso.add(tp(BALL_S, M.trim, 0, y, Math.sqrt(Math.max(0, 0.27 ** 2 - (y - 0.14) ** 2 * 0.9)) - 0.004, 0.022, 0.022, 0.012, 0))
  k.num = new THREE.Mesh(NUMG, basic(0xffffff, { transparent: true, depthWrite: false })); k.num.position.y = 0.23; torso.add(k.num)
  // arms: sleeve, arm, hand. Built along +z so a pose only says where the hand points.
  k.arms = [1, -1].map((s) => {
    const g = new THREE.Group(); g.position.set(0.215 * s, 0.37, 0); g.rotation.order = 'YXZ'
    g.add(tp(BALL_S, M.trim, 0, 0, 0.05, 0.1, 0.1, 0.11))
    g.add(skin(tp(ARM, SKINS[0], 0, 0, 0.17, 1, 1, 1, 1, 0.062, 0.062, 0.14)))
    const hand = skin(tp(BALL_S, SKINS[0], 0, 0, 0.3, 0.085)); g.add(hand); g.userData.hand = hand
    torso.add(g); return g
  })
  // glove on the left hand (fielders, catcher: a big mitt)
  if (role === 'field' || role === 'catcher') { const s = role === 'catcher' ? 1.35 : 1; k.glove = tp(BALL_S, LEATHER, 0, 0, 0.33, 0.15 * s, 0.15 * s, 0.1 * s); k.glove.add(tp(BALL_S, LEATHER, 0.75, 0.5, 0, 0.45, 0.55, 0.8, 0)); k.arms[0].add(k.glove); k.arms[0].userData.hand.visible = false }
  // bat (batters)
  if (role === 'bat') { const b = k.bat = new THREE.Group(); b.add(tp(BATG, WOOD, 0, 0, 0, 1, 1, 1, 1, 0.045, 0.39, 0.045)); b.add(tp(BALL_S, WOOD, 0, 0, 0, 0.04, 0.025, 0.04)); torso.add(b) }
  if (role === 'catcher' || role === 'ump') { const pad = tp(BALL, role === 'ump' ? GEAR : M.trim, 0, 0.24, 0.13, 0.2, 0.21, 0.17); torso.add(pad) }

  // head: the biggest part
  const head = k.head = new THREE.Group(); head.position.set(0, 0.74, 0); torso.add(head)
  { const f = skin(tp(BALL, FACES[0], 0, 0, 0, RX, RY, RZ)); f.userData.face = true; head.add(f) }
  for (const s of [-1, 1]) head.add(skin(tp(BALL_S, SKINS[0], RX * s, -0.06, -0.01, 0.05, 0.075, 0.065)))
  const hair = (m, style) => { k.hair.push(m); if (style !== undefined) { m.userData.style = style; k.styles.push(m) } return m }
  head.add(hair(tp(BALL, HAIRS[0], 0, -0.02, -0.05, RX + 0.014, RY * 0.97, RZ)))
  for (const s of [-1, 1]) {
    head.add(hair(tp(BALL_S, HAIRS[0], 0.37 * s, -0.24, -0.1, 0.12, 0.14, 0.12), 1)) // twin tails
    head.add(hair(tp(BALL_S, HAIRS[0], 0.2 * s, 0.06, F(0.2, 0.06) - 0.03, 0.12, 0.07, 0.06, 0.6), 2)) // fringe under the brim
    head.add(hair(tp(BALL_S, HAIRS[0], 0.33 * s, -0.12, 0.12, 0.05, 0.12, 0.07, 0.6), 3)) // sideburn locks
  }
  // cap: dome, brim to the front, a button, a white front panel
  const cap = k.cap = new THREE.Group(); head.add(cap)
  cap.add(tp(DOME, M.dome || M.cap, 0, 0.07, -0.005, RX + 0.03, 0.31, RZ + 0.03))
  { const brim = tp(BALL_S, M.cap, 0, 0.1, 0.36, 0.25, 0.028, 0.2); brim.rotation.x = 0.12; cap.add(brim) }
  cap.add(k.capBtn = tp(BALL_S, M.trim, 0, 0.385, -0.005, 0.045, 0.028, 0.045, 0.7))
  cap.add(k.capFront = tp(BALL_S, WHITE_T, 0, 0.21, 0.335, 0.085, 0.07, 0.03, 0))
  extras(k, head, cap, M)
  if (role === 'catcher' || role === 'ump') { // a face guard: a ring and a bar
    const cage = new THREE.Mesh(RING, GEAR); cage.scale.set(0.27, 0.23, 0.18); cage.position.set(0, -0.06, 0.3); head.add(cage)
    const bar = tp(CYL, GEAR, 0, -0.06, 0.345, 0.016, 0.44, 0.016, 0); bar.rotation.z = Math.PI / 2; head.add(bar)
  }
  // face: big eyes close to the middle, brows, blush, a mouth for every mood
  const fc = k.face = { eyes: [], joy: [], brows: [], mouths: {}, iris: [] }
  const EX = 0.135, EY = -0.045
  for (const s of [-1, 1]) {
    const yaw = Math.asin(EX * s / RX) * 0.95, z = F(EX, EY)
    const e = new THREE.Group(); e.position.set(EX * s, EY, z - 0.014); e.rotation.y = yaw; head.add(e)
    const eye = new THREE.Mesh(EYEG, EYES[(s + 1) / 2][0]); eye.userData.side = (s + 1) / 2; eye.position.z = 0.03; e.add(eye); fc.iris.push(eye)
    fc.eyes.push(e)
    const j = new THREE.Group(); j.position.set(EX * s, EY - 0.02, z + 0.004); j.rotation.y = yaw; j.add(new THREE.Mesh(ARC, DARK)); j.visible = false; head.add(j); fc.joy.push(j)
    const b = new THREE.Group(); b.position.set(EX * s, EY + 0.135, F(EX, EY + 0.135) + 0.004); b.rotation.y = yaw; b.add(new THREE.Mesh(BROW, DARK)); head.add(b); fc.brows.push(b)
  }
  const MY = -0.175, mz = F(0, MY) + 0.004
  const mouth = (name, m) => { m.position.set(0, MY, mz); m.visible = false; head.add(m); fc.mouths[name] = m }
  { const m = new THREE.Mesh(SMILE, DARK); m.rotation.z = Math.PI; m.position.y = 0.02; const g = new THREE.Group(); g.add(m); mouth('smile', g) }
  { const g = new THREE.Group(), o = new THREE.Mesh(BALL_S, DARK); o.scale.set(0.058, 0.046, 0.016); g.add(o); const tg = new THREE.Mesh(BALL_S, TONGUE); tg.scale.set(0.034, 0.02, 0.012); tg.position.set(0, -0.022, 0.008); g.add(tg); mouth('open', g) }
  { const m = new THREE.Mesh(SMILE, DARK); m.scale.setScalar(0.8); m.position.y = -0.03; const g = new THREE.Group(); g.add(m); mouth('frown', g) }
  { const g = new THREE.Group(), o = new THREE.Mesh(BALL_S, DARK); o.scale.set(0.026, 0.032, 0.014); g.add(o); mouth('o', g) }
  { const g = new THREE.Group(), o = new THREE.Mesh(BROW, DARK); o.scale.set(0.7, 0.9, 0.9); g.add(o); mouth('flat', g) }
  setMood(k, 'idle'); setVariant(k, 0, 0)
  return k
}
// what only one team wears
function extras(k, head, cap, M) {
  const x = M.look.extra, add = (m) => { head.add(m); return m }
  if (x === 'leaf') for (const s of [-1, 1]) { const l = tp(BALL_S, toon(0x7ddc5a), 0.07 * s, 0.47, 0, 0.085, 0.022, 0.05); l.rotation.z = 0.6 * s; add(l) }
  if (x === 'ears') for (const s of [-1, 1]) { const e = tp(CONE, M.cap, 0.2 * s, 0.4, -0.02, 0.085, 0.17, 0.06, 1, 0.085, 0.085, 0.06); e.rotation.z = -0.25 * s; add(e); add(tp(CONE, WHITE_T, 0.2 * s, 0.39, 0.012, 0.045, 0.1, 0.03, 0)).rotation.z = -0.25 * s }
  if (x === 'glasses') { for (const s of [-1, 1]) { const g = new THREE.Mesh(RING, DARK); g.scale.set(0.085, 0.085, 0.03); g.position.set(0.135 * s, -0.045, F(0.135, -0.045) + 0.02); g.rotation.y = 0.36 * s; add(g) } add(tp(CYL, DARK, 0, -0.03, F(0, -0.03) + 0.02, 0.008, 0.1, 0.008, 0)).rotation.z = Math.PI / 2 }
  if (x === 'black') for (const s of [-1, 1]) { const b = new THREE.Mesh(BROW, DARK); b.scale.set(0.9, 1.5, 1); b.position.set(0.15 * s, -0.135, F(0.15, -0.135) + 0.004); b.rotation.y = 0.4 * s; add(b) }
  if (x === 'band') { const b = new THREE.Mesh(RING, M.trim); b.rotation.x = Math.PI / 2; b.scale.set(RX + 0.03, RZ + 0.03, 0.25); b.position.y = 0.085; add(b); for (const s of [-1, 1]) { const t = tp(BALL_S, M.trim, 0.06 * s, 0.0, -0.4, 0.035, 0.11, 0.02, 0.6); t.rotation.z = 0.3 * s; t.rotation.x = -0.4; add(t) } }
  if (x === 'mask') { const m = new THREE.Mesh(MASKG, M.cap); m.scale.set(RX + 0.012, RY + 0.012, RZ + 0.014); add(m); k.masked = true }
  if (x === 'star') { cap.visible = false; add(tp(CYL, M.cap, 0, 0.22, 0, 0.42, 0.03, 0.42, 1, 0.42, 0.03, 0.42)); add(tp(CYL, M.cap, 0, 0.42, 0, 0.26, 0.4, 0.26, 1, 0.26, 0.2, 0.26)); const b = new THREE.Mesh(RING, M.trim); b.rotation.x = Math.PI / 2; b.scale.set(0.265, 0.265, 0.3); b.position.y = 0.29; add(b) }
  if (x === 'crown') { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = tp(CONE, toon(0xffe27a), Math.sin(a) * 0.15, 0.45, Math.cos(a) * 0.15 - 0.005, 0.05, 0.14, 0.05, 1, 0.05, 0.07, 0.05); add(c) } const b = new THREE.Mesh(RING, toon(0xffe27a)); b.rotation.x = Math.PI / 2; b.scale.set(0.16, 0.16, 0.35); b.position.set(0, 0.385, -0.005); add(b) }
}
// one kid body shows any of the nine: skin, hair colour and style, eye colour, back number
// 12-05 the shop: what my team wears shows the Lv bought (0 = the plain look). gear = { bat, cap, glove, spikes } Lv 0..3
const GOLD = 0xf2c14e, SILVER = 0xd5dbe6
const GEAR_LOOK = { bat: [null, 0x2f3340, SILVER, GOLD], glove: [null, 0xc0392b, 0x2b2b33, GOLD], spikes: [null, 0xe8453c, SILVER, GOLD], cap: [null, 0xffd23f, SILVER, GOLD] }
const gearMats = {}; const gearMat = (c) => (gearMats[c] ||= toon(c))
export function wearGear(k, gear = {}) {
  const lk = (n) => GEAR_LOOK[n][gear[n] || 0]
  if (k.bat) for (const m of k.bat.children) m.material = lk('bat') ? gearMat(lk('bat')) : WOOD
  if (k.glove) { const m = lk('glove') ? gearMat(lk('glove')) : LEATHER; k.glove.material = m; for (const c of k.glove.children) c.material = m }
  if (k.shoes) for (const m of k.shoes) m.material = lk('spikes') ? gearMat(lk('spikes')) : SHOE
  if (k.capFront) { k.capFront.material = lk('cap') ? gearMat(lk('cap')) : WHITE_T; k.capBtn.material = gear.cap >= 2 ? gearMat(lk('cap')) : k.M.trim }
}
export function setVariant(k, v, no) {
  if (k.setVariant) return k.setVariant(v, no) // voxel kids bring their own
  const s = SKINS[v % 4], h = HAIRS[(v >> 2) % 6], style = (v >> 5) % 4
  for (const m of k.skin) m.material = m.userData.face ? FACES[v % 4] : s
  for (const m of k.hair) m.material = h
  for (const m of k.styles) m.visible = m.userData.style === style
  for (const i of k.face.iris) i.material = EYES[i.userData.side][(v >> 7) % 4]
  if (no) { k.num.material.map = numberTexture(no, k.M.num); k.num.material.needsUpdate = true; k.num.visible = true } else k.num.visible = false
}
export function setMood(k, mood) {
  if (k.mood === mood) return; k.mood = mood
  const f = k.face, joy = mood === 'happy', m = k.masked ? '' : mood === 'happy' ? 'open' : mood === 'sad' ? 'frown' : mood === 'wow' || mood === 'tired' ? 'o' : mood === 'focus' ? 'flat' : 'smile'
  f.eyes.forEach((e) => { e.visible = !joy }); f.joy.forEach((j) => { j.visible = joy })
  for (const n in f.mouths) f.mouths[n].visible = n === m
  const tilt = mood === 'focus' ? -0.35 : mood === 'sad' || mood === 'tired' ? 0.4 : mood === 'wow' ? 0 : 0.08, lift = mood === 'wow' ? 0.035 : mood === 'focus' ? -0.03 : 0
  f.brows.forEach((b, i) => { b.children[0].rotation.z = tilt * (i ? 1 : -1); b.children[0].position.y = lift })
}
// blink + reset: call every frame before a pose
function base(k, dt) {
  k.t += dt
  if (k.mood !== 'happy') { k.blink -= dt; if (k.blink < 0) { k.blinkT = 0.12; k.blink = 1.5 + Math.random() * 3 } if (k.blinkT > 0) k.blinkT -= dt; const s = k.blinkT > 0 ? 0.12 : k.mood === 'wow' ? 1.15 : k.mood === 'tired' ? 0.45 : 1; for (const e of k.face.eyes) e.scale.y = s }
  k.body.position.set(0, 0, 0); k.body.rotation.set(0, 0, 0); k.torso.rotation.set(0, 0, 0); k.torso.position.set(0, 0.38, 0); k.head.rotation.set(0, 0, 0)
  for (const l of k.legs) { l.rotation.set(0, 0, 0); l.userData.x0 ??= l.position.x; l.position.set(l.userData.x0, 0.4, 0) }
}
// point an arm (0 = left, 1 = right) along a direction in the torso's space; reach stretches it a little
function aim(k, i, x, y, z, reach = 1) { const a = k.arms[i], h = Math.hypot(x, z); a.rotation.y = Math.atan2(x, z); a.rotation.x = -Math.atan2(y, h); a.scale.z = reach }
const lerp = (a, b, t) => a + (b - a) * t, sat = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = sat(x); return x * x * (3 - 2 * x) }
const UP = new THREE.Vector3(0, 1, 0), dirV = new THREE.Vector3()

// 12-21 the deliveries (FEEDBACK 12-21 "투수 피치 폼 여러가지"): where the throwing hand points at the back (B), at the release (R, w 0.7) and at the finish (E), in the torso's space.
// yu / ys / yr / ye = the torso's turn at the top of the kick / the stride / the release / the finish, twist = the whole body turned at the kick (the tornado shows his back)
const PF = (o) => ({ yu: -1.25, ys: -1.25, yr: 0.55, ye: 0.6, twist: 0, lean: 0.55, tilt: -0.1, stride: 0.35, drop: 0.06, hop: 0, kick: 1.25, kz: 0, lead: 0.55, back: 0.6, uy: 0.3, gy: 0.35, quick: false, B: [-0.75, 0.65, -0.75], R: [-0.2, 0.5, 0.8], E: [0.35, -0.75, 0.9], ...o })
export const PFORM = {
  over: PF({ kick: 1.75, hop: 0.05, uy: 0.75, gy: 0.7, tilt: -0.32, lean: 0.62, stride: 0.4, B: [-0.35, 0.95, -0.6], R: [-0.05, 0.9, 0.5], E: [0.45, -0.85, 0.7] }),
  three: PF({}),
  side: PF({ kick: 1.1, uy: 0.15, tilt: 0.22, lean: 0.32, drop: 0.11, yr: 0.75, ye: 0.9, B: [-0.95, 0.15, -0.55], R: [-0.8, 0.02, 0.62], E: [0.6, -0.3, 0.75] }),
  sub: PF({ kick: 1.0, uy: 0.1, gy: 0.1, tilt: 0.3, lean: 1.0, drop: 0.2, stride: 0.42, lead: 0.9, back: 0.85, yr: 0.5, B: [-0.5, -0.8, -0.35], R: [-0.32, 0.12, 0.95], E: [0.45, 0.45, 0.75] }),
  slide: PF({ quick: true, kick: 0.3, yu: -0.85, ys: -0.85, uy: 0.12, gy: 0.15, stride: 0.3, B: [-0.6, 0.55, -0.55], R: [-0.15, 0.5, 0.8] }),
  tornado: PF({ yu: -1.9, ys: -1.5, twist: -0.85, kick: 1.6, kz: -0.25, hop: 0.05, uy: 0.85, gy: 0.85, tilt: -0.22, lean: 0.6, B: [-0.7, 0.75, -0.7], R: [-0.1, 0.65, 0.72], E: [0.45, -0.8, 0.7] }),
}
export const PFORMS = Object.keys(PFORM)
// 12-21 the stances: hands (h) and the bat's lean (d) in the stance, the chest's turn (yaw), lean, how low (drop: the torso, low: the whole kid on wider feet sp),
// the front foot back (fz < 0, open) or in (fz > 0, closed), a waggle (wag), a leg kick (kick) or a toe tap (tap) as the ball comes. All of them meet the same bat over the plate at 0.42
const BF = (o) => ({ h: [-0.36, 0.42, 0.12], d: [-0.7, 0.65, -0.3], yaw: -0.35, lean: 0.12, drop: 0, low: 0, sp: 0.3, fz: 0, bz: 0, wag: 0, kick: 0, tap: 0, look: 0, ...o })
export const BFORM = {
  std: BF({}),
  open: BF({ yaw: -0.05, fz: -0.13, bz: 0.03, sp: 0.26, h: [-0.34, 0.45, 0.1] }),
  closed: BF({ yaw: -0.62, fz: 0.12, bz: -0.03, h: [-0.4, 0.4, 0.1], d: [-0.75, 0.6, -0.35] }),
  crouch: BF({ lean: 0.4, drop: 0.02, low: 0.075, sp: 0.62, look: 0.28, h: [-0.38, 0.33, 0.18], d: [-0.82, 0.45, -0.35] }),
  high: BF({ h: [-0.42, 0.58, 0.16], d: [-0.35, 0.92, -0.2], wag: 0.25, sp: 0.24, lean: 0.06 }),
  kick: BF({ kick: 0.95, yaw: -0.45 }),
  tap: BF({ tap: 0.32, sp: 0.24, h: [-0.36, 0.46, 0.12] }),
}
export const BFORMS = Object.keys(BFORM).filter((x) => x !== 'std')

export const POSE = {
  idle(k, dt) { base(k, dt); const b = Math.sin(k.t * 2.4) * 0.012; k.torso.position.y += b; aim(k, 0, 0.35, -1, 0.1); aim(k, 1, -0.35, -1, 0.1) },
  // fielder ready: knees bent, glove out front
  ready(k, dt) { base(k, dt); const b = Math.sin(k.t * 3) * 0.015; k.torso.position.y += b - 0.05; k.torso.rotation.x = 0.28; k.head.rotation.x = -0.2; aim(k, 0, 0.3, -0.5, 0.8); aim(k, 1, -0.3, -0.6, 0.7); k.legs[0].rotation.z = 0.25; k.legs[1].rotation.z = -0.25 },
  run(k, dt, rate = 1) {
    base(k, dt); const p = k.t * 17 * rate, s = Math.sin(p)
    k.torso.rotation.x = 0.32; k.head.rotation.x = -0.22; k.body.position.y = Math.abs(Math.cos(p)) * 0.07
    k.legs[0].rotation.x = s * 1.0; k.legs[1].rotation.x = -s * 1.0
    aim(k, 0, 0.25, -0.6 - s * 0.3, -s * 0.9); aim(k, 1, -0.25, -0.6 + s * 0.3, s * 0.9)
  },
  cheer(k, dt) { base(k, dt); const j = Math.abs(Math.sin(k.t * 9)); k.body.position.y = j * 0.2; aim(k, 0, 0.45, 1, 0.1, 1.1); aim(k, 1, -0.45, 1, 0.1, 1.1); k.head.rotation.x = -0.15; k.legs[0].rotation.z = 0.2 * j; k.legs[1].rotation.z = -0.2 * j },
  sad(k, dt) { base(k, dt); k.torso.rotation.x = 0.3; k.head.rotation.x = 0.35; aim(k, 0, 0.2, -1, 0.15); aim(k, 1, -0.2, -1, 0.15) },
  // 12-05 the show (TODO 다음 3). w 0..1: a dive (flies flat, glove out, lands on the belly), a jump catch at the wall, a slide into home
  dive(k, dt, w) { base(k, dt); const a = ease(w * 1.8), air = Math.sin(sat(w * 1.4) * Math.PI); k.body.rotation.x = a * 1.35; k.body.position.y = 0.12 + air * 0.32 - a * 0.1; k.body.position.z = a * 0.5; k.head.rotation.x = -a * 0.9; aim(k, 0, 0.15, 0.1, 1, 1.2); aim(k, 1, -0.3, -0.1, 0.8, 1.05); k.legs[0].rotation.x = a * 0.5; k.legs[1].rotation.x = a * 0.8 },
  leap(k, dt, w) { base(k, dt); const j = Math.sin(sat(w) * Math.PI); k.body.position.y = j * 0.85; k.head.rotation.x = -0.5; aim(k, 0, 0.1, 1, 0.15, 1.25); aim(k, 1, -0.4, 0.2, -0.2); k.legs[0].rotation.x = -0.9 * j; k.legs[1].rotation.x = 0.3 * j },
  slide(k, dt, w) { base(k, dt); const a = ease(w * 2.5); k.body.rotation.x = -a * 1.1; k.body.position.y = -a * 0.22; k.head.rotation.x = a * 0.6; k.legs[0].rotation.x = -a * 1.4; k.legs[1].rotation.x = -a * 1.0; aim(k, 0, 0.6, 0.6, -0.3, 1.1); aim(k, 1, -0.6, 0.6, -0.3, 1.1) },
  // glove up for a catch
  reach(k, dt, up = 1) { base(k, dt); aim(k, 0, 0.2, 0.3 + up * 0.7, 0.6, 1.15); aim(k, 1, -0.35, -0.8, 0.2); k.head.rotation.x = -0.3 * up },
  // throw: w 0..1
  throw(k, dt, w) { base(k, dt); const c = ease(w * 1.6), f = ease((w - 0.35) * 2.2); k.torso.rotation.y = lerp(-0.9, 0.5, f); k.torso.rotation.x = f * 0.3; aim(k, 1, lerp(-0.6, -0.1, f), lerp(0.6, -0.2, f), lerp(-0.7, 1, f), 1.1); aim(k, 0, 0.3, lerp(0.1, -0.7, f), lerp(0.8, 0.2, f)); k.legs[0].rotation.x = -0.5 * c * (1 - f) },
  // batter. s < 0: waiting in the stance; 0..1: the swing (contact near 0.42). ld 0..1 = the load as the ball comes (game.js batLoad). k.bform picks the stance (BFORM): only the look changes
  bat(k, dt, s, ld = 0) {
    base(k, dt)
    const F = BFORM[k.bform] || BFORM.std
    const wait = s < 0, w = wait ? 0 : s, c = ease(w / 0.42), f = ease((w - 0.42) / 0.5), sw = 1 - c
    const wig = wait ? Math.sin(k.t * 5) * 0.06 : 0, wag = F.wag * sw * (1 - ld * 0.8), wa = k.t * 7
    const yaw = lerp(lerp(F.yaw - 0.3 * ld, 0.75, c), 1.9, f)
    k.torso.rotation.y = yaw; k.torso.rotation.x = lerp(F.lean, 0.12, c); k.torso.position.y += (wait ? Math.sin(k.t * 2.5) * 0.012 : 0) - 0.03 - F.drop * sw
    k.body.position.y = -F.low * lerp(1, 0.6, c); k.body.position.x = -0.05 * ld * sw + 0.04 * c
    k.head.rotation.y = Math.min(1.8, 1.25 - yaw * 0.85); k.head.rotation.x = -0.04 - F.look * sw
    // feet: open / closed set the front foot back or in, the load brings it to the line; the kick and the tap lift it as the ball comes, the swing plants it
    const lift = F.kick * Math.sin(Math.PI / 2 * ld) * sw + F.tap * Math.max(0, Math.sin(k.t * 3.6)) ** 6 * (1 - ld) * sw
    k.legs[0].position.z = F.fz * (1 - ld * 0.7) * sw; k.legs[1].position.z = F.bz * sw
    k.legs[0].rotation.z = lerp(F.sp, 0.42, c); k.legs[1].rotation.z = -lerp(F.sp, 0.32, c)
    k.legs[0].rotation.x = -lift - (F.kick || F.tap ? 0 : Math.sin(sat(w / 0.3) * Math.PI) * 0.5 * (wait ? 0 : 1)) - ld * 0.18 * sw * (F.kick ? 0 : 1)
    // hands: below the back ear -> out over the plate -> past the front shoulder. The big round head (r 0.37 at y 0.74) stays clear of the bat
    // in every frame: the bat starts at the hands and leans away from the head (checked against the head sphere + 0.05 for the cap; the follow-through stays low and wide for the square voxel head)
    const h0 = [F.h[0] - 0.06 * ld, F.h[1] + 0.03 * ld + Math.sin(wa * 0.5) * wag * 0.1, F.h[2] - 0.03 * ld]
    const hx = lerp(lerp(h0[0], 0.0, c), 0.42, f), hy = lerp(lerp(h0[1], 0.28, c), 0.3, f), hz = lerp(lerp(h0[2], 0.36, c), 0.05, f)
    k.bat.position.set(hx, hy + wig * 0.3, hz)
    // bat: up and back, leaning away from the head -> flat, pointing out -> up and out past the front shoulder
    dirV.set(lerp(lerp(F.d[0] + wig + Math.sin(wa) * wag, -0.75, c), 0.75, f), lerp(lerp(F.d[1] - 0.1 * ld, -0.12, c), 0.3, f), lerp(lerp(F.d[2] + Math.cos(wa) * wag - 0.1 * ld, 0.9, c), -0.75, f)).normalize()
    k.bat.quaternion.setFromUnitVectors(UP, dirV)
    for (let i = 0; i < 2; i++) { const a = k.arms[i], dx = hx - a.position.x + (i ? 0.03 : -0.03), dy = hy - a.position.y, dz = hz - a.position.z, d = Math.hypot(dx, dy, dz); aim(k, i, dx, dy, dz, Math.max(0.6, d / 0.3)) }
  },
  // pitcher. w < 0: set (ball in the glove); 0..1: windup, stride, release at 0.7, follow through. k.pform picks the delivery (PFORM): only the look changes, the release stays at 0.7
  pitch(k, dt, w) {
    base(k, dt)
    if (w < 0) { k.torso.rotation.y = -0.7; k.head.rotation.y = 0.65; aim(k, 0, 0.05, 0.05, 1, 0.75); aim(k, 1, -0.05, 0.02, 1, 0.75); k.torso.position.y += Math.sin(k.t * 2.5) * 0.01; return }
    const F = PFORM[k.pform] || PFORM.three
    if (F.quick && w < 0.7) w = sat((w - 0.3) / 0.4) * 0.7 // the slide step stays set, then goes all at once
    const up = ease(w / 0.32), st = ease((w - 0.32) / 0.3), rel = sat((w - 0.56) / 0.14) ** 2, fol = 1 - (1 - sat((w - 0.7) / 0.3)) ** 2, ln = ease((w - 0.5) / 0.3), kick = up * (1 - st)
    const yaw = lerp(lerp(lerp(-0.7, F.yu, up), F.ys, st), F.yr, rel) + (F.ye - F.yr) * fol
    // at the kick the whole body stands side-on (legs too), so the lifted leg shows from home plate instead of hiding behind the body
    k.body.rotation.y = (F.twist - 0.9) * kick
    k.torso.rotation.y = yaw + 0.9 * kick; k.head.rotation.y = Math.max(-1.3, Math.min(1.3, -(k.torso.rotation.y + k.body.rotation.y) * 0.85))
    k.torso.rotation.x = lerp(-0.12 * up, F.lean, ln); k.head.rotation.x = -Math.max(0, k.torso.rotation.x - 0.4) * 0.7
    k.torso.rotation.z = F.tilt * ease((w - 0.45) / 0.25) * (1 - fol * 0.5)
    k.body.position.z = st * F.stride; k.body.position.y = -st * F.drop + kick * F.hop
    k.legs[0].rotation.x = -F.kick * kick - st * F.lead * (1 - fol * 0.5); k.legs[0].rotation.z = F.kz * kick; k.legs[1].rotation.x = st * F.back + fol * 0.5
    // glove arm: tucked -> points home -> tucks; throwing arm: at the chest -> back (B) -> through the release slot (R, at 0.7) -> the finish (E)
    aim(k, 0, lerp(0.05, 0.3, st), lerp(lerp(0.05, F.gy, up), -0.5, rel), lerp(1, 0.6, rel), 0.85)
    const P = (i) => lerp(lerp(lerp([-0.05, 0.02, 1][i], [-0.05, F.uy, 1][i], up), F.B[i], st), F.R[i], rel) + (F.E[i] - F.R[i]) * fol
    aim(k, 1, P(0), P(1), P(2), 1.12)
  },
  // catcher: low, mitt at (mx, my) relative to the middle of the zone, pop = recoil after a catch
  crouch(k, dt, mx = 0, my = 0, pop = 0) {
    base(k, dt); k.body.position.y = -0.2; k.torso.rotation.x = 0.2; k.head.rotation.x = -0.18
    for (let i = 0; i < 2; i++) { k.legs[i].rotation.x = -1.2; k.legs[i].rotation.z = i ? -0.55 : 0.55; k.legs[i].position.y = 0.42 }
    aim(k, 0, 0.1 + mx * 1.4, -0.05 + my * 1.2, 1, 1.15 - pop * 0.35); aim(k, 1, -0.3, -0.7, -0.2)
  },
  // umpire: bent behind the catcher; call 0..1 = the punch-out
  ump(k, dt, call = 0) {
    base(k, dt); const c = ease(call * 2.2) * (1 - ease((call - 0.75) * 4))
    k.torso.rotation.x = lerp(0.42, 0, c); k.head.rotation.x = lerp(-0.32, 0, c); k.torso.rotation.y = c * 0.5
    aim(k, 0, 0.3, -0.9, 0.3); aim(k, 1, lerp(-0.3, -0.25, c), lerp(-0.9, 0.55, c), lerp(0.3, 0.9, c), 1 + c * 0.2)
    k.legs[0].rotation.z = 0.3; k.legs[1].rotation.z = -0.3
  },
}
// one flat red band along the baseball seam, shared by every ball (720 vertices)
let SEAM_G = null; const SEAM_M = basic(0xff2a22, { side: THREE.DoubleSide })
function seamGeo() {
  if (SEAM_G) return SEAM_G
  const N = 120, RS = 6, R = 0.0558, r = 0.0026, rw = 0.0085, pos = [], idx = [], P = (i) => new THREE.Vector3().fromArray(seamPoint(i / N * Math.PI * 2)) // a flat band: wide along the ball, thin out of it
  for (let i = 0; i < N; i++) {
    const p = P(i), n = p.clone().normalize(), tg = P(i + 1).sub(P(i - 1)).normalize(), bn = new THREE.Vector3().crossVectors(tg, n)
    for (let j = 0; j < RS; j++) { const a = j / RS * Math.PI * 2, o = n.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(bn, Math.sin(a) * rw); pos.push(p.x * R + o.x, p.y * R + o.y, p.z * R + o.z) }
    for (let j = 0; j < RS; j++) { const a = i * RS + j, b = i * RS + (j + 1) % RS, c = ((i + 1) % N) * RS + j, d = ((i + 1) % N) * RS + (j + 1) % RS; idx.push(a, c, b, b, c, d) }
  }
  SEAM_G = new THREE.BufferGeometry(); SEAM_G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); SEAM_G.setIndex(idx)
  return SEAM_G
}
export function makeBall() {
  const g = new THREE.Group(), m = tp(BALL, WHITE_T, 0, 0, 0, 0.055); g.add(m)
  const rim = new THREE.Mesh(BALL, OUT); rim.scale.setScalar(1 + LINE * 1.1 / 0.055); m.add(rim) // the ball alone keeps its dark rim: it has to stand out from shirts and crowd
  g.add(new THREE.Mesh(seamGeo(), SEAM_M)) // the real seam curve (grip.js): spinning on a pitch's axis it shows four seams, two, or the slider's red dot
  return g
}
