// Mochi Baseball: the ballpark. Field picture painted once on a canvas, chalk and bases as meshes, a wall all the way round,
// stands with a crowd that jumps, a scoreboard that shows the real line score, light towers, and four kinds of weather.
import { THREE, basic, lam, toon, tp, BOX, CYL, BALL_S } from './kid.js?v=9614602'
import { K, BASES, fenceR } from './sim.js?v=9614602'

const THEMES = {
  day: { sky: ['#2f8ff0', '#9fdcff', '#e6f7ff'], hemi: [0xffffff, 0x8fbf7a, 1.55], sun: [0xfff4dc, 1.7], fog: [0xcfeeff, 120, 420], grass: 0xffffff, crowd: 1, glow: 0 },
  sunset: { sky: ['#4a5fd0', '#ff9a6a', '#ffe0a8'], hemi: [0xffd9c0, 0x9a8a6a, 1.35], sun: [0xffb070, 1.8], fog: [0xffc9a0, 110, 400], grass: 0xfff0d8, crowd: 0.95, glow: 0.4 },
  night: { sky: ['#070b24', '#1b2560', '#3a3f8a'], hemi: [0xbfd0ff, 0x4a6a5a, 1.15], sun: [0xffffff, 1.55], fog: [0x1b2560, 120, 420], grass: 0xdfeaff, crowd: 0.8, glow: 1 },
  rain: { sky: ['#5d6f84', '#93a4b5', '#b9c5d0'], hemi: [0xdde6f0, 0x6f8a78, 1.3], sun: [0xe6eef8, 1.0], fog: [0xa3b2c2, 70, 260], grass: 0xd6e6dc, crowd: 0.85, glow: 0.5 },
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0')
const pol = (ang, r) => [Math.sin(ang) * r, -Math.cos(ang) * r]

// The field is painted once as data, not as colour: R = mowing stripes, G = dirt (255) or grass (0), B = shade (footprints, soft contact
// shadows). The ground shader mixes the colours, so the edge between grass and dirt stays sharp up close with a small picture.
function fieldTexture() {
  const S = 1024, W = 110, cv = document.createElement('canvas'), k2 = document.createElement('canvas'); cv.width = cv.height = k2.width = k2.height = S
  const X = (x) => (x + 55) / W * S, Z = (z) => (z + 80) / W * S, M = S / W, rnd = (a, b) => a + Math.random() * (b - a)
  // stripes: diagonal bands crossed in the infield, arcs crossed by the same bands in the outfield
  const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, S, S)
  const out = g.createImageData(S, S), D = out.data
  const fence = (c) => { c.beginPath(); for (let i = 0; i <= 180; i++) { const a = -Math.PI + i / 180 * Math.PI * 2, [x, z] = pol(a, fenceR(a)); if (i) c.lineTo(X(x), Z(z)); else c.moveTo(X(x), Z(z)) } c.closePath() }
  // dirt
  fence(g); g.lineWidth = 5.4 * M; g.strokeStyle = '#fff'; g.stroke()
  g.save(); g.beginPath(); g.moveTo(X(0), Z(3.4)); g.lineTo(X(-42), Z(-38.6)); g.lineTo(X(42), Z(-38.6)); g.closePath(); g.clip()
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(0), Z(-9.2), 16.6 * M, 0, 7); g.fill(); g.restore()
  const cz = -BASES[1][0]
  g.fillStyle = '#000'; g.beginPath(); BASES.slice(0, 4).forEach(([x, z], i) => { const px = X(x * 0.8), pz = Z(cz + (z - cz) * 0.8); if (i) g.lineTo(px, pz); else g.moveTo(px, pz) }); g.closePath(); g.fill()
  g.fillStyle = '#fff'
  for (const [x, z, r] of [[0, 0, 2.9], [0, -9.2, 1.7], [BASES[1][0], BASES[1][1], 1.5], [BASES[2][0], BASES[2][1], 1.5], [BASES[3][0], BASES[3][1], 1.5]]) { g.beginPath(); g.arc(X(x), Z(z), r * M, 0, 7); g.fill() }
  g.lineWidth = 1.5 * M; g.beginPath(); g.moveTo(X(BASES[3][0]), Z(BASES[3][1])); g.lineTo(X(0), Z(0)); g.lineTo(X(BASES[1][0]), Z(BASES[1][1])); g.stroke()
  const dirt = g.getImageData(0, 0, S, S).data
  // shade: 128 = as it is
  const h = k2.getContext('2d', { willReadFrequently: true }); h.fillStyle = 'rgb(128,128,128)'; h.fillRect(0, 0, S, S)
  const blob = (x, z, rx, rz, v, al) => { h.save(); h.translate(X(x), Z(z)); h.scale(rx * M, rz * M); const r = h.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${v},${v},${v},${al})`); r.addColorStop(0.5, `rgba(${v},${v},${v},${al * 0.6})`); r.addColorStop(1, `rgba(${v},${v},${v},0)`); h.fillStyle = r; h.fillRect(-1, -1, 2, 2); h.restore() }
  for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), r = rnd(4, 38); blob(Math.sin(a) * r, -9 - Math.cos(a) * r, rnd(1.5, 4), rnd(1, 2.6), i % 2 ? 158 : 98, 0.36) } // the ground is never one colour
  for (const s of [-1, 1]) { blob(s * 0.8, 0.05, 0.75, 0.95, 78, 0.55); for (let i = 0; i < 9; i++) blob(s * rnd(0.45, 1.15), rnd(-0.7, 0.8), rnd(0.12, 0.26), rnd(0.12, 0.3), i % 3 ? 70 : 170, 0.5) } // dug-in batter's boxes
  blob(0, 1.5, 1, 0.6, 92, 0.4); blob(0, -8.5, 0.8, 0.7, 80, 0.5); blob(0, -9.2, 0.75, 0.32, 40, 0.5) // the catcher, the landing foot, the rubber
  for (let i = 1; i < 4; i++) { blob(BASES[i][0], BASES[i][1], 1.1, 0.9, 92, 0.4); blob(BASES[i][0], BASES[i][1], 0.62, 0.6, 24, 0.75) }
  blob(0, 0.03, 0.55, 0.5, 30, 0.6)
  for (let i = 0; i < 90; i++) { const a = rnd(-0.78, 0.78), r = rnd(8, 25); blob(Math.sin(a) * r, -Math.cos(a) * r, rnd(0.12, 0.4), rnd(0.1, 0.26), i % 3 ? 74 : 176, 0.5) }
  fence(h); h.strokeStyle = 'rgba(30,30,30,.16)'; for (const w of [3.6, 2.4, 1.3]) { h.lineWidth = w * M; h.stroke() } // the wall's shadow
  const shade = h.getImageData(0, 0, S, S).data
  for (let j = 0, i = 0; j < S; j++) for (let k = 0; k < S; k++, i += 4) {
    const x = (k + 0.5) / M - 55, z = (j + 0.5) / M - 80, inn = Math.abs(x) + Math.abs(z + D0) < D0, u = (x + z) * 0.7071
    const a = inn ? Math.sin(u / 1.15 * Math.PI) : Math.sin(Math.hypot(x, z) / 2.9 * Math.PI), b = Math.sin((x - z) * 0.7071 / (inn ? 1.15 : 2.9) * Math.PI), sq = (v) => Math.max(-1, Math.min(1, v * 5))
    D[i] = 128 + sq(a) * 78 + sq(b) * 40; D[i + 1] = dirt[i]; D[i + 2] = shade[i]; D[i + 3] = 255
  }
  g.putImageData(out, 0, 0)
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t
}
const D0 = -BASES[1][1]
// a small tile that repeats over the whole ground: R = grass blades, G = grains and pebbles, B = rake lines, each around 128
function detailTexture() {
  const S = 256, mk = (f) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, S, S); f(g); return g.getImageData(0, 0, S, S).data }
  const R = Math.random, wrap = (g, f) => { const x = R() * S, y = R() * S; for (const a of [0, -S]) for (const b of [0, -S]) { g.save(); g.translate(x + a, y + b); f(g); g.restore() } }
  const once = (f) => { const v = R(), w = R(), q = R(); return (g) => f(g, v, w, q) }
  const blades = mk((g) => { for (let i = 0; i < 1500; i++) wrap(g, once((c, v, w, q) => { c.strokeStyle = v < 0.5 ? `rgba(20,20,20,${0.12 + w * 0.2})` : `rgba(240,240,240,${0.1 + w * 0.2})`; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo((q - 0.5) * 7, -6 - w * 8); c.stroke() })) })
  const grain = mk((g) => {
    for (let i = 0; i < 26; i++) wrap(g, once((c, v, w) => { const r = 14 + w * 26, a = c.createRadialGradient(0, 0, 0, 0, 0, r), k = v < 0.5 ? 60 : 200; a.addColorStop(0, `rgba(${k},${k},${k},.26)`); a.addColorStop(1, `rgba(${k},${k},${k},0)`); c.fillStyle = a; c.fillRect(-r, -r, 2 * r, 2 * r) }))
    for (let i = 0; i < 900; i++) wrap(g, once((c, v, w) => { c.fillStyle = v < 0.55 ? `rgba(40,40,40,${0.15 + w * 0.3})` : `rgba(235,235,235,${0.12 + w * 0.3})`; const r = 0.7 + w * w * 1.7; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill() }))
  })
  const rake = mk((g) => { for (let y = 0; y < S; y += 8) { const v = R(); g.fillStyle = `rgba(30,30,30,${0.16 + v * 0.16})`; g.fillRect(0, y, S, 2.4); g.fillStyle = `rgba(235,235,235,${0.12 + v * 0.14})`; g.fillRect(0, y + 3.4, S, 2.2) }
    for (let i = 0; i < 60; i++) wrap(g, once((c, v, w) => { c.fillStyle = `rgba(128,128,128,${0.3 + v * 0.5})`; c.fillRect(0, 0, 20 + w * 70, 5) })) })
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), o = g.createImageData(S, S)
  for (let i = 0; i < S * S * 4; i += 4) { o.data[i] = blades[i]; o.data[i + 1] = grain[i]; o.data[i + 2] = rake[i]; o.data[i + 3] = 255 }
  g.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
// adds the world place of every point to a built-in material (the ground, the chalk)
const WORLD_V = (sh, detail) => {
  sh.uniforms.uDet = { value: detail }
  sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwP = instanceMatrix * wP;\n#endif\nvW = (modelMatrix * wP).xyz;')
  sh.fragmentShader = 'varying vec3 vW;\nuniform sampler2D uDet;\n' + sh.fragmentShader
}
function groundMaterial(detail) {
  const m = lam(0xffffff, { map: fieldTexture() })
  m.onBeforeCompile = (sh) => {
    WORLD_V(sh, detail)
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 fd = texture2D(map, vMapUv).rgb;
      vec3 d1 = texture2D(uDet, vW.xz * 0.62).rgb - 0.5, d2 = texture2D(uDet, vW.zx * 0.19).rgb - 0.5;
      float rr = length(vW.xz - vec2(0.0, -9.2)), rake = texture2D(uDet, vec2(vW.x * 0.11, rr * 0.36)).b - 0.5;
      float e = fd.g + d1.r * 0.5 + d2.g * 0.25, w = clamp(fwidth(fd.g) * 0.9, 0.03, 0.5), dirt = smoothstep(0.5 - w, 0.5 + w, e);
      vec3 gr = mix(vec3(0.075, 0.445, 0.078), vec3(0.128, 0.565, 0.098), fd.r) * (1.0 + d1.r * 0.62 + d2.r * 0.34 + d2.g * 0.2);
      vec3 di = vec3(0.665, 0.345, 0.138) * (1.0 + d1.g * 0.62 + d2.g * 0.5 + rake * 0.55);
      // a thin dark lip where the grass stands over the dirt
      float lip = smoothstep(0.25, 0.5, e) * (1.0 - smoothstep(0.5, 0.85, e)) * step(fwidth(fd.g), 0.4);
      diffuseColor.rgb *= mix(gr, di, dirt) * (1.0 - lip * 0.16) * (0.42 + fd.b * 1.155);`)
  }
  return m
}
// a strip that follows the wall line: from (fence + r0, y0) to (fence + r1, y1) for every direction
function ring(r0, y0, r1, y1, n = 144, uRep = 1) {
  const pos = [], uv = [], idx = []
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI + i / n * Math.PI * 2, R = fenceR(a), [x0, z0] = pol(a, R + r0), [x1, z1] = pol(a, R + r1)
    pos.push(x0, y0, z0, x1, y1, z1); uv.push(i / n * uRep, 1, i / n * uRep, 0)
    if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
function wallTexture(colA, colB) {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128; const g = cv.getContext('2d'); g.scale(2, 2)
  const words = ['MOCHI', 'GO! GO!', 'HOME RUN', 'PLAY BALL', 'MOCHI', 'BIG FLY', 'YUM!', 'STRIKE']
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? colA : colB; g.fillRect(i * 128, 0, 128, 64); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(i * 128, 0, 2.5, 64); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(i * 128 + 2.5, 0, 1.5, 64)
    g.fillStyle = i % 2 ? '#dfe6e2' : '#e6cf7c'; g.textAlign = 'center'; g.textBaseline = 'middle'
    // every word stays inside its own board: 12 px of margin on both sides, whatever font the device has
    let px = 26; do g.font = `900 ${px}px Arial, sans-serif`; while (g.measureText(words[i]).width > 104 && --px > 10)
    g.fillText(words[i], i * 128 + 65.5, 36)
  }
  // padded wall: light from above, dark at the foot
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 64)
  g.fillStyle = '#e9c23f'; g.fillRect(0, 0, 1024, 6); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 6, 1024, 2.5)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
