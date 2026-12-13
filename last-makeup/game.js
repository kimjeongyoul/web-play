// 마지막 화장 / Last Makeup: the first body. Tap = next line, drag on the face = wipe (cloth) or cover (puff).
// Rules and numbers: BALANCE.md. Words: ui.js (menus) and story/grandmother.js (lines).
'use strict';
(() => {
const $ = id => document.getElementById(id);
const S = window.STORY, U = window.UI;

// The five places on the face, in the 1024 x 1024 face picture (tools/zones_check.py draws them over the wounds).
const ZONES = [
  {"id": "forehead", "x": 462, "y": 304, "rx": 158, "ry": 82},
  {"id": "eye", "x": 664, "y": 498, "rx": 60, "ry": 70},
  {"id": "cheek", "x": 392, "y": 500, "rx": 64, "ry": 104},
  {"id": "lip", "x": 506, "y": 618, "rx": 96, "ry": 46},
  {"id": "neck", "x": 515, "y": 776, "rx": 152, "ry": 114}
];
const START_MIN = 100, LIMIT_MIN = 220, DUE_MIN = 240, WIPE_COST = 40;  // 1:40, 3:40, 4:00 (minutes after midnight)
const OPEN_AT = 0.62, COVERED_AT = 0.12, SCARE_AT = 0.45, SCARE_FORCE = 0.58, SPREAD_AT = 0.15;
const CLOTH_ALPHA = 0.1;
const MS = 512;                                // wipe mask size (half the picture)
const FOCUS = { x: 512, y: 520 };

// ---------- settings ----------
const set = Object.assign({ lang: /^ko/i.test(navigator.language || '') ? 'ko' : 'en', music: 0.7, sfx: 0.8, shake: true },
  JSON.parse(localStorage.getItem('lm_settings') || '{}'));
const saveSet = () => localStorage.setItem('lm_settings', JSON.stringify(set));
const L = o => (o ? (o[set.lang] != null ? o[set.lang] : o.ko) : '');
Sound.setVol('music', set.music); Sound.setVol('sfx', set.sfx);

// ---------- pictures ----------
const PIC = {};
const PICS = ['face_base', 'face_wound', 'face_eyes', 'room', 'corridor', 'cold', 'yunseo', 'viewing',
  'mem_cheek', 'mem_eye', 'mem_forehead', 'mem_lip', 'mem_neck'];
const loaded = Promise.all(PICS.map(n => new Promise(res => {
  const i = new Image(); i.onload = () => { PIC[n] = i; res(); }; i.onerror = () => res(); i.src = 'img/' + n + '.webp';
})));

// ---------- state ----------
const st = {};
function reset() {
  Object.assign(st, { phase: 'text', mode: 'scene', bg: null, min: START_MIN, tool: 'cloth', rubbed: 0, opened: new Set(),
    covered: new Set(), skip: false, spread: false, eyes: false, locked: false, tutorial: false, scared: false, line: null, typing: false, onOpen: null,
    onEncoffin: null, busy: false, ending: null, run: (st.run || 0) + 1 });
  Z.forEach(z => clearZone(z, 'clear'));
  body.classList.remove('clock', 'tools');
  setTag(null); showPaper(null); hideFinger();
}

const body = document.body, app = $('app'), stage = $('stage'), face = $('face'), fctx = face.getContext('2d');
const nameEl = $('name'), textEl = $('text'), boxEl = $('box'), nextEl = $('next');
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
const small = canvas(64), sctx = small.getContext('2d', { willReadFrequently: true });
const alphaSum = c => { sctx.clearRect(0, 0, 64, 64); sctx.drawImage(c, 0, 0, 64, 64); const d = sctx.getImageData(0, 0, 64, 64).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; };

const Z = ZONES.map(z => {
  const raw = canvas(MS), eff = canvas(MS), fea = canvas(MS), fc = fea.getContext('2d');
  fc.save(); fc.translate(z.x / 2, z.y / 2); fc.scale(z.rx / 2, z.ry / 2);
  const g = fc.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#000'); g.addColorStop(0.7, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  fc.fillStyle = g; fc.beginPath(); fc.arc(0, 0, 1, 0, Math.PI * 2); fc.fill(); fc.restore();
  const powder = canvas(MS);
  return Object.assign({}, z, { powder, pctx: powder.getContext('2d'), peff: canvas(MS), brush: Math.pow(z.rx * z.ry / (64 * 104), 0.25), raw, rctx: raw.getContext('2d'), eff, ectx: eff.getContext('2d'), fea, sum: alphaSum(fea), cov: 0 });
});
const zone = id => Z.find(z => z.id === id);
const mask = canvas(MS), mctx = mask.getContext('2d');
const layer = canvas(1024), lctx = layer.getContext('2d');
// fresh powder: the puff paints this pale matte layer, so a covered place reads as covered
const pmask = canvas(MS), pmctx = pmask.getContext('2d');
const powderTex = canvas(1024), ptx = powderTex.getContext('2d');
ptx.fillStyle = 'rgb(238,222,210)'; ptx.fillRect(0, 0, 1024, 1024);
for (let i = 0; i < 9000; i++) { ptx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,250,245' : '200,180,170'},${0.05 + Math.random() * 0.08})`; ptx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
const plyr = canvas(1024), plctx = plyr.getContext('2d');
let dirty = true;

function updateZone(z) {
  const e = z.ectx; e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, MS, MS); e.drawImage(z.raw, 0, 0);
  e.globalCompositeOperation = 'destination-in'; e.drawImage(z.fea, 0, 0); e.globalCompositeOperation = 'source-over';
  z.cov = alphaSum(z.eff) / z.sum;
}
function compose() {
  mctx.clearRect(0, 0, MS, MS); mctx.globalCompositeOperation = 'lighter';
  Z.forEach(z => mctx.drawImage(z.eff, 0, 0)); mctx.globalCompositeOperation = 'source-over';
  lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, 1024, 1024);
  if (PIC.face_wound) lctx.drawImage(PIC.face_wound, 0, 0, 1024, 1024);
  lctx.globalCompositeOperation = 'destination-in'; lctx.drawImage(mask, 0, 0, 1024, 1024); lctx.globalCompositeOperation = 'source-over';
  pmctx.clearRect(0, 0, MS, MS); pmctx.globalCompositeOperation = 'lighter';
  Z.forEach(z => { const e = z.peff.getContext('2d'); e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, MS, MS); e.drawImage(z.powder, 0, 0);
    e.globalCompositeOperation = 'destination-in'; e.drawImage(z.fea, 0, 0); e.globalCompositeOperation = 'source-over'; pmctx.drawImage(z.peff, 0, 0); });
  pmctx.globalCompositeOperation = 'source-over';
  plctx.globalCompositeOperation = 'source-over'; plctx.clearRect(0, 0, 1024, 1024); plctx.drawImage(powderTex, 0, 0);
  plctx.globalCompositeOperation = 'destination-in'; plctx.drawImage(pmask, 0, 0, 1024, 1024); plctx.globalCompositeOperation = 'source-over';
  dirty = true;
}
function clearZone(z, powder) { z.rctx.clearRect(0, 0, MS, MS); if (powder === 'clear') z.pctx.clearRect(0, 0, MS, MS);
  if (powder === 'fill') { z.pctx.clearRect(0, 0, MS, MS); z.pctx.fillStyle = 'rgba(0,0,0,.82)'; z.pctx.fillRect(0, 0, MS, MS); }
  updateZone(z); compose(); }
