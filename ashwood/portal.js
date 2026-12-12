// Ashwood Lantern: the Playgama bridge in one place (ads, the portal copy of the save, play events). Same shape as 자정 하숙집 portal.js.
// Without a bridge (itch, web-play, a plain address) ready stays false: no ad is ever asked for.
// One ad kind only: an interstitial while the screen is already black between two forests (walking right into the next one),
// never in the first 2 minutes of play, never within 3 minutes of the last ad, never on the way back, never in an ending (PLAYBOOK 623).
// While it is open the game stands still and every sound is off (PLAYBOOK 925). No rewarded ad: the game has no spot where one is natural
// (being caught already gives a full lantern at the last ember), and no banner (Playgama has none).
'use strict'
const AD = { first: 120, gap: 180, wait: 2500 }
function makePortal(on) {
  const P = {
    ready: false, audioOn: true, portalPaused: false, adOpen: false, adPending: false,
    playSec: 0, lastAd: -1e9, adNext: null,
    now: () => performance.now() / 1000,
    get bridge() { return window.bridge },
    message(name) { try { if (P.ready) P.bridge.platform.sendMessage(name) } catch (e) { /* older bridge */ } },
    track(name, data = {}) { try { if (P.ready && P.bridge.analytics) P.bridge.analytics.send(name, { build_version: on.build, ...data }) } catch (e) { /* analytics off */ } },
    async init() {
      const b = P.bridge; if (!b || window.__noBridge || !b.initialize) return
      try {
        b.engine = 'javascript'; await b.initialize(); P.ready = true
        P.audioOn = b.platform.isAudioEnabled !== false
        const E = b.EVENT_NAME
        b.platform.on(E.AUDIO_STATE_CHANGED, (v) => { P.audioOn = v; on.audio() })
        // a pause that comes with our own ad only holds the game (the ad closing ends it); any other pause opens the settings (pause) card
        b.platform.on(E.PAUSE_STATE_CHANGED, (v) => { P.portalPaused = v; P.hold(P.adOpen || P.adPending || v); if (v && !P.adPending && !P.adOpen) on.portalPause() })
        b.advertisement.on(E.INTERSTITIAL_STATE_CHANGED, (s) => P.onAd(s))
      } catch (e) { P.ready = false; console.warn('bridge', e) }
    },
    hold(v) { on.hold(v); on.audio() },
    // the portal may pause the game when an ad opens and never send the resume: the ad closing (or failing) always ends that pause
    clearAd() { P.adOpen = false; P.adPending = false; P.portalPaused = false; P.hold(false) },
    onAd(s) {
      if (s === 'opened') { P.adOpen = true; P.hold(true) } // also an ad that opens after we stopped waiting: the world stops under it
      if (s === 'closed' || s === 'failed') { clearTimeout(P.adWait); P.clearAd(); const n = P.adNext; P.adNext = null; if (n) n() }
    },
    // Returns true when an ad was asked for. The caller has already put the next screen up.
    interstitial(where) {
      if (!P.ready || P.adPending || P.adOpen || P.playSec < AD.first || P.now() - P.lastAd < AD.gap) return false
      const a = P.bridge.advertisement; if (!a || a.isInterstitialSupported === false) return false
      P.lastAd = P.now(); P.adPending = true; P.hold(true); P.track('ad_interstitial', { where })
      P.adNext = null; P.adWait = setTimeout(() => { if (!P.adOpen && P.adPending) P.clearAd() }, AD.wait) // no ad came: go on
      try { a.showInterstitial(where) } catch (e) { clearTimeout(P.adWait); P.clearAd() }
      return true
    },
    // the save lives on this device and in the portal; the newest copy wins (golf 44b3be2, 자정 하숙집 0c168b0)
    saveSet(key, text) { try { if (P.ready && P.bridge.storage) { const r = P.bridge.storage.set(key, text); if (r && r.catch) r.catch(() => {}) } } catch (e) { /* portal storage off */ } },
    async saveGet(key) {
      if (!P.ready || !P.bridge.storage) return null
      try { const t = await Promise.race([P.bridge.storage.get(key, false), new Promise((r) => setTimeout(() => r(null), 1500))]); return typeof t === 'string' && t ? t : null } catch (e) { return null }
    },
  }
  return P
}