// ---- the stand: seven steps, each with a row of seats against the next step; a crowd of round kids sits in the seats
const ROWS = 7, STEP = 1.75, RISE = 1.196, ROW_Y = (r) => K.WALL_H + 0.3 + r * RISE, SEAT_IN = 2.02
const rowDark = (r) => 1.08 - 0.066 * r // the back rows sit deeper in the shade
// two seats of one row, seen from the front: shade under the seat, backrest, the lit edge of the step above
function seatTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#8b97b8'); gr.addColorStop(0.07, '#8b97b8'); gr.addColorStop(0.1, '#4a567a'); gr.addColorStop(0.45, '#4f5c82'); gr.addColorStop(1, '#2b3350'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 2; i++) { const x = i * 64
    g.fillStyle = 'rgba(20,26,48,.35)'; g.beginPath(); g.roundRect(x + 7, 42, 52, 70, 12); g.fill()
    const s = g.createLinearGradient(0, 36, 0, 104); s.addColorStop(0, i ? '#7486b4' : '#7083b0'); s.addColorStop(1, '#4c5a86'); g.fillStyle = s; g.beginPath(); g.roundRect(x + 8, 36, 48, 66, 12); g.fill()
    g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.roundRect(x + 12, 39, 40, 5, 3); g.fill() }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
