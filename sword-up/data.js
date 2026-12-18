// Every number of the game. BALANCE.md explains them and tools/balance.py measures them (same formulas, keep both in step).
export const MAX = 99

// success chance (whole %) of the try from +L to +L+1: the table to +20, then 1% less a level down to 3% (+41..+69), 2% (+70..+89), 1% (+90..+98)
const RATE = [100, 98, 95, 92, 90, 87, 84, 80, 77, 74, 50, 47, 44, 41, 38, 35, 32, 30, 28, 26, 24]
export const rate = (L) => (L < RATE.length ? RATE[L] : L < 70 ? Math.max(3, 24 - (L - 20)) : L < 90 ? 2 : 1)

// round to a number a person reads at once: two leading digits from 100 up
export function nice(v) {
  if (v < 100) return Math.round(v)
  const p = Math.pow(10, Math.floor(Math.log10(v)) - 1)
  return Math.round(v / p) * p
}
// to +50 a fixed growth per level (b x g^L); above +50 the growth fades: x (1 + (g - 1) x (50 / L)^1.5) a level
function grow(b, g, from) {
  const out = []
  for (let L = 0; L <= MAX; L++) out.push(L <= 50 ? b * Math.pow(g, L - from) : out[L - 1] * (1 + (g - 1) * Math.pow(50 / (L - 1), 1.5)))
  return out.map(nice)
}
const COST = grow(6, 1.3, 1), SELL = grow(10, 1.48, 0), HIT = grow(8, 1.22, 0)
// gold for the try from +L (0 -> 1 is free)
export const cost = (L) => (L === 0 ? 0 : COST[L])
// gold when a +L sword is sold
export const sellPrice = (L) => (L === 0 ? 0 : SELL[L])

// gold below BASE refills to BASE every REFILL_MS (never above)
export const BASE = 100
export const REFILL_MS = 4 * 60 * 1000
// rewarded ad 'gold now': at least BASE, or four tries at the current level
// ad gold (user 11-11 "광고에 골드 100 뭔데"): worth watching = 20 attempts at your best level, at least 1,000
export const adGold = (L) => Math.max(1000, nice(cost(L) * 20))
export const guardGold = (best) => nice(adGold(best) / 3) // gold for one guard that does not fit (an ad pays 3 guards or adGold)

// fail guard
export const GUARD_MAX = 99 // held guards (user 11-16: the chip shows two digits). What does not fit is paid in gold, never dropped
export const BOX_GUARD = 6 // the box adds 6 guards
export const AD_GUARD = 3
// sword shop (user 11-11): price = 2 x the sell price, so buy-then-sell always loses half; only up to best - SHOP_GAP
export const SHOP_GAP = 5
// auto upgrade goes only up to +10 (user 11-11); above it the player presses
export const AUTO_MAX = 10
export const shopPrice = (L) => sellPrice(L) * 2
// newcomer play time (user 11-11); since 11-21 it no longer hides rewarded-ad buttons or the rescue window (user "그냥 켜라 알아서 누르게")
export const NEWCOMER_S = 10 * 60
export const AD_GUARD_PER_DAY = 10 // shield ads per day (user 11-11): about 50 shields a day with the free ones, +30 to +40 for heavy ad watchers
// 6-hour supply box: guards +6 + gold (about one climb 1 -> 10)
export const BOX_MS = 6 * 60 * 60 * 1000
export const BOX_GOLD = 250 // floor; the box pays boxGold(best)
export const boxGold = (best) => Math.max(1500, nice(cost(best) * 30)) // user 11-11 "겁나 짜네": 30 attempts at your best

// scarecrow: 30 s, damage per hit by level (+0 = fists)
export const DUMMY_SECONDS = 30
export const dummyHit = (L) => (L === 0 ? 5 : HIT[L])
export const CRIT_MUL = 3
export const SWAY_S = 0.62 // after a hit the dummy swings away and back this long; taps then do nothing
export const CRIT_WINDOW_S = 0.2 // the last part of the swing back: a tap here is a critical

export const AVG_UNITS = 45 // an average run = 25 hits of which 10 criticals = 25 + 10 x 2 = 45 hit units
export const GUARD_DROP = 0.012 // chance per critical for a guard, at most one a run

