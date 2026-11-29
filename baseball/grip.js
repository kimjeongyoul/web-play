// Mochi Baseball: how a right-handed pitcher holds each pitch (a cartoon drawn on a 2D canvas, no picture files),
// and the real baseball seam curve that the 3D ball in flight uses too. No THREE here: kid.js builds the 3D seam from seamPoint.

// the seam of a baseball: one closed curve on the unit sphere (two "tongues" that hug each other)
const SB = 0.3, SA = 1 - SB, SC = 2 * Math.sqrt(SA * SB), S2 = Math.SQRT1_2
export function seamPoint(t, out = [0, 0, 0]) {
  out[0] = SA * Math.cos(t) + SB * Math.cos(3 * t); out[1] = SA * Math.sin(t) - SB * Math.sin(3 * t); out[2] = SC * Math.sin(2 * t); return out
}
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
// spin axes in the ball's own frame: turning about FOUR shows four seams a turn, TWO shows two, DOT points at a seam loop (the slider's red dot)
export const SEAM_AXIS = { four: [0, 0, 1], two: [S2, S2, 0], dot: norm([(SA - SB) * S2, (SA - SB) * S2, SC]) }

// how each pitch spins in flight. w = spin axis in the world (x = catcher's right, y = up, z = towards the plate), rps = turns a second
// (slowed from the real 20-40 so the eye can follow it), seam = which ball axis lines up with w. Right-handed pitcher: arm side is -x.
export const SPIN = {
  fb: { w: [-1, -0.3, 0.1], rps: 7, seam: 'four' },     // backspin, a little arm-side tilt: it "rises"
  cv: { w: [1, 0.3, 0.3], rps: 6.5, seam: 'four' },     // topspin: it drops
  sl: { w: [0.2, 1, 2.2], rps: 6, seam: 'dot' },        // mostly gyro: the axis points at the batter, a red dot shows
  ch: { w: [-0.6, -0.8, 0.2], rps: 4.5, seam: 'four' }, // less backspin, tilted arm side: it fades and sinks
  si: { w: [-0.35, -1, 0.1], rps: 6.5, seam: 'two' },   // two-seam, tilted hard to the arm side: it runs in and down
  ct: { w: [-0.8, 0.45, 0.5], rps: 6.5, seam: 'four' }, // backspin tilted to the glove side, some gyro
  fk: { w: [-0.4, -0.3, 0.3], rps: 1.3, seam: 'two' },  // splitter: hardly any spin, it tumbles
  kn: { w: [0.3, 1, 0.2], rps: 0.2, seam: 'four', wob: 1 }, // knuckleball: almost no spin, it wobbles
}

// ---- the grip picture. The ball is seen the way a pitcher checks his grip: palm turned to his face, fingers over the top,
// thumb underneath. Right hand: the index finger is on the thumb side (right of the picture), ring finger and pinky on the left.
// Units: R = the ball's radius, x right, y down, ball centre at 0,0.
const F = (bx, by, tx, ty, w = 0.27) => ({ bx, by, tx, ty, w })
// the two looks at the ball: the horseshoe (four-seam family) and the two narrow seams side by side (two-seam family)
const FOUR_V = [0.44, 0.44, 0.78], TWO_V = [-0.44, 0.44, 0.78]
export const GRIP = {
  // four-seam: index + middle together, straight across the horseshoe
  fb: { view: [FOUR_V, 0, Math.PI], fingers: [F(-0.15, -1.3, -0.15, 0.06), F(0.17, -1.3, 0.17, 0.02)], ring: 1, thumb: [0.05, 1.02] },
  // curve: hand turned, middle finger along the seam, thumb up on the back seam
  cv: { view: [[-0.66, 0.66, 0.34], 0, 0.7], fingers: [F(0.72, -1.05, -0.5, 0.36), F(0.92, -0.78, -0.12, 0.52)], ring: 0, thumb: [0.3, 0.98] },
  // slider: fingers together, off centre to the outside (ring finger side), middle finger on the seam
  sl: { view: [TWO_V, 0, 0.25], fingers: [F(-0.28, -1.3, -0.48, 0.08), F(0.02, -1.3, -0.17, 0.04)], ring: 1, thumb: [0.22, 1.0] },
  // circle change: index and thumb make an O on the side, middle + ring on top
  ch: { view: [FOUR_V, 0, Math.PI], fingers: [F(-0.35, -1.25, -0.37, 0.14), F(-0.03, -1.3, -0.02, 0.12)], ring: 0, pinky: 1, circle: [0.6, 0.22], thumb: null },
  // two-seam / sinker: index + middle right on the two narrow seams
  si: { view: [TWO_V, 0, 0], fingers: [F(-0.25, -1.3, -0.25, 0.06), F(0.27, -1.3, 0.27, 0.02)], ring: 1, thumb: [0.02, 1.02] },
  // cutter: the four-seam grip nudged a little off centre
  ct: { view: [FOUR_V, 0, Math.PI], fingers: [F(-0.33, -1.3, -0.35, 0.07), F(-0.02, -1.3, -0.03, 0.03)], ring: 1, thumb: [0.15, 1.02] },
  // splitter (forkball): index + middle spread wide on both sides, the ball jammed between
  fk: { view: [TWO_V, 0, 0], fingers: [F(-0.32, -1.25, -0.9, 0.22, 0.26), F(0.32, -1.25, 0.9, 0.22, 0.26)], ring: 0, thumb: [0.0, 1.02] },
  // knuckleball: fingertips bent, nails dug into the leather
  kn: { view: [FOUR_V, 0, Math.PI], fingers: [F(-0.17, -1.3, -0.17, -0.5), F(0.17, -1.3, 0.17, -0.52)], knuckle: 1, ring: 1, thumb: [0.05, 1.02] },
}

