
/* Pathfinder Watchstation v0.2 - Run structure (R2a). Plain JSON state, seeded, no timers, no DOM.
   charter "The Hunt": 5 sectors, each with its own list of beats (PLANS): an arrival, a build-up, a choice of risk, a shop,
   the guardian, and the refit gate (sector 5 ends on the showdown with Kael). Threat follows ship time. */
(function (root) {
'use strict';
const D = (typeof require !== 'undefined') ? require('./run-data.js') : root.RunData;
const C = (typeof require !== 'undefined') ? require('./run-core.js') : root.RunCore;
const EV = (typeof require !== 'undefined') ? require('./run-events.js') : root.RunEvents;
const RB = (typeof require !== 'undefined') ? require('./run-bosses.js') : root.RunBosses;
const RP = (typeof require !== 'undefined') ? require('./run-parts.js') : root.RunParts;
const VERSION = 3;   /* 3: 12 slots, 35 parts, no torpedo count. Runs saved before that are refused by restore() */
const SECTORS = [
  { n: 1, name: 'The Lanes',      weights: { contact: 3, wreck: 2, outpost: 3, anomaly: 2 } },
  { n: 2, name: 'The Shoals',     weights: { contact: 3, wreck: 4, outpost: 2, anomaly: 2 } },
  { n: 3, name: 'The Murk',       weights: { contact: 4, wreck: 2, outpost: 2, anomaly: 3 } },
  { n: 4, name: 'The Dead Lanes', weights: { contact: 4, wreck: 3, outpost: 1, anomaly: 3 } },
  { n: 5, name: 'The Sill',       weights: { contact: 5, wreck: 2, outpost: 0, anomaly: 3 } },
];
/* ---- the shape of each sector: one beat per passage ----
   first: the opening fight is on offer, beside something else   quiet: no hostile contact   open: drawn from the sector's weights
   trace: Kael was here   risk: a dangerous contact or a quieter way round   shop, guardian, gate: as named.
   A Run stores its plan (R.plan) so that new plans can be added without moving a Run already under way. */
const PLANS = {
  2: [['first', 'open', 'trace', 'shop', 'guardian', 'gate'],
      ['quiet', 'open', 'trace', 'risk', 'shop', 'guardian', 'gate'],
      ['open', 'trace', 'open', 'quiet', 'risk', 'shop', 'guardian', 'gate'],
      ['quiet', 'risk', 'open', 'trace', 'open', 'shop', 'guardian', 'gate'],
      ['open', 'trace', 'risk', 'shop', 'guardian']],
  /* the gate is the shop (playtest 2026-12-28, 6): only the last sector, which has no gate, keeps a shop of its own */
  3: [['first', 'open', 'trace', 'guardian', 'gate'],
      ['quiet', 'open', 'trace', 'risk', 'guardian', 'gate'],
      ['open', 'trace', 'open', 'quiet', 'risk', 'guardian', 'gate'],
      ['quiet', 'risk', 'open', 'trace', 'open', 'guardian', 'gate'],
      ['open', 'trace', 'risk', 'shop', 'guardian']] };
const PLAN = 3;
const planOf = (R, n) => PLANS[(R && R.plan) || PLAN][(n || (R && R.sector) || 1) - 1];
const passages = (R, n) => planOf(R, n).length, beatAt = (R, p, n) => planOf(R, n)[(p || R.passage) - 1] || null;
const atBeat = (R, b, n) => planOf(R, n).indexOf(b) + 1;      // the passage a beat falls on, 0 if the sector has none
const guardianAt = (R, n) => atBeat(R, 'guardian', n), gateAt = (R, n) => atBeat(R, 'gate', n), traceAt = (R, n) => atBeat(R, 'trace', n), shopAt = (R, n) => atBeat(R, 'shop', n);
const hazard = R => (R && D.HAZARDS[R.sector]) || null;
const MARKS = [25, 50, 75];
const GUARDIANS = RB.get('kael').guardians;   /* the first boss's; ask guardianFoe(R, n) */
const guardianFoe = (R, n) => { const b = RB.of(R); n = n || R.sector; return n === 5 ? b.foe : (b.guardians || {})[n] || GUARDIANS[n]; };
/* ---- difficulty (step 7b): one curve and one dial. Enemies grow a little each passage; roles set how hard a fight is meant to be;
   traits change how a fight plays, by progress, not by luck. DIFFICULTY.dial scales everything (1 = standard) ---- */
const DIFFICULTY = { dial: 1.42, dmgDial: 1.38, hard: { hp: 1.12, dmg: 1.1 }, hpPerPassage: 0.043, dmgPerPassage: 0.016,   /* dial: hull, dmgDial: damage */
  role: { contact: { hp: 1, dmg: 1 }, intercept: { hp: 1, dmg: 1 }, guardian: { hp: 1.2, dmg: 1.05 } },
  traitsAt: [[0, 0], [8, 1], [22, 2]],   /* [passages travelled, traits] for contacts and intercepts */
  guardianTraits: { 1: ['armoured'], 2: ['marksman'], 3: [], 4: ['heavy', 'menders'], 5: [] },
  guardianMul: { 3: { hp: 0.95, dmg: 0.8 }, 4: { hp: 1.15, dmg: 1.7 } },   /* the fourth is a screenship: small guns made big for the job */
  traitPool: { queen: [], repo: ['fast', 'armoured', 'boarders'], breaker: ['armoured', 'heavy', 'marksman'], cutter: ['fast', 'heavy', 'boarders'], picket: ['fast', 'ghost', 'marksman'], raider: ['armoured', 'heavy', 'boarders', 'fast'], lancer: ['marksman', 'ghost', 'fast'],
    screenship: ['menders', 'marksman', 'ghost'], ironclad: ['heavy', 'menders', 'boarders'], kael: [],
    hook: ['armoured', 'fast', 'heavy'], corsair: ['heavy', 'marksman', 'armoured'], veil: ['fast', 'marksman', 'menders'], snare: ['marksman', 'menders', 'heavy'], swarm: ['fast', 'heavy'] } };
Object.keys(D.ENEMIES).forEach(k => { if (!DIFFICULTY.traitPool[k]) DIFFICULTY.traitPool[k] = D.ENEMIES[k].traitPool || []; });   /* ships from a boss file bring their own */
const GUARDIAN_SCALE = { hp: 1.25, dmg: 1.1 };
const GHOST_SHAKE = 6;
const FOLD_THREAT = 8, HUNT_DROP = 35, FOLD_FUEL = 1;
/* ---- time (core loop step 1): ship time is the cost; threat follows it ----
   Active time (folds, later scans) adds THREAT_PER_HOUR per ship-hour; idle time on station adds a fifth of that.
   Combat, comms, offers, events and the gate stop the clock (the UI only calls passTime when time runs). */
const THREAT_PER_HOUR = 8, IDLE_THREAT = 0.2, SECTOR_THREAT = 0.3, SECTOR_START = 8, SECTOR_CARRY = 0;   /* each sector after the first, the Rearguard closes 20% faster */   /* 8 per ship-hour of real fold and scan time brings the Rearguard about once in the early sectors, once or twice later */
const DEFENCE = { propulsion: 20, shields: 60, sensors: 10, weapons: 10 };
/* each sector's own cast. The Rearguard is Kael's: it sends Cordon ships, heavier with each intercept (sector 1 hires a Wrecker) */
const CONTACTS = { 1: ['cutter', 'picket', 'raider'], 2: ['hook', 'corsair', 'raider'], 3: ['veil', 'lancer', 'corsair', 'hook'], 4: ['swarm', 'snare', 'screenship', 'corsair'], 5: ['ironclad', 'veil', 'snare', 'swarm'] };
const REARGUARD = RB.get('kael').hunters;
const slotById = C.slotById, partById = C.partById;

/* ---- encounters live in run-events.js; the old name stays for lookups by id ---- */
const ANOMALIES = EV.EVENTS;

/* ---- content hooks: HOOK points for the content update. RunMap.on(name, fn(R, ctx)); fn may edit ctx or R. Names:
   run.start, node.arrive, fight.start, fight.win, guardian.kill, loot.drop, node.options, shop.stock, sector.gate, run.end ---- */
const HOOKS = {};
function on(name, fn) { (HOOKS[name] = HOOKS[name] || []).push(fn); }
function emit(R, name, ctx) { ctx = ctx || {}; (HOOKS[name] || []).forEach(fn => { try { fn(R, ctx); } catch (e) { /* content errors never break the run */ } }); return ctx; }

/* ---- rng ---- */
function hashStr(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function rnd(R) { let t = (R.rng += 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (R, a) => a[Math.floor(rnd(R) * a.length)];
function wpick(R, items, wf) { const tot = items.reduce((a, i) => a + wf(i), 0); let r = rnd(R) * tot; for (const i of items) { if ((r -= wf(i)) < 0) return i; } return items[items.length - 1]; }
function log(R, t, d) { const e = Object.assign({ t, s: R.sector, p: R.passage }, d || {}); R.log.push(e); if (R.log.length > 300) R.log.shift(); return e; }

/* ---- stats from the ship, with no fight running (same resolver the combat core uses) ---- */
function pseudoFight(R) { return { ship: R.ship, officers: R.officers, power: R.power, boosts: [], flags: {}, enemy: {}, weapons: {}, hz: (hazard(R) || {}).id }; }
const stat = (R, key, base) => C.stat(pseudoFight(R), key, base);

/* ---- scan and time roles: Drive (foldSpeed), Thrusters (turnTime), Sensors (reach, scanTime, idNear, faintId, grace). Ordinary stats, so parts, knock-outs and hazards all reach them ---- */
const MULROLE = { reach: 1, scanTime: 1, turnTime: 1, foldSpeed: 1 };
function role(R, key, def) { return stat(R, 'role.' + key, MULROLE[key] ? 1 : def || 0); }
/* officer perks: the officer must be alive; a replacement gets them back as they level */
const OPERK = [
  { d: 'science', l: 1, id: 'idClose', t: 'BLIPS WITHIN 3 LY COME IDENTIFIED' },
  { d: 'science', l: 2, id: 'rescanHalf', t: 'A SECOND SCAN IN THE SAME PASSAGE TAKES HALF THE TIME' },
  { d: 'operations', l: 1, id: 'softTouch', t: 'FLYING THROUGH WRECKAGE COSTS HALF AS MUCH HULL' },
  { d: 'operations', l: 2, id: 'shortWay', t: 'GOING ROUND TROUBLE ADDS HALF AS MUCH DISTANCE' },
  { d: 'engineering', l: 1, id: 'fastReroute', t: 'OVERCHARGE CAN BE ORDERED ONE MORE TIME EACH FIGHT' },
  { d: 'security', l: 1, id: 'earlyWarn', t: 'HUNTERS ARE SPOTTED ONE ACTION EARLIER' },
  { d: 'medical', l: 1, id: 'calmCrew', t: 'CASUALTY CHANCE IN FIGHTS IS LOWER' }
];
function perk(R, id) { const p = OPERK.find(q => q.id === id); if (!p) return false; const o = R.officers[p.d]; return !!(o && o.alive && o.level >= p.l); }

/* ---- start ---- */
/* two teams that turn up more in this Run. From the seed alone, so the ship you pick does not change it */
function favourOf(seed) { const T = Object.keys(RP.TEAMS), h = hashStr(seed + ':teams'), i = h % 4, j = (i + 1 + Math.floor(h / 4) % 3) % 4; return [T[i], T[j]]; }
function newRun(opts) {
  opts = opts || {};
  const seed = String(opts.seed || 'PATHFINDER').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'PATHFINDER';
  const R = { v: VERSION, plan: PLAN, charter: 'hunt', seed, rng: hashStr(seed + ':run2') || 1, secs: 0, shipMin: 0, pendPower: null, sector: 1, passage: 0, threat: 0, marks: 0,
    ship: C.newShip(opts.ship), officers: C.newOfficers(), power: { propulsion: 25, shields: 25, sensors: 25, weapons: 25 },
    origin: [0, 0, 0], pos: [0, 0, 0], trail: [[0, 0, 0]], world: [],
    phase: 'choose', cards: [], cur: null, fight: null, offers: null, event: null, over: null, why: '', score: 0, traces: 0,
    stats: { fights: 0, won: 0, folds: 0, hunts: 0, partsFound: 0, fled: 0, dataEarned: 0 }, data: 0, flags: {}, log: [] };
  R.boss = RB.LIST.some(b => b.id === opts.boss) ? opts.boss : RB.draw(seed); R.shipId = R.ship.id; R.favoured = favourOf(seed);
  if (opts.crew) applyCrew(R, opts.crew);
  R.people = JSON.parse(JSON.stringify(opts.people || {})); R.evRecent = (opts.recent || []).slice();   /* carried by the screen side between Runs (run-events.js) */
  if (opts.start) opts.start(R);
  nextCards(R);
  log(R, 'start', { seed });
  emit(R, 'run.start', {});
  return R;
}

/* ---- cards (the 2-3 choices after each passage) ---- */
function contactFoe(R) { const L = (RB.of(R).contacts || {})[R.sector] || CONTACTS[R.sector], seen = R.foes || [], fresh = L.filter(x => seen.indexOf(x) < 0), fair = R.flags['toll' + R.sector] ? fresh.filter(x => !D.ENEMIES[x].toll) : fresh; return pick(R, fair.length ? fair : L); }   /* not one of the last two you met, and one toll a sector */
function foldCost(R, base) {
  return Math.max(0, Math.round((base || FOLD_FUEL) * stat(R, 'foldCost', 1) * 100) / 100);
}
function threatCost(R, base) { return Math.round(base * stat(R, 'foldThreat', 1) * 10) / 10; }
/* ---- crew carried between Runs (step 7c): drills are small permanent stats, the academy sets starting ranks, veterans keep their names ---- */
function applyCrew(R, crew) {
  R.ship.drill = Object.assign({}, crew.drill || {});
  Object.keys(R.officers).forEach(d => { const lv = Math.max(0, Math.min(2, (crew.academy || {})[d] || 0)); if (lv) { R.officers[d].level = lv; R.officers[d].xp = C.XP_LEVELS[lv - 1]; } });
  (crew.vets || []).forEach(v => { const o = R.officers[v.d]; if (!o) return; const lv = Math.max(o.level, Math.min(2, v.level || 1)); R.officers[v.d] = { level: lv, xp: lv ? C.XP_LEVELS[lv - 1] : 0, alive: true, nm: v.nm, vet: true }; });
  log(R, 'crew', { vets: (crew.vets || []).map(v => v.nm) });
}
/* the sector is one persistent space (navigation pass): places you visited or passed stay on the map, and the ones you skipped
   stay reachable as long as they are within CARRY_RANGE, so you can double back (it costs lumite and time) */
const CARRY_RANGE = 11, CARRY_MAX = 2, BACK_COST = 1.25, BACK_THREAT = 3;   /* doubling back costs a little more lumite and time */
function archive(R) {
  const o = R.origin || [0, 0, 0], pos = R.pos || o, keep = [];
  R.world = R.world || [];
  (R.cards || []).forEach(c => {
    if (!c.p || !c.found) return;
    const w = [o[0] + c.p[0], o[1] + c.p[1], o[2] + c.p[2]].map(x => Math.round(x * 100) / 100);
    const dd = Math.hypot(w[0] - pos[0], w[1] - pos[1], w[2] - pos[2]);
    if (!c.visited && c.type !== 'gate' && c.type !== 'guardian' && dd <= CARRY_RANGE) keep.push({ c, w, dd });
    else R.world.push({ type: c.type, w, id: !!c.id, foe: c.foe, state: c.visited ? 'visited' : 'passed' });
  });
  keep.sort((a, b) => a.dd - b.dd);
  keep.slice(CARRY_MAX).forEach(k => R.world.push({ type: k.c.type, w: k.w, id: !!k.c.id, foe: k.c.foe, state: 'passed' }));
  R.origin = pos.slice();
  return keep.slice(0, CARRY_MAX).map(k => { const c = Object.assign({}, k.c); c.p = [k.w[0] - pos[0], k.w[1] - pos[1], k.w[2] - pos[2]].map(x => Math.round(x * 100) / 100); c.d = Math.round(Math.hypot(c.p[0], c.p[1], c.p[2]) * 100) / 100; c.old = true; c.fuel = Math.round(foldCost(R, 1) * Math.max(0.5, Math.min(1.8, c.d / 5)) * BACK_COST * 100) / 100; c.threat = threatCost(R, (c.threat || FOLD_THREAT) + BACK_THREAT); c.crossesMark = wouldCross(R, c.threat); return c; });
}
/* a guardian, a gate and Kael cannot be passed by. The ship stays in this passage, and what is left on the map is measured from where it is now */
function regroup(R) {
  const o = R.origin || [0, 0, 0], pos = R.pos || o, by = pos.map((x, i) => x - o[i]), reach = d => Math.max(0.5, Math.min(1.8, d / 5)), r2 = x => Math.round(x * 100) / 100; R.world = R.world || [];
  R.cards.forEach(c => { if (c.visited && c.p) R.world.push({ type: c.type, w: c.p.map((x, i) => r2(x + o[i])), id: true, foe: c.foe, state: 'visited' }); });
  R.cards = R.cards.filter(c => !c.visited);
  R.cards.forEach(c => { if (!c.p) return; const q = c.p.map((x, i) => x - by[i]), l = Math.hypot(q[0], q[1], q[2]), d = Math.max(1, l), was = c.d; c.p = (l > 0.01 ? q.map(x => x * d / l) : [d, 0, 0]).map(r2); c.d = r2(d); c.fuel = r2(c.fuel * reach(d) / reach(was)); });
  R.origin = pos.slice(); R.pulses = 0; R.seen = 0; R.zones = []; R.resume = null; R.phase = 'choose';
}
/* running from a guardian or from Kael: the ship falls back the way it came, and he keeps his place */
function fallBack(R) {
  const c = R.cur && R.cur.card; if (!c) return; c.visited = false; if (!c.p) return;
  const T = R.trail || [], at = R.pos, v = (T[T.length - 2] || R.origin).map((x, i) => x - at[i]), l = Math.hypot(v[0], v[1], v[2]), k = l > 2.5 ? 2.5 / l : 1;
  R.pos = (l > 0.01 ? at.map((x, i) => x + v[i] * k) : [at[0] - 2.5, at[1], at[2]]).map(x => Math.round(x * 100) / 100); T.push(R.pos.slice());
}
function nextCards(R) {
  R.resume = null;
  const carried = R.passage > 0 ? archive(R) : [];
  R.passage++;
  if (R.passage > 1) R.partUps = (R.partUps || []).concat(C.partGain(R.ship, C.XP.passage, R.officers));   /* each passage served teaches every fitted part a little */
  if (R.passage > passages(R)) return;
  const sec = SECTORS[R.sector - 1], cards = [];
  const mk = (type, extra) => Object.assign({ type, fuel: foldCost(R), threat: threatCost(R, FOLD_THREAT) }, extra || {});
  const beat = beatAt(R), K = R.kinds || [], stale = K.length > 1 && K[K.length - 1] === K[K.length - 2] ? K[K.length - 1] : null;   /* the same kind of place never three times running */
  if (beat === 'gate') cards.push({ type: 'gate', fuel: foldCost(R), threat: 0 });
  else if (beat === 'guardian') cards.push(mk('guardian', { foe: guardianFoe(R) }));
  else {
    const used = {}, hot = (hard) => cards.push(mk('contact', { foe: contactFoe(R), threat: threatCost(R, FOLD_THREAT + 4), fuel: foldCost(R, 1), hard: hard ? 1 : undefined }));
    let n = beat === 'shop' || beat === 'risk' ? 1 : 2 + (rnd(R) < 0.45 ? 1 : 0);
    if (R.breather || (R.fightStreak || 0) >= 2 || beat === 'quiet' || beat === 'risk') used.contact = 1;   /* pacing (step 7b): never three fights running, and a breather after a guardian or intercept */
    if (stale) used[stale] = 1;
    R.breather = 0;
    if (beat === 'trace') { cards.push(mk('trace', { threat: threatCost(R, FOLD_THREAT - 2), fuel: foldCost(R, 1) })); n = Math.max(1, n - 1) + 1; }
    if (beat === 'first' && !used.contact) { hot(); used.contact = 1; }
    if (beat === 'risk' && stale !== 'contact') { hot(true); n++; }
    let guard = 0;
    while (cards.length < n && guard++ < 50) {
      const kinds = Object.keys(sec.weights).filter(k => sec.weights[k] > 0 && !used[k]);
      if (!kinds.length) break;
      const k = wpick(R, kinds, x => sec.weights[x] * (x === 'anomaly' ? EV.WEIGHT : 1)); used[k] = 1;
      if (k === 'contact') hot();
      else if (k === 'wreck') cards.push(mk('wreck', { threat: threatCost(R, FOLD_THREAT - 3), fuel: foldCost(R, 1) }));
      else if (k === 'outpost') cards.push(mk('outpost', { threat: threatCost(R, FOLD_THREAT - 4), fuel: foldCost(R, 1) }));
      else cards.push(mk('anomaly', Object.assign(EV.pickEvent(R, () => rnd(R)), { threat: threatCost(R, FOLD_THREAT), fuel: foldCost(R, 1) })));
    }
  }
  if (beat === 'shop') cards.push(mk('shop', { threat: threatCost(R, FOLD_THREAT - 5), fuel: foldCost(R, 1) }));
  cards.forEach(c => { c.crossesMark = c.type !== 'gate' && wouldCross(R, c.threat); });
  placeCards(R, cards); R.pulses = 0; R.seen = 0;
  carried.forEach(c => { if (c.type !== stale && !(c.type === 'contact' && (R.fightStreak || 0) >= 2)) cards.push(c); });
  if (R.passage > 1 && !cards.some(c => c.found)) { const near = cards.filter(c => c.p && c.d <= 4.5).sort((x, y) => x.d - y.d)[0]; if (near) { near.found = true; near.auto = 1; } }   /* dropping out of the fold, the ship already hears whatever is closest: go there, or scan for a choice */
  const wide = stat(R, 'nameNear', 0); if (wide) cards.forEach(c => { if (c.p && c.d <= wide) c.found = c.id = true; });   /* Wide ears */
  R.cards = cards; R.phase = 'choose'; R.cur = null; makeZones(R);
}
function wouldCross(R, add) { const t = R.threat + add; return MARKS.some((m, i) => i >= R.marks && t >= m) || t >= 100; }
/* what the sensors tell you before a fight */
function cardIntel(R, c) {
  const out = { type: c.type, crossesMark: c.crossesMark, hard: !!c.hard };
  if (c.type === 'contact' || c.type === 'guardian') { if (stat(R, 'huntIntelType', 0) > 0) { out.foe = D.ENEMIES[c.foe].name; } }
  if (c.crossesMark && stat(R, 'huntIntelType', 0) > 0) { const idx = Math.min(2, Math.max(R.marks, MARKS.findIndex((m, i) => i >= R.marks && R.threat + c.threat >= m))); out.hunt = D.ENEMIES[interceptFoe(R, idx < 0 ? 2 : idx)].name; }
  return out;
}

/* ---- fold ---- */
function fold(R, ix, opts) {
  opts = opts || {};
  if (R.over) return { ok: false, why: 'run over' };
  if (R.phase !== 'choose') return { ok: false, why: 'nothing to fold to' };
  const c = R.cards[ix]; if (!c) return { ok: false, why: 'no such card' };
  if (c.p && !c.found) return { ok: false, why: 'not detected yet' };
  if (!opts.noIntercept) { const ic = meetIntercept(R, { kind: 'fold', ix, factor: opts.factor }); if (ic && !ic.slipped) return ic; }
  applyPending(R);
  const way = routeOf(R, ix, opts.route), cost = Math.round(c.fuel * way.fuel * foldFuelMult(opts.factor) * 100) / 100;
  if (R.ship.lumite + 1e-9 < cost) return { ok: false, why: 'not enough lumite' };
  R.ship.lumite = Math.max(0, R.ship.lumite - cost);
  let scrape = 0; if (way.hull) { const floor = Math.ceil(R.ship.hullMax * 0.1), was = R.ship.hull; R.ship.hull = Math.max(Math.min(was, floor), was - way.hull); scrape = Math.round(was - R.ship.hull); }
  R.way = { id: way.id, kind: way.kind || null, zone: way.zone, hull: scrape };
  R.stats.folds++; if (stat(R, 'overfill', 0)) R.ship.coil = 1;   /* a Coil Drive charges the shields for the next fight */
  { const o = R.origin || [0, 0, 0]; if (c.p) { R.pos = [o[0] + c.p[0], o[1] + c.p[1], o[2] + c.p[2]].map(x => Math.round(x * 100) / 100); (R.trail || (R.trail = [[0, 0, 0]])).push(R.pos.slice()); } c.visited = true; }
  if (c.type !== 'gate') R.flags['threatFold' + R.sector] = 1;
  R.resume = null;
  log(R, 'fold', { type: c.type, threat: Math.round(R.threat) });
  R.cur = { type: c.type, card: c, hunt: null };
  return arrive(R, c);
}
function scale(R, guardian, hunt, foe, hard) {
  const pl = progress(R), d = (R.diff || DIFFICULTY.dial), rl = DIFFICULTY.role[guardian ? 'guardian' : hunt != null ? 'intercept' : 'contact'];
  let traits = [];
  if (guardian) traits = (DIFFICULTY.guardianTraits[R.sector] || []).slice();
  else { let n = 0; DIFFICULTY.traitsAt.forEach(t => { if (pl >= t[0]) n = t[1]; }); if (hard) n = Math.min(2, n + 1); const pool = (DIFFICULTY.traitPool[foe] || []).slice(); while (traits.length < n && pool.length) traits.push(pool.splice(Math.floor(rnd(R) * pool.length), 1)[0]); }
  const hullMul = traits.reduce((a, t) => a * ((D.TRAITS[t] && D.TRAITS[t].mod.hullMul) || 1), 1);
  const name = traits.length ? traits.map(t => D.TRAITS[t].name).join(' ') + ' ' + D.ENEMIES[foe].name : null;
  const hd = hard ? DIFFICULTY.hard : (guardian && DIFFICULTY.guardianMul[R.sector]) || { hp: 1, dmg: 1 };
  return { hp: (1 + DIFFICULTY.hpPerPassage * pl) * rl.hp * d * hullMul * hd.hp, dmg: (1 + DIFFICULTY.dmgPerPassage * pl) * rl.dmg * (R.diffDmg || DIFFICULTY.dmgDial) * hd.dmg, traits, name, hz: (hazard(R) || {}).id, sig: guardian && D.SIGNATURES[R.sector] ? R.sector : null };
}
function startFight(R, foe, guardian, hunt, hard) {      /* red alert keeps your routing (step 5); a queued reroute lands at the first round */
  R.fightStreak = (R.fightStreak || 0) + 1;
  const sc = scale(R, guardian, hunt, foe, hard); R.foes = (R.foes || []).concat([foe]).slice(-2);
  R.fight = C.start(R.ship, R.officers, foe, Math.floor(rnd(R) * 4294967295) + 1, R.power, sc);
  R.fight.meta = { guardian: !!guardian, hunt: hunt === undefined ? null : hunt, hull0: R.ship.hull, hard: !!hard };
  if (guardian && R.sector === 5 && RB.of(R).prep) R.fight.meta.edge = RB.of(R).prep(R.fight, R, C.kit) || null;   /* what you learned on the way: [{t}] shown before the fight */
  if (perk(R, 'calmCrew')) R.fight.flags.calmCrew = 1;
  if (perk(R, 'fastReroute')) R.fight.flags.fastRR = 1;   /* one more Overcharge */
  R.stats.fights++; R.phase = 'fight'; emit(R, 'fight.start', { foe, guardian: !!guardian });
  log(R, 'fight', { foe, guardian: !!guardian, hunt });
  return { ok: true, phase: 'fight' };
}
function arrive(R, c) {
  R.kinds = (R.kinds || []).concat([c.type]).slice(-2);
  if (c.type === 'contact' && D.ENEMIES[c.foe].toll) return tollStop(R, c);
  if (c.type === 'contact') return startFight(R, c.foe, false, undefined, c.hard);
  if (c.type === 'guardian') {
    const b = RB.of(R), ev = R.sector === 5 && b.before && !R.flags.before && b.before(R);   /* a word before the last fight, if you have earned one */
    if (ev) { R.flags.before = 1; R.event = Object.assign({ id: 'before', kind: 'kael', before: 1, boss: b.id, done: null }, ev); R.phase = 'event'; return { ok: true, phase: 'event' }; }
    return startFight(R, c.foe, true);
  }
  emit(R, 'node.arrive', { card: c }); R.fightStreak = 0;
  if (c.type === 'wreck') { R.offers = nodeOptions(R, 'wreck'); R.phase = 'offers'; return { ok: true, phase: 'offers' }; }
  if (c.type === 'outpost') { R.offers = traderOffers(R); R.phase = 'offers'; return { ok: true, phase: 'offers' }; }
  if (c.type === 'shop') { R.offers = shopStock(R); R.phase = 'offers'; return { ok: true, phase: 'offers' }; }
  if (c.type === 'trace') { R.traces++; R.data += 6; R.stats.dataEarned += 6; log(R, 'trace', { n: R.traces }); return openEvent(R, EV.pickKael(R, () => rnd(R))); }   /* his message first, then the trace's picks (eventNext) */
  if (c.type === 'anomaly') return openEvent(R, c.ev);
  if (c.type === 'gate') { R.phase = 'refit'; R.offers = gateStock(R, 0); return { ok: true, phase: 'refit' }; }
  return { ok: false };
}

/* the Toll Corsair names its price first: salvage, or the ship's logs. Pay and it lets you by; refuse and it is an ordinary fight */
function tollStop(R, c) {
  const sal = 6 + 3 * R.sector, dat = 8 + 4 * R.sector; R.flags['toll' + R.sector] = 1;
  R.event = { id: 'toll', toll: 1, foe: c.foe, hard: c.hard ? 1 : 0, name: 'The toll', text: 'A Toll Corsair sits across the lane with its guns run out. It names a price and waits. Its captain would honestly rather be paid.',
    choices: [{ label: 'Pay in salvage', cost: { salvage: sal }, reward: {} }, { label: 'Hand over the logs', cost: { data: dat }, reward: {} }, { label: 'Refuse, and fight', cost: {}, reward: {}, fight: 1 }] };
  R.phase = 'event'; log(R, 'tollAsked', { salvage: sal, data: dat }); return { ok: true, phase: 'event', toll: true };
}
function tollChoice(R, ix) {
  const E = R.event, ch = E.choices[ix]; if (!ch) return { ok: false, why: 'no such choice' };
  if (ch.fight) { R.event = null; log(R, 'tollRefused', { foe: E.foe }); return startFight(R, E.foe, false, undefined, E.hard); }
  if ((ch.cost.salvage || 0) > R.ship.salvage) return { ok: false, why: 'not enough salvage' };
  if ((ch.cost.data || 0) > R.data) return { ok: false, why: 'not enough data' };
  R.ship.salvage -= ch.cost.salvage || 0; R.data -= ch.cost.data || 0; R.stats.dataEarned = Math.max(0, R.stats.dataEarned - (ch.cost.data || 0)); R.stats.tolls = (R.stats.tolls || 0) + 1;
  log(R, 'tollPaid', { foe: E.foe, cost: ch.cost }); R.fightStreak = 0; R.event = null; return Object.assign({ ok: true, bad: false, toll: 'paid' }, advance(R));
}

/* ---- fight resolution ---- */
function resolveFight(R) {
  const f = R.fight; if (!f || !f.over) return { ok: false, why: 'fight not over' };
  const sum = C.finish(f), meta = f.meta || {};
  R.ship = f.ship; R.officers = f.officers;
  R.lastFight = { foe: f.enemyId, name: f.enemy.name || (D.ENEMIES[f.enemyId] || {}).name, result: f.over, turns: f.turn, dealt: Math.round(f.enemy.hullMax - Math.max(0, f.enemy.hull)), taken: Math.round(Math.max(0, (meta.hull0 != null ? meta.hull0 : R.ship.hull) - R.ship.hull)), shots: f.shotsFired || 0, hits: f.hitsTaken || 0, guardian: !!meta.guardian, hunt: meta.hunt, sector: R.sector, passage: R.passage };   /* Tactical's last-fight report */
  R.partUps = (R.partUps || []).concat(sum.partUps || []);
  if (f.over === 'won' && meta.guardian) R.partUps = R.partUps.concat(C.partGain(R.ship, C.XP.passage * 2, R.officers));
  if (f.over === 'lost' || R.ship.hull <= 0) { endRun(R, 'lost', 'THE PATHFINDER IS LOST'); return { ok: true, result: 'lost' }; }
  if (f.over === 'fled') { R.fight = null; R.stats.fled = (R.stats.fled || 0) + 1; log(R, 'fled', {}); if (meta.guardian) fallBack(R); const n = after(R); return Object.assign({ result: 'fled' }, n); }
  R.stats.won++; if (meta.guardian) R.stats.guardians = (R.stats.guardians || 0) + 1; if (meta.hunt !== null && meta.hunt !== undefined) R.stats.interceptsWon = (R.stats.interceptsWon || 0) + 1;
  if (C.linked(R, 'ghost', 3)) { sum.shaken = Math.round(Math.min(R.threat, GHOST_SHAKE)); R.threat = Math.max(0, R.threat - GHOST_SHAKE); log(R, 'link', { team: 'ghost', n: 3, text: 'Ghost: they lost our trail for a while', threat: -sum.shaken }); }
  if (meta.hunt !== null && meta.hunt !== undefined) R.threat = Math.max(0, R.threat - HUNT_DROP);
  if (meta.guardian || (meta.hunt !== null && meta.hunt !== undefined)) R.breather = 1;   /* pacing: the next passage offers no hostile contact */
  R.fight = null;
  if (meta.guardian && R.sector === 5) { endRun(R, 'won', RB.of(R).won); return { ok: true, result: 'won' }; }
  emit(R, 'fight.win', { guardian: !!meta.guardian, hunt: meta.hunt });
  if (meta.guardian) emit(R, 'guardian.kill', {});
  R.offers = combatDrop(R, !!meta.guardian, meta.hunt !== null && meta.hunt !== undefined, meta.hard);
  if (meta.guardian) {
    const unlock = R.sector === 1 ? 'w3' : R.sector === 2 ? 'w4' : null;
    if (unlock && R.ship.unlocked.indexOf(unlock) < 0) { R.ship.unlocked.push(unlock); log(R, 'unlock', { slot: unlock }); }
  }
  R.phase = 'offers';
  return { ok: true, result: 'won', summary: sum };
}

/* ---- loot: a dice roll that gets better with progress ----
   score = d100 + progress bonus (1.5 per passage travelled) + a bump for guardians/hunts.  grade: scrap < common < good < rare < prize */
const GRADES = ['scrap', 'common', 'good', 'rare', 'prize'], GRADE_AT = [0, 35, 60, 85, 110];
function progress(R) { let n = 0; for (let i = 1; i < R.sector; i++) n += passages(R, i); return n + Math.min(R.passage, passages(R)) + (R.plan >= 3 ? R.sector - 1 : 0); }   /* a sector is one stop shorter since the gate became the shop, and no easier for it */
function lootBonus(R) { return Math.round(progress(R) * 1.5); }
function gradeOf(score) { let g = 0; GRADE_AT.forEach((t, i) => { if (score >= t) g = i; }); return GRADES[g]; }
function rollGrade(R, adj) { const score = Math.floor(rnd(R) * 100) + 1 + lootBonus(R) + (adj || 0); return gradeOf(score); }
function gradeUp(g, n) { return GRADES[Math.max(0, Math.min(GRADES.length - 1, GRADES.indexOf(g) + n))]; }
/* which part turns up. Every part has a chance. The Run's two favoured teams come up more, and so does any team already begun, a little more for each part of it.
   With a weapon slot standing empty a weapon is far likelier (a guardian's prize is that slot) */
const BARE_WEAPON = 5, FAVOUR = 1.8, BEGUN = 0.5, BEGUN_MAX = 2;
const PART_VALUE = 8;                 /* what a spare is worth new; the hold sells for half of it */
function begun(R) { const o = {}; Object.keys(R.ship.fitted).map(s => R.ship.fitted[s].part).concat(R.ship.hold.map(h => h.part)).forEach(id => { const t = partById(id).team; if (t) o[t] = (o[t] || 0) + 1; }); return o; }
function partWeight(R, p) { const n = begun(R)[p.team] || 0; return p.team ? ((R.favoured || []).indexOf(p.team) >= 0 ? FAVOUR : 1) * (1 + Math.min(BEGUN_MAX, n) * BEGUN) : 1; }
const gunSlots = R => C.slotsAvailable(R.ship).map(s => s.id).filter(C.isGun);
function randomPart(R, avoid) {
  const have = {}; Object.keys(R.ship.fitted).forEach(s => have[R.ship.fitted[s].part] = 1); R.ship.hold.forEach(h => have[h.part] = 1); (avoid || []).forEach(id => have[id] = 1);
  const starts = {}; Object.keys(RP.START).forEach(s => { starts[RP.START[s]] = 1; });
  let pool = D.PARTS.filter(p => !starts[p.id] && !have[p.id]); if (!pool.length) pool = D.PARTS.filter(p => !starts[p.id]);
  const bare = gunSlots(R).some(s => !R.ship.fitted[s]) && !R.ship.hold.some(h => partById(h.part).slot === 'weapon');
  const p = wpick(R, pool, q => partWeight(R, q) * (bare && q.slot === 'weapon' ? BARE_WEAPON : 1)), o = { part: p.id }; if (p.slot !== 'weapon') o.slot = p.slot;
  const xp = Math.round(Math.min(0.6, 0.15 * (R.sector - 1)) * 100) / 100; if (xp) o.xp = xp;   /* a part from further out has seen some use */
  return o;
}
/* what fitting a part would do: where it goes, what comes out, and the links it makes or breaks. For offers, the hold and the fitting screen */
function partPreview(R, partId, slotId) {
  const p = partById(partId); if (!p) return null;
  const guns = gunSlots(R), slot = slotId || (p.slot !== 'weapon' ? p.slot : guns.find(s => !R.ship.fitted[s]) || null), before = {}, after = {}, T = Object.keys(RP.TEAMS);
  const old = slot && R.ship.fitted[slot]; T.forEach(t => { before[t] = C.teamCount(R.ship, t); after[t] = before[t]; });
  if (old && !R.ship.offline[slot] && partById(old.part).team) after[partById(old.part).team]--; if (p.team) after[p.team]++;
  const lv = n => n >= 3 ? 3 : n >= 2 ? 2 : 0, makes = [], breaks = []; T.forEach(t => { if (lv(after[t]) > lv(before[t])) makes.push({ team: t, n: lv(after[t]), text: RP.TEAMS[t][lv(after[t]) === 3 ? 'three' : 'two'] }); if (lv(after[t]) < lv(before[t])) breaks.push({ team: t, n: lv(before[t]) }); });
  return { part: partId, slot, replaces: old ? old.part : null, team: p.team, count: p.team ? after[p.team] : 0, makes, breaks };
}
/* one drop of a given grade; `not` = kinds to avoid so options differ */
function dropOf(R, grade, not, avoid) {
  const sm = stat(R, 'salvageMul', 1), cap = stat(R, 'lumiteCap', 10), sec = R.sector;
  const hullLow = R.ship.hull < R.ship.hullMax * 0.85, lumLow = R.ship.lumite < cap - 1;
  const salv = k => Math.round((k + sec * 2 + Math.floor(rnd(R) * 4)) * sm);
  const T = {
    scrap: [['salvage', 4, () => ({ amount: Math.max(2, Math.round((1 + sec + Math.floor(rnd(R) * 3)) * sm)) })]],
    common: [['salvage', 3, () => ({ amount: salv(3) })], ['lumite', lumLow ? 2 : 0, () => ({ amount: 2 })], ['repair', hullLow ? 1.5 : 0, () => ({ amount: 18 })], ['data', 2, () => ({ amount: 6 + sec * 2 })]],
    good: [['salvage', 2, () => ({ amount: salv(7) })], ['repair', hullLow ? 3 : 0, () => ({ amount: 40 })], ['lumite', lumLow ? 2 : 0, () => ({ amount: 3 })], ['part', 2, () => randomPart(R, avoid)]],
    rare: [['part', 5, () => randomPart(R, avoid)], ['repair', hullLow ? 2 : 0, () => ({ amount: 70 })], ['lumite', lumLow ? 2 : 0, () => ({ amount: 5 })], ['salvage', 2, () => ({ amount: salv(12) })]],
    prize: [['part', 1, () => Object.assign(randomPart(R, avoid), { bonus: salv(8) })]],
  };
  let rows = T[grade].filter(r => r[1] > 0 && !(not && not.indexOf(r[0]) >= 0));
  if (!rows.length) rows = T[grade].filter(r => r[1] > 0);
  const row = wpick(R, rows, r => r[1]);
  return Object.assign({ kind: row[0], grade, price: 0 }, row[2]());
}
function stampOffers(list, prefix) { list.forEach((o, i) => { o.id = prefix + i; }); return list; }
/* winning a fight: one free drop, applied at once */
function combatDrop(R, guardian, hunt, hard) {
  let g = rollGrade(R, guardian ? 25 : hard ? 30 : hunt ? 10 : 0); if (guardian && GRADES.indexOf(g) < 3) g = 'rare';
  const of = dropOf(R, g); of.id = 'f0';
  const ctx = emit(R, 'loot.drop', { drop: of, source: guardian ? 'guardian' : 'fight' }); const d = ctx.drop || of;
  const O = { free: [d], paid: [], taken: true, auto: true, grade: d.grade, source: guardian ? 'guardian' : 'fight' };
  const r = applyOffer(R, d); d.converted = !!r.converted; log(R, 'drop', { grade: d.grade, kind: d.kind });
  return O;
}
/* risky costs: slight, never lethal (hull stops at 10%) */
function riskCost(R, not) {
  const opts = [['hull', 3], ['threat', 2], ['lumite', R.ship.lumite >= 2 ? 2 : 0], ['part', C.canLose(R.ship).length ? 1 : 0]].filter(o => o[1] > 0 && o[0] !== not);
  const t = wpick(R, opts, o => o[1])[0];
  if (t === 'hull') return { type: 'hull', amount: 8 + 3 * R.sector };
  if (t === 'threat') return { type: 'threat', amount: 6 };
  if (t === 'lumite') return { type: 'lumite', amount: 1 };
  return { type: 'part' };
}
/* wrecks and traces: after the event, 2 safe options (one grade down) and 2 risky ones (one grade up, with a cost) */
const parts = L => L.map(o => o.part).filter(Boolean);
function nodeOptions(R, node) {
  const base = rollGrade(R, 0), safe = [], risky = [];
  for (let i = 0; i < 2 + Math.round(stat(R, 'offerExtra', 0)); i++) safe.push(dropOf(R, gradeUp(base, -1), safe.map(x => x.kind), parts(safe)));
  let rc = null;
  for (let i = 0; i < 2; i++) { const o = dropOf(R, gradeUp(base, 1), risky.map(x => x.kind), parts(safe.concat(risky))); o.risk = riskCost(R, rc && rc.type); rc = o.risk; risky.push(o); }
  const free = stampOffers(safe.concat(risky), 'f');
  const ctx = emit(R, 'node.options', { node, options: free }); const out = ctx.options || free;
  return { free: stampOffers(out, 'f'), paid: [], taken: false, node, base };
}
const priceOf = (R, o) => Math.max(1, Math.round((o.kind === 'part' ? (o.grade === 'rare' ? 15 : 12) : o.kind === 'lumite' ? 5 : o.kind === 'repair' ? 6 : 4) * stat(R, 'offerPrice', 1)));
function shopItems(R) {
  const items = [];
  for (let i = 0; i < 3 + Math.round(stat(R, 'shopExtra', 0)); i++) items.push(Object.assign({ kind: 'part', grade: i ? 'good' : 'rare' }, randomPart(R, parts(items))));
  items.push({ kind: 'lumite', amount: 4, grade: 'common' }); items.push({ kind: 'repair', amount: 50, grade: 'common' });
  items.forEach(o => { o.price = priceOf(R, o); }); return items;
}
function shopStock(R, rerolls) {
  const paid = stampOffers(shopItems(R), 'p'), ctx = emit(R, 'shop.stock', { items: paid }), list = ctx.items || paid;
  return { free: [], paid: stampOffers(list, 'p'), taken: false, shop: true, rerolls: rerolls || 0 };
}
/* the refit gate's shelf: five parts, two of them from the team this gate deals in. The same gate sells the same team whenever you ask */
function gateTeam(R) { const T = Object.keys(RP.TEAMS); return T[hashStr(R.seed + ':gate:' + R.sector) % T.length]; }
function gateStock(R, rerolls) {
  const items = [], team = gateTeam(R), n = 5 + Math.round(stat(R, 'shopExtra', 0));
  for (let i = 0; i < n; i++) { let p = randomPart(R, parts(items)); for (let k = 0; k < 24 && i < 2 && partById(p.part).team !== team; k++) p = randomPart(R, parts(items)); items.push(Object.assign({ kind: 'part', grade: i === 0 || i === 2 ? 'rare' : 'good' }, p)); }
  items.forEach(o => { o.price = priceOf(R, o); });
  const ctx = emit(R, 'shop.stock', { items: stampOffers(items, 'g'), gate: true });
  return { free: [], paid: stampOffers(ctx.items || items, 'g'), taken: false, shop: true, gate: true, team, rerolls: rerolls || 0 };
}
function rerollCost(O) { return 10 + 5 * (O.rerolls || 0); }   /* in data: it had almost nothing to buy, and salvage has the refit gate */
function reroll(R) {
  const O = R.offers; if ((R.phase !== 'offers' && R.phase !== 'refit') || !O || !O.shop) return { ok: false, why: 'no shop' };
  const c = rerollCost(O); if (R.data < c) return { ok: false, why: 'not enough data' };
  R.data -= c; R.offers = (O.gate ? gateStock : shopStock)(R, (O.rerolls || 0) + 1); return { ok: true, cost: c };
}
/* outpost: a small trader, 2 offers (3 with a Back room), cheaper than the shop */
function traderOffers(R) {
  const items = [Object.assign({ kind: 'part', grade: 'good' }, randomPart(R)), dropOf(R, 'common', ['salvage', 'data'])];
  if (items[1].kind === 'salvage' || items[1].kind === 'data') items[1] = { kind: 'lumite', amount: 3, grade: 'common' };
  for (let i = 0; i < Math.round(stat(R, 'shopExtra', 0)); i++) items.push(Object.assign({ kind: 'part', grade: 'good' }, randomPart(R, parts(items))));
  items.forEach(o => { o.price = Math.max(1, Math.round(priceOf(R, o) * 0.75)); });
  return { free: [], paid: stampOffers(items, 'p'), taken: false, trader: true };
}
function applyOffer(R, of) {
  if (of.kind === 'part') {
    if (R.ship.hold.length >= stat(R, 'holdSlots', 0)) { if (of.price > 0 || !of.grade) return { ok: false, why: 'hold full' }; const v = saleValue(R, of); R.ship.salvage += v; of.converted = v; return { ok: true, converted: v }; }
    R.ship.hold.push({ part: of.part, xp: of.xp || 0, up: null }); R.stats.partsFound++; if (of.bonus) R.ship.salvage += of.bonus;
  } else if (of.kind === 'salvage') R.ship.salvage += of.amount;
  else if (of.kind === 'lumite') R.ship.lumite = Math.min(stat(R, 'lumiteCap', 10), R.ship.lumite + of.amount);
  else if (of.kind === 'repair') R.ship.hull = Math.min(R.ship.hullMax, R.ship.hull + of.amount);
  else if (of.kind === 'data') { R.data += of.amount; R.stats.dataEarned += of.amount; }
  return { ok: true };
}
function applyRisk(R, k) {
  if (k.type === 'hull') { const floor = Math.ceil(R.ship.hullMax * 0.1); R.ship.hull = Math.max(Math.min(R.ship.hull, floor), R.ship.hull - k.amount); }
  else if (k.type === 'threat') R.threat = Math.min(100, R.threat + k.amount);
  else if (k.type === 'lumite') R.ship.lumite = Math.max(0, R.ship.lumite - k.amount);
  else if (k.type === 'part') { const L = C.canLose(R.ship); if (L.length) { k.slot = pick(R, L); R.ship.offline[k.slot] = { t: 0 }; } }   /* never the last weapon, nor a second one */
  return k;
}
function claim(R, offerId) {
  if ((R.phase !== 'offers' && R.phase !== 'refit') || !R.offers) return { ok: false, why: 'no offers' };
  const O = R.offers, free = O.free.find(o => o.id === offerId), paid = O.paid.find(o => o.id === offerId);
  if (free) {
    if (O.taken) return { ok: false, why: 'one free pick' };
    if (free.risk && free.risk.type === 'lumite' && R.ship.lumite < free.risk.amount) return { ok: false, why: 'not enough lumite' };
    const r = applyOffer(R, free);
    if (r.ok) { O.taken = true; if (free.risk) r.cost = applyRisk(R, free.risk); log(R, 'claim', { kind: free.kind, grade: free.grade, risk: free.risk && free.risk.type }); }
    return r; }
  if (paid) { if (paid.sold) return { ok: false, why: 'sold' }; if (R.ship.salvage < paid.price) return { ok: false, why: 'not enough salvage' }; const r = applyOffer(R, paid); if (r.ok) { R.ship.salvage -= paid.price; paid.sold = true; log(R, 'buy', { kind: paid.kind }); } return r; }
  return { ok: false, why: 'unknown offer' };
}
function after(R) {            // after an intercept, hand the choice back (the action is offered again, never started); otherwise move to the next cards
  if (R.cur && R.cur.type === 'intercept') { const rs = R.cur.resume || null; R.cur = null; R.offers = null; R.event = null; R.phase = 'choose'; R.resume = rs; return { ok: true, phase: 'choose', resume: rs }; }
  if (R.cur && R.cur.then) { const c = R.cur.then; R.cur.then = null; R.offers = null; return arrive(R, c); }
  return advance(R);
}
function leave(R) {            // leave an offers / event / trace screen and move on
  if (R.phase === 'event' && R.event && (R.event.done || R.event.kind === 'kael')) return eventNext(R);   /* a settled event still has somewhere to go */
  if (R.phase === 'offers' || R.phase === 'event') { R.offers = null; R.event = null; return after(R); }
  return { ok: false, why: 'nothing to leave' };
}
function advance(R) {
  if (R.over) return { ok: false };
  R.cur = null; R.offers = null; R.event = null;
  if (R.phase !== 'over' && (R.cards || []).some(c => !c.visited && (R.passage >= passages(R) || c.type === 'guardian' || c.type === 'gate'))) { regroup(R); return { ok: true, phase: 'choose' }; }   /* doubled back, or ran: the guardian, the gate and Kael are still waiting */
  if (R.passage >= passages(R)) return { ok: true, phase: R.phase };
  nextCards(R); return { ok: true, phase: 'choose' };
}
/* ---- events (content in run-events.js). R.event is a working copy: { id, kind, name, text, choices, stage, done }.
   A choice is paid, rolled and settled at once; `done` holds what to show, and eventNext moves on (second beat, fight, trace picks, next passage) ---- */
function openEvent(R, id, stage) {
  const e = EV.open(R, id, stage) || EV.open(R, 'dead_relay'); R.event = e; R.phase = 'event';
  if (!stage) { EV.mark(R, e); R.stats.events = (R.stats.events || 0) + 1; }
  return { ok: true, phase: 'event' };
}
const threatPerHour = R => THREAT_PER_HOUR * stat(R, 'foldThreat', 1) * (1 + SECTOR_THREAT * ((R.sector || 1) - 1));
const hullFloor = R => Math.ceil(R.ship.hullMax * 0.1);
const RANKS = ['ENSIGN', 'LIEUTENANT', 'LT COMMANDER', 'COMMANDER'];
/* why a choice cannot be taken right now, or null */
function eventLock(R, ch) {
  const c = ch.cost || {}, n = ch.need || {}, sh = R.ship, pay = k => R.event && R.event.toll ? c[k] || 0 : EV.scaled(R, k, c[k] || 0);   /* a toll is the price as named */
  if (n.dept) { const o = R.officers[n.dept]; if (!o || !o.alive || o.level < (n.level || 0)) return (/^[eo]/.test(n.dept) ? 'NEEDS AN ' : 'NEEDS A ') + EV.DEPTS[n.dept].toUpperCase() + ' ' + RANKS[n.level || 0]; }
  if (n.slot && (!sh.fitted[n.slot] || sh.offline[n.slot])) return 'THE ' + slotById(n.slot).name.toUpperCase() + (/s$/.test(slotById(n.slot).name) ? ' ARE' : ' IS') + ' KNOCKED OUT';
  if (pay('salvage') > sh.salvage) return 'NOT ENOUGH SALVAGE';
  if (pay('lumite') > sh.lumite + 1e-9) return 'NOT ENOUGH LUMITE';
  if (pay('data') > R.data) return 'NOT ENOUGH DATA';
  if (c.hull && sh.hull - c.hull < hullFloor(R)) return 'THE HULL WOULD NOT TAKE IT';
  return null;
}
/* the exact price, gain and risk of a choice, as text, from the same numbers eventChoice uses */
const gateLate = R => R.passage >= guardianAt(R) - 1, GATE_LATE = 4;   /* the bearing is no use one passage from the guardian: it becomes a little less threat */
function eventPreview(R, ch) {
  const c = ch.cost || {}, w = ch.reward || {}, k = ch.risk, cost = [], gain = [], N = { salvage: 'SALVAGE', lumite: 'LUMITE', data: 'DATA', hull: 'HULL' };
  const line = (o, sign) => Object.keys(N).filter(x => o[x]).map(x => { const n = R.event && R.event.toll ? o[x] : EV.scaled(R, x, o[x]); return sign + n + ' ' + N[x]; });
  line(c, '-').forEach(t => cost.push(t));
  if (c.hours) cost.push((c.hours === 0.5 ? 'HALF AN HOUR' : c.hours === 1 ? '1 HOUR' : c.hours + ' HOURS') + ', THREAT +' + Math.max(1, Math.round(c.hours * threatPerHour(R))));
  if (c.threat) cost.push('THREAT +' + c.threat);
  line(w, '+').forEach(t => gain.push(t));
  if (w.part) gain.push('A SHIP PART');
  if (w.gate && !gateLate(R)) gain.push('GATE BEARING, NEXT CONTACT'); else if (w.gate) gain.push('THREAT -' + (GATE_LATE - (w.threat || 0)));
  if (w.threat && !(w.gate && gateLate(R))) gain.push('THREAT ' + w.threat);
  Object.keys(w.xp || {}).forEach(d => gain.push(EV.DEPTS[d].toUpperCase() + ' XP +' + w.xp[d]));
  const foeName = f => { const e = D.ENEMIES[R.event && R.event.toll ? R.event.foe : EV.foe(R, f, D.ENEMIES)]; return e ? e.name.toUpperCase() : 'HOSTILE'; };
  let risk = null;
  if (k) { const p = k.penalty || {}, L = line(p, '-'); if (p.part) L.push('A PART IS KNOCKED OUT'); if (p.threat) L.push('THREAT +' + p.threat); if (k.fight) L.push('A FIGHT, ' + foeName(k.fight)); risk = k.chance + '% IT FAILS: ' + (L.join(', ') || 'NOTHING GAINED'); }
  return { cost, gain, risk, fight: ch.fight ? 'STARTS A FIGHT: ' + foeName(ch.fight) : null, more: !!ch.next, lock: eventLock(R, ch) };
}
function giveXp(R, dept, n) {
  const o = R.officers[dept]; if (!o || !o.alive) return 0;
  o.xp += Math.round(n * (o.vet ? 1.5 : 1)); let up = 0; while (o.level < 3 && o.xp >= C.XP_LEVELS[o.level]) { o.level++; up++; }
  if (up) R.stats.promos = (R.stats.promos || 0) + up; return up;
}
function eventChoice(R, ix) {
  if (R.phase !== 'event' || !R.event) return { ok: false, why: 'no event' };
  if (R.event.toll) return tollChoice(R, ix);
  const E = R.event; if (E.done) return { ok: false, why: 'already decided' };
  const ch = E.choices[ix]; if (!ch) return { ok: false, why: 'no such choice' };
  const lock = eventLock(R, ch); if (lock) return { ok: false, why: lock.toLowerCase() };
  const cost = ch.cost || {}, rew = ch.reward || {}, sh = R.ship, sc = (k, o) => EV.scaled(R, k, o[k] || 0), got = [];
  if (ch.st) { R.stance = R.stance || {}; R.stance[ch.st] = (R.stance[ch.st] || 0) + 1; }
  sh.salvage -= sc('salvage', cost); sh.lumite = Math.max(0, Math.round((sh.lumite - sc('lumite', cost)) * 100) / 100); R.data -= sc('data', cost);
  if (cost.hull) sh.hull = Math.max(1, sh.hull - cost.hull);
  if (cost.threat) { R.threat = Math.min(100, R.threat + cost.threat); checkMarks(R); }
  if (cost.hours) passTime(R, cost.hours * 60, false);
  const bad = !!ch.risk && rnd(R) * 100 < ch.risk.chance, ups = [];
  if (bad) {
    const p = ch.risk.penalty || {};
    if (p.hull) { const r = applyRisk(R, { type: 'hull', amount: p.hull }); got.push('-' + r.amount + ' HULL'); }
    if (p.threat) { applyRisk(R, { type: 'threat', amount: p.threat }); checkMarks(R); got.push('THREAT +' + p.threat); }
    if (p.part) { const r = applyRisk(R, { type: 'part' }); if (r.slot) got.push('KNOCKED OUT: ' + slotById(r.slot).name.toUpperCase()); }
    ['salvage', 'lumite', 'data'].forEach(k => { if (!p[k]) return; const n = Math.min(sc(k, p), k === 'data' ? R.data : sh[k]); if (k === 'data') R.data -= n; else sh[k] -= n; got.push('-' + n + ' ' + k.toUpperCase()); });
  } else {
    if (rew.salvage) { const n = sc('salvage', rew); sh.salvage += n; got.push('+' + n + ' SALVAGE'); }
    if (rew.lumite) { const n = Math.max(0, Math.round((Math.min(stat(R, 'lumiteCap', 10), sh.lumite + rew.lumite) - sh.lumite) * 10) / 10); sh.lumite = Math.max(sh.lumite, Math.min(stat(R, 'lumiteCap', 10), sh.lumite + rew.lumite)); got.push(n < rew.lumite ? '+' + n + ' LUMITE, TANK FULL' : '+' + n + ' LUMITE'); }
    if (rew.data) { const n = sc('data', rew); R.data += n; R.stats.dataEarned += n; got.push('+' + n + ' DATA'); }
    if (rew.hull) { const n = Math.round(Math.min(sh.hullMax, sh.hull + rew.hull) - sh.hull); sh.hull = Math.min(sh.hullMax, sh.hull + rew.hull); got.push('+' + n + ' HULL'); }
    if (rew.part) { const pt = randomPart(R), r = applyOffer(R, Object.assign({ kind: 'part', grade: 'good', price: 0 }, pt)), nm = partById(pt.part).name.toUpperCase(); got.push(r.converted ? nm + ', HOLD FULL: +' + r.converted + ' SALVAGE' : nm + ' IN THE HOLD'); }
    if (rew.gate) { if (gateLate(R)) { R.threat = Math.max(0, R.threat - GATE_LATE); got.push('THREAT -' + GATE_LATE); } else { R.flags['gateRead' + R.sector] = 1; R.evChart = 1; got.push('GATE BEARING, NEXT CONTACT'); } }
    if (rew.threat) { R.threat = Math.max(0, R.threat + rew.threat); got.push('THREAT ' + rew.threat); }
    Object.keys(rew.xp || {}).forEach(d => { got.push(EV.DEPTS[d].toUpperCase() + ' XP +' + rew.xp[d]); if (giveXp(R, d, rew.xp[d])) ups.push(d); });
  }
  let rel = null; if (E.kind === 'person') rel = EV.relate(R, E, ix, ch);
  if (ch.key) (R.keys = R.keys || R.kael || []).push(ch.key);
  const fight = bad ? ch.risk.fight || null : ch.fight || null;
  log(R, 'event', { id: E.id, choice: ix, bad, stage: E.stage || null, label: ch.label });
  if (ch.next && !bad) { openEvent(R, E.id, ch.next); return { ok: true, bad: false, next: true, st: ch.st }; }
  E.done = { ix, label: ch.label, text: (bad ? ch.bad : ch.out) || (bad ? 'It goes badly.' : 'Done.'), bad, got, fight, st: ch.st || null, say: !bad && ch.say || null, ups, rel };
  return { ok: true, bad, done: E.done, st: ch.st };
}
function eventNext(R) {
  if (R.phase !== 'event' || !R.event) return { ok: false, why: 'no event' };
  const E = R.event, d = E.done; if (!d && (E.kind !== 'kael' || E.before)) return { ok: false, why: 'not decided yet' };
  if (d && d.fight) { R.event = null; return startFight(R, EV.foe(R, d.fight, D.ENEMIES), false); }
  if (E.before) { R.event = null; return startFight(R, RB.of(R).foe, true); }
  if (E.kind === 'kael') { R.event = null; R.offers = nodeOptions(R, 'trace'); R.phase = 'offers'; return { ok: true, phase: 'offers' }; }
  R.event = null; const a = after(R);
  if (R.evChart && R.phase === 'choose') { const c = R.cards.filter(x => x.p && !x.found).sort((x, y) => x.d - y.d)[0]; if (c) c.found = c.id = true; R.evChart = 0; }
  return a;
}

/* ---- ship management: hold, fit, repair, upgrade, refit. Never during a fight ---- */
const inFight = R => R.phase === 'fight';
function fitFromHold(R, holdIx, slotId) {
  if (inFight(R)) return { ok: false, why: 'not during a fight' };
  const h = R.ship.hold[holdIx]; if (!h) return { ok: false, why: 'no such item' };
  const old = R.ship.fitted[slotId], was = R.ship.offline[slotId], snap = JSON.stringify(R.ship);
  if (!C.fitPart(R.ship, slotId, h.part, h.xp, h.up)) return { ok: false, why: 'does not fit that slot' };
  R.ship.hold.splice(holdIx, 1); if (old) R.ship.hold.push(Object.assign({ part: old.part, xp: old.xp || 0, up: old.up == null ? null : old.up }, was ? { out: 1 } : {}));   /* it keeps what it learned, and a broken part stays broken */
  if (R.ship.hold.length > Math.max(stat(R, 'holdSlots', 0), JSON.parse(snap).hold.length)) { R.ship = JSON.parse(snap); return { ok: false, why: 'the hold would overflow' }; }
  if (h.out) R.ship.offline[slotId] = { t: 0 }; else delete R.ship.offline[slotId];
  return { ok: true, slot: slotId, part: h.part, old: old ? old.part : null };
}
/* weapons only: every other slot always holds something */
function takeOff(R, slotId) {
  if (inFight(R)) return { ok: false, why: 'not during a fight' };
  const q = R.ship.fitted[slotId]; if (!C.isGun(slotId)) return { ok: false, why: 'only weapons come off' }; if (!q) return { ok: false, why: 'nothing there' };
  if (!Object.keys(R.ship.fitted).some(s => C.isGun(s) && s !== slotId && !R.ship.offline[s])) return { ok: false, why: 'the last working weapon stays' };
  if (R.ship.hold.length >= stat(R, 'holdSlots', 0)) return { ok: false, why: 'hold full' };
  const out = R.ship.offline[slotId]; delete R.ship.fitted[slotId]; delete R.ship.offline[slotId]; R.ship.hold.push(Object.assign({ part: q.part, xp: q.xp || 0, up: q.up == null ? null : q.up }, out ? { out: 1 } : {})); return { ok: true };
}
function saleValue(R, h) { return Math.max(1, Math.round((PART_VALUE / 2 + (h.up != null ? 2 : 0)) * (1 + stat(R, 'partSale', 0)) * (h.out ? 0.5 : 1))); }
function sellHold(R, holdIx) {
  const h = R.ship.hold[holdIx]; if (!h || inFight(R)) return { ok: false, why: h ? 'not during a fight' : 'no such item' };
  const value = saleValue(R, h); R.ship.hold.splice(holdIx, 1); R.ship.salvage += value; return { ok: true, value };
}
/* a part that has learned enough (xp 1) earns one upgrade out of two, and keeps it */
const partReady = C.partReady;
function upgradePart(R, slotId, ix) {
  if (inFight(R)) return { ok: false, why: 'not during a fight' };
  const q = R.ship.fitted[slotId]; if (!q) return { ok: false, why: 'nothing there' }; if (q.up != null) return { ok: false, why: 'already upgraded' }; if (!partReady(q)) return { ok: false, why: 'not ready' }; if (ix !== 0 && ix !== 1) return { ok: false, why: 'no such upgrade' };
  const was = R.ship.hullMax; q.up = ix; q.xp = 1; C.refreshHull(R.ship); if (R.ship.hullMax > was) R.ship.hull += R.ship.hullMax - was;
  log(R, 'upgrade', { slot: slotId, part: q.part, up: ix }); R.stats.upgrades = (R.stats.upgrades || 0) + 1; return { ok: true, upgrade: partById(q.part).up[ix] };
}
function repairCost(R) { return Math.max(1, Math.round(stat(R, 'repairCost', 0))); }
/* repairs the Sickbay still does for nothing this sector */
function freeRepairs(R) { return Math.max(0, Math.round(stat(R, 'freeRepair', 0)) - (R.flags['freeRepair' + R.sector] || 0)); }
function repairPart(R, slotId) {
  if (inFight(R)) return { ok: false, why: 'not during a fight' };
  if (!R.ship.offline[slotId]) return { ok: false, why: 'nothing wrong with it' };
  const free = freeRepairs(R) > 0, c = free ? 0 : repairCost(R);
  if (R.ship.salvage < c) return { ok: false, why: 'not enough salvage' };
  R.ship.salvage -= c; if (free) R.flags['freeRepair' + R.sector] = (R.flags['freeRepair' + R.sector] || 0) + 1; delete R.ship.offline[slotId]; return { ok: true, cost: c };
}
/* the refit gate. tune: time on the bench, half of what a part needs to earn its upgrade */
const TUNE_COST = 6, TUNE_XP = 0.5;
const tuneCost = (R, sl) => { const q = R.ship.fitted[sl]; return !q || q.up != null || partReady(q) ? null : TUNE_COST; };
function refit(R, what, arg) {
  if (R.phase !== 'refit') return { ok: false, why: 'not at a gate' };
  const pay = c => { if (R.ship.salvage < c) return false; R.ship.salvage -= c; return true; }, poor = { ok: false, why: 'not enough salvage' };
  if (what === 'hull') { if (!pay(repairCost(R))) return poor; R.ship.hull = Math.min(R.ship.hullMax, R.ship.hull + 50); return { ok: true }; }
  if (what === 'lumite') { if (!pay(3)) return poor; R.ship.lumite = Math.min(stat(R, 'lumiteCap', 10), R.ship.lumite + 5); return { ok: true }; }
  if (what === 'tune') { const c = tuneCost(R, arg), q = R.ship.fitted[arg]; if (c == null) return { ok: false, why: 'nothing to tune' }; if (!pay(c)) return poor; q.xp = Math.min(1, (q.xp || 0) + TUNE_XP); return { ok: true, ready: partReady(q) }; }
  return { ok: false, why: 'unknown refit' };
}
function leaveGate(R) {
  if (R.phase !== 'refit') return { ok: false };
  R.offers = null; R.sector++; R.passage = 0; R.cur = null; R.gateDir = null; R.flags['threatFold' + R.sector] = 0;
  R.origin = [0, 0, 0]; R.pos = [0, 0, 0]; R.trail = [[0, 0, 0]]; R.world = [];
  R.threat = Math.max(SECTOR_START * (R.sector - 1), R.threat * SECTOR_CARRY); R.marks = 0; R.intercept = null; R.resume = null;   /* playtest: the gate is a clean break; the Rearguard re-forms behind you and closes faster each sector */
  log(R, 'sector', { sector: R.sector }); emit(R, 'sector.gate', { sector: R.sector }); nextCards(R); return { ok: true, phase: 'choose' };
}

/* ---- end ---- */
function endRun(R, result, why) {
  R.over = result; R.why = why; R.phase = 'over'; R.fight = null;
  const lost = Object.keys(R.officers).length - Object.keys(R.officers).filter(d => R.officers[d].alive).length;
  R.score = Math.round((R.sector - 1) * 100 + R.stats.won * 10 + R.stats.dataEarned + (result === 'won' ? 300 : 0) + Math.round(R.ship.hull / 4));
  log(R, 'end', { result }); emit(R, 'run.end', { result });
}
/* power routing lands at once (playtest): free outside combat; in combat you set it on your turn, before you act */
function setPower(R, p) {
  R.pendPower = null;
  if (R.fight && !R.fight.over) { const r = C.setPower(R.fight, p); if (r.ok) R.power = R.fight.power; return r; }
  const f = pseudoFight(R); f.power = Object.assign({}, R.power); const r = C.setPower(f, p);
  if (!r.ok) return r;
  R.power = Object.assign({}, f.power); return { ok: true };
}
function applyPending(R) {
  if (!R.pendPower) return false;
  const p = R.pendPower; R.pendPower = null;
  if (R.fight) { if (!C.setPower(R.fight, p).ok) return false; R.power = R.fight.power; return true; }   /* the fight and the Run share one power object */
  const f = pseudoFight(R); f.power = Object.assign({}, R.power); if (!C.setPower(f, p).ok) return false;
  R.power = Object.assign({}, f.power);
  return true;
}
function redAlertPower(R) {
  R.pendPower = null;
  const f = pseudoFight(R); f.power = Object.assign({}, R.power);
  if (C.setPower(f, DEFENCE).ok) R.power = Object.assign({}, f.power);
}
/* ship time passes; threat follows it (idle time counts for less) */
function passTime(R, minutes, idle, quiet) {
  if (R.over || !(minutes > 0)) return;
  R.shipMin = (R.shipMin || 0) + minutes; if (quiet) return;   /* inside a dust cloud nobody can follow us */
  if (!R.flags['threatFold' + R.sector] && stat(R, 'quietStart', 0)) return;   /* Silent: nothing builds until the first fold of the sector is done */
  R.threat = Math.min(100, R.threat + minutes / 60 * THREAT_PER_HOUR * (idle ? IDLE_THREAT : 1) * stat(R, 'foldThreat', 1) * (1 + SECTOR_THREAT * ((R.sector || 1) - 1)));
  checkMarks(R);
}
/* ---- intercepts (core loop step 5): a crossed threat mark sends the Rearguard. It shows as a fast blip aft,
   and reaches you on your next scan or fold. That action waits until the fight is over and is then offered again. ---- */
/* the Rearguard sends Kael's own ships, and the third intercept sends the heaviest of them (step 7b) */
function interceptFoe(R, idx) { const H = RB.of(R).hunters || REARGUARD, L = H[R.sector] || H[1]; return L[Math.max(0, Math.min(L.length - 1, idx))]; }
function checkMarks(R) {
  if (R.over || R.intercept) return null;
  let idx = -1; MARKS.forEach((m, i) => { if (i >= R.marks && R.threat >= m) idx = i; });
  if (idx < 0 && R.threat >= 100) idx = 2;
  if (idx < 0) return null;
  R.marks = Math.max(R.marks, Math.min(3, idx + 1));
  const n = unit(R.nose || [1, 0, 0]), p = [-n[0] * 6.5, -n[1] * 6.5, -n[2] * 6.5 + 0.8];
  const grace = Math.round(role(R, 'grace', 0)) + (perk(R, 'earlyWarn') ? 1 : 0);
  R.intercept = { idx, foe: interceptFoe(R, idx), p, warned: false, at: R.shipMin || 0, grace, graceMax: grace };
  log(R, 'interceptWarn', { idx }); emit(R, 'intercept.warn', { idx });
  return R.intercept;
}
function meetIntercept(R, resume) {
  const I = R.intercept; if (!I || R.over || R.phase !== 'choose') return null;
  if (I.grace > 0) { I.grace--; const n = unit(R.nose || [1, 0, 0]), k = 6.5 * (I.grace + 1) / (I.graceMax + 1) + 1.5; I.p = [-n[0] * k, -n[1] * k, -n[2] * k + 0.8]; I.closer = true; log(R, 'interceptCloser', { left: I.grace }); return { ok: true, slipped: true, closer: true }; }
  R.intercept = null;
  R.stats.hunts++; R.cur = { type: 'intercept', hunt: I.idx, resume: resume || null };
  const r = startFight(R, I.foe, false, I.idx);
  return Object.assign(r, { intercept: true, idx: I.idx });
}
/* faster folds burn more lumite: fold 5 costs the card's base, fold 9 about 2.4 times, fold 2 about a quarter */
/* ---- scan navigation (navigation rework, 2026-12-28) ----
   Each passage is a small volume centred on the ship (light years). Places have real positions. A scan is one pulse, out in every
   direction: whatever is inside its reach goes on the chart, and what is close (or was seen before) gets a name. No aiming and no
   dice. A second pulse carries further, and a pulse is never wasted: if nothing new is in reach it still finds the nearest. */
const PULSE_STEP = 0.5, ID_SHARE = 0.55;
const LEAN = 1.5;   /* how hard places lean toward the gate (0: anywhere, 2: nearly straight ahead). The chart reads left to right, so nothing new lies behind */
const BAND = { contact: [3, 9], outpost: [3, 9], shop: [3, 7], wreck: [2, 7], anomaly: [2, 7], trace: [2, 6], guardian: [4, 6], gate: [5, 7] };
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const angDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
function randDir(R, flat) { const az = rnd(R) * Math.PI * 2, el = (flat ? 0.35 : (rnd(R) < 0.8 ? 1 : 2.2) * (Math.PI / 3)) * (rnd(R) - 0.5); return [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]; }
function placeCards(R, cards) {
  const gd = R.gateDir || (R.gateDir = randDir(R, true)); R.nose = unit([gd[0], gd[1], 0]);   /* the bow points at the gate; the hunters come up behind */
  const placed = [];
  cards.forEach((c, i) => {
    const b = BAND[c.type] || [3, 8];
    let p = null;
    for (let t = 0; t < 60 && !p; t++) {
      const along = c.type === 'gate' || c.type === 'guardian';
      const rd = randDir(R, false), dir = along ? unit([gd[0] + (rnd(R) - 0.5) * 0.3, gd[1] + (rnd(R) - 0.5) * 0.3, gd[2]]) : unit([gd[0] * LEAN + rd[0], gd[1] * LEAN + rd[1], gd[2] * LEAN + rd[2] * 0.35]);   /* a general direction, not a tube */
      const d = i === 0 && !along ? 2.6 + rnd(R) * 2 : b[0] + rnd(R) * (b[1] - b[0]);
      const q = [dir[0] * d, dir[1] * d, dir[2] * d];
      if (placed.some(o => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < 2)) continue;
      if (i === 1 && placed.length && Math.abs(Math.atan2(q[1], q[0]) - Math.atan2(placed[0][1], placed[0][0])) < 0.5) continue;   /* spread: the second contact sits well apart */
      p = q;
    }
    if (!p) { const s = i % 2 ? 1 : -1, dir = unit([gd[0] - gd[1] * 0.8 * s, gd[1] + gd[0] * 0.8 * s, gd[2]]), d = b[0] + 1; p = [dir[0] * d, dir[1] * d, dir[2] * d]; }
    placed.push(p);
    c.p = p.map(x => Math.round(x * 100) / 100); c.d = Math.round(Math.hypot(p[0], p[1], p[2]) * 100) / 100;
    c.fuel = Math.round(c.fuel * Math.max(0.5, Math.min(1.8, c.d / 5)) * 100) / 100;   /* lumite follows distance */
    const auto = c.type === 'gate' || c.type === 'guardian';   /* Navigation fixes the gate (and its guardian) for the last passages of a sector */
    c.found = auto; c.id = auto;
  });
}
function scanReach(R) { return (4 + (R.power.sensors || 0) * 0.12 + stat(R, 'scanRange', 0)) * role(R, 'reach', 1) * (1 + PULSE_STEP * (R.pulses || 0)); }
function scanMinutes(R) { return Math.max(5, Math.round(60 * 0.42 * Math.sqrt(30 / Math.max(10, R.power.sensors || 10)) * role(R, 'scanTime', 1) * (R.pulses && perk(R, 'rescanHalf') ? 0.5 : 1))); }
function scanPreview(R) { const reach = scanReach(R); return { scanMin: scanMinutes(R), reach: Math.round(reach * 10) / 10, names: Math.round((reach * ID_SHARE + role(R, 'idNear', 0)) * 10) / 10, half: !!(R.pulses && perk(R, 'rescanHalf')) }; }
function scan(R, opts) {
  opts = opts || {};
  if (R.over) return { ok: false, why: 'run over' };
  if (R.phase !== 'choose') return { ok: false, why: 'not now' };
  if (!opts.noIntercept) { const ic = meetIntercept(R, { kind: 'scan' }); if (ic && !ic.slipped) return ic; }
  R.resume = null;
  applyPending(R);   /* a scan is a turn: a queued reroute lands now */
  const pv = scanPreview(R), reach = scanReach(R), hits = [];
  passTime(R, pv.scanMin, false);
  R.cards.forEach((c, ix) => {
    if (!c.p || c.id || c.d > reach) return;
    if (c.found) { c.id = true; hits.push({ ix, identified: true }); return; }
    c.found = true; c.id = names(R, c, reach); hits.push({ ix, identified: false, named: c.id });
  });
  if (!hits.length) { const near = R.cards.map((c, ix) => ({ c, ix })).filter(o => o.c.p && !(o.c.found && o.c.id)).sort((a, b) => a.c.d - b.c.d)[0]; if (near) { const was = near.c.found; near.c.found = true; near.c.id = !!was; hits.push({ ix: near.ix, identified: !!was, named: near.c.id }); } }
  R.pulses = (R.pulses || 0) + 1; R.stats.scans = (R.stats.scans || 0) + 1;
  hits.sort((a, b) => R.cards[a.ix].d - R.cards[b.ix].d);
  log(R, 'scan', { found: hits.length }); emit(R, 'scan.done', { hits });
  const lit = Math.max(pv.reach, hits.length ? R.cards[hits[hits.length - 1].ix].d : 0); R.seen = Math.max(R.seen || 0, lit);   /* how far out the chart is lit */
  return { ok: true, hits, empty: !hits.length, scanMin: pv.scanMin, reach: lit };
}
function names(R, c, reach) { return c.d <= reach * ID_SHARE + role(R, 'idNear', 0) || c.type === 'shop' || (perk(R, 'idClose') && c.d <= 3) || (role(R, 'faintId', 0) > 0 && (c.type === 'wreck' || c.type === 'anomaly' || c.type === 'trace')); }

/* ---- what lies between: a patch of space on the straight line to somewhere. Fly through and take what it does, or go round and
   pay in distance. Drawn from a seed of their own, so they never move the Run's other dice. Positions are on the chart's own
   axes: along the line to the gate, and to the side of it. ---- */
const ZONES = {
  wreckage: { id: 'wreckage', name: 'Wreckage field', hull: 7, text: 'Scrapes the hull.' },
  dust: { id: 'dust', name: 'Dust cloud', fuel: 1.5, quiet: 1, text: 'The hunters lose our trail, but the drive burns more lumite.' },
  turrets: { id: 'turrets', name: 'Old gate turrets', hull: 10, text: 'They still shoot.' },
  shear: { id: 'shear', name: 'Gravity shear', hull: 8, fuel: 0.5, text: 'It drags us along for half the lumite, and strains the hull.' } };
const ZONE_BY = { 1: ['wreckage', 'dust'], 2: ['wreckage', 'wreckage', 'dust'], 3: ['dust', 'dust', 'wreckage'], 4: ['turrets', 'dust', 'turrets'], 5: ['shear', 'shear', 'dust'] };
const ROUND = 1.4;   /* how much longer the way round is */
function chartAt(R, p) { const g = R.gateDir || [1, 0, 0], l = Math.hypot(g[0], g[1]) || 1, a = g[0] / l, b = g[1] / l; return [p[0] * a + p[1] * b, p[0] * b - p[1] * a]; }
function makeZones(R) {
  let h = hashStr(R.seed + ':zones:' + R.sector + ':' + R.passage) || 1; const r = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9E3779B9 >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  R.zones = []; if (R.sector === 1 && R.passage === 1) return;   /* the first pick of a Run is a plain one */
  const kinds = ZONE_BY[R.sector] || ZONE_BY[1], cards = R.cards.filter(c => c.p && !c.old && c.d >= 3.2), want = r() < 0.2 ? 0 : cards.length > 1 && r() < 0.4 ? 2 : 1;
  for (let n = 0; n < want && cards.length; n++) {
    const c = cards.splice(Math.floor(r() * cards.length), 1)[0], q = chartAt(R, c.p), t = 0.42 + r() * 0.18, rad = Math.round(Math.min(1.25, c.d * 0.2 + r() * 0.2) * 100) / 100;
    const z = { k: kinds[Math.floor(r() * kinds.length)], x: q[0] * t, y: q[1] * t, r: rad };
    if (R.zones.some(o => Math.hypot(o.x - z.x, o.y - z.y) < o.r + z.r + 0.2) || R.cards.some(o => { if (!o.p) return false; const w = chartAt(R, o.p); return Math.hypot(w[0] - z.x, w[1] - z.y) < z.r + 0.35; })) continue;
    z.x = Math.round(z.x * 100) / 100; z.y = Math.round(z.y * 100) / 100; R.zones.push(z);
  }
}
/* the ways to a place: straight there, and round the outside when something is in the way */
function routes(R, ix) {
  const c = R.cards[ix]; if (!c) return [];
  const out = [{ id: 'direct', d: c.d || 5, fuel: 1, hull: 0, quiet: 0, zone: null }]; if (!c.p) return out;
  const q = chartAt(R, c.p), L2 = q[0] * q[0] + q[1] * q[1] || 1, zi = (R.zones || []).findIndex(z => { const t = Math.max(0, Math.min(1, (z.x * q[0] + z.y * q[1]) / L2)); return Math.hypot(q[0] * t - z.x, q[1] * t - z.y) < z.r * 0.85; });
  if (zi < 0) return out;
  const Z = ZONES[R.zones[zi].k], ext = 1 + (ROUND - 1) * (perk(R, 'shortWay') ? 0.5 : 1) * role(R, 'turnTime', 1), D = out[0];
  D.zone = zi; D.kind = Z.id; D.fuel = Z.fuel || 1; D.quiet = Z.quiet || 0; D.hull = Z.hull ? Math.round((Z.hull + 2 * R.sector) * (Z.id === 'wreckage' && perk(R, 'softTouch') ? 0.5 : 1)) : 0;
  out.push({ id: 'round', d: Math.round((c.d || 5) * ext * 100) / 100, fuel: Math.round(ext * 100) / 100, hull: 0, quiet: 0, zone: zi, kind: Z.id });
  return out;
}
/* lumite for a trip: the place, the way there and the speed */
function fuelFor(R, ix, factor, id) { const c = R.cards[ix]; return Math.round(c.fuel * routeOf(R, ix, id).fuel * foldFuelMult(factor) * 100) / 100; }
const leastFuel = (R, ix, factor) => Math.min(...routes(R, ix).map(w => fuelFor(R, ix, factor, w.id)));
const routeOf = (R, ix, id) => { const L = routes(R, ix); return L.find(r => r.id === id) || L[0]; };
/* threat a trip adds, by the same clock passTime runs on */
function threatFor(R, minutes, quiet) { return quiet || (!R.flags['threatFold' + R.sector] && stat(R, 'quietStart', 0)) ? 0 : minutes / 60 * THREAT_PER_HOUR * stat(R, 'foldThreat', 1) * (1 + SECTOR_THREAT * ((R.sector || 1) - 1)); }
function foldFuelMult(factor) { if (!(factor > 0)) return 1; return Math.max(0.25, Math.min(2.5, Math.pow(factor / 5, 1.5))); }
/* ship minutes a fold takes: distance over fold speed (the UI's transit runs on the same curve, so real seconds are about minutes / 0.41) */
function foldMinutes(R, d, factor) { return 410.9 * d / (Math.pow(Math.max(1, factor || 5), 10 / 3) * role(R, 'foldSpeed', 1)); }
function save(R) { return JSON.stringify(R); }
function restore(s) { const R = JSON.parse(s); if (R.v !== VERSION) throw new Error('old save'); if (R.fight) { R.ship = R.fight.ship; R.officers = R.fight.officers; R.power = R.fight.power; }   /* one ship again, not two copies */ return R; }

const api = { PLANS, planOf, passages, beatAt, guardianAt, gateAt, traceAt, shopAt, hazard, foldMinutes, interceptFoe, REARGUARD, DIFFICULTY, OPERK, role, perk, meetIntercept, checkMarks, scan, scanPreview, scanReach, scanMinutes, ZONES, routes, routeOf, fuelFor, leastFuel, chartAt, threatFor, passTime, applyPending, foldFuelMult, THREAT_PER_HOUR, SECTOR_THREAT, IDLE_THREAT, DEFENCE, combatDrop, on, emit, HOOKS, GRADES, lootBonus, rollGrade, dropOf, nodeOptions, shopStock, reroll, rerollCost, tuneCost, gateTeam, TUNE_COST, TUNE_XP, VERSION, SECTORS, SHIPS: D.SHIPS, MARKS, GUARDIANS, guardianFoe, CONTACTS, ANOMALIES, newRun, cardIntel, fold, resolveFight, claim, leave, eventChoice, eventNext, eventPreview, eventLock, openEvent, fitFromHold, takeOff, sellHold, sellFromHold: sellHold, saleValue, upgradePart, partReady, partPreview, partWeight, begun, favourOf, freeRepairs, repairPart, refit, leaveGate, setPower, save, restore, stat, endRun, repairCost, foldCost };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RunMap = api;
})(typeof window !== 'undefined' ? window : globalThis);

