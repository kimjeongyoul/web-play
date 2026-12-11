// 자정 하숙집: the black cat, a helper for three minutes after a rewarded ad (FEEDBACK 11-07 '알아서 도와주는 도우미', PLAYBOOK 623).
// It walks a little ahead of you where you can see it. When the landlady comes your way (within hearing, GRAN.hear 8 m, on her round, looking
// or searching) it runs off to another way more than 6 m from you and meows there: she goes to look (grandma.noise), once in 30 s, never in a chase
// (12-11 clear_sim: a cat that only warned saved 2 s of 142; FEEDBACK 11-07 '광고보면 알아서 깨주는애'). When it cannot (just called her, or
// nowhere fits) it turns to her, arches its back, puffs its fur and tail and hisses, the sound panned toward her.
// Angular low poly in the models.js kit, like the rest of the house.
import { THREE, kit, M } from './models.js'
import { ROUND } from './grandma.js'
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x))
// lureGap: seconds between two calls; away: the spot is more than this from you; call: and within this of her (she hears to 8 m); keep: her way
// there stays this far from you (out of breath range, GRAN.near 2 m); run: m/s to get there, runMax: seconds before it is simply there; sit: seconds it waits there
export const CAT = { secs: 180, big: 2, ahead: 2.3, side: -0.3, speed: 3.2, hissGap: 2.4, view: 0.55, lureGap: 30, away: 6, call: 6.5, keep: 2.5, run: 7, runMax: 0.6, sit: 1.2, calm: 6 }
const LURE = { patrol: 1, check: 1, search: 1 }, UP2 = { f2corr: 1, laundry: 1, granny: 1 }
const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0; return Math.hypot(ax + dx * t - px, az + dz * t - pz) }
// how close to (px, pz) her way from a to b comes
const passBy = (g, px, pz, ax, az, bx, bz) => { let p = 99; for (const [qx, qz] of g.route(ax, az, bx, bz)) { p = Math.min(p, segDist(px, pz, ax, az, qx, qz)); ax = qx; az = qz } return p }
// where the cat calls her to: a point of her path graph on her floor, more than CAT.away from you and farther from you than she is
// (she turns and walks off), within CAT.call of her, her way there never closer to you than CAT.keep (nor much closer than now). Best: on toward the next stop of her round (so she goes on from there instead of coming back past you),
// then far from you. null = nowhere fits. (tools/clear_sim.mjs uses this too.)
export function lureSpot(g, px, pz, areaAt) {
  const up = (x, z) => !!UP2[areaAt(x, z)], gf = up(g.x, g.z)
  const r = ROUND[g.floor], nx = r ? r[Math.min(g.ri, r.length - 1)] : null, dg = Math.hypot(g.x - px, g.z - pz); let best = null, bs = -1e9
  for (const n of g.nodes) {
    const dp = Math.hypot(n.x - px, n.z - pz); if (dp <= CAT.away || dp < dg + 2 || Math.hypot(n.x - g.x, n.z - g.z) > CAT.call || up(n.x, n.z) !== gf) continue
    const pass = passBy(g, px, pz, g.x, g.z, n.x, n.z); if (pass <= CAT.keep || pass < dg - 1.5) continue
    const on = nx && up(nx[0], nx[1]) === gf ? passBy(g, px, pz, n.x, n.z, nx[0], nx[1]) > CAT.keep : false, s = dp + (on ? 10 : 0)
    if (s > bs) { bs = s; best = [n.x, n.z] }
  }
  return best
}
export function makeCat(audio) {
  const a = kit(), FUR = new THREE.MeshLambertMaterial({ color: 0x4a4548, map: M.black.map, emissive: 0x100e0e, flatShading: true }), TIP = new THREE.MeshLambertMaterial({ color: 0x5a5458, map: M.black.map, emissive: 0x141212, flatShading: true }), EYE = '#e6d24e'
  const body = a.G(0, 0, 0)
  body.B(0.15, 0.13, 0.36, FUR, 0, 0.21, 0); body.B(0.13, 0.12, 0.12, FUR, 0, 0.23, -0.15, [0.15, 0, 0]); body.B(0.14, 0.11, 0.11, FUR, 0, 0.2, 0.15) // belly, chest, hips
  const head = body.G(0, 0.3, -0.24)
  head.B(0.13, 0.11, 0.11, FUR, 0, 0, 0); head.B(0.06, 0.045, 0.05, FUR, 0, -0.025, -0.07) // skull, muzzle
  const ears = [-1, 1].map((s) => head.K(0.032, 0.075, FUR, s * 0.042, 0.085, 0.005, [0, 0, -s * 0.18], 3))
  for (const s of [-1, 1]) head.S(0.017, EYE, s * 0.032, 0.015, -0.057, [1, 0.8, 0.5]) // eyes that catch the light: the one bright thing on it
  const legs = [[-0.05, -0.13], [0.05, -0.13], [-0.05, 0.13], [0.05, 0.13]].map(([x, z]) => { const l = body.G(x, 0.17, z); l.B(0.035, 0.17, 0.04, FUR, 0, -0.085, 0); return l.g })
  const tail = []; let t = body.G(0, 0.25, 0.19, [0.9, 0, 0]); for (let i = 0; i < 4; i++) { t.C(0.016, 0.02, 0.1, FUR, 0, 0.05, 0, null, 4); tail.push(t.g); t = t.G(0, 0.1, 0) }
  const spikes = []; for (let i = 0; i < 7; i++) spikes.push(body.K(0.022, 0.07, TIP, (i % 2 ? 0.03 : -0.03), 0.3, -0.12 + i * 0.04, [(-0.3 + i * 0.08), 0, 0], 3))
  a.g.visible = false
  const C = { g: a.g, on: false, left: 0, x: 0, z: 0, yaw: 0, alert: false, k: 0, walk: 0, hissT: 0, bornT: 0, run: null, lureCd: 0, calm: 0, sitT: 0, lures: 0,
    // three minutes from now, first two seconds big and close beside you
    start(px, pz, yaw, sec = CAT.secs) { C.on = true; C.left = sec; C.bornT = CAT.big; C.x = px - Math.sin(yaw) * 1.3; C.z = pz - Math.cos(yaw) * 1.3; C.yaw = yaw + PI; C.alert = false; C.k = 0; C.run = null; C.lureCd = C.calm = C.sitT = 0; audio.play('meow') },
    stop() { C.on = false; C.left = 0; a.g.visible = false; C.alert = false; C.run = null },
    // ctx: x z yaw (you), show (walking or searching), floorY(x, z), collide(x, z), gran { dist(x, z), x, z, present }, hear
    tick(dt, ctx) {
      if (!C.on) return
      C.left -= dt; if (C.left <= 0) { C.stop(); audio.play('meow', 0.6); return }
      const g = ctx.gran; C.lureCd = Math.max(0, C.lureCd - dt); C.calm = Math.max(0, C.calm - dt); C.sitT = Math.max(0, C.sitT - dt)
      // she comes your way: off to another way and a meow there (also while you hide; it is not drawn then)
      if (!C.run && C.lureCd <= 0 && g.present && LURE[g.state] && g.dist(ctx.x, ctx.z) < ctx.hear) {
        const p = lureSpot(g, ctx.x, ctx.z, ctx.areaAt)
        if (p) C.run = { x: p[0], z: p[1], path: g.route(C.x, C.z, p[0], p[1]), t: 0 }; else C.lureCd = 1 // nowhere fits: look again in a second (it hisses meanwhile)
      }
      let ran = 0
      if (C.run) {
        const r = C.run; r.t += dt; let m = CAT.run * dt
        while (m > 1e-4 && r.path.length) { const [qx, qz] = r.path[0], dx = qx - C.x, dz = qz - C.z, d = Math.hypot(dx, dz); if (d > 0.01) C.yaw = Math.atan2(-dx, -dz); if (d <= m) { C.x = qx; C.z = qz; m -= d; ran += d; r.path.shift() } else { C.x += dx / d * m; C.z += dz / d * m; ran += m; m = 0 } }
        C.walk += ran
        if (!LURE[g.state]) { C.run = null; C.lureCd = 1 } // she saw you first: no call
        else if (!r.path.length || r.t > CAT.runMax) { // there (or near enough): the call
          C.run = null; C.x = r.x; C.z = r.z; g.noise(r.x, r.z); C.sitT = CAT.sit; C.calm = CAT.calm
          const ok = g.state === 'check' && g.lastX === r.x && g.lastZ === r.z; C.lureCd = ok ? CAT.lureGap : 1; if (ok) C.lures++
          const ang = Math.atan2(-(r.x - ctx.x), -(r.z - ctx.z)), rr = Math.atan2(Math.sin(ang - ctx.yaw), Math.cos(ang - ctx.yaw)); audio.play('meow', 1.1, clamp(-Math.sin(rr), -1, 1))
        }
      }
      a.g.visible = ctx.show; if (!ctx.show) return
      C.bornT = Math.max(0, C.bornT - dt)
      const gd = g.present ? g.dist(ctx.x, ctx.z) : 99, alert = gd < ctx.hear && !C.run && C.sitT <= 0 && C.calm <= 0
      if (alert && !C.alert) { audio.play('meow', 1.2); C.hissT = 0.5 } C.alert = alert
      // where to stand: ahead of you and a little left; on alert on the side she is, but never off the screen (clamped to the view)
      let rel = 0, dist = (ctx.ahead || CAT.ahead) * (C.bornT > 0 ? 0.8 : 1) // far enough that the floor spot is in the picture (PC ~3.4 m, phone upright ~2 m)
      if (alert) { const ang = Math.atan2(-(g.x - ctx.x), -(g.z - ctx.z)); rel = clamp(Math.atan2(Math.sin(ang - ctx.yaw), Math.cos(ang - ctx.yaw)), -CAT.view, CAT.view); dist = (ctx.ahead || CAT.ahead) * 0.9 }
      // never through a wall: walk the line out from you and stop at the last free spot; on alert, if her side is walled off close by, straight ahead (it still faces her)
      const reach = (an) => { const ux = -Math.sin(an), uz = -Math.cos(an); let free = 0.6; for (let r = 0.6; r <= dist; r += 0.2) { const x = ctx.x + ux * r, z = ctx.z + uz * r, [cx, cz] = ctx.collide(x, z); if (Math.hypot(cx - x, cz - z) > 0.05 || !ctx.areaAt(x, z)) break; free = r } return free }
      let d = ran > 0 ? 1 : 0
      if (!C.run && C.sitT <= 0) { // running off or calling: it stays where it is; then back to you (over 6 m it is simply there)
        let free = reach(ctx.yaw + rel); if (rel && free < dist * 0.75) { const f0 = reach(ctx.yaw); if (f0 > free) { free = f0; rel = 0 } }
        const side = alert ? 0 : CAT.side, fx = -Math.sin(ctx.yaw + rel), fz = -Math.cos(ctx.yaw + rel)
        const [tx, tz] = ctx.collide(ctx.x + fx * free + Math.cos(ctx.yaw) * side, ctx.z + fz * free - Math.sin(ctx.yaw) * side)
        const dx = tx - C.x, dz = tz - C.z; d = Math.hypot(dx, dz)
        if (d > 6) { C.x = tx; C.z = tz } // after a ladder or a door far away: it is simply there
        else if (d > 0.05) { const st = Math.min(d, CAT.speed * dt * (d > 1 ? 1.4 : 1)); C.x += dx / d * st; C.z += dz / d * st; C.walk += st }
        const face = alert ? Math.atan2(-(g.x - C.x), -(g.z - C.z)) : d > 0.15 ? Math.atan2(-dx, -dz) : Math.atan2(-(ctx.x - C.x), -(ctx.z - C.z)) // waiting: it looks back at you, eyes in the light
        C.yaw += Math.atan2(Math.sin(face - C.yaw), Math.cos(face - C.yaw)) * Math.min(1, dt * 7)
      } else if (!C.run && g.present) { const face = Math.atan2(-(g.x - C.x), -(g.z - C.z)); C.yaw += Math.atan2(Math.sin(face - C.yaw), Math.cos(face - C.yaw)) * Math.min(1, dt * 7) } // calling: it looks at her
      // the hiss, panned to her side of you
      if (alert) { C.hissT -= dt; if (C.hissT <= 0) { const ang = Math.atan2(-(g.x - ctx.x), -(g.z - ctx.z)), r = Math.atan2(Math.sin(ang - ctx.yaw), Math.cos(ang - ctx.yaw)); audio.play('hiss', 1, clamp(-Math.sin(r), -1, 1)); C.hissT = CAT.hissGap } }
      // pose: arched back, fur up, tail up and stiff, ears flat while alert; legs swing while walking
      C.k += ((alert ? 1 : 0) - C.k) * Math.min(1, dt * 8); const k = C.k, sc = C.bornT > 0 ? 1.9 : 1.45
      a.g.position.set(C.x, ctx.floorY(C.x, C.z), C.z); a.g.rotation.y = C.yaw; a.g.scale.setScalar(sc)
      body.g.position.y = k * 0.05; body.g.rotation.x = 0; body.g.scale.set(1, 1 + k * 0.25, 1)
      for (const s of spikes) s.visible = k > 0.3
      for (const [i, e] of ears.entries()) e.rotation.z = (i ? -1 : 1) * (0.18 + k * 1.0)
      head.g.rotation.x = k * 0.25
      const sw = d > 0.05 ? Math.sin(C.walk * 14) * 0.5 : 0; legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw) })
      const time = performance.now() / 1000; tail.forEach((s, i) => { s.rotation.x = i === 0 ? 0.9 - k * 0.9 : (1 - k) * 0.35; s.rotation.z = (1 - k) * Math.sin(time * 2 + i) * 0.25; s.scale.set(1 + k * 0.9, 1, 1 + k * 0.9) })
    },
  }
  return C
}
// the small cat face used on buttons and the timer (a picture, not a word: UX 17)
export const CAT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3 L9 8 L15 8 L20 3 L20 14 Q20 21 12 21 Q4 21 4 14 Z"/><path class="eye" d="M7.5 12 L10.5 12.6 L7.8 13.8 Z M16.5 12 L13.5 12.6 L16.2 13.8 Z"/></svg>'
export { THREE }