// sword looks: tier = floor(L / 10), ten tiers. Six drawn by hand (+0..+59), four made here (+60, +70, +80, +90..+99).
// A made tier has a family (hue, blade shape) and a grade (1..4) that adds back teeth, guard gems, flames and rune stars.
const HAND = [
  { blade: '#d9dee6', edge: '#ffffff', dark: '#8b94a3', guard: '#6b4a2e', grip: '#5a3a22', gem: '#9aa3b4', glow: null, row: '#8b94a3' },
  { blade: '#7fd6ff', edge: '#e6f8ff', dark: '#2a86c7', guard: '#2b4f86', grip: '#1d2f55', gem: '#4fe6ff', glow: '#4fc3ff', row: '#3aa8ff' },
  { blade: '#ffe27a', edge: '#fff8d6', dark: '#c98b12', guard: '#b36b00', grip: '#6b2f10', gem: '#ff4f6d', glow: '#ffd23f', row: '#f5b400' },
  { blade: '#ff7a4a', edge: '#ffe0a0', dark: '#b3200f', guard: '#3a1410', grip: '#22100c', gem: '#ffd23f', glow: '#ff5a2a', row: '#ff4f3a' },
  { blade: '#5a2a8a', edge: '#e0a8ff', dark: '#24103d', guard: '#1a0d2e', grip: '#120820', gem: '#ff5aff', glow: '#b06bff', row: '#a35cff' },
  { blade: '#ffffff', edge: '#fffbe6', dark: '#9fd8ff', guard: '#ffd23f', grip: '#ffffff', gem: '#4fe6ff', glow: '#ffffff', row: '#ff8ad8' },
]
// made tiers in order: hue, blade lightness, gem hue, blade shape; the last (+90) is the rainbow crystal
const FAMILY = [
  { h: 328, l: 74, gem: 120, shape: 'plain' }, // Sakura Blade +60
  { h: 135, l: 52, gem: 45, shape: 'leaf' }, // Jade Sword +70
  { h: 354, l: 45, gem: 45, shape: 'wavy' }, // Blood Moon Blade +80
  { h: 0, l: 92, gem: 190, shape: 'crystal', mythic: true }, // Mythic Blade +90
]
function hex(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100
  const f = (n) => { const k = (n + h / 30) % 12, c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0') }
  return `#${f(0)}${f(8)}${f(4)}`
}
function madeTier(k) {
  const gen = k - HAND.length + 1, F = FAMILY[k - HAND.length], h = F.h, l = F.l
  return {
    blade: hex(h, 85, l), edge: hex(h, 100, Math.min(96, l + 28)), dark: hex(h, 70, Math.max(10, l - 32)),
    guard: hex(F.gem + 180, 30 + gen * 6, 22 + gen * 4), grip: hex(h, 40, 16), gem: hex(F.gem, 100, 62),
    glow: hex(h, 100, Math.max(60, Math.min(75, l))), row: F.mythic ? '#7dffe0' : hex(h, 90, Math.max(58, Math.min(72, l))),
    gen, shape: F.shape, guardShape: [3, 1, 4, 5][k - HAND.length], mythic: !!F.mythic,
  }
}
export const TIERS = HAND.concat(FAMILY.map((_, i) => madeTier(i + HAND.length)))
export const tierOf = (L) => Math.min(TIERS.length - 1, Math.floor(L / 10))

// the scarecrow is always fought with a copy of the best sword (save.best, +1 for a new player)
export const dummyLevel = (best) => Math.max(1, Math.min(MAX, best))
// every scarecrow in a run has the same HP: about 6 normal hits or 3 criticals at that level; breaking it pays a bundle and a new one stands up
export const DUMMY_HP_HITS = 6.2
export const dummyHp = (B) => dummyHit(B) * DUMMY_HP_HITS
export const AVG_BREAKS = AVG_UNITS / DUMMY_HP_HITS // an average run breaks about 7
// gold for an average run at that level: two tries' worth, never more than half of selling that sword; one break pays its share
export const runGold = (B) => Math.min(cost(B) * 2, sellPrice(B) * 0.5)
// boss tower (11-18 user "보스탑은 해보자"): 30 floors in three maps of ten. A boss is one HP bar for the 30 s, worth 40 hit units
// of the floor's sword (an average run is 45): that sword wins with fair play, one level under needs good criticals.
// The floor's sword climbs 2.6 levels a floor (+1, +4, +6 ... +24 at 10, +50 at 20, +76 at 30), so the next floor is a few levels away.
// First clear pays three average dummy runs of that sword. No guards from the tower: it does not make +40~99 easier.
// online bonus (11-18 user "5분 있으면 +10강 공짜로", "두개중에 하나 선택"): play time seen today, three steps a day.
// A sword step offers the free sword next to the one in hand: keep one, the other is sold for its price.
export const ONLINE = [{ s: 300, L: 10 }, { s: 600, gold: true }, { s: 1200, L: 15 }]
// spare swords (11-18 user "예비칼 쌓이면 안돼?", "그정도 줘도 99 못해"): free swords pile up in the bag, at most 8; a ninth sells the lowest
export const SPARE_MAX = 8
// trap road (11-18 user "그날의 보스랑 함정은 다른 던전", "함정은 타임킬링용", "걸어가다 떨어지고"): ten short roads in tiles.
// '#' floor, '.' hole, '^' spikes, 'f' looks like a hole but is floor, 'G' the flag. Baekho walks TRAP_SPEED tiles/s, a tap jumps
// (1.7 tiles high, 2.4 tiles far). Traps fire when he passes `at`: drop (floor a..b-1 falls, after `wait` s), rise (spikes pop up at x),
// ceil (a block falls on x and stays as a wall to jump), flee (the flag runs to `to`), roof (hidden spikes over a..b-1 show when he jumps
// there), chase (the floor falls from the start at v tiles/s). A fall only restarts the road. First clear of a road pays trapGold.
export const TRAP_SPEED = 3.2
export const TRAP_G = 24
export const TRAP_JUMP = 9
// roads past the ten: built from trap pieces, seeded by the road number (same number = same road); the game proves each
// one clearable (jump search) before it is played, else tries the next salt. More pieces as the number grows (3 → 9).
const rng32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export function trapRoad(n, salt = 0) {
  const r = rng32(n * 7919 + salt * 104729 + 17), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), rf = (a, b) => a + r() * (b - a)
  const lvl = Math.min(20, n - 10), count = 3 + Math.floor(lvl / 3), tr = []
  const kinds = ['hole', 'hole2', 'spike', 'drop', 'dropw', 'rise', 'ceil', 'fake']
  let m = '####'
  for (let i = 0; i < count; i++) {
    m += '#'.repeat(ri(2, lvl > 10 ? 3 : 4))
    const x = m.length, k = kinds[Math.floor(r() * kinds.length)]
    if (k === 'hole') m += '.##'
    else if (k === 'hole2') m += '..##'
    else if (k === 'spike') m += '^##'
    else if (k === 'drop') { m += '####'; tr.push({ k: 'drop', a: x + 2, b: x + 3 + (r() < 0.4 ? 1 : 0), at: x + 2 - rf(0.4, 1.1) }) }
    else if (k === 'dropw') { m += '####'; tr.push({ k: 'drop', a: x + 1, b: x + 3, at: x + 1, wait: 0.15 }) }
    else if (k === 'rise') { m += '####'; tr.push({ k: 'rise', x: x + 2, at: x + 2 - rf(0.6, 1.6) }) }
    else if (k === 'ceil') { m += '#####'; tr.push({ k: 'ceil', x: x + 3, at: x + 1 - rf(0, 0.4) }) }
    else { m += 'ff##'; if (r() < 0.6) tr.push({ k: 'roof', a: x, b: x + 2 }) }
  }
  m += '###'; const g = m.length; m += 'G'
  if (r() < 0.5) { const to = g + ri(3, 5); m += '#'.repeat(to - g + 2); tr.push({ k: 'flee', to, at: g - rf(0.5, 1.5) }); if (r() < 0.5) tr.push({ k: 'rise', x: to - 1, at: to - 1.6 }) } else m += '##'
  if (lvl >= 4 && r() < 0.3) tr.push({ k: 'chase', at: 2, v: 2.6 + Math.min(0.4, lvl * 0.02) })
  return { map: m, tr }
}
export const trapPays = (n) => n <= TRAPS.length || n % 5 === 0
export const trapGold = (best) => Math.max(30, nice(boxGold(best) / 30))
export const TRAPS = [
  { map: '##########..##########G##', tr: [{ k: 'drop', a: 15, b: 16, at: 14.3 }] },
  { map: '######################G##', tr: [{ k: 'drop', a: 9, b: 11, at: 8.6 }, { k: 'rise', x: 15, at: 14.4 }] },
  { map: '########^#######^######G##', tr: [{ k: 'ceil', x: 12, at: 10 }] },
  { map: '################G#########', tr: [{ k: 'flee', to: 24, at: 14.5 }, { k: 'drop', a: 18, b: 19, at: 17.4 }] },
  { map: '########..##.#########G##', tr: [{ k: 'drop', a: 10, b: 12, at: 10.1, wait: 0.15 }] },
  { map: '#######ff#####..#####G##', tr: [{ k: 'roof', a: 7, b: 9 }] },
  { map: '#########..##########G##', tr: [{ k: 'rise', x: 13, at: 10.6 }] },
  { map: '######################G#####', tr: [{ k: 'ceil', x: 8, at: 6 }, { k: 'ceil', x: 14, at: 12 }, { k: 'flee', to: 26, at: 21 }, { k: 'rise', x: 24, at: 23 }] },
  { map: '###########..########^######G##', tr: [{ k: 'chase', at: 2, v: 2.9 }, { k: 'rise', x: 16, at: 15 }] },
  { map: '####..######^###ff#####..####G####', tr: [{ k: 'drop', a: 8, b: 9, at: 7.4 }, { k: 'roof', a: 16, b: 18 }, { k: 'ceil', x: 20, at: 17 }, { k: 'flee', to: 32, at: 27.5 }, { k: 'rise', x: 31, at: 30.4 }] },
]
export const TOWER_FLOORS = 30
export const towerLevel = (f) => Math.max(1, Math.round(f * 2.6 - 1.6))
export const BOSS_UNITS = 40
export const bossHp = (f) => dummyHit(towerLevel(f)) * BOSS_UNITS
export const towerGold = (f) => Math.max(20, nice(runGold(towerLevel(f)) * 3))
export const TOWER_SWORD_MAX = 35 // 11-22: a first clear's bag sword never above +35 (Sword Up rule: +40~99 never easier)
export const towerSword = (f) => Math.min(TOWER_SWORD_MAX, towerLevel(f) - 1)
export const towerDaily = (f) => Math.max(10, nice(towerGold(f) / 3)) // daily dungeon: the top cleared floor, once a day
export const towerMap = (f) => Math.min(2, Math.floor((f - 1) / 10))
export const breakGold = (B) => Math.max(1, nice(runGold(B) / AVG_BREAKS))
// box time cut in minutes: 26 x (breaks / an average run's breaks) + level / 5, from 5 to 45
export const boxCutBreaks = (breaks, B) => Math.max(5, Math.min(45, Math.round(26 * breaks / AVG_BREAKS) + Math.floor(B / 5)))

