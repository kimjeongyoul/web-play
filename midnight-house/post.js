// 자정 하숙집: the worn video tape look. The scene is drawn small (short side 270 px) and blown up with hard pixels;
// on the way it loses colour steps (ordered dither), gets grain, dark corners and tape wobble. Vertices snap to a coarse grid.
import { THREE } from './models.js'

// vertex jitter of 1990s 3D: every built-in material goes through this chunk
THREE.ShaderChunk.project_vertex += '\nif (gl_Position.w > 0.0) { vec2 mhGrid = vec2(200.0, 150.0); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * mhGrid + 0.5) / mhGrid * gl_Position.w; }\n'

const FRAG = `
precision highp float;
uniform sampler2D tD; uniform vec2 res; uniform float time, wob, red; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float b2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float b4(vec2 a) { return b2(0.5 * a) * 0.25 + b2(a); }
void main() {
  vec2 px = floor(vUv * res), uv = vUv; float t = floor(time * 30.0), line = hash(vec2(px.y, t));
  float band = smoothstep(0.07, 0.0, abs(fract(time * 0.06) * 1.6 - 0.3 - uv.y));   // the tracking bar that rolls up now and then
  float w = wob + band * 0.3;
  uv.x += ((line - 0.5) * 0.02 + sin(uv.y * 31.0 + time * 17.0) * 0.006) * w;
  uv.y += step(0.6, wob) * (hash(vec2(t, 1.0)) - 0.5) * 0.05;
  float ca = 0.0014 + 0.008 * w; vec3 c;
  c.r = texture2D(tD, uv + vec2(ca, 0.0)).r; c.g = texture2D(tD, uv).g; c.b = texture2D(tD, uv - vec2(ca, 0.0)).b;
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(l), c, 0.9) * vec3(1.04, 1.0, 0.9);           // a little faded and yellowed; the colour of each room's lamp has to survive
  c = max(c - 0.022, 0.0) * 1.08;                             // shadows fall to black
  c.g += 0.018 * smoothstep(0.0, 0.25, l) * (1.0 - l);        // a little green in the mid tones
  vec2 q = vUv - 0.5; float v = dot(q, q);
  c *= 1.0 - v * 1.7; c.r += red * v * 0.9;
  c += (hash(px + t * 7.3) - 0.5) * (0.085 + 0.2 * w);        // grain
  c += band * 0.09 * line;
  c *= 0.95 + 0.05 * mod(px.y, 2.0);
  c = floor(c * 18.0 + b4(px)) / 18.0;                        // fewer colour steps, dithered
  gl_FragColor = vec4(c, 1.0);
}`

export function makePost(renderer) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType })
  const u = { tD: { value: rt.texture }, res: { value: new THREE.Vector2(4, 4) }, time: { value: 0 }, wob: { value: 0 }, red: { value: 0 } }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, fragmentShader: FRAG, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' }))
  quad.frustumCulled = false; const sc = new THREE.Scene(); sc.add(quad); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  return {
    u, w: 4, h: 4,
    // short side 270 px whatever the window is; the canvas is stretched by CSS with image-rendering: pixelated
    resize(w, h) { const k = 270 / Math.min(w, h); this.w = Math.max(2, Math.round(w * k)); this.h = Math.max(2, Math.round(h * k)); renderer.setPixelRatio(1); renderer.setSize(this.w, this.h, false); rt.setSize(this.w, this.h); u.res.value.set(this.w, this.h) },
    render(scene, camera, time, wob = 0, red = 0) { u.time.value = time % 1000; u.wob.value = wob; u.red.value = red; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(sc, cam) },
  }
}
