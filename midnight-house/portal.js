// 자정 하숙집: the Playgama bridge in one place. Ads, the portal copy of the save, play events.
// Without a bridge (itch, web-play, a plain address) ready stays false: no ad button is ever shown, no ad is ever asked for (12-10 itch "ad slop").
// Interstitials only where the game already stops (the death card's 'continue', the first step into a new floor), never in the first 2 minutes
// of play, never within 3 minutes of the last ad (PLAYBOOK 623). The next screen is up first, the ad goes over it, and while it is open
// the game clock, the landlady and every sound stand still (PLAYBOOK 925). Rewards come only on 'rewarded' (PLAYBOOK 609 · 623).
export const AD = { first: 120, gap: 180, wait: 2500, rewWait: 4000, failRest: 120 }
export function makePortal(on) {
  const P = {
    ready: false, audioOn: true, portalPaused: false, adOpen: false, adPending: false, kind: null,
    playSec: 0, lastAd: -1e9, failAt: -1e9, rewarded: false, rewardDone: null, lateDone: null, adNext: null, banner: false,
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
        // a pause that comes with our own ad only holds the game (the ad closing ends it); any other pause opens the pause menu
        b.platform.on(E.PAUSE_STATE_CHANGED, (v) => { P.portalPaused = v; on.audio(); if (v && !P.adPending && !P.adOpen) on.portalPause() })
        b.advertisement.on(E.INTERSTITIAL_STATE_CHANGED, (s) => P.onAd(s))
        b.advertisement.on(E.REWARDED_STATE_CHANGED, (s) => P.onReward(s))
        try { b.platform.sendMessage('game_ready') } catch (e) { /* older bridge */ }
      } catch (e) { P.ready = false; console.warn('bridge', e) }
    },
    // a rewarded button is shown only when an ad can really come: a bridge, rewarded ads on this portal, no ad open, none failed in the last 2 minutes
    canReward() { const a = P.ready && P.bridge && P.bridge.advertisement; return !!a && a.isRewardedSupported !== false && !P.adPending && !P.adOpen && P.now() - P.failAt > AD.failRest },
    hold(v) { on.hold(v); on.audio() },
    // the portal may pause the game when an ad opens and never send the resume: the ad closing (or failing) always ends that pause
    clearAd() { P.adOpen = false; P.adPending = false; P.kind = null; P.portalPaused = false; P.hold(false) },
    onAd(s) {
      if (s === 'opened') { P.adOpen = true; P.hold(true) } // also an ad that opens after we stopped waiting: the world stops under it
      if (s === 'closed' || s === 'failed') { if (s === 'failed') P.failAt = P.now(); clearTimeout(P.adWait); P.clearAd(); const n = P.adNext; P.adNext = null; if (n) n() }
    },
    onReward(s) {
      if (s === 'opened') { P.adOpen = true; P.hold(true) }
      if (s === 'rewarded') P.rewarded = true
      if (s === 'closed' || s === 'failed') {
        if (s === 'failed') P.failAt = P.now()
        clearTimeout(P.rewWait); P.clearAd(); const done = P.rewardDone || (P.rewarded ? P.lateDone : null); P.rewardDone = P.lateDone = null
        const end = () => { const ok = P.rewarded; P.rewarded = false; if (done) done(ok) }
        if (s === 'closed' && !P.rewarded && done) setTimeout(end, 500); else end() // some portals send 'rewarded' just after 'closed'
      }
    },
    // where: 'retry' | 'floor'. Returns true when an ad was asked for. The caller has already put the next screen up.
    interstitial(where) {
      if (!P.ready || P.adPending || P.adOpen || P.playSec < AD.first || P.now() - P.lastAd < AD.gap) return false
      const a = P.bridge.advertisement; if (!a || a.isInterstitialSupported === false) return false
      P.lastAd = P.now(); P.adPending = true; P.kind = 'interstitial'; P.hold(true); P.track('ad_interstitial', { where })
      P.adNext = null; P.adWait = setTimeout(() => { if (!P.adOpen && P.adPending) P.clearAd() }, AD.wait) // no ad came: go on
      try { a.showInterstitial(where) } catch (e) { clearTimeout(P.adWait); P.clearAd() }
      return true
    },
    // done(ok): ok only when the portal said 'rewarded'. A second press while one is on its way does nothing.
    rewardedAd(where, done) {
      if (!P.canReward() || P.rewardDone) { if (!P.rewardDone) done(false); return }
      P.rewardDone = done; P.rewarded = false; P.lastAd = P.now(); P.adPending = true; P.kind = 'rewarded'; P.hold(true); P.track('ad_rewarded', { where })
      P.rewWait = setTimeout(() => { if (!P.adOpen && P.rewardDone) { const d = P.rewardDone; P.rewardDone = null; P.lateDone = d; P.failAt = P.now(); P.clearAd(); d(false) } }, AD.rewWait) // no ad came (if it still comes and pays, lateDone gives the reward then)
      try { P.bridge.advertisement.showRewarded(where) } catch (e) { clearTimeout(P.rewWait); P.rewardDone = null; P.failAt = P.now(); P.clearAd(); done(false) }
    },
    // the banner lives under the title screen only (PLAYBOOK 14: never on a screen you play on); Playgama itself has none (isBannerSupported false)
    showBanner(v) {
      const a = P.ready && P.bridge.advertisement; if (!a || !a.isBannerSupported || P.banner === v) return
      P.banner = v; document.body.classList.toggle('banner', v); try { if (v) a.showBanner('bottom', 'title'); else a.hideBanner() } catch (e) { /* no banner here */ }
    },
    // the save lives on this device and in the portal; the newest copy wins (golf 44b3be2, Melt Bot 11-14)
    saveSet(key, text) { try { if (P.ready && P.bridge.storage) { const r = P.bridge.storage.set(key, text); if (r && r.catch) r.catch(() => {}) } } catch (e) { /* portal storage off */ } },
    async saveGet(key) {
      if (!P.ready || !P.bridge.storage) return null
      try { const t = await Promise.race([P.bridge.storage.get(key, false), new Promise((r) => setTimeout(() => r(null), 1500))]); return typeof t === 'string' && t ? t : null } catch (e) { return null }
    },
  }
  return P
}
