// Surfaces for the five street towns (city, beach, snow, candy, neon; theme.lawn = green lawn with flowers, only the city), drawn in the shader from the position (no image files, no extra draw calls):
// groundLook = lawn, paving, kerb and asphalt under the painted ground's own street grid; buildLook = wall courses, roof tiles, glass.
import * as THREE from './vendor/three.module.min.js'
const NOISE = `
float lh(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float ln(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lh(i), lh(i + vec2(1,0)), f.x), mix(lh(i + vec2(0,1)), lh(i + vec2(1,1)), f.x), f.y); }
float lf(vec2 p){ return ln(p) * .55 + ln(p * 2.1 + 7.) * .3 + ln(p * 4.3 + 3.) * .15; }
// a line of half width w every step units, soft over one pixel and gone once the pattern is finer than the pixels
float ll(float x, float step_, float w, float px){ float d = abs(fract(x / step_ + .5) - .5) * step_; return (1. - smoothstep(w, w + px, d)) * (1. - smoothstep(step_ * .25, step_ * .7, px)); }
`
const v3 = (hex) => new THREE.Color(hex)
export function groundLook(material, theme) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cG: { value: v3(theme.grass) }, cG2: { value: v3(theme.grass2) }, cR: { value: v3(theme.road) }, cW: { value: v3(theme.walk) }, uL: { value: theme.lawn ? 1 : 0 } })
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vP;\nvoid main() {\nvP = position.xz;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vP; uniform vec3 cG, cG2, cR, cW; uniform float uL;\n${NOISE}
vec3 lawn(vec2 p, float px){
  float big = lf(p * .16), fine = 1. - smoothstep(.05, .22, px);
  vec3 c = mix(cG2 * .95, cG * 1.08, smoothstep(.28, .72, big));
  c *= 1. + .045 * uL * sign(sin(p.x * 1.55)) * (1. - smoothstep(.3, 1.2, px));
  float blade = ln(vec2(p.x * 11., p.y * 4.5) + ln(p * 2.) * 3.);
  c *= 1. + (blade - .5) * mix(.12, .34, uL) * fine;
  c = mix(c, cG2 * .7, smoothstep(.66, .8, ln(p * .55 + 40.)) * mix(.15, .35, uL));
  vec2 q = p * .95, id = floor(q); float r = lh(id + 3.);
  vec2 at = vec2(lh(id + 11.), lh(id + 23.)) * .7 + .15; float dd = length(fract(q) - at);
  float bed = step(.55, ln(p * .12 + 9.));
  c = mix(c, r < .1 ? vec3(1., .98, .9) : vec3(1., .78, .16), uL * step(r, .2) * bed * (1. - smoothstep(.065, .065 + px * .95, dd)));
  return c;
}
vec3 paving(vec2 p, vec3 base, float size, float px){
  vec2 id = floor(p / size); float fine = 1. - smoothstep(.1, .5, px);
  vec3 c = base * (.95 + .1 * mix(.5, lh(id), 1. - smoothstep(size * .3, size, px)));
  c *= 1. + (ln(p * 7.) - .5) * .09 * fine;
  float g = max(ll(p.x, size, .022, px), ll(p.y, size, .022, px));
  return c * (1. - .26 * g) * (.94 + .1 * lf(p * .5));
}
void main() {`).replace('#include <map_fragment>', `{
  vec2 p = vP; float px = max(length(fwidth(p)) * .7, .0001);
  float dx = abs(mod(p.x, 30.) - 15.), dz = abs(mod(p.y, 30.) - 15.), d = min(dx, dz);
  float town = step(max(abs(p.x), abs(p.y)), 108.);
  vec2 block = abs(floor(p / 30. + .5)); float ring = max(block.x, block.y);
  vec3 c = vec3(0.); float street = town * (1. - smoothstep(3., 3. + px, d)), path = town * (1. - smoothstep(4., 4. + px, d));
  if (path < 1.) { c = lawn(p, px);
  // the business blocks around the castle are paved, with a lawn strip left along the pavement
  if (ring < 1.5) { vec2 in_ = 15. - vec2(dx, dz); float edge = max(in_.x, in_.y); vec3 plaza = paving(p, mix(cW, mix(cR, vec3(.62, .5, .42), uL), .28), 1.5, px); c = mix(plaza, c, smoothstep(9.2, 9.2 + px, edge) ); }
  c *= mix(1., .72, town * (1. - smoothstep(4., 4.35, d))); }
  // pavement: slabs, a pale kerb stone, the gutter's shade
  if (path > 0. && street < 1.) { vec3 walk = paving(p, cW * 1.02, 1., px); walk = mix(walk, vec3(1., .97, .9) * .84, 1. - smoothstep(3.2, 3.2 + px, d));
  c = mix(c, walk, path); }
  // asphalt
  if (street > 0.) { float fine = 1. - smoothstep(.04, .2, px);
  vec3 r = cR * (.84 + .26 * lf(p * .22 + 5.)); r *= 1. + (lh(floor(p * 14.)) - .5) * .2 * fine;
  float along = dx < dz ? p.y : p.x, side = min(dx, dz), other = max(dx, dz);
  r *= 1. - .1 * smoothstep(.55, 0., abs(abs(side - 1.5) - .55)) * step(3., other);
  float patch_ = step(.8, lh(floor(vec2(along / 7., dx < dz ? floor(p.x / 3.) : floor(p.y / 3.))))) * step(3.6, other); r *= 1. - .1 * patch_;
  float crack = abs(lf(p * .33 + 17.) - .5); r *= 1. - .3 * (1. - smoothstep(.0025, .0025 + px * .08, crack)) * fine;
  r *= 1. - .3 * smoothstep(2.72, 2.98, d); // the gutter
  float worn = .72 + .28 * smoothstep(.25, .6, ln(p * 5.));
  vec3 paintW = vec3(.52, .53, .56), paintY = vec3(1., .82, .38);
  float dash = step(mod(along + 108., 5.), 2.2) * step(7.6, other) * (1. - smoothstep(.13, .13 + px, side));
  float zebra = smoothstep(4.35 - px, 4.35, other) * (1. - smoothstep(6.15, 6.15 + px, other)) * (1. - smoothstep(2.6, 2.6 + px, side));
  float acrossC = dx < dz ? p.x : p.y; zebra *= smoothstep(.27 + px, .27, abs(fract(acrossC / 1.05 + .5) - .5) * 1.05);
  float stop = smoothstep(6.7 - px, 6.7, other) * (1. - smoothstep(6.98, 6.98 + px, other)) * (1. - smoothstep(2.6, 2.6 + px, side)) * step(.2, side);
  r = mix(r, paintY, dash * worn); r = mix(r, paintW, max(zebra, stop) * worn * .94);
  vec2 mh = vec2(side - 1.5, mod(along + 13., 30.) - 15.); float m = length(mh); // a manhole cover on every street
  r = mix(r, cR * .55, (1. - smoothstep(.42, .42 + px, m))); r = mix(r, cR * .85, (1. - smoothstep(.34, .34 + px, m)) * (.5 + .5 * sin(mh.x * 28.) * sin(mh.y * 28.)));
  c = mix(c, r, street); }
  diffuseColor.rgb *= c; }`)
  }
  material.customProgramCacheKey = () => 'gulp-ground-look'
  return material
}
export function buildLook() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vO, vON, vRaw;\nvoid main() {\nvO = position; vON = normal; vRaw = color;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vO, vON, vRaw;\n${NOISE}void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 n = normalize(vON), a = abs(n); float px = max(length(fwidth(vO)) * .7, .0001), up = n.y;
  float u = a.x > a.z ? vO.z : vO.x, lum = dot(vRaw, vec3(.3, .6, .1)); vec3 c = diffuseColor.rgb;
  bool glass = distance(vRaw, vec3(.34, .54, .9)) < .06; // the one glass colour kenney() writes; blue neon walls are not glass
  if (up > .85) { // flat tops: roofing gravel and faint seams
    float g = 1. - smoothstep(.05, .2, px); c *= 1. + (lh(floor(vO.xz * 9.)) - .5) * .16 * g; c *= 1. - .14 * max(ll(vO.x, 1.6, .03, px), ll(vO.z, 1.6, .03, px)); c *= .94 + .14 * lf(vO.xz * .5);
  } else if (up > .25) { // slopes: courses of tiles, every other row shifted
    float row = vO.y / .3, id = floor(row); c *= .84 + .24 * mix(.6, fract(row), 1. - smoothstep(.1, .3, px));
    c *= 1. - .22 * ll(u + mod(id, 2.) * .27, .54, .02, px); c *= .95 + .1 * mix(.5, lh(vec2(id, floor((u + mod(id, 2.) * .27) / .54))), 1. - smoothstep(.15, .5, px));
  } else if (up > -.3) {
    if (glass) { float sky = smoothstep(.2, .9, fract(vO.y * .23 + u * .05)); c = mix(vec3(.16, .34, .58), vec3(.62, .84, .98), sky * .75); c += .16 * smoothstep(.06, 0., abs(fract((u + vO.y) * .33) - .5) - .04); }
    else if (lum > .3) { // walls: brick courses, weathered towards the ground
      float row = vO.y / .26, id = floor(row); float b = max(ll(vO.y, .26, .014, px), ll(u + mod(id, 2.) * .3, .6, .014, px)); c *= 1. - .17 * b;
      c *= .955 + .09 * mix(.5, lh(vec2(id, floor((u + mod(id, 2.) * .3) / .6))), 1. - smoothstep(.12, .5, px)); c *= .95 + .1 * lf(vec2(u, vO.y) * .8); }
    c *= mix(.72, 1., smoothstep(0., 1.5, vO.y)); }
  diffuseColor.rgb = c; }`)
  }
  m.customProgramCacheKey = () => 'gulp-build-look'
  return m
}
// A shop front merged into the shop's own model: striped awning, sign board with a round badge, planters. b = the model's box.
export function shopFront(b, i, { box, ball }) {
  const A = [[0xff5a5a, 0xffc93c], [0x18a999, 0xff7a5c], [0x5b6cff, 0xffd84a]][i % 3], z = b.max.z - 0.34, w = (b.max.x - b.min.x) * 0.72, n = 7, out = []
  for (let k = 0; k < n; k++) { const g = box(w / n, 0.1, 1.25, k % 2 ? 0xfff6e4 : A[0], 0, 0); g.rotateX(0.42); g.translate((k + 0.5) / n * w - w / 2, 2.25, z + 0.55); out.push(g, box(w / n, 0.24, 0.05, k % 2 ? 0xfff6e4 : A[0], (k + 0.5) / n * w - w / 2, 1.92, z + 1.12)) }
  out.push(box(w * 0.8, 0.86, 0.2, 0x3a2f5a, 0, 3.05, z + 0.16), box(w * 0.75, 0.7, 0.06, A[1], 0, 3.05, z + 0.28))
  for (let k = 0; k < 3; k++) out.push(box(w * [0.2, 0.12, 0.16][k], 0.22, 0.05, 0xffffff, w * [-0.06, 0.12, 0.27][k], 3.05, z + 0.32))
  const badge = ball(0.3, 0xffffff, 0); badge.scale(1, 1, 0.3); badge.translate(-w * 0.27, 3.05, z + 0.34); out.push(badge)
  for (const s of [-1, 1]) out.push(box(0.7, 0.42, 0.5, 0xb0643c, s * w * 0.42, 0.25, z + 0.75), ball(0.36, 0x3fb54a, 0.62, s * w * 0.42, z + 0.75), ball(0.13, 0xff6fa5, 0.9, s * w * 0.42 + 0.1, z + 0.9))
  return out
}