const INK = '#2b2438', SKIN = '#ffdcc6', SKIN_D = '#f3bfa0', NAIL = '#fff4ee', SEAM = '#e8453c', SEAM_D = '#b8282a', LEATHER = '#fffdf6'
const SEAM_N = 240, seamPts = []
for (let i = 0; i < SEAM_N; i++) seamPts.push(seamPoint(i / SEAM_N * Math.PI * 2, [0, 0, 0]))
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// screen frame for a view: ball axis `ax` lies left-right on the picture, `phi` turns the ball about it, `roll` tilts the picture
function frame([ax, phi, roll]) {
  if (Array.isArray(ax)) { const V = norm(ax), A0 = norm(cross([0, 0, 1], V).some((x) => Math.abs(x) > 0.1) ? cross([0, 0, 1], V) : cross([1, 0, 0], V)); ax = A0; phi = 0; return frameAV(A0, V, roll) }
  const A = SEAM_AXIS[ax], t = Math.abs(A[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e1 = norm(cross(A, t)), e2 = cross(A, e1)
  const V = [0, 1, 2].map((i) => Math.cos(phi) * e1[i] + Math.sin(phi) * e2[i]), U = cross(V, A)
  return frameAV(A, V, roll)
}
function frameAV(A, V, roll) {
  const U = cross(V, A), c = Math.cos(roll), s = Math.sin(roll)
  return (p) => { const x = dot(p, A), y = -dot(p, U); return [x * c - y * s, x * s + y * c, dot(p, V)] }
}

function capsule(g, x0, y0, x1, y1, w, fill, lw) {
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w + lw * 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke()
  g.strokeStyle = fill; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke()
}
function nail(g, x, y, ang, w, lw) {
  g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = NAIL; g.strokeStyle = SKIN_D; g.lineWidth = lw * 0.6
  g.beginPath(); g.ellipse(-w * 0.12, 0, w * 0.26, w * 0.3, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore()
}

// draws one grip into a square of `size` px at (ox, oy)
export function drawGrip(g, type, size, ox = 0, oy = 0) {
  const d = GRIP[type] || GRIP.fb, R = size * 0.31, cx = ox + size * 0.5, cy = oy + size * 0.56, lw = Math.max(1.5, size * 0.022)
  const P = (x, y) => [cx + x * R, cy + y * R]
  g.save(); g.lineJoin = 'round'
  // palm behind the ball (top), the thumb's root down the right side
  g.fillStyle = SKIN; g.strokeStyle = INK; g.lineWidth = lw * 2
  g.beginPath(); g.ellipse(cx, cy - R * 1.32, R * 0.98, R * 0.58, 0, 0, Math.PI * 2); g.stroke(); g.fill()
  if (d.thumb || d.circle) { const [x0, y0] = P(0.82, -0.85), [x1, y1] = P(1.0, 0.25); capsule(g, x0, y0, x1, y1, R * 0.36, SKIN, lw) }
  if (d.ring === 0 && !d.pinky) { const [x0, y0] = P(-0.78, -1.05), [x1, y1] = P(-0.98, -0.25); capsule(g, x0, y0, x1, y1, R * 0.3, SKIN_D, lw) } // tucked fingers
  // the ball
  const grd = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R)
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.75, LEATHER); grd.addColorStop(1, '#ece4d6')
  g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill()
  // seams: the real curve turned to this grip's view; a line + V stitches, fading at the rim
  const f = frame(d.view), pts = seamPts.map((p) => f(p))
  g.lineCap = 'round'
  for (let i = 0; i < SEAM_N; i++) {
    const a = pts[i], b = pts[(i + 1) % SEAM_N]; if (a[2] <= 0 || b[2] <= 0) continue
    g.globalAlpha = Math.min(1, a[2] * 3); g.strokeStyle = SEAM; g.lineWidth = R * 0.05
    g.beginPath(); g.moveTo(cx + a[0] * R, cy + a[1] * R); g.lineTo(cx + b[0] * R, cy + b[1] * R); g.stroke()
  }
  g.lineWidth = Math.max(1, R * 0.045); g.strokeStyle = SEAM_D
  for (let i = 0; i < SEAM_N; i += 5) {
    const a = pts[i], b = pts[(i + 2) % SEAM_N]; if (a[2] <= 0.05 || b[2] <= 0.05) continue
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l
    const h = R * 0.1 * Math.min(1, a[2] * 2 + 0.3), x = cx + a[0] * R, y = cy + a[1] * R
    g.globalAlpha = Math.min(1, a[2] * 3)
    g.beginPath(); g.moveTo(x - ty * h - tx * h * 0.7, y + tx * h - ty * h * 0.7); g.lineTo(x, y); g.lineTo(x + ty * h - tx * h * 0.7, y - tx * h - ty * h * 0.7); g.stroke()
  }
  g.globalAlpha = 1
  g.strokeStyle = INK; g.lineWidth = lw * 2; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke()
  // the ring finger (and pinky) curled on the left side
  if (d.ring) { const [x0, y0] = P(-0.72, -1.05), [x1, y1] = P(-0.9, -0.02); capsule(g, x0, y0, x1, y1, R * 0.27, SKIN, lw) }
  if (d.pinky) { const [x0, y0] = P(-0.72, -1.0), [x1, y1] = P(-0.96, -0.18); capsule(g, x0, y0, x1, y1, R * 0.24, SKIN, lw) }
  // circle change: index + thumb close into an O on the right side
  if (d.circle) {
    const [x, y] = P(d.circle[0], d.circle[1]), r = R * 0.25
    g.strokeStyle = INK; g.lineWidth = R * 0.2 + lw * 2; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke()
    g.strokeStyle = SKIN; g.lineWidth = R * 0.2; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke()
    g.strokeStyle = SKIN_D; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0.2, 1.1); g.stroke() // where the tips meet
    const [x0, y0] = P(0.55, -1.15), [x1, y1] = P(d.circle[0] + 0.05, d.circle[1] - 0.25); capsule(g, x0, y0, x1, y1, R * 0.26, SKIN, lw) // index coming down into the O
  }
  // index + middle (or the two working fingers)
  for (const fi of d.fingers) {
    const [x0, y0] = P(fi.bx, fi.by), [x1, y1] = P(fi.tx, fi.ty), w = fi.w * R, ang = Math.atan2(y1 - y0, x1 - x0)
    capsule(g, x0, y0, x1, y1, w, SKIN, lw)
    if (d.knuckle) { // bent: a big knuckle at the top, the nail dug in just below it
      g.fillStyle = SKIN; g.strokeStyle = INK; g.lineWidth = lw * 2; const [kx, ky] = P(fi.tx, fi.ty - 0.3)
      g.beginPath(); g.arc(kx, ky, w * 0.62, 0, Math.PI * 2); g.stroke(); g.fill()
      g.strokeStyle = SKIN_D; g.lineWidth = lw; g.beginPath(); g.arc(kx, ky - w * 0.05, w * 0.3, 0.3, Math.PI - 0.3); g.stroke()
      nail(g, x1, y1 + w * 0.1, -Math.PI / 2, w, lw)
      g.strokeStyle = SEAM_D; g.lineWidth = lw; g.beginPath(); g.moveTo(x1 - w * 0.3, y1 + w * 0.42); g.quadraticCurveTo(x1, y1 + w * 0.62, x1 + w * 0.3, y1 + w * 0.42); g.stroke()
    } else {
      // knuckle crease halfway, the nail at the tip
      const mx = x0 + (x1 - x0) * 0.55, my = y0 + (y1 - y0) * 0.55
      g.strokeStyle = SKIN_D; g.lineWidth = lw; g.beginPath(); g.arc(mx, my, w * 0.32, ang + Math.PI / 2 - 0.9, ang + Math.PI / 2 + 0.9); g.stroke()
      nail(g, x1, y1, ang, w, lw)
    }
  }
  // the thumb tip under the ball
  if (d.thumb) { // from the side of the palm, round under the ball to the tip
    const [x0, y0] = P(1.0, 0.2), [qx, qy] = P(0.95, d.thumb[1] + 0.05), [x1, y1] = P(d.thumb[0], d.thumb[1]), w = R * 0.32
    for (const [c, ww] of [[INK, w + lw * 2], [SKIN, w]]) { g.strokeStyle = c; g.lineWidth = ww; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(qx, qy, x1, y1); g.stroke() }
    nail(g, x1, y1, Math.atan2(y1 - qy, x1 - qx), w, lw)
  }
  g.restore()
}