function fillZone(z) { z.pctx.clearRect(0, 0, MS, MS); z.rctx.globalCompositeOperation = 'source-over'; z.rctx.fillStyle = '#000'; z.rctx.fillRect(0, 0, MS, MS); updateZone(z); compose(); }

// one cloth or puff touch at picture point (x, y)
function stamp(z, x, y, tool) {
  const c = z.rctx, r = (tool === 'puff' ? 30 : 22) * z.brush;
  c.globalCompositeOperation = tool === 'puff' ? 'destination-out' : 'source-over';
  for (let k = 0; k < 5; k++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.55;
    const px = x / 2 + Math.cos(a) * d, py = y / 2 + Math.sin(a) * d, rr = r * (0.4 + Math.random() * 0.3);
    const g = c.createRadialGradient(px, py, 0, px, py, rr);
    const al = tool === 'puff' ? 0.2 : CLOTH_ALPHA;   // one pass lifts only part of the powder: the bruise comes up slowly
    g.addColorStop(0, `rgba(0,0,0,${al})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(px, py, rr, 0, Math.PI * 2); c.fill();
    const q = z.pctx; q.globalCompositeOperation = tool === 'puff' ? 'source-over' : 'destination-out';
    q.fillStyle = g; q.beginPath(); q.arc(px, py, rr, 0, Math.PI * 2); q.fill(); q.globalCompositeOperation = 'source-over';
  }
  c.globalCompositeOperation = 'source-over';
}
function stroke(z, a, b, tool) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 7));
  for (let i = 1; i <= n; i++) stamp(z, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, tool);
  st.rubbed += d / 10;
}

// ---------- face view ----------
const view = { s: 1, ox: 0, oy: 0, w: 1, h: 1, dpr: 1 };
function fitFace() {
  const r = stage.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = r.width; view.h = r.height; view.dpr = dpr;
  face.width = Math.round(r.width * dpr); face.height = Math.round(r.height * dpr);
  const zoom = body.classList.contains('portrait') ? 1.15 : 1;
  const s = Math.max(r.width / 1024, r.height / 1024) * zoom;
  view.s = s;
  view.ox = Math.min(0, Math.max(r.width - 1024 * s, r.width / 2 - FOCUS.x * s));
  view.oy = Math.min(0, Math.max(r.height - 1024 * s, r.height / 2 - FOCUS.y * s));
  dirty = true; placeFinger();
}
function drawFace() {
  if (!dirty || st.mode !== 'face') return;
  dirty = false;
  const { s, ox, oy, dpr } = view;
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.fillStyle = '#000'; fctx.fillRect(0, 0, view.w, view.h);
  const base = st.eyes && PIC.face_eyes ? PIC.face_eyes : PIC.face_base;
  if (base) fctx.drawImage(base, ox, oy, 1024 * s, 1024 * s);
  fctx.drawImage(layer, ox, oy, 1024 * s, 1024 * s);
  fctx.globalAlpha = 0.72; fctx.drawImage(plyr, ox, oy, 1024 * s, 1024 * s); fctx.globalAlpha = 1;
}
const toImg = e => { const r = face.getBoundingClientRect(); return { x: (e.clientX - r.left - view.ox) / view.s, y: (e.clientY - r.top - view.oy) / view.s }; };
const toScreen = (x, y) => ({ x: view.ox + x * view.s, y: view.oy + y * view.s });
function zoneAt(p) {
  let best = null, bd = 1.08;
  for (const z of Z) { const d = Math.hypot((p.x - z.x) / z.rx, (p.y - z.y) / z.ry); if (d < bd) { bd = d; best = z; } }
  return best;
}

// ---------- the tutorial finger ----------
const finger = $('finger');
let fingerOn = false, fingerIdle = 0;
function placeFinger() {
  const z = zone('cheek'), a = toScreen(z.x - 10, z.y - z.ry * 0.7), b = toScreen(z.x + 8, z.y + z.ry * 0.6);
  finger.style.setProperty('--x1', a.x + 'px'); finger.style.setProperty('--y1', a.y + 'px');
  finger.style.setProperty('--x2', b.x + 'px'); finger.style.setProperty('--y2', b.y + 'px');
}
function showFinger() { fingerOn = true; placeFinger(); finger.classList.add('on'); }
function hideFinger() { fingerOn = false; finger.classList.remove('on'); }

// ---------- dragging on the face ----------
let drag = null;
const interactive = () => (st.phase === 'wipe' || st.phase === 'cover') && !st.locked && !st.busy;
face.addEventListener('pointerdown', e => {
  if (!interactive()) return;
  e.preventDefault(); Sound.resume();
  const p = toImg(e), z = zoneAt(p);
  if (!z) return;
  if (st.tutorial && z.id !== 'cheek') return;
  if (st.tool === 'cloth' && !st.opened.has(z.id) && (st.phase === 'cover' || st.min + WIPE_COST > LIMIT_MIN)) { hint(S.hint.notime); return; }
  try { face.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
  drag = { z, last: p, moved: performance.now(), id: e.pointerId };
  if (st.tutorial) hideFinger();
});
face.addEventListener('pointermove', e => {
  if (!drag || !interactive()) return;
  const p = toImg(e), d = Math.hypot(p.x - drag.last.x, p.y - drag.last.y);
  if (d < 1.5) return;
  const t = performance.now(), speed = Math.min(1, d / Math.max(8, t - drag.moved) / 1.2);
  stroke(drag.z, drag.last, p, st.tool); drag.last = p; drag.moved = t;
  Sound.rub(speed, st.tool);
  afterStroke(drag.z);
});
const endDrag = () => {
  if (!drag) return;
  const z = drag.z; drag = null; Sound.rub(0, st.tool);
  if (st.tutorial && !st.scared && z.id === 'cheek' && z.cov >= SCARE_AT) scare();
};
face.addEventListener('pointerup', endDrag); face.addEventListener('pointercancel', endDrag);

function afterStroke(z) {
  updateZone(z); compose();
  if (st.tool === 'cloth') {
    if (st.tutorial && !st.scared) {
      if (!st.spread && z.cov >= SPREAD_AT) { st.spread = true; hint(S.hint.spread); }
      if (z.cov >= SCARE_FORCE) scare();
      return;
    }
    if (!st.opened.has(z.id) && z.cov >= OPEN_AT) return openZone(z);
    if (st.opened.has(z.id) && st.covered.has(z.id) && z.cov >= OPEN_AT) { st.covered.delete(z.id); fillZone(z); }
  } else if (st.opened.has(z.id) && !st.covered.has(z.id) && z.cov <= COVERED_AT) {
    st.covered.add(z.id); clearZone(z, 'fill'); Sound.play('puff');
  }
}
function openZone(z) {
  drag = null; Sound.rub(0); fillZone(z); st.opened.add(z.id);
  if (st.onOpen) { const f = st.onOpen; st.onOpen = null; f(z.id); }
}
async function scare() {
  st.scared = true; st.locked = true; drag = null; Sound.rub(0); hideFinger();
  Sound.cut(0.3); st.eyes = true; dirty = true; shake(true);
  await wait(300); Sound.play('sting');
  await wait(1200); await flash(140); st.eyes = false; dirty = true;
  hint(S.hint.scare1); await wait(1600); hint(S.hint.scare2);
  st.locked = false;
}

// ---------- screen helpers ----------
const wait = ms => new Promise(r => setTimeout(r, ms));
async function flash(ms) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 1; await wait(ms); f.style.transition = 'opacity .5s'; f.style.opacity = 0; }
function shake(strong) {
  if (!set.shake) return;
  app.classList.remove('shake'); void app.offsetWidth; app.classList.add('shake');
  if (navigator.vibrate) try { navigator.vibrate(strong ? [80, 40, 120] : 60); } catch (e) { /* not allowed */ }
}
function setTag(t) { const el = $('tag'); if (t) { el.textContent = L(t); el._t = t; el.classList.add('on'); } else { el._t = null; el.classList.remove('on'); } }
function showPaper(k) { const el = $('paper'); if (k) { el.textContent = L(S.paper[k]); el._k = k; el.classList.add('on'); } else { el._k = null; el.classList.remove('on'); } }
function clockText(m) { const h = Math.floor(m / 60), mm = m % 60; return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }
function drawClock() { $('clockT').textContent = clockText(st.min); $('clockD').textContent = L(U.due) + ' ' + clockText(DUE_MIN); }
async function addTime(m) {
  const from = st.min;
  for (let i = 1; i <= m; i++) { st.min = from + i; drawClock(); if (i % 5 === 0) Sound.play('tick'); await wait(28); }
  Sound.play('bell');
}
function layoutClass() {
  const portrait = innerWidth / innerHeight < 0.95;
  body.classList.toggle('portrait', portrait); body.classList.toggle('landscape', !portrait);
  fitFace();
}
function ambienceFor(bg) {
  if (!bg || bg === 'black') return Sound.ambience(null);
  Sound.ambience(bg.startsWith('mem_') ? 'memory' : bg === 'cold' ? 'cold' : 'room');
}
async function swap(fn) {
  st.busy = true; stage.classList.add('fade'); await wait(330); fn(); fitFace(); stage.classList.remove('fade'); await wait(360); st.busy = false;
}
async function showScene(bg) {
  if (st.mode === 'scene' && st.bg === bg) return;
  await swap(() => {
    st.mode = 'scene'; st.bg = bg; body.classList.remove('mode-face'); body.classList.add('mode-scene');
    const el = $('bg');
    el.style.backgroundImage = bg === 'black' || !PIC[bg] ? 'none' : `url(${PIC[bg].src})`;
    el.style.backgroundPosition = bg === 'yunseo' ? 'center 22%' : 'center';
    stage.classList.toggle('memory', bg.startsWith('mem_'));
    ambienceFor(bg);
  });
}
async function showFace() {
  if (st.mode === 'face') return;
  await swap(() => {
    st.mode = 'face'; st.bg = 'face'; body.classList.remove('mode-scene'); body.classList.add('mode-face');
    stage.classList.remove('memory'); ambienceFor('room'); body.classList.add('clock');
    if (PIC.room) $('backdrop').style.backgroundImage = `url(${PIC.room.src})`; drawClock(); dirty = true;
  });
}

// ---------- words ----------
let typer = null, waiter = null;
const seen = new Set(JSON.parse(localStorage.getItem('lm_seen') || '[]'));
const keyOf = l => l.ko;
let seenSave = 0;
function markSeen(l) { if (seen.has(keyOf(l))) return; seen.add(keyOf(l)); clearTimeout(seenSave); seenSave = setTimeout(() => localStorage.setItem('lm_seen', JSON.stringify([...seen])), 400); }
function skipButton() { $('bSkip').classList.toggle('on', st.phase === 'text' && !!st.line && seen.has(keyOf(st.line)) && !st.skip); }
function render(l, isHint) {
  nameEl.textContent = l.s ? L(S.names[l.s]) : '';
  boxEl.className = isHint ? 'hint' : [(l.inner ? 'inner' : ''), (l.s === 'sun' ? 'sun' : '')].join(' ');
}
function type(full, done) {
  clearInterval(typer); st.typing = true; nextEl.classList.remove('on');
  const chars = Array.from(full); let i = 0; const step = set.lang === 'ko' ? 2 : 3;
  textEl.textContent = '';
  typer = setInterval(() => {
    i = Math.min(chars.length, i + step); textEl.textContent = chars.slice(0, i).join('');
    if (i >= chars.length) { clearInterval(typer); st.typing = false; done && done(); }
  }, 45);
  st.finishType = () => { clearInterval(typer); textEl.textContent = full; st.typing = false; done && done(); };
}
function hint(t) { st.skip = false; $('bSkip').classList.remove('on'); st.hintObj = t; st.line = null; render({}, true); clearInterval(typer); st.typing = false; textEl.textContent = L(t); nextEl.classList.remove('on'); }
const visible = id => st.opened.has(id) && !st.covered.has(id);
async function say(l) {
  if (l.if && !st.opened.has(l.if)) return;
  if (l.ifnot && st.opened.has(l.ifnot)) return;
  if (l.see && !visible(l.see)) return;
  showPaper(null);
  if ('tag' in l) setTag(l.tag);
  if (l.bg) await showScene(l.bg);
  if (l.face) await showFace();
  st.eyes = !!l.eyes; dirty = true;
  if (l.paper) showPaper(l.paper);
  if (l.cut) Sound.cut(0.35);
  if (l.sfx) Sound.play(l.sfx);
  if (l.shake) shake(l.cut);
  const run = st.run;
  if (st.skip && seen.has(keyOf(l))) {
    st.line = l; st.hintObj = null; render(l); clearInterval(typer); st.typing = false; textEl.textContent = L(l);
    await wait(l.sfx || l.shake ? 160 : 60);
    if (run !== st.run) throw new Error('restart');
    return;
  }
  st.skip = false;
  st.line = l; st.hintObj = null; render(l); skipButton();
  await new Promise(res => { type(L(l), () => nextEl.classList.add('on')); waiter = res; });
  markSeen(l); $('bSkip').classList.remove('on');
  if (run !== st.run) throw new Error('restart');
}
async function lines(arr) { for (const l of arr) await say(l); }
function advance() {
  if (st.phase !== 'text' || st.busy || $('settings').classList.contains('on')) return;
  if (st.typing) { st.finishType(); return; }
  if (waiter) { const w = waiter; waiter = null; nextEl.classList.remove('on'); Sound.play('page'); w(); }
}
stage.addEventListener('pointerdown', e => { if (e.target !== face || st.phase === 'text') advance(); });
$('panel').addEventListener('pointerdown', e => { if (!e.target.closest('button')) advance(); });
addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { e.preventDefault(); advance(); }
  if (e.code === 'Escape') toggleSettings();
});

// ---------- tools ----------
function setTool(t) { st.tool = t; $('tCloth').classList.toggle('sel', t === 'cloth'); $('tPuff').classList.toggle('sel', t === 'puff'); }
function tools(on) {
  body.classList.toggle('tools', on);
  $('tFinish').classList.toggle('on', on && st.phase === 'wipe' && st.opened.size > 0);
  $('tEncoffin').classList.toggle('on', on && st.phase === 'cover');
}
$('bSkip').onclick = e => { e.stopPropagation(); st.skip = true; $('bSkip').classList.remove('on'); markSeen(st.line); if (st.typing) st.finishType(); if (waiter) { const w = waiter; waiter = null; w(); } };
$('tCloth').onclick = () => { setTool('cloth'); Sound.play('page'); };
$('tPuff').onclick = () => { setTool('puff'); Sound.play('page'); };
$('tFinish').onclick = () => { if (st.onOpen) { const f = st.onOpen; st.onOpen = null; f('finish'); } };
$('tEncoffin').onclick = () => { if (st.onEncoffin) { const f = st.onEncoffin; st.onEncoffin = null; f(); } };

// ---------- the night ----------
function pickEnding() {
  if (visible('neck')) return 'neck';
  if (visible('lip') || visible('forehead')) return 'hand';
  if (visible('cheek') || visible('eye')) return 'old';
  return 'fine';
}
async function zoneOpened(id) {
  const z = S.zones[id];
  st.phase = 'text'; tools(false); hideFinger(); Sound.play('open');
  await say({ inner: 1, ko: z.found.ko, en: z.found.en });
  await addTime(WIPE_COST);
  setTag(z.tag); await lines(z.mem); setTag(null);
  await say(Object.assign({ face: 1 }, z.after[0])); await lines(z.after.slice(1));
}
const waitOpen = () => new Promise(res => { st.onOpen = res; });
async function night() {
  reset(); body.classList.remove('mode-title');
  await lines(S.intro);
  st.phase = 'wipe'; st.tutorial = true; setTool('cloth'); tools(true); hint({ ko: '', en: '' }); showFinger();
  let r = await waitOpen();
  st.tutorial = false; await zoneOpened(r);
  while (st.min + WIPE_COST <= LIMIT_MIN && st.opened.size < Z.length) {
    st.phase = 'wipe'; setTool('cloth'); tools(true); hint(S.hint.where);
    r = await waitOpen();
    if (r === 'finish') break;
    await zoneOpened(r);
  }
  st.phase = 'text'; tools(false);
  if (st.min + WIPE_COST > LIMIT_MIN) await lines(S.timeUp);
  await lines(S.cover);
  st.phase = 'cover'; setTool('puff'); tools(true); hint(S.hint.cover);
  await new Promise(res => { st.onEncoffin = res; });
  st.phase = 'text'; tools(false);
  Z.forEach(z => { if (!st.opened.has(z.id)) clearZone(z, 'clear'); });   // by the book: half-wiped places get powdered again
  await addTime(DUE_MIN - st.min);
  await lines(S.viewing);
  st.ending = pickEnding();
  await lines(S.endings[st.ending].lines);
  st.eyes = false;
  await lines(S.teaser);
  setTag(null); Sound.ambience(null);
  $('endName').textContent = L(S.endings[st.ending].name);
  $('end').classList.add('on'); st.phase = 'end';
}
function startNight() { $('end').classList.remove('on'); night().catch(e => { if (e.message !== 'restart') throw e; }); }

// ---------- menus ----------
function applyLang() {
  document.documentElement.lang = set.lang;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = L(U[el.dataset.t]); });
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('sel', b.dataset.lang === set.lang));
  if (st.line) { textEl.textContent = L(st.line); nameEl.textContent = st.line.s ? L(S.names[st.line.s]) : ''; if (st.typing) st.finishType(); }
  else if (st.hintObj) textEl.textContent = L(st.hintObj);
  const tg = $('tag'); if (tg._t) tg.textContent = L(tg._t);
  const pp = $('paper'); if (pp._k) pp.textContent = L(S.paper[pp._k]);
  if (st.ending) $('endName').textContent = L(S.endings[st.ending].name);
  drawClock();
}
function syncSettings() {
  $('sMusic').value = Math.round(set.music * 100); $('sSfx').value = Math.round(set.sfx * 100);
  $('sShakeOn').classList.toggle('sel', set.shake); $('sShakeOff').classList.toggle('sel', !set.shake);
  const fs = !!document.fullscreenElement;
  $('sFullOn').classList.toggle('sel', fs); $('sFullOff').classList.toggle('sel', !fs);
  $('bHome').style.display = body.classList.contains('mode-title') ? 'none' : '';
}
function toggleSettings(on) {
  const el = $('settings'); on = on == null ? !el.classList.contains('on') : on;
  el.classList.toggle('on', on); if (on) syncSettings();
}
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { set.lang = b.dataset.lang; saveSet(); applyLang(); });
$('sMusic').oninput = e => { set.music = e.target.value / 100; Sound.setVol('music', set.music); saveSet(); };
$('sSfx').oninput = e => { set.sfx = e.target.value / 100; Sound.setVol('sfx', set.sfx); saveSet(); Sound.play('tick'); };
$('sShakeOn').onclick = () => { set.shake = true; saveSet(); syncSettings(); shake(); };
$('sShakeOff').onclick = () => { set.shake = false; saveSet(); syncSettings(); };
$('sFullOn').onclick = () => { const d = document.documentElement; (d.requestFullscreen ? d.requestFullscreen() : Promise.reject()).catch(() => {}).then(syncSettings); };
$('sFullOff').onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}).then(syncSettings); };
document.addEventListener('fullscreenchange', () => { syncSettings(); setTimeout(layoutClass, 100); });
$('gear').onclick = () => toggleSettings(true);
$('bSet').onclick = () => toggleSettings(true);
$('bClose').onclick = () => toggleSettings(false);
function goHome() {
  st.run++; waiter = null; st.onOpen = null; st.onEncoffin = null; st.phase = 'title';
  ['settings', 'end', 'warn'].forEach(k => $(k).classList.remove('on'));
  $('title').classList.add('on'); body.classList.add('mode-title'); Sound.ambience(null);
}
$('bHome').onclick = goHome; $('bHome2').onclick = goHome;
$('bRetry').onclick = () => startNight();
$('bStart').onclick = async () => {
  Sound.resume(); await loaded;
  $('title').classList.remove('on'); $('warn').classList.add('on');
};
$('bGo').onclick = () => { Sound.resume(); $('warn').classList.remove('on'); startNight(); };

// film grain: one noise tile, moved by CSS
(() => {
  const c = canvas(180), x = c.getContext('2d'), d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
})();

addEventListener('resize', layoutClass);
function frame() {
  if (fingerOn && st.phase === 'wipe' && !drag && !st.locked) { /* keeps showing */ }
  else if (st.tutorial && !drag && !st.locked && !fingerOn && st.phase === 'wipe' && zone('cheek').cov < 0.1) {
    if (++fingerIdle > 300) { fingerIdle = 0; showFinger(); }
  }
  if (drag && st.tutorial && !st.scared && drag.z.cov >= SCARE_AT && performance.now() - drag.moved > 420) scare();
  drawFace(); requestAnimationFrame(frame);
}
body.classList.add('mode-title');
reset(); layoutClass(); applyLang(); requestAnimationFrame(frame);
$('bStart').classList.add('wait');
loaded.then(() => { compose(); $('bStart').classList.remove('wait'); });

// first-input check (gamedev-kit/web/play_check): only the player's wiping changes this value
window.__playType = 'drag';
window.__play = () => (st.phase === 'wipe' || st.phase === 'cover') ? Math.round(st.rubbed) : null;
// for tests: wipe a place the way a finger would (zig-zag strokes through the same code)
window.__lm = {
  st, Z, view,
  wipe(id, tool) {
    const z = zone(id), t = tool || st.tool, saveTool = st.tool; st.tool = t;
    for (let y = z.y - z.ry; y <= z.y + z.ry; y += 12) {
      const w = z.rx * Math.sqrt(Math.max(0, 1 - ((y - z.y) / z.ry) ** 2));
      stroke(z, { x: z.x - w, y }, { x: z.x + w, y }, t); afterStroke(z);
      if (st.locked || st.phase !== 'wipe' && st.phase !== 'cover') break;
    }
    st.tool = saveTool;
  },
  advance, finish: () => $('tFinish').onclick(), encoffin: () => $('tEncoffin').onclick(),
};
})();