// gold that comes on its own while the game is open and seen (not hidden, not paused, no ad):
// a quarter of a try at the best level per minute, at least 6 a minute
export const idlePerMin = (best) => Math.max(6, cost(dummyLevel(best)) * 0.25)
export const IDLE_FLOAT_S = 5 // one soft '+N' under the gold every 5 s

// today's goals: three a day (local midnight), sized by the best level when the day starts so a few minutes do them
// first-minute goal for a new player (2026-12-08 사용자 "5"): reach +11 -> the supply box opens at once. Not +10: a fresh
// player is past +14 by 30 s already (first30.mjs) and the "??? +10" next-sword card shows that target. +15 and +12 were often out of reach in 90 s (best 11 · 12 · 12 · 11 in first_goal_check.mjs); +11 lands near the 47 s median exit
export const FIRST_GOAL = 11
export const GOALS_PER_DAY = 3
export const goalSize = (kind, best) => ({
  tries: 20 + 10 * Math.min(2, Math.floor(best / 10)), // 20 / 30 / 40 upgrades
  breaks: 3 + Math.min(3, Math.floor(best / 8)), // 3..6 dummies
  reach: Math.max(5, Math.min(MAX, best - 3)), // a level a little under the best
  sell: Math.max(3, Math.min(MAX, best - 5)), // sell a sword at least this high
  box: 1,
}[kind])
// a done goal pays one guard