function standGeometry(n = 144) {
  const pos = [], uv = [], col = [], idx = []
  const strip = (r0, y0, r1, y1, v0, v1, dark, seats) => {
    const base = pos.length / 3
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI + i / n * Math.PI * 2, R = fenceR(a), [x0, z0] = pol(a, R + r0), [x1, z1] = pol(a, R + r1), u = seats(a) / 2
      pos.push(x0, y0, z0, x1, y1, z1); uv.push(u, v0, u, v1); for (let k = 0; k < 6; k++) col.push(dark)
      if (i < n) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
    }
  }
  strip(0.7, K.WALL_H + 0.25, 0.7, ROW_Y(0), 0.98, 0.99, 1, () => 0)
  for (let r = 0; r < ROWS; r++) {
    const a = 0.7 + r * STEP, b = r < ROWS - 1 ? a + STEP : 13.5, y1 = r < ROWS - 1 ? ROW_Y(r + 1) : 11.2, S = rowSeats(r)
    strip(a, ROW_Y(r), b, ROW_Y(r), 0.99, 0.6, rowDark(r), () => 0.1); strip(b, ROW_Y(r), b, y1, 0, 1, rowDark(r), S.at)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
// where the seats of a row are: at(angle) = how many seats from the start, all[k] = the angle of the middle of seat k
const rowSeats = (r) => {
  const n = 720, len = [0]; let px, pz
  for (let i = 0; i <= n; i++) { const a = -Math.PI + i / n * Math.PI * 2, [x, z] = pol(a, fenceR(a) + SEAT_IN + r * STEP); if (i) len.push(len[i - 1] + Math.hypot(x - px, z - pz)); px = x; pz = z }
  const N = Math.round(len[n] / 0.98 / 2) * 2, k = N / len[n]
  const at = (a) => { const f = Math.max(0, Math.min(n, (a + Math.PI) / (Math.PI * 2) * n)), i = Math.min(n - 1, Math.floor(f)); return (len[i] + (len[i + 1] - len[i]) * (f - i)) * k }
  const all = []; for (let s = 0, i = 0; s < N; s++) { const L = (s + 0.5) / k; while (len[i + 1] < L) i++; all.push(-Math.PI + (i + (L - len[i]) / (len[i + 1] - len[i])) / n * Math.PI * 2) }
  return { at, all }
}
// one low-poly fan, feet at 0, looking at +z. aPart: x = colour (0 skin, 1 shirt, 2 hat or hair, 3 trousers, 4 face, 5 flag, 6 white),
// y = when it shows (0 always, 1 arms down, 2 arms up, 3 cap, 4 long hair, 5 flag, 6 foam finger)
function fanGeometry() {
  const P = [], Nn = [], A = [], I = [], o = new THREE.Object3D()
  const add = (geo, c, show, x, y, z, sx, sy = sx, sz = sx, rx = 0, rz = 0) => {
    o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); const g = geo.clone().applyMatrix4(o.matrix), b = P.length / 3
    P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) A.push(c, show)
    if (g.index) for (const i of g.index.array) I.push(b + i); else for (let i = 0; i < g.attributes.position.count; i++) I.push(b + i); g.dispose()
  }
  const S1 = new THREE.SphereGeometry(1, 7, 4), HEAD = new THREE.SphereGeometry(1, 9, 5), DOME = new THREE.SphereGeometry(1, 9, 2, 0, Math.PI * 2, 0, Math.PI * 0.5), TUBE = new THREE.CylinderGeometry(1, 1.15, 1, 4, 1, true), NUB = new THREE.SphereGeometry(1, 5, 3), DOT = new THREE.SphereGeometry(1, 4, 2), Q = new THREE.PlaneGeometry(1, 1)
  add(S1, 1, 0, 0, 0.36, 0, 0.29, 0.35, 0.25)
  for (const s of [-1, 1]) {
    add(NUB, 3, 0, s * 0.14, 0.16, 0.24, 0.12, 0.12, 0.2) // knees
    add(TUBE, 1, 1, s * 0.27, 0.36, 0.09, 0.075, 0.3, 0.075, -0.5, s * 0.35); add(DOT, 0, 1, s * 0.27, 0.22, 0.2, 0.08)
    add(TUBE, 1, 2, s * 0.33, 0.66, 0.02, 0.07, 0.4, 0.07, 0, -s * 0.35); add(DOT, 0, 2, s * 0.41, 0.9, 0.02, 0.1)
    add(Q, 4, 0, s * 0.1, 0.83, 0.292, 0.055, 0.09, 1)
    add(NUB, 2, 4, s * 0.27, 0.72, -0.04, 0.12, 0.17, 0.12) // bunches
  }
  add(HEAD, 0, 0, 0, 0.84, 0, 0.3, 0.28, 0.29)
  add(DOME, 2, 0, 0, 0.87, -0.015, 0.325, 0.3, 0.32, -0.12); add(NUB, 2, 3, 0, 0.9, 0.31, 0.2, 0.035, 0.17, 0.12)
  add(TUBE, 6, 5, 0.42, 1.22, 0.04, 0.018, 0.85, 0.018); add(Q, 5, 5, 0.68, 1.46, 0.04, 0.5, 0.34, 1); add(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), 5, 5, 0.68, 1.46, 0.03, 0.5, 0.34, 1)
  add(NUB, 5, 6, -0.42, 1.04, 0.03, 0.17, 0.2, 0.08); add(TUBE, 5, 6, -0.42, 1.3, 0.03, 0.055, 0.3, 0.05)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return g
}
// everything that moves in the crowd moves in the vertex shader: sitting still (a slow sway), a small wave that walks round the park, the cheer
function crowdMaterial(U) {
  const m = lam(0xffffff)
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = 'attribute vec2 aPart;\nattribute vec3 aShirt, aHat, aSkin;\nattribute vec4 aInfo;\nuniform float uT, uCheer, uLight;\nvarying vec3 vFan;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position; // aInfo: x phase, y arms up (0 / 1) + 2 x (0 nothing, 1 flag, 2 foam finger), z hair (0 cap, 1 short, 2 long), w how dark the row is
      float hold = floor(aInfo.y * 0.5), up = mod(aInfo.y, 2.0), ang = atan(instanceMatrix[3].x, -instanceMatrix[3].z);
      float wave = pow(max(0.0, cos((ang - uT * 0.42) * 0.5)), 90.0);
      float arms = step(0.5, up + step(fract(aInfo.x * 7.3), uCheer * 1.6) * step(0.02, uCheer) + step(0.35, wave));
      float p = aPart.y, show = p < 0.5 ? 1.0 : p < 1.5 ? 1.0 - arms : p < 2.5 ? arms : p < 3.5 ? step(aInfo.z, 0.5) : p < 4.5 ? step(1.5, aInfo.z) : p < 5.5 ? step(0.5, hold) * step(hold, 1.5) : step(1.5, hold);
      float hop = abs(sin(uT * 9.0 + aInfo.x)) * 0.5 * uCheer + wave * 0.24, sway = sin(uT * 1.3 + aInfo.x) * 0.035 + (p > 1.5 && p < 2.5 || p > 4.5 ? sin(uT * (2.2 + uCheer * 7.0) + aInfo.x) * 0.09 : 0.0);
      transformed.x += sway * transformed.y; transformed.y += hop;
      if (p > 4.5 && p < 5.5) transformed.z += sin(uT * 4.0 + position.x * 9.0 + aInfo.x) * 0.05 * step(0.45, position.x);
      transformed = mix(vec3(0.0, 0.3, 0.0), transformed, show);
      float c = aPart.x;
      vFan = c < 0.5 ? aSkin : c < 1.5 ? aShirt : c < 2.5 ? aHat : c < 3.5 ? vec3(0.09, 0.11, 0.19) : c < 4.5 ? aSkin * 0.16 : c < 5.5 ? mix(aHat, aShirt, 0.35) * 1.1 : vec3(0.6);
      vFan *= aInfo.w * uLight * mix(0.5, 1.0, smoothstep(0.05, 0.72, position.y));`)
    sh.fragmentShader = 'varying vec3 vFan;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= vFan;')
  }
  return m
}
function glowTexture() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(0.6, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv) }
// the lamp board of a light tower: 6 x 3 round lamps in a dark frame. lit = lamps on
function lampTexture(lit) {
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = lit ? '#6d6a60' : '#49526a'; g.fillRect(0, 0, 192, 96)
  for (let i = 0; i < 18; i++) { const x = 16 + (i % 6) * 32, y = 16 + Math.floor(i / 6) * 32, r = g.createRadialGradient(x - (lit ? 0 : 4), y - (lit ? 0 : 4), 1, x, y, 14); if (lit) { r.addColorStop(0, '#ffffff'); r.addColorStop(0.6, '#fffbe0'); r.addColorStop(1, '#ffe9a0') } else { r.addColorStop(0, '#f6fbff'); r.addColorStop(1, '#b4c1d3') } g.fillStyle = r; g.beginPath(); g.arc(x, y, 13.5, 0, 7); g.fill() }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

export function buildStadium(scene) {
  const st = { cheer: 0, t: 0, theme: 'day' }
  const skyCv = document.createElement('canvas'); skyCv.width = 4; skyCv.height = 256
  const skyTex = new THREE.CanvasTexture(skyCv); skyTex.colorSpace = THREE.SRGBColorSpace; scene.background = skyTex
  const hemi = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.5), sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-30, 70, 40); scene.add(hemi, sun)
  scene.fog = new THREE.Fog(0xcfeeff, 120, 420)
  const detail = detailTexture(), groundMat = groundMaterial(detail)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2), groundMat); ground.position.set(0, 0, -25); scene.add(ground)
  const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), lam(0x3d8f44)); far.position.y = -0.2; scene.add(far)
  // chalk: foul lines, batter's boxes; bags; plate; rubber
  const chalk = basic(0xffffff), fixed = new THREE.Group(), marks = []; scene.add(fixed)
  chalk.onBeforeCompile = (sh) => { WORLD_V(sh, detail); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    vec3 k1 = texture2D(uDet, vW.xz * 0.9).rgb, k2 = texture2D(uDet, vW.zx * 0.23).rgb;
    diffuseColor.rgb = mix(vec3(0.93, 0.92, 0.89), vec3(0.76, 0.5, 0.29), smoothstep(0.5, 0.72, k1.g * 0.55 + k2.g * 0.55) * 0.6);`) }
  for (const s of [-1, 1]) marks.push([s * 12.1, -12.1, 0.13, 33.2, -s * Math.PI / 4])
  for (const s of [-1, 1]) for (const [x, z, w, d] of [[0.36, 0, 0.05, 1.5], [1.2, 0, 0.05, 1.5], [0.78, -0.75, 0.89, 0.05], [0.78, 0.75, 0.89, 0.05]]) marks.push([x * s, z + 0.05, w, d, 0])
  const d = new THREE.Object3D(), col = new THREE.Color(), lines = new THREE.InstancedMesh(BOX, chalk, marks.length)
  marks.forEach(([x, z, w, l, r], i) => { d.position.set(x, 0.012, z); d.rotation.set(0, r, 0); d.scale.set(w, 0.02, l); d.updateMatrix(); lines.setMatrixAt(i, d.matrix) }); fixed.add(lines)
  const bagM = toon(0xffffff)
  for (let i = 1; i < 4; i++) { const b = tp(BOX, bagM, BASES[i][0], 0.05, BASES[i][1], 0.5, 0.1, 0.5, 1, 0.25, 0.05, 0.25); b.rotation.y = Math.PI / 4; fixed.add(b) }
  fixed.add(tp(CYL, bagM, 0, 0.02, 0, 0.3, 0.04, 0.3, 1, 0.3, 0.04, 0.3)); fixed.add(tp(BOX, bagM, 0, 0.03, -9.2, 0.7, 0.06, 0.16, 1, 0.35, 0.03, 0.08))
  const poleM = toon(0xffd84a)
  for (const s of [-1, 1]) { const [x, z] = pol(s * Math.PI / 4, 34); fixed.add(tp(CYL, poleM, x, 5, z, 0.14, 10, 0.14, 1, 0.14, 5, 0.14)) }
  // wall, stands, back rim
  const wallMat = lam(0xffffff, { map: wallTexture('#1f6a4a', '#2456a6'), side: THREE.DoubleSide })
  scene.add(new THREE.Mesh(ring(0, K.WALL_H, 0, 0, 144, 6), wallMat))
  scene.add(new THREE.Mesh(ring(0, K.WALL_H, 0.7, K.WALL_H + 0.25, 144), lam(0x8b93a8, { side: THREE.DoubleSide })))
  const seatMap = seatTexture(), standMat = lam(0xffffff, { map: seatMap, emissive: 0xffffff, emissiveMap: seatMap, vertexColors: true, side: THREE.DoubleSide }); scene.add(new THREE.Mesh(standGeometry(), standMat))
  scene.add(new THREE.Mesh(ring(13.5, 11, 13.5, 14.5, 144), lam(0x343c54, { side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(ring(13.5, 14.5, 15.5, 14.5, 144), lam(0x4a5470, { side: THREE.DoubleSide })))
  // crowd: one kid per seat, about one seat in eight empty, stairs between the blocks. Sixteen parts of the ring, so the ones behind the camera are not drawn
  const fans = [], stairs = [], SEC = 16, AIS = [], ICO = new THREE.SphereGeometry(1, 9, 7)
  for (let k = -11; k < 11; k++) if (Math.abs(k) < 7 || k % 2) AIS.push(k / 11 * Math.PI) // half as many behind home, where the ring is small
  const aisle = (a) => Math.min(Math.PI - a, ...AIS.map((b) => Math.abs(a - b))) // the first one is at -PI = PI
  for (let row = 0; row < ROWS; row++) {
    for (const a of rowSeats(row).all) {
      const R = fenceR(a) + SEAT_IN + row * STEP; if (aisle(a) * R < 1.0 || Math.random() < 0.11) continue
      const [x, z] = pol(a, R), u = Math.random(); fans.push({ a, x, y: ROW_Y(row), z, ph: Math.random() * 6.28, dark: rowDark(row) * (0.93 + Math.random() * 0.1), up: u < 0.13 ? 1 : 0, hold: u < 0.035 ? 1 : u < 0.065 ? 2 : 0, hair: Math.random() < 0.55 ? 0 : Math.random() < 0.5 ? 1 : 2, s: 0.92 + Math.random() * 0.16, turn: Math.random() * 0.5 - 0.25 })
    }
    for (const a of AIS) { for (let s = 0; s < 3; s++) { const w = STEP / 3, rr = 0.7 + row * STEP + w * (s + 0.5), h = RISE / 3 * (s + 1), [x, z] = pol(a, fenceR(a) + rr); stairs.push([x, ROW_Y(row) + h / 2 - 0.02, z, a, h, w, rowDark(row) * (0.62 + s * 0.17)]) } }
  }
  const N = fans.length, steps = new THREE.InstancedMesh(BOX, lam(0x76819f), stairs.length); st.fans = N
  stairs.forEach(([x, y, z, a, h, w, k], i) => { d.position.set(x, y, z); d.rotation.set(0, -a, 0); d.scale.set(1.25, h, w); d.updateMatrix(); steps.setMatrixAt(i, d.matrix); steps.setColorAt(i, col.setScalar(k)) }); steps.frustumCulled = false; scene.add(steps)
  const U = { uT: { value: 0 }, uCheer: { value: 0 }, uLight: { value: 1 } }, crowdMat = crowdMaterial(U), FANG = fanGeometry(), parts = []
  const SK = [0xf2cfb8, 0xe6bb98, 0xc99a70, 0x94664a], HAIR = [0x5a3a26, 0x2c2630, 0xb99a56, 0xa0583a]
  for (let q = 0; q < SEC; q++) {
    const list = fans.filter((f) => Math.min(SEC - 1, Math.floor((f.a + Math.PI) / (Math.PI * 2) * SEC)) === q), n = list.length, g = new THREE.BufferGeometry()
    for (const k of ['position', 'normal', 'aPart']) g.setAttribute(k, FANG.attributes[k]); g.setIndex(FANG.index)
    const mesh = new THREE.InstancedMesh(g, crowdMat, n), Inst = mesh.instanceMatrix.constructor, at = (k, w) => { const b = new Inst(new Float32Array(n * w), w); g.setAttribute(k, b); return b }
    const shirt = at('aShirt', 3), hat = at('aHat', 3), skin = at('aSkin', 3), info = at('aInfo', 4)
    list.forEach((f, i) => {
      d.position.set(f.x, f.y, f.z); d.rotation.set(0, Math.atan2(-f.x, -9 - f.z) + f.turn, 0); d.scale.setScalar(f.s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix)
      col.set(SK[Math.floor(Math.random() * 4)]); skin.setXYZ(i, col.r, col.g, col.b); info.setXYZW(i, f.ph, f.up + f.hold * 2, f.hair, f.dark)
    })
    scene.add(mesh); parts.push({ list, shirt, hat })
  }
  // scoreboard beyond centre field
  const sbCv = document.createElement('canvas'); sbCv.width = 512; sbCv.height = 224
  const sbTex = new THREE.CanvasTexture(sbCv); sbTex.colorSpace = THREE.SRGBColorSpace
  const sb = new THREE.Group(); sb.position.set(0, 17.4, -(fenceR(0) + 15)); scene.add(sb); st.sb = sb
  sb.add(tp(BOX, lam(0x2a3350), 0, 0, 0, 21, 9.6, 1.2, 0)); const face = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 8.4), basic(0xffffff, { map: sbTex, fog: false })); face.position.z = 0.62; sb.add(face)
  for (const s of [-1, 1]) sb.add(tp(BOX, lam(0x39425a), 8 * s, -7.5, -0.2, 0.9, 6, 0.9, 0))
  // light towers: bright panels, a soft halo at night
  const lampT = [lampTexture(false), lampTexture(true)], lampMat = basic(0xffffff, { map: lampT[0], fog: false }), haloMat = basic(0xffeeb0, { map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: 2 }), PL = new THREE.PlaneGeometry(1, 1)
  // all four towers in three draw calls: steel, lamp boards, glow
  const steel = [], face4 = new THREE.InstancedMesh(PL, lampMat, 4), halos = new THREE.InstancedMesh(PL, haloMat, 4); d.rotation.order = 'YXZ'
  const put = (a, x, y, z, w, h, l, rx = 0, rz = 0) => { const [px, pz] = pol(a, fenceR(a) + 16.5), c = Math.cos(a), n = Math.sin(a); d.position.set(px + x * c - z * n, y, pz + x * n + z * c); d.rotation.set(rx, -a, rz); d.scale.set(w, h, l); d.updateMatrix(); return d.matrix }
  ;[-1.15, -0.42, 0.42, 1.15].forEach((a, i) => {
    for (const s of [-1, 1]) steel.push(put(a, s * 0.95, 12, 0, 0.36, 24, 0.36).clone())
    for (let k = 0; k < 5; k++) steel.push(put(a, 0, 13.4 + k * 2.1, 0, 2.7, 0.16, 0.16, 0, k % 2 ? 0.8 : -0.8).clone())
    steel.push(put(a, 0, 24.5, 0, 6.5, 3.5, 0.5, 0.3).clone())
    face4.setMatrixAt(i, put(a, 0, 24.42, 0.29, 6.1, 3.1, 1, 0.3)); halos.setMatrixAt(i, put(a, 0, 24.5, 1.6, 21, 16, 1))
  }); d.rotation.order = 'XYZ'
  const steelMesh = new THREE.InstancedMesh(BOX, lam(0x59627a), steel.length); steel.forEach((m, i) => steelMesh.setMatrixAt(i, m)); scene.add(steelMesh, face4, halos)
  // clouds, stars, rain
  const clouds = new THREE.Group(); scene.add(clouds)
  { const m = basic(0xffffff, { fog: false }); for (let i = 0; i < 9; i++) { const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(ICO, m); p.scale.set(8 + Math.random() * 7, 3.5 + Math.random() * 2, 6); p.position.set(k * 9 - 9, Math.random() * 2, Math.random() * 3); g.add(p) } g.position.set(-220 + Math.random() * 440, 55 + Math.random() * 50, -140 - Math.random() * 160); clouds.add(g) } }
  const stars = new THREE.InstancedMesh(ICO, basic(0xffffff, { fog: false }), 140)
  for (let i = 0; i < 140; i++) { const a = Math.random() * 6.28, e = 0.15 + Math.random() * 1.1, r = 380; d.position.set(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); d.rotation.set(0, 0, 0); d.scale.setScalar(0.5 + Math.random() * 0.9); d.updateMatrix(); stars.setMatrixAt(i, d.matrix) }
  stars.frustumCulled = false; scene.add(stars)
  const RN = 520, rain = new THREE.InstancedMesh(BOX, basic(0xdbeaff, { transparent: true, opacity: 0.5, depthWrite: false, fog: false }), RN), drops = []
  // 12-18 never right in front of the lens (a drop there is a big white bar): at least 3.5 m from the camera across the ground
  const dropAt = (p) => { do { p[0] = Math.random() * 30 - 15; p[2] = Math.random() * 30 - 15 } while (Math.hypot(p[0], p[2] - 6) < 3.5); return p }
  for (let i = 0; i < RN; i++) drops.push(dropAt([0, Math.random() * 14, 0]))
  rain.frustumCulled = false; rain.count = 260; scene.add(rain)

  st.setTheme = (name, rival) => {
    const T = THEMES[name] || THEMES.day; st.theme = name; st.rainLv = 0; rain.count = 260
    paintSky(T, 1)
    hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2]; sun.color.set(T.sun[0]); sun.intensity = T.sun[1]
    scene.fog.color.set(T.fog[0]); scene.fog.near = T.fog[1]; scene.fog.far = T.fog[2]
    groundMat.color.set(T.grass); clouds.visible = name === 'day' || name === 'sunset'; stars.visible = name === 'night'; rain.visible = name === 'rain'
    haloMat.opacity = T.glow * 0.85; halos.visible = T.glow > 0; lampMat.map = lampT[T.glow > 0 ? 1 : 0]; U.uLight.value = T.crowd * (name === 'day' ? 1.1 : 1.3); standMat.emissiveIntensity = name === 'day' ? 0.1 : 0.26 // the stand keeps some light of its own, so the crowd stays readable at night and in rain
    // the crowd wears both teams' colours; the wall takes the rival's
    // (calmer than the players' own: every shirt is mixed with the colour of the stand)
    const pal = [0xff6b7d, 0xd9dce6, 0xf0c94a, 0x6bb5e8, 0xf0955a, 0x9ccf80, rival ? rival.cap : 0x58c45a, rival ? rival.trim : 0x2f8f3c, 0xff6b7d], calm = new THREE.Color(0x66718f), pick = () => col.set(pal[Math.floor(Math.random() * pal.length)]).lerp(calm, 0.3).multiplyScalar(0.98)
    for (const p of parts) { p.list.forEach((f, i) => { pick(); p.shirt.setXYZ(i, col.r, col.g, col.b); if (f.hair) col.set(HAIR[Math.floor(f.ph * 7) % 4]).multiplyScalar(0.9); else pick(); p.hat.setXYZ(i, col.r, col.g, col.b) }); p.shirt.needsUpdate = p.hat.needsUpdate = true }
    if (rival) { wallMat.map.dispose(); wallMat.map = wallTexture(hex(rival.trim), '#2a3350'); wallMat.needsUpdate = true }
  }
  const paintSky = (T, k) => { const g = skyCv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256), c = (s) => '#' + new THREE.Color(s).multiplyScalar(k).getHexString(); gr.addColorStop(0, c(T.sky[0])); gr.addColorStop(0.5, c(T.sky[1])); gr.addColorStop(0.62, c(T.sky[2])); gr.addColorStop(1, c(T.sky[2])); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true }
  // 12-18 a rain game (game.js RAIN) over the theme of the day: 1 = rain, 2 = heavy rain (twice the drops, darker still). setTheme clears it.
  const RAIN_LV = [null, { k: 0.72, light: 0.78, drops: 300, fog: 0.75 }, { k: 0.5, light: 0.6, drops: RN, fog: 0.55 }]
  st.setRain = (lv) => {
    const T = THEMES[st.theme] || THEMES.day, R = RAIN_LV[lv]; st.rainLv = lv
    if (!R) return st.setTheme(st.theme)
    paintSky(T, R.k); hemi.intensity = T.hemi[2] * R.light; sun.intensity = T.sun[1] * R.light
    scene.fog.color.set(T.fog[0]).multiplyScalar(R.k); scene.fog.near = T.fog[1] * R.fog; scene.fog.far = T.fog[2] * R.fog
    clouds.visible = false; rain.visible = true; rain.count = R.drops
  }
  // crowd bounce (cheer 0..1) and rain; cam = where the rain should fall
  st.update = (dt, cam) => {
    st.t += dt; st.cheer = Math.max(0, st.cheer - dt * 0.45)
    U.uT.value = st.t; U.uCheer.value = st.cheer
    if (rain.visible) {
      for (let i = 0; i < rain.count; i++) { const p = drops[i]; p[1] -= dt * (st.rainLv > 1 ? 34 : 26); if (p[1] < 0) { p[1] = 14; dropAt(p) } d.position.set(cam.x + p[0], p[1], cam.z + p[2] - 6); d.rotation.set(0, 0, 0.12); d.scale.set(0.025, 0.9, 0.025); d.updateMatrix(); rain.setMatrixAt(i, d.matrix) }
      rain.instanceMatrix.needsUpdate = true
    }
    for (const g of clouds.children) { g.position.x += dt * 1.2; if (g.position.x > 240) g.position.x = -240 }
  }
  // the big board: both line scores
  st.board = (m, names, cols) => {
    const g = sbCv.getContext('2d'); g.fillStyle = '#10162b'; g.fillRect(0, 0, 512, 224)
    g.textBaseline = 'middle'; g.font = '900 30px Arial, sans-serif'
    const n = Math.max(3, m.line[0].length), cw = Math.min(56, 250 / n)
    g.fillStyle = '#8fa0c8'; g.textAlign = 'center'; for (let i = 0; i < n; i++) g.fillText(i + 1, 190 + cw * i + cw / 2, 34)
    g.fillStyle = '#ffd84a'; g.fillText('R', 475, 34)
    for (let s = 0; s < 2; s++) {
      const y = 96 + s * 72; g.fillStyle = cols[s]; g.fillRect(14, y - 28, 150, 56)
      g.fillStyle = '#fff'; g.font = '900 40px Arial, sans-serif'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.strokeText(names[s], 89, y + 2); g.fillText(names[s], 89, y + 2)
      g.font = '900 38px Arial, sans-serif'; g.fillStyle = '#eaf2ff'
      for (let i = 0; i < n; i++) { const v = m.line[s][i]; if (v !== undefined) g.fillText(v, 190 + cw * i + cw / 2, y + 2) }
      g.fillStyle = '#ffd84a'; g.font = '900 50px Arial, sans-serif'; g.fillText(m.score[s], 475, y + 2)
    }
    sbTex.needsUpdate = true
  }
  st.setTheme('day')
  return st
}
