// 자정 하숙집: every sound is made in code (WebAudio). No files.
// The mix stays quiet on purpose so the stinger can be much louder than everything else (a limiter keeps it from clipping).
const R = (a, b) => a + Math.random() * (b - a)
export const audio = {
  ctx: null, master: null, musicGain: null, sfxGain: null, droneGain: null, noise: null, log: [], vol: { music: 0.7, sfx: 0.9, live: true },
  heartRate: 0, heartTimer: 0, listenTimer: 0, boxTimer: 0, boxOn: false, lp: null, tri: null,
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const c = this.ctx = new Ctx()
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -8; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.2
    this.master = c.createGain(); this.master.connect(comp); comp.connect(c.destination)
    this.musicGain = c.createGain(); this.musicGain.connect(this.master)
    this.sfxGain = c.createGain(); this.sfxGain.connect(this.master)
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    this.noise = buf
    this.apply(); this.drone()
    if (this.boxOn) this.box(true)
  },
  apply() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.vol.live ? 1 : 0, t, 0.03)
    this.musicGain.gain.setTargetAtTime(this.vol.music * 0.8, t, 0.05)
    this.sfxGain.gain.setTargetAtTime(this.vol.sfx, t, 0.03)
  },
  // one voice. o: n(noise) | w(wave) f f2, len, vol, at, atk, hold(0..1 of len kept at full), ft ff ff2 q (filter), vib vibD, pan pan2, out
  v(o) {
    const c = this.ctx; if (!c) return
    const t = c.currentTime + (o.at || 0), len = o.len || 0.2, g = c.createGain(), vol = Math.max(0.0002, o.vol ?? 0.3), atk = Math.min(o.atk ?? 0.006, len * 0.9)
    let src
    if (o.n) { src = c.createBufferSource(); src.buffer = this.noise; src.loop = true }
    else {
      src = c.createOscillator(); src.type = o.w || 'sine'; src.frequency.setValueAtTime(o.f, t)
      if (o.f2) src.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + len)
      if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibD || o.f * 0.03; l.connect(lg); lg.connect(src.frequency); l.start(t); l.stop(t + len + 0.05) }
    }
    let node = src
    if (o.ft) { const f = c.createBiquadFilter(); f.type = o.ft; f.Q.value = o.q ?? 0.8; f.frequency.setValueAtTime(o.ff, t); if (o.ff2) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.ff2), t + len); node.connect(f); node = f }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk)
    if (o.hold) g.gain.setValueAtTime(vol, t + Math.max(atk, len * o.hold))
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    node.connect(g); node = g
    if ((o.pan || o.pan2 !== undefined) && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(o.pan || 0, t); if (o.pan2 !== undefined) p.pan.linearRampToValueAtTime(o.pan2, t + len); node.connect(p); node = p }
    node.connect(o.out || this.sfxGain)
    if (o.n) src.start(t, Math.random() * 1.5); else src.start(t)
    src.stop(t + len + 0.05)
  },
  // ---- the bed: low drone + tritone + thin wind. Always on once unlocked; duck() makes the silence before a scare.
  drone() {
    const c = this.ctx, out = this.droneGain = c.createGain(); out.gain.value = 0.0001; out.connect(this.musicGain)
    const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.connect(out)
    for (const f of [55, 55.6, 27.6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = c.createGain(); g.gain.value = 0.3; o.connect(g); g.connect(lp); o.start() }
    const tri = c.createOscillator(); tri.type = 'sine'; tri.frequency.value = 77.8; const tg = this.tri = c.createGain(); tg.gain.value = 0.05; tri.connect(tg); tg.connect(out); tri.start()
    const l = c.createOscillator(); l.frequency.value = 0.09; const lg = c.createGain(); lg.gain.value = 0.04; l.connect(lg); lg.connect(tg.gain); l.start()
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 320; wf.Q.value = 0.6
    const wg = c.createGain(); wg.gain.value = 0.035; w.connect(wf); wf.connect(wg); wg.connect(out); w.start()
    const l2 = c.createOscillator(); l2.frequency.value = 0.13; const l2g = c.createGain(); l2g.gain.value = 140; l2.connect(l2g); l2g.connect(wf.frequency); l2.start()
    out.gain.setTargetAtTime(0.5, c.currentTime, 1.5)
  },
  // tension 0..1: opens the filter and brings the tritone up
  mood(x) { if (!this.ctx) return; const t = this.ctx.currentTime; this.lp.frequency.setTargetAtTime(150 + x * 420, t, 0.6); this.tri.gain.setTargetAtTime(0.04 + x * 0.14, t, 0.6) }
  ,
  duck(sec, to = 0.015) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.droneGain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.12); g.setTargetAtTime(0.5, t + sec, 0.9) },
  // out-of-tune music box, a few notes now and then
  box(on) {
    this.boxOn = on; clearTimeout(this.boxTimer); if (!on || !this.ctx) return
    const S = [440, 523.3, 587.3, 622.3, 784, 830.6, 1046.5]
    const go = () => {
      if (this.ctx.state === 'running' && this.vol.music > 0.01) {
        let at = 0; const n = 2 + Math.floor(Math.random() * 4)
        for (let i = 0; i < n; i++) { const f = S[Math.floor(Math.random() * S.length)] * R(0.985, 1.01); this.v({ f, len: 2.2, vol: 0.05, at, out: this.musicGain }); this.v({ f: f * 3.01, len: 0.6, vol: 0.012, at, out: this.musicGain }); at += R(0.28, 0.6) }
      }
      this.boxTimer = setTimeout(go, R(5000, 11000))
    }
    this.boxTimer = setTimeout(go, 1200)
  },
  heart(rate) { // beats per second, 0 = off
    const was = this.heartRate; this.heartRate = rate
    if (rate > 0 && !(was > 0)) { const go = () => { if (!(this.heartRate > 0)) return; this.play('heart', Math.min(1, 0.45 + this.heartRate * 0.3)); this.heartTimer = setTimeout(go, 1000 / this.heartRate) }; clearTimeout(this.heartTimer); go() }
  },
  // what you hear with your ear on a door. null = stop. A safe door gives nothing.
  listen(sign) {
    clearTimeout(this.listenTimer); if (!sign) return
    const P = { blood: [1.3, 2.4], breath: [3.6, 4], knock: [2.6, 4.2], giggle: [2.2, 3.8], smell: [1.5, 1.9], frost: [2.2, 2.8], water: [0.9, 1.6], hair: [1.4, 2.2], shadow: [1.6, 2.2], scratch: [1.1, 2], eye: [2.8, 3.6], heat: [1.3, 1.6] }[sign] || [2, 3]
    const go = () => { this.play('c_' + sign, this.clue ?? 1); this.listenTimer = setTimeout(go, R(P[0], P[1]) * 1000) }
    this.listenTimer = setTimeout(go, R(350, 800))
  },
  // the chase layer: detuned saws chopped fast, on top of the bed. chase(false) lets it die away.
  chase(on) {
    const c = this.ctx; if (!c) return; const t = c.currentTime
    if (on && !this.chaseG) {
      const g = this.chaseG = c.createGain(); g.gain.value = 0.0001; g.connect(this.musicGain)
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.connect(g)
      const am = c.createGain(); am.gain.value = 0.5; am.connect(f)
      const l = c.createOscillator(); l.type = 'square'; l.frequency.value = 5.2; const lg = c.createGain(); lg.gain.value = 0.5; l.connect(lg); lg.connect(am.gain); l.start()
      this.chaseO = [l]; for (const hz of [110, 116.5, 55.3, 233]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.connect(am); o.start(); this.chaseO.push(o) }
      g.gain.setTargetAtTime(0.16, t, 0.25)
    } else if (!on && this.chaseG) { const g = this.chaseG, os = this.chaseO; this.chaseG = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.5); setTimeout(() => { for (const o of os) o.stop(); g.disconnect() }, 2500) }
  },
  play(name, v = 1, pan = 0) {
    this.log.push(name); if (this.log.length > 80) this.log.shift()
    if (!this.ctx || !this.vol.live) return
    const V = (o) => this.v({ pan, ...o, vol: (o.vol ?? 0.3) * v })
    switch (name) {
      // the landlady: a dragging step (M = through a wall), spoon on a brass bowl, her two lines as breath and hum, your own breath in a hiding place
      case 'gStep': V({ n: 1, ft: 'bandpass', ff: 420, q: 1.2, len: 0.34, atk: 0.08, vol: 0.22 }); V({ f: R(70, 84), f2: 44, len: 0.1, vol: 0.32, at: 0.26 }); V({ f: R(300, 380), f2: R(420, 520), w: 'sawtooth', ft: 'bandpass', ff: 900, q: 6, len: 0.16, vol: 0.035, at: 0.3 }); break
      case 'gStepM': V({ n: 1, ft: 'lowpass', ff: 220, len: 0.3, atk: 0.08, vol: 0.2 }); V({ f: 70, f2: 42, len: 0.12, vol: 0.36, at: 0.26, ft: 'lowpass', ff: 260 }); break
      case 'spoon': V({ n: 1, ft: 'bandpass', ff: R(3200, 3800), ff2: R(4200, 5000), q: 9, len: 0.42, atk: 0.05, vol: 0.11 }); V({ n: 1, ft: 'bandpass', ff: R(3600, 4200), ff2: R(3000, 3400), q: 9, len: 0.36, atk: 0.05, vol: 0.09, at: 0.5 }); V({ f: R(2300, 2500), len: 0.5, vol: 0.016, at: 0.8 }); break
      case 'spoonM': V({ n: 1, ft: 'bandpass', ff: 1500, q: 4, len: 0.4, atk: 0.05, vol: 0.05 }); V({ n: 1, ft: 'bandpass', ff: 1400, q: 4, len: 0.36, atk: 0.05, vol: 0.04, at: 0.5 }); break
      case 'gWho': for (const [i, ff] of [900, 1300, 800, 700, 1100].entries()) V({ n: 1, ft: 'bandpass', ff, q: 3, len: 0.2, atk: 0.06, vol: 0.17, at: 0.3 + i * 0.24 }); V({ f: 95, f2: 80, w: 'sawtooth', ft: 'lowpass', ff: 400, len: 1.4, atk: 0.3, vol: 0.05, vib: 9, at: 0.3 }); break
      case 'gEat': V({ f: 196, f2: 185, w: 'sawtooth', ft: 'lowpass', ff: 700, len: 0.7, atk: 0.1, hold: 0.6, vol: 0.12, vib: 6 }); V({ f: 147, f2: 139, w: 'sawtooth', ft: 'lowpass', ff: 600, len: 1.2, atk: 0.1, hold: 0.6, vol: 0.13, vib: 5, at: 0.75 }); V({ n: 1, ft: 'bandpass', ff: 1000, q: 2, len: 1.6, atk: 0.4, vol: 0.06 }); break
      case 'breath': V({ n: 1, ft: 'bandpass', ff: 700, ff2: 1100, q: 1.5, len: 0.7, atk: 0.3, vol: 0.07 }); V({ n: 1, ft: 'bandpass', ff: 900, ff2: 500, q: 1.5, len: 0.8, atk: 0.25, vol: 0.06, at: 0.85 }); break
      case 'hush': V({ n: 1, ft: 'bandpass', ff: 900, ff2: 2200, q: 2, len: 0.22, atk: 0.12, vol: 0.08 }); break
      case 'meow': V({ w: 'sawtooth', f: R(430, 480), f2: R(640, 700), ft: 'bandpass', ff: 1300, ff2: 900, q: 3, len: 0.62, atk: 0.06, hold: 0.45, vol: 0.1, vib: 5, vibD: 12 }); V({ w: 'triangle', f: R(860, 960), f2: 600, len: 0.5, atk: 0.08, vol: 0.03, at: 0.1 }); break
      case 'hiss': V({ n: 1, ft: 'highpass', ff: 2600, len: 0.85, atk: 0.04, hold: 0.55, vol: 0.15 }); V({ n: 1, ft: 'bandpass', ff: 5200, q: 2, len: 0.8, atk: 0.04, vol: 0.08 }); V({ w: 'sawtooth', f: 180, f2: 150, ft: 'bandpass', ff: 700, q: 5, len: 0.5, atk: 0.1, vol: 0.03, vib: 18, vibD: 20, at: 0.25 }); break
      case 'click': V({ f: 520, f2: 380, len: 0.06, vol: 0.12 }); break
      case 'page': V({ n: 1, ft: 'bandpass', ff: 2200, ff2: 700, len: 0.16, vol: 0.12 }); break
      case 'step': V({ f: R(80, 100), f2: 48, len: 0.09, vol: 0.2 }); V({ n: 1, ft: 'lowpass', ff: 500, len: 0.05, vol: 0.08 }); break
      case 'heart': V({ f: 64, f2: 38, len: 0.13, vol: 0.5 }); V({ f: 58, f2: 36, len: 0.12, vol: 0.32, at: 0.21 }); break
      case 'gasp': V({ n: 1, ft: 'bandpass', ff: 1400, ff2: 2600, q: 2, len: 0.16, vol: 0.09 }); V({ f: 720, f2: 980, len: 0.09, vol: 0.05 }); break
      case 'scream': V({ w: 'triangle', f: 950, f2: 1750, len: 0.24, vol: 0.3, vib: 28, vibD: 70, hold: 0.8 }); V({ f: 1900, f2: 2600, len: 0.2, vol: 0.08, hold: 0.8 }); break
      case 'creak': V({ w: 'sawtooth', f: 92, f2: 71, vib: 6.5, vibD: 22, ft: 'bandpass', ff: 950, ff2: 700, q: 5, len: 1.1, atk: 0.12, hold: 0.6, vol: 0.5 }); V({ w: 'sawtooth', f: 187, f2: 150, vib: 9, vibD: 30, ft: 'bandpass', ff: 1700, q: 6, len: 0.8, atk: 0.2, vol: 0.2, at: 0.1 }); break
      case 'creakSlow': V({ w: 'sawtooth', f: 84, f2: 60, vib: 5, vibD: 20, ft: 'bandpass', ff: 900, ff2: 600, q: 6, len: 2.4, atk: 0.4, hold: 0.7, vol: 0.5 }); V({ w: 'sawtooth', f: 171, f2: 122, vib: 7.3, vibD: 34, ft: 'bandpass', ff: 1500, q: 7, len: 2, atk: 0.6, vol: 0.2, at: 0.2 }); break
      case 'slam': V({ f: 125, f2: 36, len: 0.32, vol: 1 }); V({ n: 1, ft: 'lowpass', ff: 1500, ff2: 200, len: 0.22, vol: 0.7 }); break
      case 'bang': V({ f: 160, f2: 42, len: 0.28, vol: 1.2 }); V({ n: 1, ft: 'lowpass', ff: 2400, ff2: 300, len: 0.14, vol: 0.9 }); for (let i = 0; i < 5; i++) V({ w: 'square', f: R(900, 1500), len: 0.03, vol: 0.12, at: 0.05 + i * 0.05 }); break
      case 'rattle': for (let i = 0; i < 9; i++) { V({ w: 'square', f: R(800, 1400), len: 0.028, vol: 0.1, at: i * 0.075 + R(0, 0.02) }); V({ n: 1, ft: 'bandpass', ff: 2600, q: 3, len: 0.03, vol: 0.12, at: i * 0.075 }) } break
      case 'thump': V({ f: 58, f2: 28, len: 0.55, vol: 0.8 }); V({ n: 1, ft: 'lowpass', ff: 300, len: 0.2, vol: 0.3 }); break
      case 'stepsAbove': for (let i = 0; i < 7; i++) this.v({ f: R(78, 92), f2: 46, len: 0.09, vol: 0.34 * v, at: i * R(0.2, 0.26), ft: 'lowpass', ff: 300, pan: -0.9 + i * 0.3 }); break
      case 'whisper': for (let i = 0; i < 5; i++) V({ n: 1, ft: 'bandpass', ff: R(1600, 3000), q: 5, len: R(0.12, 0.24), atk: 0.05, vol: 0.13, at: i * 0.19 }); break
      case 'flick': for (let i = 0; i < 3; i++) V({ w: 'square', f: 2800, len: 0.012, vol: 0.05, at: i * R(0.04, 0.12) }); V({ w: 'sawtooth', f: 100, len: 0.22, vol: 0.03, ft: 'highpass', ff: 600 }); break
      case 'swell': V({ n: 1, ft: 'highpass', ff: 1800, ff2: 5200, len: 2.6, atk: 2.5, vol: 0.14 }); V({ f: 220, f2: 233, len: 2.6, atk: 2.4, vol: 0.12 }); V({ f: 311, f2: 330, len: 2.6, atk: 2.4, vol: 0.08 }); break
      case 'sting2': V({ n: 1, ft: 'highpass', ff: 2200, len: 0.28, vol: 0.5 }); V({ w: 'sawtooth', f: 740, f2: 770, len: 0.4, vol: 0.14 }); V({ w: 'sawtooth', f: 784, f2: 800, len: 0.4, vol: 0.14 }); V({ f: 130, f2: 50, len: 0.4, vol: 0.6 }); break
      case 'stinger':
        V({ n: 1, ft: 'highpass', ff: 1500, len: 0.6, vol: 0.9, hold: 0.3 }); V({ f: 120, f2: 28, len: 0.9, vol: 1.3 })
        for (const f of [622, 659, 932, 988, 1397, 1480]) V({ w: 'sawtooth', f, f2: f * 1.07, len: 1.0, vol: 0.2, hold: 0.5, vib: 9, vibD: f * 0.012 })
        V({ w: 'square', f: 156, f2: 146, len: 0.9, vol: 0.3, hold: 0.5 }); break
      // ---- clue sounds from behind a door
      case 'c_blood': case 'drip': V({ f: R(1200, 1500), f2: 520, len: 0.07, vol: 0.14 }); V({ f: 300, f2: 180, len: 0.05, vol: 0.06, at: 0.02 }); break
      case 'c_breath': V({ n: 1, ft: 'bandpass', ff: 520, ff2: 380, q: 1.4, len: 1.5, atk: 0.8, vol: 0.3 }); V({ n: 1, ft: 'bandpass', ff: 330, ff2: 240, q: 1.2, len: 1.9, atk: 0.5, vol: 0.28, at: 1.6 }); V({ w: 'sawtooth', f: 47, vib: 23, vibD: 6, ft: 'lowpass', ff: 220, len: 1.7, atk: 0.5, vol: 0.2, at: 1.6 }); break
      case 'c_knock': for (let i = 0; i < 3; i++) { V({ f: 170, f2: 80, len: 0.1, vol: 0.5, at: i * 0.5, ft: 'lowpass', ff: 500 }); V({ n: 1, ft: 'lowpass', ff: 700, len: 0.04, vol: 0.2, at: i * 0.5 }) } break
      case 'c_giggle': for (let i = 0; i < 6; i++) { const f = R(950, 1450); V({ w: 'triangle', f, f2: f * 1.25, len: 0.09, vol: 0.09, at: i * 0.115, vib: 18 }) } break
      case 'c_smell': V({ w: 'sawtooth', f: 188, vib: 33, vibD: 34, ft: 'bandpass', ff: 1300, q: 2, len: 1.3, atk: 0.3, hold: 0.7, vol: 0.09 }); V({ w: 'sawtooth', f: 231, vib: 27, vibD: 40, ft: 'bandpass', ff: 1700, q: 2, len: 0.9, atk: 0.3, vol: 0.06, at: 0.3 }); break
      case 'c_frost': V({ n: 1, ft: 'highpass', ff: 2600, len: 2.1, atk: 1, vol: 0.07 }); V({ f: 2090, f2: 1900, len: 2, atk: 0.9, vol: 0.012 }); V({ f: 3100, len: 0.2, vol: 0.02, at: 1.2 }); break
      case 'c_water': V({ f: R(900, 1300), f2: 500, len: 0.06, vol: 0.14 }); V({ f: 320, f2: 560, len: 0.1, vol: 0.08, at: 0.25 }); V({ f: 280, f2: 470, len: 0.1, vol: 0.07, at: 0.4 }); break
      case 'c_hair': V({ n: 1, ft: 'bandpass', ff: 700, ff2: 2000, q: 2, len: 0.8, atk: 0.3, vol: 0.14 }); V({ n: 1, ft: 'bandpass', ff: 1800, ff2: 600, q: 2, len: 0.7, atk: 0.3, vol: 0.12, at: 0.5 }); break
      case 'c_shadow': V({ f: 74, f2: 44, len: 0.13, vol: 0.5, ft: 'lowpass', ff: 300 }); V({ f: 70, f2: 42, len: 0.13, vol: 0.45, at: 0.72, ft: 'lowpass', ff: 300 }); break
      case 'c_scratch': for (let i = 0; i < 4; i++) V({ n: 1, ft: 'bandpass', ff: R(2600, 3800), q: 4, len: R(0.1, 0.18), atk: 0.03, vol: 0.16, at: i * 0.2 + R(0, 0.05) }); break
      case 'c_eye': V({ n: 1, ft: 'bandpass', ff: 420, q: 2, len: 1.2, atk: 0.6, vol: 0.1 }); V({ f: 1900, f2: 1880, len: 1.2, atk: 0.6, vol: 0.008 }); break
      case 'c_heat': for (let i = 0; i < 12; i++) V({ n: 1, ft: 'highpass', ff: 3200, len: 0.014, vol: R(0.1, 0.3), at: R(0, 1.2) }); V({ n: 1, ft: 'lowpass', ff: 320, len: 1.4, atk: 0.5, vol: 0.2 }); break
      // ---- deaths
      case 'slice': V({ n: 1, ft: 'highpass', ff: 3000, ff2: 6500, len: 0.13, vol: 0.5 }); V({ f: 1900, f2: 420, len: 0.1, vol: 0.2 }); break
      case 'squish': V({ n: 1, ft: 'lowpass', ff: 950, ff2: 200, len: 0.26, vol: 0.9 }); V({ f: 140, f2: 48, len: 0.2, vol: 0.6 }); V({ n: 1, ft: 'bandpass', ff: 420, q: 6, len: 0.16, vol: 0.5, at: 0.07 }); break
      case 'splat': V({ n: 1, ft: 'lowpass', ff: 1900, ff2: 280, len: 0.32, vol: 0.9 }); V({ f: 110, f2: 45, len: 0.2, vol: 0.5 }); for (let i = 0; i < 4; i++) V({ f: R(900, 1400), f2: 500, len: 0.06, vol: 0.1, at: 0.4 + i * R(0.15, 0.3) }); break
      case 'crunch': for (let i = 0; i < 6; i++) V({ n: 1, ft: 'bandpass', ff: R(1000, 1900), q: 1.2, len: 0.045, vol: 0.7, at: i * 0.05 }); V({ f: 200, f2: 60, len: 0.2, vol: 0.5 }); break
      case 'chomp': V({ w: 'square', f: 115, f2: 48, len: 0.14, vol: 0.45 }); for (let i = 0; i < 4; i++) V({ n: 1, ft: 'bandpass', ff: R(900, 1600), q: 1.2, len: 0.05, vol: 0.7, at: 0.03 + i * 0.05 }); break
      case 'boom': V({ f: 95, f2: 24, len: 1.0, vol: 1.3 }); V({ n: 1, ft: 'lowpass', ff: 3200, ff2: 90, len: 0.8, vol: 1 }); break
      case 'ice': for (const f of [2400, 3150, 3900, 4700]) V({ f, len: 0.22, vol: 0.1, at: R(0, 0.12) }); for (let i = 0; i < 6; i++) V({ n: 1, ft: 'highpass', ff: 3500, len: 0.04, vol: 0.4, at: i * 0.05 }); break
      case 'flush': V({ n: 1, ft: 'bandpass', ff: 300, ff2: 1700, q: 1, len: 1.7, atk: 0.2, hold: 0.5, vol: 0.5 }); for (let i = 0; i < 5; i++) V({ f: R(110, 190), f2: 320, len: 0.12, vol: 0.3, at: 0.3 + i * 0.22 }); break
      case 'spin': V({ w: 'sawtooth', f: 55, f2: 250, ft: 'lowpass', ff: 700, len: 1.6, atk: 0.3, hold: 0.7, vol: 0.3 }); for (let i = 0; i < 9; i++) V({ f: 120, f2: 60, len: 0.08, vol: 0.5, at: i * (0.24 - i * 0.015) }); break
      case 'sizzle': V({ n: 1, ft: 'highpass', ff: 4200, len: 1.3, atk: 0.04, hold: 0.4, vol: 0.3 }); break
      case 'whoosh': V({ n: 1, ft: 'bandpass', ff: 300, ff2: 2600, q: 1.2, len: 0.35, atk: 0.2, vol: 0.5 }); break
      case 'drag': V({ n: 1, ft: 'bandpass', ff: 520, q: 1, len: 1.3, atk: 0.2, hold: 0.6, vol: 0.3 }); for (let i = 0; i < 4; i++) V({ f: 90, f2: 50, len: 0.1, vol: 0.4, at: 0.2 + i * 0.28 }); break
      case 'twang': V({ w: 'sawtooth', f: 420, f2: 140, len: 0.25, vol: 0.3 }); V({ f: 950, f2: 300, len: 0.3, vol: 0.2 }); break
      case 'tumble': for (let i = 0; i < 6; i++) { V({ f: R(90, 150), f2: 45, len: 0.12, vol: 0.7, at: i * 0.17 }); V({ n: 1, ft: 'bandpass', ff: R(900, 1700), len: 0.04, vol: 0.5, at: i * 0.17 + 0.02 }) } break
      case 'glass': for (let i = 0; i < 8; i++) V({ f: R(2200, 5200), len: R(0.08, 0.3), vol: 0.1, at: R(0, 0.2) }); V({ n: 1, ft: 'highpass', ff: 4000, len: 0.25, vol: 0.5 }); break
      case 'skitter': for (let i = 0; i < 12; i++) V({ w: 'square', f: R(1500, 2400), len: 0.015, vol: 0.1, at: i * 0.045 }); break
      case 'squeak': V({ f: 1500, f2: 2100, len: 0.08, vol: 0.12 }); V({ f: 2000, f2: 1400, len: 0.1, vol: 0.1, at: 0.09 }); break
      case 'roll': for (let i = 0; i < 5; i++) V({ f: 190, f2: 140, len: 0.05, vol: 0.14 / (1 + i * 0.4), at: i * 0.2 }); break
      // ---- cards and ending
      case 'card': V({ f: 98, len: 2.2, vol: 0.5 }); V({ f: 147.5, len: 1.8, vol: 0.2 }); V({ w: 'triangle', f: 196, f2: 185, len: 1.6, vol: 0.14 }); break
      case 'newcard': V({ f: 1568, len: 0.5, vol: 0.1, at: 0.15 }); V({ f: 2093, len: 0.7, vol: 0.09, at: 0.3 }); V({ f: 3136, len: 0.9, vol: 0.05, at: 0.42 }); break
      case 'dawn': for (const [i, f] of [262, 330, 392, 523, 659].entries()) this.v({ f, len: 5, atk: 1.6, hold: 0.5, vol: 0.09, at: i * 0.25, out: this.musicGain }); for (let i = 0; i < 9; i++) V({ f: R(2600, 3200), f2: R(3400, 4200), len: 0.09, vol: 0.05, at: 1.5 + i * R(0.25, 0.5), pan: R(-0.8, 0.8) }); break
    }
  },
}