// ---- 11-16 bundle (BALANCE.md '11-16 묶음 값'; tools/balance.py carries the same numbers)
// shards: what stays when a sword breaks with no guard: (level / 5 floored) squared, +10% a forge step
export const SHARD_FROM = 5
export const forgeShard = (f) => 1 + 0.1 * f
export const shardsFor = (L, forge = 0) => (L < SHARD_FROM ? 0 : Math.round(Math.floor(L / 5) ** 2 * forgeShard(forge)))
// shards -> success: step k (1..10) costs 60 k^2; the chance is multiplied by (1 + 0.02 k), never above 100%.
// One decimal, and the table and the roll both read this same number.
export const HONE_STEPS = 10, HONE_STEP = 0.01
export const honeCost = (k) => 60 * k * k
export const honeMul = (k) => 1 + HONE_STEP * k
export const rateWith = (L, k) => Math.min(100, Math.round(rate(L) * honeMul(k) * 10) / 10)
export const FORGE_SHOW_S = 60 // the Forge button stays away for the first minute of play (the first 30 seconds stay as they were)
// shards -> a new sword starts at +1..+5
export const START_COST = [150, 500, 1500, 4000, 10000, 16000, 26000, 45000, 80000, 150000]
// forge: six steps bought with gold, each priced as one sword sold (+15 +21 +26 +30 +34 +44). Hard to buy on purpose (user 11-16).
// A step: gold while open x(1 + 0.5 f) (to x4), shards +10%, away-gold cap 2 h + 1 h. Upgrade cost, sell price and guards stay as they are.
export const FORGE_PRICE = [15, 21, 26, 30, 34, 44].map((L) => sellPrice(L))
export const forgeIdle = (f) => 1 + 0.5 * f
export const awayCapMin = (f) => 120 + 60 * f
// welcome-back card: shown when the player returns after 5 minutes or more
export const AWAY_MIN_MS = 5 * 60 * 1000
// gold for the time away: the gold-while-open rate (with the forge) x minutes away, up to the cap
export const awayGold = (best, forge, ms) => Math.floor(idlePerMin(best) * forgeIdle(forge) * Math.min(ms / 60000, awayCapMin(forge)))
// 7-day attendance: days 1..6 pay gold (ten tries at the best level x the day, at least 300), day 7 pays shards; a missed day starts again at 1
export const ATTEND_DAYS = 7, ATTEND_SHARDS = 30
export const attendGold = (day, best) => Math.max(300, nice(cost(Math.max(1, best)) * 10 * day))
// away longer than this with the box ready: a second box (gold and guards twice)
export const BOX2_AWAY_MS = 12 * 60 * 60 * 1000
// 12-10 onlookers (user 12-10, a scene for videos): one more per CROWD_STEP levels of the sword in hand, at most CROWD_MAX
// (fewer when the stage has no free place for them). They only watch; no number in the game depends on them.
export const CROWD_STEP = 5, CROWD_MAX = 8
// 12-10 rival smith (user 12-10, a scene for videos): starts at max(RIVAL_MIN, best + RIVAL_LEAD + 10% of best); when the player's
// sword passes his he waits RIVAL_WAIT seconds, then climbs to 1..RIVAL_LEAD_MAX past the player's level, breaking to +0 on the
// way with RIVAL_BREAK. Taunts every RIVAL_TAUNT_S seconds, laughs at RIVAL_LAUGH of the player's breaks. Nothing is paid.
export const RIVAL_MIN = 5, RIVAL_LEAD = 2, RIVAL_LEAD_MAX = 2, RIVAL_BREAK = 0.2, RIVAL_LAUGH = 0.6
export const RIVAL_WAIT = [4, 7], RIVAL_TAUNT_S = [20, 35], RIVAL_SAY_S = 2.6
// 12-18 sword names (user 12-18 "다 개발해서 올려"): a sword that reaches NAME_AT gets a name (text.js nameA + nameB, same
// index in every language); when a named sword breaks without a guard it goes to the graveyard by the forge (save.grave, the
// newest GRAVE_MAX are drawn; the priciest ever broken keeps a tombstone, save.graveTop). Nothing is paid.
export const NAME_AT = 10, GRAVE_MAX = 12
// 12-18 cursed sword (user 12-18 "다 개발해서 올려"): each sword rolls once when it reaches CURSE_AT (or is picked up at CURSE_AT or
// higher), 1 in CURSE_ODDS, never before the first +11 (FIRST_GOAL). Cursed: success +CURSE_UP points (at most 100). An unguarded
// fail does not break it: it falls CURSE_DROP levels and the curse lifts. A guarded fail is the same as always (guard used, level
// kept, still cursed). Selling it pays CURSE_SELL x the price.
export const CURSE_AT = 5, CURSE_ODDS = 15, CURSE_UP = 8, CURSE_DROP = 2, CURSE_SELL = 1.1
export const curseRate = (r) => Math.min(100, Math.round((r + CURSE_UP) * 10) / 10)
export const curseSell = (L) => Math.round(sellPrice(L) * CURSE_SELL)
