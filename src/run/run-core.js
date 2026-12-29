
/* Pathfinder Watchstation v0.2 - Run combat core (R1, turn rework R2d). Turn based, no timers, no DOM.
   Each round both sides pick blind (the enemy's pick is rolled at the round's start and hidden until scanned). Moves resolve by
   priority (flee +2, brace +1, the rest 0), then by speed (faster first, a tie goes to the player). One action each, no extra turns.
   A side that is destroyed does not act. Free officer orders are applied before the pick.
   All state is plain JSON (save per combat turn). The RNG is seeded and its state lives in the fight object.
   Every number is a placeholder for the sim. */
(function (root) {
'use strict';
const D = (typeof require !== 'undefined') ? require('./run-data.js') : root.RunData;
const PIP = 20;
const REPAIRS_MAX = 3;
const ARC_CAP = 45, ARC_REGEN = 5;   // placeholders: per-arc screen capacity and regen per turn                       // enemy screen pip = 20 points
const ARCS = ['fore', 'aft', 'port', 'stbd'];
const RANGES = ['long', 'standard', 'close'];
const XP_LEVELS = [8, 20, 40];        // XP needed for level 1, 2, 3
const ORDERS = { engineering:'reroute', operations:'dodge', science:'weakpoint', security:'alpha', medical:'triage' };
const RP = (typeof require !== 'undefined') ? require('./run-parts.js') : root.RunParts;
const slotById = RP.slotById, partById = id => RP.byId[id], isGun = sl => /^w[1-4]$/.test(sl);
/* which slots can touch a stat at all, so stat() skips the rest: a balance report asks it millions of times */
const KEY_SLOTS = {}, touch = (e, sl) => { (KEY_SLOTS[e.key] = KEY_SLOTS[e.key] || {})[sl] = 1; };
[D.SLOT_BASE, D.SLOT_OUT].forEach(T => Object.keys(T).forEach(sl => T[sl].forEach(e => touch(e, sl))));
D.PARTS.forEach(p => { if (p.slot !== 'weapon') p.fx.base.concat(p.fx.up[0], p.fx.up[1]).forEach(e => touch(e, p.slot)); });
const KEY_LIST = {}; Object.keys(KEY_SLOTS).forEach(k => { KEY_LIST[k] = Object.keys(KEY_SLOTS[k]); });
const CORE_STAT = {}; D.SHIP.forEach(e => { CORE_STAT[e.key] = e.v; });
const SHIP_BY = {}; D.SHIPS.forEach(x => { SHIP_BY[x.id] = x; });
const hazardById = id => id ? Object.keys(D.HAZARDS).map(k => D.HAZARDS[k]).find(h => h.id === id) || null : null;
const hazFx = f => { const h = f.hz && hazardById(f.hz); return h ? h.fx : {}; };

/* ---------- rng (mulberry32, state kept in the fight) ---------- */
function rnd(f) { let t = (f.rng += 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const roll = (f, pct) => rnd(f) * 100 < pct;
/* streak-free chance (step 7a): each kind of roll keeps a running total that starts at a random point, so an 80% shot
   hits exactly 4 times in 5 over a fight, in an unpredictable order, and never misses three times running by bad luck */
function luck(f, key, pct) { f.luck = f.luck || {}; let a = f.luck[key]; if (a == null) a = rnd(f); a += Math.max(0, Math.min(100, pct)) / 100; const hit = a >= 1; if (hit) a -= 1; f.luck[key] = a; return hit; }
const pick = (f, arr) => arr[Math.floor(rnd(f) * arr.length)];

/* ---------- ship and officers ---------- */
function newShip(id) {
  const K = SHIP_BY[id] || D.SHIPS[0], fitted = {};
  D.SLOTS.forEach(s => { if (K.fitted[s.id]) fitted[s.id] = { part: K.fitted[s.id], xp: 0, up: null }; });
  return { id: K.id, fitted, offline: {}, hullBase: K.hull, hullMax: K.hull, hull: K.hull, lumite: 10, salvage: 10, unlocked: ['w1', 'w2'], hold: [] };
}
function newOfficers() { const o = {}; Object.keys(D.DEPT).forEach(d => o[d] = { level: 0, xp: 0, alive: true }); return o; }
const slotOpen = (ship, id) => { const s = slotById(id); return !!s && (!s.unlock || ship.unlocked.indexOf(id) >= 0); };
function slotsAvailable(ship) { return D.SLOTS.filter(s => !s.unlock || ship.unlocked.indexOf(s.id) >= 0); }
/* plating with the Thicker upgrade makes the hull bigger; taking it off never leaves more hull than the ship can hold */
function refreshHull(ship) {
  let n = ship.hullBase || 200; Object.keys(ship.fitted).forEach(sl => { const q = ship.fitted[sl], p = partById(q.part); if (q.up != null) p.fx.up[q.up].forEach(e => { if (e.key === 'hullMax') n += e.v; }); });
  ship.hullMax = n; ship.hull = Math.min(ship.hull, n);
}
function fitPart(ship, slotId, partId, xp, up) {
  if (!RP.fits(partId, slotId) || !slotOpen(ship, slotId)) return false;
  ship.fitted[slotId] = { part: partId, xp: Math.min(1, xp || 0), up: up === 0 || up === 1 ? up : null }; refreshHull(ship); return true;
}
/* ---- parts learn from what they do: xp 0 to 1, and at 1 the player picks one of two upgrades (RunMap.upgradePart) ---- */
const partReady = q => !!q && q.up == null && (q.xp || 0) >= 1 - 1e-9;
function partGain(ship, amounts, officers) {   /* amounts: { slot: n } or a number for every working part. A ranked officer teaches their own department's parts faster, a quarter more a rank */
  const ups = [];
  Object.keys(ship.fitted).forEach(sl => {
    const q = ship.fitted[sl], n = typeof amounts === 'number' ? amounts : amounts[sl]; if (!q || !(n > 0) || q.up != null || ship.offline[sl] || partReady(q)) return;
    const o = officers && officers[slotById(sl).department];
    q.xp = Math.min(1, Math.round(((q.xp || 0) + n * (o && o.alive ? 1 + 0.25 * (o.level || 0) : 1)) * 1000) / 1000);
    if (partReady(q)) { q.xp = 1; ups.push({ slot: sl, part: q.part, ready: true }); }
  });
  return ups;
}
/* ---- team links: 2 or 3 working parts of one team ---- */
function teamCount(ship, team) { let n = 0; for (const sl in ship.fitted) if (partById(ship.fitted[sl].part).team === team && !ship.offline[sl]) n++; return n; }
const linked = (f, team, n) => teamCount(f.ship, team) >= n;
function links(ship) { return Object.keys(RP.TEAMS).map(t => ({ team: t, name: RP.TEAMS[t].name, count: teamCount(ship, t) })).filter(x => x.count).map(x => Object.assign(x, { n: x.count >= 3 ? 3 : x.count >= 2 ? 2 : 0 })); }
function link(f, team, n, text, d) { return log(f, 'link', Object.assign({ team, n, text }, d || {})); }

/* ---------- fight state ---------- */
function start(ship, officers, enemyId, seed, power, opts) {
  opts = opts || {};
  const E = D.ENEMIES[enemyId]; if (!E) throw new Error('unknown enemy ' + enemyId);
  const f = {
    v: 3, rng: (seed >>> 0) || 1, hpScale: opts.hp || 1, dmgScale: opts.dmg || 1, turn: 0, over: null, ship, officers, enemyId, range: 'standard',
    power: power || { propulsion: 25, shields: 25, sensors: 25, weapons: 25 },
    hz: opts.hz || null, sig: opts.sig || null,      // the sector's hazard (id) and a guardian's signature (sector number)
    boosts: [],                                  // reroute surges {ch, v, turns}
    arcs: { fore: 0, aft: 0, port: 0, stbd: 0 },
    enemy: { hull: Math.round(E.hull * (opts.hp || 1)), hullMax: Math.round(E.hull * (opts.hp || 1)), screen: 0, screenMax: 0, armour: E.armourPips, speed: E.speed, dodge: E.dodge,
             intent: null, scanned: 0, mark: null, down: 0, noRegen: 0, closed: false, repaired: 0 },
    brace: null, weapons: {}, orders: {}, used: {}, flags: {}, casualty: null, protectedCasualty: false, use: {},
    offlineCount: 0, hitsTaken: 0, shotsFired: 0, xp: { engineering: 0, operations: 0, science: 0, security: 0, medical: 0 }, log: []
  };
  Object.keys(ship.offline).forEach(sl => { ship.offline[sl] = { t: 0 }; });
  const cap = stat(f, 'screenCap', 1) * ARC_CAP, over = ship.coil ? stat(f, 'overfill', 0) : 0; delete ship.coil;   /* a Coil Drive charges them on the way in */
  ARCS.forEach(a => f.arcs[a] = cap * (1 + over)); if (over) f.overfill = over;
  /* traits (step 7b) reshape this enemy */
  const TT = (opts.traits || []).map(t => D.TRAITS[t]).filter(Boolean);
  f.enemy.acc = E.accuracy; f.enemy.traits = TT.map(t => t.id); f.enemy.boarders = 0; f.enemy.scanCut = 0;
  let pips = E.screenPips, repairW = 0;
  TT.forEach(t => { const m = t.mod; f.enemy.armour += m.armour || 0; f.enemy.speed += m.speed || 0; f.enemy.dodge += m.dodge || 0; f.enemy.acc += m.acc || 0; f.dmgScale *= m.dmgMul || 1;
    pips += m.screen || 0; repairW += m.repairW || 0; f.enemy.scanCut += m.scanCut || 0; f.enemy.boarders += m.boarders || 0; });
  if (repairW) { f.enemy.intents = E.intents.map(i => Object.assign({}, i)); const rp = f.enemy.intents.find(i => i.id === 'repair'); if (rp) rp.w += repairW; else f.enemy.intents.push({ id: 'repair', w: repairW }); }
  if (opts.name) f.enemy.name = opts.name;
  f.enemy.screenMax = pips * PIP * stat(f, 'enemyScreenCap', 1);
  f.enemy.screen = f.enemy.screenMax;
  // weapons
  Object.keys(ship.fitted).forEach(sl => { if (!isGun(sl)) return; const w = f.weapons[sl] = { charge: 1, cd: 0, held: 0, used: {} };
    if (isTubes(f, sl)) { const n = wstat(f, sl, 'w.tubes', 0); w.charge = 0; w.tubes = { n, max: n, reloadIn: 0 }; } else w.charge += stat(f, 'spareShot', 0); });
  // orders
  Object.keys(D.DEPT).forEach(d => { f.orders[ORDERS[d]] = { cd: 0, uses: 0 }; });
  if (E.phases) enterPhase(f, 1);
  if (E.drones) f.enemy.drones = f.enemy.dronesMax = E.drones;
  const hx = hazFx(f);
  if (hx.turret) f.turret = { turn: hx.turret.turns[0], arc: pick(f, ARCS) };
  if (hx.shear) f.shear = { turn: hx.shear, dir: rnd(f) < 0.5 ? 1 : -1 };
  rollIntent(f);
  playerTurnStart(f);
  return f;
}

/* ---------- stat resolution ---------- */
function partActive(f, slotId) { return !!f.ship.fitted[slotId] && !f.ship.offline[slotId]; }
function channelPower(f, ch) {
  let v = f.power[ch] || 0;
  f.boosts.forEach(b => { if (b.ch === ch) v += b.v; });
  return v;
}
function ceiling(f, ch) { return 60; }
function stat(f, key, base) {
  let add = CORE_STAT[key] || 0, mul = 1; const ship = f.ship;
  const put = L => { for (let i = 0; i < L.length; i++) if (L[i].key === key) { if (L[i].op === 'a') add += L[i].v; else mul *= L[i].v; } };
  if (ship.drill && ship.drill[key]) add += ship.drill[key];   /* crew drills bought between Runs (step 7c) */
  const at = KEY_LIST[key]; if (at) for (let i = 0; i < at.length; i++) { const sl = at[i], q = ship.fitted[sl]; if (!q || ship.offline[sl]) { put(D.SLOT_OUT[sl]); continue; }
    const fx = partById(q.part).fx; put(D.SLOT_BASE[sl]); put(fx.base); if (q.up != null) put(fx.up[q.up]); }
  const K = SHIP_BY[ship.id]; if (K && K.fx.length) put(K.fx);
  const hs = hazFx(f).stats; if (hs) put(hs);   /* the sector's hazard */
  return ((base || 0) + add) * mul;
}
function wstat(f, slotId, key, base) {          // what the weapon in this slot does itself
  const q = f.ship.fitted[slotId]; let add = base || 0; if (!q) return add;
  const fx = partById(q.part).fx, put = L => { for (let i = 0; i < L.length; i++) if (L[i].key === key) add += L[i].v; };
  put(fx.base); if (q.up != null) put(fx.up[q.up]); return add;
}
const isTubes = (f, sl) => wstat(f, sl, 'w.kinetic', 0) > 0;
const used = (f, sl) => { f.use[sl] = (f.use[sl] || 0) + 1; };   /* what a part did this fight: it learns from it */
function once(f, key) { if (f.flags[key]) return false; f.flags[key] = 1; return true; }
function pw(f, ch, sat) { return 0.75 + 0.5 * Math.min(channelPower(f, ch), sat) / sat; }   // 0.75 .. 1.25: power is an edge, not the decider (step 7a)

/* ---------- power ---------- */
function setPower(f, p) {
  const sum = D.CHANNELS.reduce((a, c) => a + (p[c] || 0), 0);
  if (Math.abs(sum - 100) > 0.01) return { ok: false, why: 'must total 100' };
  for (const c of D.CHANNELS) if (p[c] > ceiling(f, c) + (f.flags.overdriveOn ? 10 : 0)) return { ok: false, why: c + ' above ceiling ' + ceiling(f, c) };
  D.CHANNELS.forEach(c => f.power[c] = p[c]);
  return { ok: true };
}

/* ---------- initiative ---------- */
function playerSpeed(f) { return stat(f, 'speed', 0) + channelPower(f, 'propulsion') * 0.2; }
function firstActor(f) { return f.enemy.intent && f.enemy.intent.slow ? 'you' : playerSpeed(f) >= f.enemy.speed ? 'you' : 'enemy'; }   // baseline order for an even-priority round
function timeline(f, n) {      // the baseline order, repeated: who acts first, then second, each round
  const a = firstActor(f), b = a === 'you' ? 'enemy' : 'you', out = [];
  for (let i = 0; i < n; i++) out.push(i % 2 === 0 ? a : b);
  return out;
}
/* per-arc screen regen each turn (also read by Tactical's readiness view) */
function arcRegen(f) { return ARC_REGEN * stat(f, 'screenRegen', 1) * pw(f, 'shields', stat(f, 'satShields', 0)); }
const arcCap = f => ARC_CAP * stat(f, 'screenCap', 1);
function playerTurnStart(f) {
  f.turn++;
  // screens regenerate, recovery ticks, cooldowns, boosts, weapon recharge
  const base = arcCap(f), regen = arcRegen(f);
  if (f.arcLock && --f.arcLock.turns <= 0) { log(f, 'special', { id: 'lockEnds', text: 'The lock on your ' + ARC_NAME[f.arcLock.arc] + ' arc lets go', arc: f.arcLock.arc }); f.arcLock = null; }
  if (strain(f) <= 0) ARCS.forEach(a => { if (!(f.arcLock && f.arcLock.arc === a) && f.arcs[a] < base) f.arcs[a] = Math.min(base, f.arcs[a] + regen); });
  Object.keys(f.weapons).forEach(sl => {
    const w = f.weapons[sl]; if (!partActive(f, sl)) { w.held = 0; w.justFired = false; return; }
    const T = w.tubes, ready = weaponReady(f, sl) && !w.justFired;      // loaded at the start of last turn and not fired since
    if (T) { if (T.n < T.max && --T.reloadIn <= 0) { T.n++; T.reloadIn = T.n < T.max ? reloadTurns(f, sl) : 0; } }
    else if (w.charge < 1) { if (w.cd > 0) w.cd--; if (w.cd <= 0) w.charge = 1; }
    w.held = ready ? w.held + 1 : 0; w.justFired = false;
  });
  Object.keys(f.orders).forEach(k => { if (f.orders[k].cd > 0) f.orders[k].cd--; });
  f.boosts = f.boosts.filter(b => --b.turns > 0);
  // a Field Workshop mends in the middle of a fight, itself included
  const ws = f.ship.fitted.sickbay, wp = ws && partById(ws.part), need = wp && wp.fx.base.concat(ws.up != null ? wp.fx.up[ws.up] : []).reduce((n, e) => n + (e.key === 'recover' ? e.v : 0), 0);
  Object.keys(f.ship.offline).forEach(sl => { const o = f.ship.offline[sl]; o.t++; if (need && o.t > need) { restorePart(f, sl, 'workshop'); addXp(f, 'medical', 1); used(f, 'sickbay'); } });
  if (f.enemy.scanned > 0) f.enemy.scanned--;
  f.acted = false;
}

/* ---------- helpers ---------- */
function log(f, t, d) { const e = Object.assign({ t, turn: f.turn }, d || {}); f.log.push(e); return e; }
/* a part comes back: say so, and say so again if that joins a link up */
function restorePart(f, sl, by) {
  const t = partById(f.ship.fitted[sl].part).team, was = t ? teamCount(f.ship, t) : 0; delete f.ship.offline[sl];
  const w = f.weapons[sl]; if (w && !w.tubes) { w.charge = 0; w.cd = 1; }
  log(f, 'recover', { slot: sl, by }); if (t && was < 3 && was + 1 >= 2) log(f, 'linkBack', { team: t, n: was + 1, text: RP.TEAMS[t].name + ' link is back' });
  holding(f);
}
/* somebody has a part of ours on a hook (enemy.held): look again whenever it is hurt or a part comes back (boss-queen.js) */
function holding(f) { const h = f.enemy.held; if (h && h.length && SPECIAL.qlet) SPECIAL.qlet(f, f.enemy); }
function addXp(f, dept, n) { f.xp[dept] += n; }
function rangeIdx(r) { return RANGES.indexOf(r); }
const ARC_NAME = { fore: 'fore', aft: 'aft', port: 'port', stbd: 'starboard' };
const phaseDef = f => { const P = D.ENEMIES[f.enemyId].phases; return P ? P[(f.enemy.phase || 1) - 1] : null; };
const sigDef = f => f.sig ? D.SIGNATURES[f.sig] : null;
const rhythmOf = f => { const p = phaseDef(f), g = sigDef(f); return p ? p.rhythm : (g && g.rhythm) || D.ENEMIES[f.enemyId].rhythm || null; };
function makeIntent(f, id, atkId, arc) {
  const E = D.ENEMIES[f.enemyId], I = D.INTENTS[id] || {}, atk = (atkId || I.atk) ? E.attacks.find(a => a.id === (atkId || I.atk)) : null;
  if (!arc && (atk || id === 'board' || id === 'lock')) {
    arc = atk && atk.arcs === 'side' ? pick(f, ['port', 'stbd']) : pick(f, ARCS);
    if (atk && f.arcLock && atk.arcs !== 'side' && rnd(f) < 0.7) arc = f.arcLock.arc;   /* it pinned that arc for a reason */
  }
  const out = { id, atk: atk ? atk.id : null, arc: arc || null };
  ['open', 'heavy', 'slow'].forEach(k => { if (I[k]) out[k] = 1; });
  if (I.tell) out.tell = I.tell.replace(/\{arc\}/g, ARC_NAME[arc] || '');
  return I.make ? I.make(f, out) || out : out;   /* a boss's move may fill in its own details, such as which part it is after */
}
/* the enemy's next move: a queued step of a special first, then its rhythm, then its ordinary table */
function rollIntent(f) { f.enemy.guard = null; nextIntent(f); const q = D.INTENTS[f.enemy.intent.id]; if (q && q.ready) q.ready(f, f.enemy, f.enemy.intent); }   /* ready: a boss's move sets its own aim or stance as it is chosen, so the tell is true */
function nextIntent(f) {
  const def = D.ENEMIES[f.enemyId], E = f.enemy, R = rhythmOf(f); E.hardened = 0; E.took = 0; E.acted = 0;
  if (R && E.wait == null) E.wait = R.first;
  if (!(E.queue && E.queue.length) && R) { if (E.wait <= 0) { E.queue = R.seq.slice(); E.wait = R.every; } else E.wait--; }
  if (E.queue && E.queue.length) {
    const id = E.queue.shift(); if (E.wait > 0 && (D.INTENTS[id] || {}).beat) E.wait--;   /* a follow-up move, such as loading tubes, takes a beat of the rhythm: "in 3 turns" stays true */
    E.intent = makeIntent(f, id, null, id === 'board' && E.line ? E.line.arc : null);
    if (id === 'shutters') E.hardened = 1;
    return;
  }
  const p = phaseDef(f), tab = (p ? p.intents : E.intents || def.intents).filter(i => !((i.id === 'repair' || i.id === 'rebuild') && E.repaired >= REPAIRS_MAX) && !(i.id === 'rebuild' && E.drones >= E.dronesMax));   /* three repairs and their spares are gone (step 7b) */
  const total = tab.reduce((a, i) => a + i.w, 0); let r = rnd(f) * total, ch = tab[0];
  for (const i of tab) { if ((r -= i.w) < 0) { ch = i; break; } }
  E.intent = makeIntent(f, ch.id, ch.atk);
}
/* what is coming on its rhythm, readable without a scan: { id, name, in: turns from now } */
function nextSpecial(f) {
  const E = f.enemy, R = rhythmOf(f); if (E.queue && E.queue.length) return { id: E.queue[0], name: (D.INTENTS[E.queue[0]] || {}).name, in: 1 };
  if (!R || E.wait == null || R.seq[0] === 'open') return null;
  if (E.intent && E.intent.id === R.seq[0]) return null;   /* it is doing it right now: one thing at a time */
  const I0 = D.INTENTS[R.seq[0]] || {}; if (I0.can && !I0.can(f)) return null;   /* it can't do it as things stand, so don't promise it */
  return { id: R.seq[0], name: (D.INTENTS[R.seq[0]] || {}).name, in: E.wait + 1 };
}
const special = (f, id, text, d) => log(f, 'special', Object.assign({ id, text }, d || {}));
/* ---- damage to the enemy: one door, so phases, drones and the win are always checked ---- */
function hurtFoe(f, dmg) {
  const E = f.enemy, P = D.ENEMIES[f.enemyId].phases, was = E.hull; let to = Math.max(0, E.hull - dmg);
  if (P && (E.phase || 1) < P.length) { const mark = Math.round(P[E.phase || 1].at * E.hullMax); if (to <= mark) { to = Math.min(was, mark); E.shift = 1; } }
  E.hull = to; E.took = (E.took || 0) + was - to; return was - to;
}
/* fires: one burn on the enemy, { turns, dmg, stacks, hot }. It works at the end of every round, on the hull, whatever the screen is doing */
const FIRE = 10;
const burning = f => !!(f.enemy.burn && f.enemy.burn.turns > 0);
function ignite(f, turns, o) {
  const E = f.enemy, was = E.burn, long = linked(f, 'ember', 2) ? 2 : 0; o = o || {};
  const b = { turns: Math.max(was ? was.turns : 0, turns + long), stacks: Math.max(was ? was.stacks : 0, o.stack ? Math.min(o.stack, (was ? was.stacks : 0) + 1) : 1), hot: Math.max(was ? was.hot : 0, o.hot || 0) };
  b.dmg = fireDmg(f, b); E.burn = b; log(f, 'ignite', { turns: b.turns, dmg: Math.round(b.dmg), stacks: b.stacks }); if (long && !was) link(f, 'ember', 2, 'Ember: this fire will last ' + b.turns + ' turns');
}
const fireDmg = (f, b) => { const p = phaseDef(f); return FIRE * b.stacks * (1 + b.hot) * (p ? p.take : 1); };
function burnTurn(f) {
  const E = f.enemy, b = E.burn; if (!b) return;
  b.dmg = fireDmg(f, b); const d = hurtFoe(f, b.dmg * strainMul(f)), mend = stat(f, 'fireMend', 0);
  log(f, 'burn', { dmg: Math.round(d), turns: b.turns - 1 });
  if (mend) mendHull(f, mend, 'crust');
  settleFoe(f); if (--b.turns <= 0) E.burn = null;
}
function mendHull(f, n, by) { const was = f.ship.hull; f.ship.hull = Math.min(f.ship.hullMax, was + n); const got = f.ship.hull - was; if (got > 0) log(f, 'mend', { hull: Math.round(got), by }); return got; }
function mendArc(f, n) { let a = ARCS[0]; ARCS.forEach(x => { if (f.arcs[x] < f.arcs[a]) a = x; }); const cap = arcCap(f), was = f.arcs[a]; if (was >= cap) return null; f.arcs[a] = Math.min(cap, was + n); return { arc: a, shield: Math.round(f.arcs[a] - was) }; }
/* damage that is not one of our shots: thrown back, arced or shocked. The screen takes it first unless it goes straight through */
function backAt(f, dmg, by, through) {
  const E = f.enemy, es = through ? 0 : Math.min(E.screen, dmg); E.screen -= es; const eh = hurtFoe(f, dmg - es); log(f, 'back', { by, screen: Math.round(es), hull: Math.round(eh) }); return es + eh;
}
/* why the enemy cannot bring its screen back this turn, or null */
function screenHeld(f) { const E = f.enemy; if (burning(f) && linked(f, 'ember', 3)) return 'fire'; if (E.down > 0) return 'held'; if (E.spoil) return 'spoil'; return null; }
function heldBack(f, what) {
  const E = f.enemy, why = screenHeld(f); if (!why) return false; if (why === 'spoil') E.spoil = 0;
  if (why === 'fire') link(f, 'ember', 3, 'Ember: too busy with the fire to ' + what); else log(f, 'heldDown', { why, text: 'It tries to ' + what + ', and nothing happens' }); return true;
}
function settleFoe(f) {
  const E = f.enemy; if (f.over) return; holding(f);
  if (E.dronesMax) { const n = Math.ceil(E.hull / E.hullMax * E.dronesMax); if (n < E.drones) special(f, 'dronesLost', (E.drones - n) + ' drone' + (E.drones - n > 1 ? 's' : '') + ' down, ' + n + ' left', { n, lost: E.drones - n }); E.drones = n; }
  if (E.hull <= 0) { win(f); return; }
  if (E.shift) { E.shift = 0; enterPhase(f, (E.phase || 1) + 1); if (E.acted) E.queue = ['reform']; else E.intent = makeIntent(f, 'reform'); }   /* he loses his next move */
  const g = sigDef(f); if (g && g.at && !E.sigUsed && E.hull <= E.hullMax * g.at) { E.sigUsed = 1; E.queue = g.seq.slice(); }
}
function enterPhase(f, n) {
  const E = f.enemy, p = D.ENEMIES[f.enemyId].phases[n - 1]; E.phase = n; E.queue = null; E.wait = p.rhythm ? p.rhythm.first : null; E.mark = null; E.down = E.noRegen = 0; E.repaired = 0;
  E.screenMax = p.screen * PIP * stat(f, 'enemyScreenCap', 1); E.screen = E.screenMax; E.armour = E.armourMax = p.armour; E.speed = p.speed; E.dodge = p.dodge;
  special(f, 'phase', 'Phase ' + n + ': ' + p.name, { phase: n, name: p.name, detail: p.text });
}
/* how well a weapon type bites this enemy right now, on top of screens and armour */
function foeMul(f, sl, kin) {
  const E = f.enemy, p = phaseDef(f); let m = strainMul(f) * (p ? p.take : 1);
  if (E.dronesMax) m *= wstat(f, sl, 'w.cloud', 0) ? 1.5 : kin ? 1.25 : 0.65;
  if (E.hardened) m *= 0.5;
  if (E.guard && (E.guard === 'tubes') === !!kin) m *= 0.5;   /* braced against one kind of gun: 'lances' or 'tubes' */
  return m;
}
/* everything about one shot that does not depend on the dice */
function shotPower(f, sl) {
  const w = f.weapons[sl], E = f.enemy, kin = isTubes(f, sl);
  let raw = wstat(f, sl, 'w.dmg', 0) * weaponPowerMul(f) * rangeMod(f, sl, kin) * foeMul(f, sl, kin);
  if (w.held > 0) raw *= 1 + wstat(f, sl, 'w.held', 0) / 100;
  if (burning(f)) raw *= 1 + wstat(f, sl, 'w.vsBurn', 0);
  if (E.scanned > 0) raw *= 1 + wstat(f, sl, 'w.vsScan', 0);
  if (f.movedAt != null && f.turn - f.movedAt <= 1) raw *= 1 + wstat(f, sl, 'w.moved', 0);
  if (f.heldAt != null && f.turn - f.heldAt === 1) raw *= 1 + stat(f, 'planted', 0);
  return raw;
}
const screenMul = (f, sl, kin) => wstat(f, sl, 'w.screenMul', 0) || (kin ? 0.5 : 1.5);
/* each armour pip blunts lances and feeds torpedoes (step 7b) */
function hullMul(f, sl, kin) { const ar = f.enemy.armour || 0; return (wstat(f, sl, 'w.hullMul', 0) || 1) * (kin ? Math.min(1.5, 1 + 0.1 * ar) * (wstat(f, sl, 'w.pierce', 0) ? 1 : 1 - 0.05 * ar) : Math.max(0.5, 1 - 0.08 * ar) * (1 - 0.05 * ar)); }
/* what one use of a weapon is expected to do to screen and hull together (UI estimate and the test bot). Fires are extra: expectedFire */
function expectedShot(f, sl) {
  const E = f.enemy, w = f.weapons[sl], kin = isTubes(f, sl), n = kin && wstat(f, sl, 'w.salvo', 0) ? Math.max(1, w.tubes.n) : !kin && !f.flags.stormFirst && linked(f, 'storm', 2) ? 2 : 1;
  let raw = shotPower(f, sl) * n, out = 0;
  if (E.screen > 0 && !(wstat(f, sl, 'w.thread', 0) && !w.used.thread)) { const mu = screenMul(f, sl, kin), t = Math.min(E.screen, raw * mu); out += t * (1 + wstat(f, sl, 'w.arc', 0)); raw -= t / mu; }
  return (out + raw * hullMul(f, sl, kin)) * hitChance(f, sl, kin) / 100;
}
/* the extra damage from the fire this shot would start, over its life */
function expectedFire(f, sl) {
  const b = f.enemy.burn, st = wstat(f, sl, 'w.stack', 0), long = linked(f, 'ember', 2) ? 2 : 0, now = b ? b.turns * b.dmg : 0; let t = 0, s = 1, hot = 0;
  if (wstat(f, sl, 'w.burn', 0)) { t = wstat(f, sl, 'w.burn', 0) + long; s = st ? Math.min(st, (b ? b.stacks : 0) + 1) : 1; }
  if (wstat(f, sl, 'w.kindle', 0) && !f.weapons[sl].used.kindle) t = Math.max(t, 3 + long); if (f.boosts.length && stat(f, 'chargeFire', 0)) { t = Math.max(t, 3 + long); hot = stat(f, 'fireHot', 0); }
  if (b) { t = Math.max(t, b.turns + wstat(f, sl, 'w.fan', 0)); s = Math.max(s, b.stacks); hot = Math.max(hot, b.hot); } if (!t) return 0;
  return Math.max(0, t * fireDmg(f, { stacks: s, hot }) - now) * hitChance(f, sl, isTubes(f, sl)) / 100;
}

/* a long fight wears both ships out: from this turn no screen regenerates and every hit lands harder, each turn more. Nothing can stall forever */
const STRAIN_AT = 16;
const strain = f => Math.max(0, f.turn - STRAIN_AT + 1);
const strainMul = f => 1 + 0.06 * strain(f);

/* ---------- turn resolution ---------- */
const BRACE_ARCS = ARCS;
function movePri(f, a) {
  let p = a.type === 'flee' ? 2 : a.type === 'brace' || (a.type === 'pass' && stat(f, 'anchor', 0)) ? 1 : 0;
  if (a.type === 'fire' && wstat(f, a.slot, 'w.first', 0) || a.type === 'alpha' && Object.keys(f.weapons).some(sl => weaponReady(f, sl) && wstat(f, sl, 'w.first', 0))) p += 1;   /* a Needle Lance never waits */
  if (f.wakeAt != null && f.turn - f.wakeAt === 1) p += 1;                /* Afterburn */
  if (f.turn <= 1 && stat(f, 'actFirst', 0) > 0) p += 1;       // opening initiative perk
  return p;
}
/* who would go first if this were the move: the one answer, used by the turn itself and by every word on screen about it */
function goesFirst(f, a) { return movePri(f, a || { type: 'none' }) > 0 || firstActor(f) === 'you'; }
/* how many of their moves a scan shows after the one in progress */
function scanLast(f) { return Math.max(2, stat(f, 'scanTurns', 2) + (channelPower(f, 'sensors') >= 30 ? 1 : 0) - (f.enemy.scanCut || 0)); }
const scanReads = f => scanLast(f) - 1;
const fleeChance = f => Math.min(95, 40 + channelPower(f, 'propulsion') * 0.5);
function braceCut(f) { return 0.4 + 0.2 * Math.min(channelPower(f, 'shields'), 40) / 40; }   // 40% to 60% off the braced arc

/* ---------- player actions ---------- */
function weaponReady(f, sl) { const w = f.weapons[sl]; return !!w && partActive(f, sl) && (w.tubes ? w.tubes.n > 0 : w.charge > 0); }
/* why a weapon cannot fire, or null: 'out' knocked out, 'empty' every tube is reloading, 'charging' */
function weaponWait(f, sl) { const w = f.weapons[sl]; return !w ? 'none' : !partActive(f, sl) ? 'out' : weaponReady(f, sl) ? null : w.tubes ? 'empty' : 'charging'; }
/* weapons power: 0.85x at 0 to 1.15x at 50 and above (step 7a) */
function weaponPowerMul(f) { return 0.85 + 0.3 * Math.min(channelPower(f, 'weapons'), 50) / 50; }
/* ---- ratings (step 7a): the same yardstick for both ships. ehp = damage it takes to destroy, dpt = expected damage per turn ---- */
function rating(f) {
  const E = f.enemy, def = D.ENEMIES[f.enemyId];
  const foeAtk = def.intents.reduce((a, i) => { const at = i.atk && def.attacks.find(x => x.id === i.atk); return a + (at ? at.dmg * f.dmgScale * i.w : 0); }, 0) / def.intents.reduce((a, i) => a + i.w, 0);
  const foeAcc = Math.max(5, Math.min(100, (E.acc != null ? E.acc : def.accuracy) + stat(f, 'enemyAcc', 0) - dodgeChance(f))) / 100;
  const foeEhp = (E.hullMax || E.hull) + (E.screenMax || 0) * 0.67 + (E.armour || 0) * 10;
  let youDpt = 0;
  Object.keys(f.weapons).forEach(sl => { const kin = isTubes(f, sl), rt = kin ? reloadTurns(f, sl) * 0.75 : lanceRecharge(f, sl); youDpt += wstat(f, sl, 'w.dmg', 0) * weaponPowerMul(f) * hitChance(f, sl, kin) / 100 / rt; });
  const youEhp = f.ship.hullMax + 4 * ARC_CAP * stat(f, 'screenCap', 1) * 0.35;
  const foeDpt = foeAtk * foeAcc;
  return { you: { ehp: Math.round(youEhp), dpt: Math.round(youDpt * 10) / 10 }, foe: { ehp: Math.round(foeEhp), dpt: Math.round(foeDpt * 10) / 10 },
    turnsToWin: Math.round(foeEhp / Math.max(1, youDpt) * 10) / 10, turnsToLose: Math.round(youEhp / Math.max(1, foeDpt) * 10) / 10 };
}
const MARK_SCREEN = 40;                // a marked screen array drops two pips on top of the hit. It used to drop the whole screen, which was worth more than the other four orders together
const BLOW_MAX = 0.5;                  // no single blow takes more than half of a whole hull, whatever is offline (see takeHit)
/* turns between shots: a lance charges in 2 (a starved weapons channel slows it), a torpedo tube reloads one at a time */
function lanceRecharge(f, sl) { return Math.max(1, (channelPower(f, 'weapons') < 10 ? 3 : 2) + wstat(f, sl, 'w.recharge', 0)); }
function reloadTurns(f, sl) { return Math.max(1, wstat(f, sl, 'w.reload', 0)); }
function hitChance(f, sl, kinetic) {
  if (f.sure) return 100;
  let acc = stat(f, 'accuracy', 0) - (wstat(f, sl, 'w.noDodge', 0) ? 0 : f.enemy.dodge);
  if (f.enemy.cloaked && !(f.enemy.scanned > 0)) acc -= 65;   /* a scan finds it */
  return Math.max(5, Math.min(100, acc));
}
function rangeMod(f, sl, kinetic) {
  const flat = wstat(f, sl, 'w.flat', 0); if (flat) return flat;
  if (wstat(f, sl, 'w.cloud', 0)) return f.range === 'close' ? 1.4 : f.range === 'long' ? 0.5 : 1;
  const m = kinetic ? (f.range === 'close' ? 1.25 : f.range === 'long' ? 0.75 : 1) : f.range === 'long' ? 1.25 : f.range === 'close' ? 0.75 * (hazFx(f).closeEnergy || 1) : 1;
  return wstat(f, sl, 'w.noRange', 0) ? Math.max(1, m) : m;
}
function resolveShot(f, sl, evs, again) {
  const w = f.weapons[sl], E = f.enemy, kin = isTubes(f, sl), W = (k, b) => wstat(f, sl, k, b);
  let hit;
  if (f.sure) { hit = true; f.sure = 0; evs.push(link(f, 'ghost', 2, 'Ghost: we slipped theirs, and this one can\'t miss', { slot: sl })); }
  else hit = luck(f, 'you:' + sl, hitChance(f, sl, kin));
  f.shotsFired++; addXp(f, 'security', 1);
  const raw = shotPower(f, sl);
  if (!hit) {
    evs.push(log(f, 'miss', { slot: sl, kin })); if (W('w.missArc', 0)) { evs.push(log(f, 'arc', { slot: sl })); backAt(f, raw * W('w.missArc', 0), 'arc'); settleFoe(f); }
    if (W('w.again', 0) && !again) w.again = f.turn;   /* a seeker comes round again next turn */
    return false; }
  if (w.held > 0 && W('w.held', 0)) evs.push(log(f, 'held', { slot: sl }));
  const thread = W('w.thread', 0) && !w.used.thread; if (thread) w.used.thread = 1;
  let toScreen = 0, hullRaw = raw, arc = 0; const before = E.screen;
  if (!thread && E.screen > 0) {
    const mu = screenMul(f, sl, kin); toScreen = Math.min(E.screen, raw * mu); hullRaw = raw - toScreen / mu; E.screen -= toScreen; E.took = (E.took || 0) + toScreen; E.struck = 1;
    arc = toScreen * W('w.arc', 0);
  }
  let hullDmg = hurtFoe(f, Math.max(0, hullRaw) * hullMul(f, sl, kin) + arc);
  if (W('w.breaker', 0) && E.screen > 0 && !w.used.brk) { w.used.brk = 1; toScreen += E.screen; E.screen = 0; }
  if (E.mark) {
    const m = E.mark; E.mark = null;
    if (m === 'screen') { E.screen = Math.max(0, E.screen - MARK_SCREEN); E.noRegen = 3; } else if (m === 'belt') E.armour = Math.max(0, E.armour - 2); else if (m === 'engine') E.speed = Math.round(E.speed * 0.6);
    evs.push(log(f, 'weakPoint', { part: m }));
  }
  if (before > 0 && E.screen <= 0) { evs.push(log(f, 'screenBreak', {})); if (W('w.holdDown', 0)) E.down = Math.max(E.down, W('w.holdDown', 0)); if (W('w.spoilRepair', 0)) E.spoil = 1; }
  used(f, sl);
  evs.push(log(f, 'hit', { slot: sl, screen: Math.round(toScreen), hull: Math.round(hullDmg), arc: arc ? Math.round(arc) : undefined, kin }));
  /* what the hit leaves behind */
  const hot = f.boosts.length && stat(f, 'chargeFire', 0);
  if (!f.over && E.hull > 0) {
    if (W('w.fan', 0) && burning(f)) { E.burn.turns++; evs.push(log(f, 'ignite', { turns: E.burn.turns, dmg: Math.round(E.burn.dmg), stacks: E.burn.stacks, fan: 1 })); }
    if (W('w.burn', 0)) ignite(f, W('w.burn', 0), { stack: W('w.stack', 0) }); else if (W('w.kindle', 0) && !w.used.kindle) { w.used.kindle = 1; ignite(f, 3); }
    if (hot) { ignite(f, 3, { hot: stat(f, 'fireHot', 0) }); used(f, 'reactor'); }
    if (W('w.daze', 0)) E.dazed = 1;
    if (W('w.blunt', 0)) E.blunt = Math.max(E.blunt || 0, W('w.blunt', 0));
    if (W('w.shred', 0) && E.armour > 0) { E.armour = Math.max(0, E.armour - W('w.shred', 0)); evs.push(log(f, 'shred', { armour: E.armour })); }
  }
  if (!kin && linked(f, 'storm', 3)) { const g = mendArc(f, STORM_MEND); if (g) evs.push(link(f, 'storm', 3, 'Storm: the hit feeds our ' + ARC_NAME[g.arc] + ' shield', g)); }
  settleFoe(f);
  return true;
}
const STORM_MEND = 11;
function fireOne(f, sl, evs) {
  const w = f.weapons[sl], T = w.tubes;
  if (T) {
    const n = wstat(f, sl, 'w.salvo', 0) ? T.n : 1; T.n -= n; if (!(T.reloadIn > 0)) T.reloadIn = reloadTurns(f, sl);
    for (let i = 0; i < n && !f.over; i++) resolveShot(f, sl, evs);
  } else {
    w.charge--; w.cd = lanceRecharge(f, sl); resolveShot(f, sl, evs);
    if (!f.over && !f.flags.stormFirst && linked(f, 'storm', 2)) { evs.push(link(f, 'storm', 2, 'Storm: the first lance shot fires twice', { slot: sl })); resolveShot(f, sl, evs); }
    f.flags.stormFirst = 1;
  }
  w.held = 0; w.justFired = true;
}
/* everything that charges lances early */
function chargeLances(f, n) { let k = 0; Object.keys(f.weapons).forEach(sl => { const w = f.weapons[sl]; if (w.tubes || !partActive(f, sl) || w.charge > 0) return; if (n >= 9) { w.charge = 1; w.cd = 0; k++; } else if (w.cd > 0) { w.cd = Math.max(0, w.cd - n); k++; } }); return k; }
function legal(f) {
  if (f.over) return [];
  const out = [];
  Object.keys(f.weapons).forEach(sl => { if (weaponReady(f, sl)) out.push({ type: 'fire', slot: sl }); });
  out.push({ type: 'scan' }); out.push({ type: 'range', dir: -1 }); out.push({ type: 'range', dir: 1 }); out.push({ type: 'pass' }); out.push({ type: 'flee' });
  if (outParts(f).length && f.ship.salvage >= repairCost(f)) out.push({ type: 'repair', slot: outParts(f)[0] });
  ARCS.forEach(arc => { if (!(f.arcLock && f.arcLock.arc === arc)) out.push({ type: 'brace', arc }); });
  return out;
}
/* what is knocked out, the one worth mending first in front: weapons, then the parts a fight leans on */
const MEND_ORDER = ['w1', 'w2', 'w3', 'w4', 'plating', 'sensors', 'shields', 'thrusters', 'reactor', 'drive', 'sickbay', 'bay'];
function outParts(f) { return MEND_ORDER.filter(sl => f.ship.offline[sl]); }
function repairCost(f) { return Math.max(1, Math.round(stat(f, 'repairCost', 1))); }
function check(f, a) {            // why an action cannot be picked, or null
  switch (a.type) {
    case 'fire': return { none: 'no weapon there', out: 'that weapon is knocked out', empty: 'both tubes are empty', charging: 'still charging' }[weaponWait(f, a.slot)] || null;
    case 'alpha': return !orderOk(f, 'security', 'alpha') ? 'alpha strike unavailable' : Object.keys(f.weapons).some(sl => weaponReady(f, sl)) ? null : 'nothing is loaded';
    case 'scan': case 'pass': case 'flee': return null;
    case 'range': { const ni = Math.max(0, Math.min(2, rangeIdx(f.range) + a.dir)); return RANGES[ni] === f.range ? 'at limit' : null; }
    case 'repair': return !outParts(f).length ? 'nothing is knocked out' : a.slot && !f.ship.offline[a.slot] ? 'that part is working' : f.ship.salvage < repairCost(f) ? 'not enough salvage' : null;
    case 'brace': return BRACE_ARCS.indexOf(a.arc) < 0 ? 'choose an arc to brace' : f.arcLock && f.arcLock.arc === a.arc ? 'that arc is locked' : null;
  }
  return 'unknown action';
}
function doPlayer(f, a, evs) {
  switch (a.type) {
    case 'fire': fireOne(f, a.slot, evs); break;
    case 'alpha':
      useOrder(f, 'alpha'); evs.push(log(f, 'order', { name: 'alpha' })); addXp(f, 'security', 2);
      Object.keys(f.weapons).forEach(sl => { if (weaponReady(f, sl) && !f.over) fireOne(f, sl, evs); });
      break;
    case 'scan':
      f.enemy.scanned = scanLast(f);
      addXp(f, 'science', 1); evs.push(log(f, 'scan', { intent: f.enemy.intent })); used(f, 'sensors');
      { const strip = Math.min(f.enemy.screen, stat(f, 'scanStrip', 0)); if (strip > 0) { f.enemy.screen -= strip; f.enemy.struck = 1; f.enemy.took = (f.enemy.took || 0) + strip; evs.push(log(f, 'back', { by: 'static', screen: Math.round(strip), hull: 0 })); if (f.enemy.screen <= 0) evs.push(log(f, 'screenBreak', {})); } }
      { const n = stat(f, 'scanMend', 0), g = n && mendArc(f, n); if (g) evs.push(log(f, 'mend', Object.assign({ by: 'feedback' }, g))); } break;
    case 'range': {
      const ni = Math.max(0, Math.min(2, rangeIdx(f.range) + a.dir));
      f.range = RANGES[ni]; f.movedAt = f.turn; addXp(f, 'operations', 1); evs.push(log(f, 'range', { range: f.range })); used(f, 'thrusters'); used(f, 'drive');
      if (stat(f, 'moveDodge', 0)) f.slip = stat(f, 'moveDodge', 0);
      if (stat(f, 'wake', 0) && (a.dir < 0 || stat(f, 'wakeIn', 0))) { ignite(f, 3); if (stat(f, 'wakeFirst', 0)) f.wakeAt = f.turn; }
      if (a.dir < 0 && f.arcLock) { evs.push(special(f, 'lockBroken', 'Opening the range breaks the lock on your ' + ARC_NAME[f.arcLock.arc] + ' arc', { arc: f.arcLock.arc })); f.arcLock = null; }
      break; }
    case 'repair': {
      const sl = a.slot || outParts(f)[0], c = repairCost(f);
      f.ship.salvage -= c; addXp(f, 'medical', 1); evs.push(log(f, 'repair', { slot: sl })); restorePart(f, sl, 'repair'); used(f, 'sickbay'); break; }
    case 'flee': {
      const ch = fleeChance(f);
      if (roll(f, ch)) { f.over = 'fled'; evs.push(log(f, 'fled', {})); } else evs.push(log(f, 'fleeFailed', {}));
      addXp(f, 'operations', 1); break; }
    case 'brace': f.brace = { arc: a.arc, also: stat(f, 'braceWide', 0) ? OPPOSITE[a.arc] : null };
      Object.keys(f.weapons).forEach(sl => { const w = f.weapons[sl]; if (wstat(f, sl, 'w.braceCharge', 0) && w.cd > 0) w.cd--; }); addXp(f, 'engineering', 1); evs.push(log(f, 'brace', { arc: a.arc })); break;
    case 'pass': f.heldAt = f.turn; if (stat(f, 'anchorBrace', 0)) f.dug = 1; evs.push(log(f, 'pass', {})); break;
  }
}
/* seekers that missed last turn arrive now, at no cost */
function comeRound(f, evs) { Object.keys(f.weapons).forEach(sl => { const w = f.weapons[sl]; if (w.again == null || f.over) return; if (w.again < f.turn) { w.again = null; evs.push(log(f, 'again', { slot: sl })); resolveShot(f, sl, evs, true); } }); }
const OPPOSITE = { fore: 'aft', aft: 'fore', port: 'stbd', stbd: 'port' };
function act(f, a) {              // pick your action; the enemy's hidden pick resolves with it
  if (f.over) return { ok: false, why: 'fight over', events: [] };
  if (f.acted) return { ok: false, why: 'already acted', events: [] };
  const why = check(f, a); if (why) return { ok: false, why, events: [] };
  const evs = [];
  if (a.type === 'range' && stat(f, 'freeRangeChange', 0) && once(f, 'freeRange')) { doPlayer(f, a, evs); return { ok: true, free: true, events: evs }; }   // a free range change does not use the turn
  f.acted = true; f.set = (a.type === 'pass' || a.type === 'brace') && stat(f, 'anchor', 0) > 0;
  const youFirst = goesFirst(f, a);
  log(f, 'first', { who: youFirst ? 'you' : 'enemy', pick: a.type });
  const seq = youFirst ? ['you', 'enemy'] : ['enemy', 'you'];
  seq.forEach(side => { if (f.over) return; if (side === 'you') { comeRound(f, evs); if (!f.over) doPlayer(f, a, evs); } else enemyTurn(f); });
  if (!f.over) burnTurn(f);
  if (!f.over) hazardTurn(f);
  if (!f.over) { f.brace = null; f.dug = 0; f.set = false; rollIntent(f); playerTurnStart(f); if (f.turn === STRAIN_AT) special(f, 'strain', 'Both ships are running hot: no shield or screen comes back now, and every hit lands harder'); }
  return { ok: true, events: evs };
}

/* ---------- orders (free, once per fight unless a perk says otherwise) ---------- */
function orderUses(f, name) { return 1 + stat(f, 'order.uses.' + name, 0) + (name === 'reroute' && f.flags && f.flags.fastRR ? 1 : 0); }   /* 'reroute' is the Overcharge order */
function orderCd(f, name, dept) {
  return name === 'reroute' ? stat(f, 'reroute.cd', 0) : 2;
}
function orderOk(f, dept, name) {
  const o = f.officers[dept]; if (!o || !o.alive || f.over) return false;
  if (name === 'reroute' && !partActive(f, 'reactor')) return false;      // no reactor, no Overcharge
  const st = f.orders[name]; if (!st) return false;
  if (st.uses >= orderUses(f, name)) return false;
  if (st.cd > 0) return false;
  return true;
}
function useOrder(f, name) {
  const st = f.orders[name]; st.uses++;
  st.cd = orderCd(f, name);
}
function order(f, name, args) {
  args = args || {}; const dept = Object.keys(ORDERS).find(d => ORDERS[d] === name);
  if (!dept) return { ok: false, why: 'unknown order' };
  if (name === 'alpha') return { ok: false, why: 'alpha is an action: act({type:"alpha"})' };
  if (!orderOk(f, dept, name)) return { ok: false, why: 'order unavailable' };
  const evs = [];
  if (name === 'reroute') {
    const ch = args.channel; if (D.CHANNELS.indexOf(ch) < 0) return { ok: false, why: 'channel needed' };
    f.boosts.push({ ch, v: stat(f, 'reroute.boost', 0), turns: stat(f, 'reroute.turns', 0) }); used(f, 'reactor');
    addXp(f, 'engineering', 2);
  } else if (name === 'dodge') { f.flags.dodgeOrder = true; addXp(f, 'operations', 2); }
  else if (name === 'weakpoint') {
    const E = D.ENEMIES[f.enemyId]; if (!E.parts.some(p => p.id === args.part)) return { ok: false, why: 'unknown enemy part' };
    f.enemy.mark = args.part; addXp(f, 'science', 2);
  } else if (name === 'triage') {
    f.protectedCasualty = true; addXp(f, 'medical', 2);
    const sl = outParts(f)[0]; if (sl) { restorePart(f, sl, 'triage'); used(f, 'sickbay'); }
  }
  useOrder(f, name); evs.push(log(f, 'order', { name }));
  return { ok: true, events: evs };
}

/* ---------- enemy turn ---------- */
function enemyTurn(f) {
  const E = f.enemy, def = D.ENEMIES[f.enemyId], intent = E.intent;
  // enemy screen regen
  if (E.noRegen > 0) E.noRegen--;
  else if (E.screen > 0 && E.screen < E.screenMax && !E.struck && strain(f) <= 0 && !(burning(f) && linked(f, 'ember', 3))) E.screen = Math.min(E.screenMax, E.screen + PIP * 0.5);
  E.struck = 0;   /* screens only regenerate on a turn they were not struck, and a broken screen stays down until repaired (step 7a) */
  E.acted = 1;
  if (intent.id === 'ambush') { const seen = E.scanned > 0; E.cloaked = 0; special(f, 'decloak', seen ? 'It drops the veil, but we were watching. The strike comes in weak' : 'It drops the veil', { seen: seen ? 1 : 0 }); }
  log(f, 'enemy', { intent: intent.id, atk: intent.atk, arc: intent.arc });
  const sp = SPECIAL[intent.id];
  if (sp) sp(f, E, intent, def);
  else if (intent.atk) enemyAttack(f, def.attacks.find(a => a.id === intent.atk), intent.arc, (D.INTENTS[intent.id] || {}).mul);
  else if (intent.id === 'close' || intent.id === 'open') { if (!anchored(f)) f.range = RANGES[Math.max(0, Math.min(2, rangeIdx(f.range) + (intent.id === 'close' ? 1 : -1)))]; }
  else if (intent.id === 'repair') { E.repaired++; if (!heldBack(f, 'raise its screen')) E.screen = Math.min(E.screenMax, E.screen + PIP); }
  if (E.down > 0) E.down--;
}
/* Anchor Thrusters: on a turn we hold or brace, nothing moves the range */
function anchored(f) { if (!f.set) return false; log(f, 'anchored', { text: 'We are dug in. The range stays where it is' }); used(f, 'thrusters'); return true; }
/* the moves that are more than a shot */
const SPECIAL = {
  grapple(f, E) { if (anchored(f)) { E.queue = null; return; } f.range = RANGES[Math.min(2, rangeIdx(f.range) + 1)]; E.line = { arc: pick(f, ARCS), at: rangeIdx(f.range) }; special(f, 'grapple', 'A grapple bites. It pulls itself in to ' + f.range + ' range', { arc: E.line.arc, range: f.range }); },
  board(f, E, it) {
    const line = E.line || { at: 2 }; E.line = null;
    if (rangeIdx(f.range) < line.at) { special(f, 'boardSnapped', 'The line snaps. Nobody gets across', { arc: it.arc }); return; }
    if (bracedAt(f, it.arc)) { special(f, 'boardHeld', 'Braced and waiting. The boarders are thrown back', { arc: it.arc }); return; }
    if (f.flags.dodgeOrder) { f.flags.dodgeOrder = false; special(f, 'boardSnapped', 'We roll out from under them. Nobody gets across', { arc: it.arc }); return; }
    special(f, 'board', 'Boarders are through on the ' + ARC_NAME[it.arc] + ' side', { arc: it.arc });
    const hurt = Object.keys(D.DEPT).filter(d => f.officers[d].alive && f.orders[ORDERS[d]].uses < orderUses(f, ORDERS[d]) && !f.orders[ORDERS[d]].cd);
    if (hurt.length && rnd(f) < 0.5 * stat(f, 'officerHurt', 1)) { const d = pick(f, hurt); f.orders[ORDERS[d]].cd = 4; special(f, 'injured', { engineering: 'The engineering', operations: 'The operations', science: 'The science', security: 'The security', medical: 'The medical' }[d] + ' officer is hurt. No order from them for three turns', { dept: d }); }
    else knockPart(f);
  },
  cloak(f, E) { E.cloaked = 1; special(f, 'cloak', 'It cloaks. Most shots will miss until it strikes'); },
  ambush(f, E, it, def) { enemyAttack(f, def.attacks.find(a => a.id === it.atk), it.arc, E.scanned > 0 ? 0.6 : 1); },
  lock(f, E, it) { if (f.range === 'long') { special(f, 'lockMissed', 'The lock falls short at this range', { arc: it.arc }); return; } f.arcLock = { arc: it.arc, turns: 3 }; special(f, 'lock', 'Your ' + ARC_NAME[it.arc] + ' arc is locked for two turns: no brace, no regeneration. Open the range to break it', { arc: it.arc }); },
  rebuild(f, E) { if (burning(f) && linked(f, 'ember', 3)) { E.repaired++; heldBack(f, 'cut new drones'); return; } const n = Math.min(2, E.dronesMax - E.drones); E.repaired++; E.drones += n; E.hull = Math.min(E.hullMax, Math.round(E.hull + E.hullMax * n / E.dronesMax)); special(f, 'rebuild', 'The swarm cuts ' + n + ' new drone' + (n === 1 ? '' : 's') + ': ' + E.drones + ' now', { n: E.drones }); },
  swarm(f, E, it, def) { enemyAttack(f, def.attacks.find(a => a.id === it.atk), it.arc, E.drones / E.dronesMax); },
  shutters() { },
  reform() { },
  charge(f) { special(f, 'charge', 'His drive light builds. The next shot is the big one'); },
  relay(f, E) { const g = sigDef(f) || { stop: 30 }; if ((E.took || 0) >= g.stop) { special(f, 'relayFailed', 'The relay blows out. Its screen stays where it is'); return; } if (heldBack(f, 'fire its relay')) return; const was = E.screen; E.noRegen = 0; E.screen = E.screenMax; special(f, 'relay', 'The relay fires and its screen is back to full', { d: { es: Math.round(was - E.screen) } }); }
};
/* the sector's hazard, at the end of the round */
function hazardTurn(f) {
  const hx = hazFx(f);
  if (f.turret && f.turn >= f.turret.turn) {
    const T = hx.turret, arc = f.turret.arc, E = f.enemy, d = T.dmg * strainMul(f), es = Math.min(E.screen, d), eh = d - es;
    E.screen -= es; const hd = hurtFoe(f, eh); special(f, 'turret', 'The gate turrets fire on both ships', { arc, d: { es: Math.round(es), eh: Math.round(hd) } });
    takeHit(f, d, true, arc, 'turret'); settleFoe(f);
    const nx = T.turns.find(t => t > f.turn); f.turret = nx ? { turn: nx, arc: pick(f, ARCS) } : null;
  }
  if (!f.over && f.shear && f.turn >= f.shear.turn) {
    const i = f.set ? rangeIdx(f.range) : Math.max(0, Math.min(2, rangeIdx(f.range) + f.shear.dir)), moved = RANGES[i] !== f.range; f.range = RANGES[i];
    if (f.set) anchored(f); else special(f, 'shear', moved ? 'The shear drags both ships to ' + f.range + ' range' : 'The shear pulls, and both ships hold at ' + f.range + ' range', { range: f.range });
    if (moved && f.shear.dir < 0 && f.arcLock) { special(f, 'lockBroken', 'The pull breaks the lock on your ' + ARC_NAME[f.arcLock.arc] + ' arc', { arc: f.arcLock.arc }); f.arcLock = null; }
    f.shear = { turn: f.turn + hx.shear, dir: f.range === 'close' ? -1 : f.range === 'long' ? 1 : -f.shear.dir };
  }
}
/* one line on what the hazard does next in this fight, or null */
function hazardNext(f) {
  if (f.turret) { const n = f.turret.turn - f.turn; return { id: 'turret', in: n, arc: f.turret.arc, text: 'Gate turrets fire on your ' + ARC_NAME[f.turret.arc] + ' arc ' + (n <= 0 ? 'at the end of this turn' : 'in ' + (n + 1) + ' turns') }; }
  if (f.shear) { const n = f.shear.turn - f.turn; return { id: 'shear', in: n, dir: f.shear.dir, text: 'Shear pulls you ' + (f.shear.dir > 0 ? 'closer' : 'apart') + ' ' + (n <= 0 ? 'at the end of this turn' : 'in ' + (n + 1) + ' turns') }; }
  return null;
}
function dodgeChance(f) {
  let d = stat(f, 'dodge', 0) + channelPower(f, 'propulsion') * 0.25;
  return Math.max(0, Math.min(d, 30));
}
function enemyAttack(f, atk, arc, mul) {
  const E = f.enemy, kin = atk.kind === 'kinetic', slipped = by => { log(f, 'dodge', { by }); addXp(f, 'operations', 1); used(f, 'thrusters'); if (linked(f, 'ghost', 2)) f.sure = 1; if (linked(f, 'ghost', 3)) { chargeLances(f, 1); Object.keys(f.weapons).forEach(sl => { const T = f.weapons[sl].tubes; if (T && T.n < T.max && T.reloadIn > 1) T.reloadIn--; }); link(f, 'ghost', 3, 'Ghost: they missed, and our guns come round sooner'); } };
  let acc = (E.acc != null ? E.acc : D.ENEMIES[f.enemyId].accuracy) + stat(f, 'enemyAcc', 0) - (E.dazed ? DAZE : 0); const blunt = 1 - (E.blunt || 0);
  if (E.dazed) log(f, 'dazed', {}); if (E.blunt) log(f, 'blunted', { by: Math.round(E.blunt * 100) }); E.dazed = 0; E.blunt = 0;
  const dec = stat(f, 'decoy', 0);
  if (dec && (once(f, 'decoy1') || (dec > 1 && f.ship.hull < f.ship.hullMax / 2 && once(f, 'decoy2')))) { log(f, 'enemyMiss', { why: 'decoy' }); used(f, 'sensors'); if (stat(f, 'decoyDaze', 0)) E.dazed = 1; if (linked(f, 'ghost', 2)) f.sure = 1; return; }
  if (f.slip && (!kin || f.slip > 1)) { f.slip = 0; slipped('slip'); return; }
  let dodged = false;
  if (f.flags.dodgeOrder) { f.flags.dodgeOrder = false; dodged = stat(f, 'sureDodge', 0) > 0 || luck(f, 'dodge', Math.min(95, dodgeChance(f) + 30 + (f.brace ? 10 : 0))); }
  else dodged = luck(f, 'dodge', dodgeChance(f) + (f.brace ? 10 : 0));
  if (dodged) { slipped('dodge'); return; }
  if (!luck(f, 'foe', Math.min(100, acc))) { log(f, 'enemyMiss', {}); return; }
  const g = sigDef(f), long = g && g.longMul && !kin && f.range === 'long' ? g.longMul : 1;
  takeHit(f, atk.dmg * f.dmgScale * (mul || 1) * long * blunt * strainMul(f) * (!kin && f.range === 'close' ? hazFx(f).closeEnergy || 1 : 1), kin, arc);
}
const DAZE = 40, ANCHOR = 0.15, BRACE_MEND = 8, WALL = 0.5, THROW_BACK = 0.45;
const bracedAt = (f, arc) => !!f.brace && (f.brace.arc === arc || f.brace.also === arc);
/* a blow lands on one of our arcs, whoever threw it. src: a hazard, which never takes the last of the hull */
function takeHit(f, dmg, kin, arc, src) {
  const walls = stat(f, 'wall', 0);
  if (walls && (once(f, 'wall1') || (walls > 1 && f.ship.hull < f.ship.hullMax / 2 && once(f, 'wall2')))) { dmg *= WALL; log(f, 'walled', { arc }); used(f, 'shields'); }
  const thrown = dmg, braced = bracedAt(f, arc);
  dmg *= 1 - Math.min(0.75, stat(f, kin ? 'kinRes' : 'enRes', 0));
  if (f.set) dmg *= 1 - ANCHOR;
  if (braced) { dmg *= 1 - braceCut(f); log(f, 'braced', { arc }); } else if (f.dug) dmg *= 1 - stat(f, 'anchorBrace', 0);
  f.hitsTaken++;
  const cap = arcCap(f), before = f.arcs[arc], absorbed = Math.min(before, dmg), overflow = dmg - absorbed;
  f.arcs[arc] = Math.max(0, before - absorbed);
  if (absorbed > 0) { used(f, 'shields'); if (stat(f, 'hitCharge', 0) && chargeLances(f, 1)) log(f, 'charged', { by: 'storm' }); }
  const mark = cap * stat(f, 'breakEarly', 0), broke = before > 0 && f.arcs[arc] <= 0;
  if (broke) { log(f, 'arcBreak', { arc }); if (stat(f, 'breakReturn', 0)) f.arcs[arc] = cap * stat(f, 'breakReturn', 0); }
  if (stat(f, 'breakCharge', 0) && (broke || (mark && before > mark && before - absorbed <= mark))) { log(f, 'charged', { by: 'surge', all: 1, n: chargeLances(f, 9) }); used(f, 'reactor'); if (stat(f, 'breakShock', 0)) backAt(f, stat(f, 'breakShock', 0), 'surge'); }
  if (absorbed >= dmg - 0.01) addXp(f, 'engineering', 1);
  let hullDmg = overflow * (1 - Math.min(0.8, stat(f, 'armour', 0) / 100));
  if (hullDmg < stat(f, 'shrug', 0)) hullDmg = 0;
  hullDmg = Math.min(hullDmg, f.ship.hullMax * (stat(f, 'hitCap', 0) || BLOW_MAX));
  if (src) hullDmg = Math.min(hullDmg, Math.max(0, f.ship.hull - 1));
  f.ship.hull = Math.max(0, f.ship.hull - hullDmg);
  log(f, 'hitTaken', { arc, dmg: Math.round(dmg), screen: Math.round(absorbed), hull: Math.round(hullDmg), src });
  if (hullDmg > 0) used(f, 'plating');
  if (f.ship.hull <= 0) { f.over = 'lost'; log(f, 'lost', {}); return; }
  /* what comes of it */
  if (!src) {
    if (hullDmg > 0 && stat(f, 'slag', 0)) backAt(f, hullDmg * stat(f, 'slag', 0), 'slag', true);
    if (kin && stat(f, 'broadsideBack', 0)) backAt(f, thrown * stat(f, 'broadsideBack', 0), 'plating');
    if (braced && linked(f, 'bulwark', 2)) { const n = mendHull(f, BRACE_MEND, 'bulwark'); if (n > 0) link(f, 'bulwark', 2, 'Bulwark: braced and mending', { hull: Math.round(n) }); }
    if (braced && linked(f, 'bulwark', 3)) { link(f, 'bulwark', 3, 'Bulwark: the hit goes straight back at them'); backAt(f, thrown * THROW_BACK, 'bulwark'); }
  }
  if (hullDmg > 0) knockOffline(f);
  settleFoe(f);   /* what we threw back can finish it, or push it into its next phase */
}
const KNOCK = 16;   /* percent, each time a hit reaches the hull. It was 25 with 23 slots: with 12, each loss costs about twice as much */
function knockOffline(f) { if (roll(f, KNOCK * stat(f, 'offlineChance', 1))) knockPart(f); }
/* the parts that a hit may take. Never a second weapon while one is out, and never the last one that works */
function canLose(ship) { const guns = Object.keys(ship.fitted).filter(isGun), out = guns.some(s => ship.offline[s]); return Object.keys(ship.fitted).filter(s => !ship.offline[s] && !(isGun(s) && (out || guns.length < 2))); }
function knockPart(f) {
  const L = canLose(f.ship); if (!L.length) return;
  const sl = pick(f, L), t = partById(f.ship.fitted[sl].part).team, was = t ? teamCount(f.ship, t) : 0;
  f.ship.offline[sl] = { t: 0 }; if (f.weapons[sl]) { f.weapons[sl].charge = 0; f.weapons[sl].again = null; }
  log(f, 'offline', { slot: sl, by: 'hit' });
  if (was === 2 || was === 3) log(f, 'linkLost', { team: t, n: was, left: was - 1, text: RP.TEAMS[t].name + ' link broken' });
  casualtyRoll(f, sl);
}
function casualtyRoll(f, sl) {
  if (f.casualty || f.protectedCasualty) return;
  const dept = slotById(sl).department, off = f.officers[dept]; if (!off || !off.alive) return;
  let p = 12;
  if (f.ship.hull < f.ship.hullMax * 0.25) p += 5;
  p += stat(f, 'casualty', 0);
  if (f.flags && f.flags.calmCrew) p -= 3;
  p += f.enemy.boarders || 0;   /* boarding trait */
  if (roll(f, Math.max(0, p) * stat(f, 'officerHurt', 1))) { off.alive = false; f.casualty = { dept }; log(f, 'casualty', { dept }); }
}

/* ---------- end of fight ---------- */
function win(f) { if (!f.over) { f.over = 'won'; if (burning(f)) f.burnWin = 1; log(f, 'won', {}); } }
const XP = { fight: 0.07, use: 0.04, passage: 0.03 };   /* part learning: a won fight, each thing the part did in it (three count), a passage served */
function finish(f) {            // apply xp, officer level-ups, replacement; returns a summary
  const out = { result: f.over, levelUps: [], casualty: f.casualty, salvage: 0 };
  const E = D.ENEMIES[f.enemyId];
  if (f.over === 'won') { out.salvage = Math.round(E.hull / 12);
    if (f.burnWin && stat(f, 'burnPay', 0)) { out.burnPay = stat(f, 'burnPay', 0); out.salvage += out.burnPay; out.burnLumite = stat(f, 'burnLumite', 0); used(f, 'bay'); if (out.burnLumite) f.ship.lumite = Math.min(stat(f, 'lumiteCap', 10), f.ship.lumite + out.burnLumite); }
    f.ship.salvage += out.salvage; const n = stat(f, 'patchHull', 0); if (n) { out.patched = Math.round(Math.min(f.ship.hullMax - f.ship.hull, f.ship.hullMax * n)); f.ship.hull = Math.min(f.ship.hullMax, f.ship.hull + f.ship.hullMax * n); } }
  const gain = {}; Object.keys(f.ship.fitted).forEach(sl => { gain[sl] = XP.fight + XP.use * Math.min(3, f.use[sl] || 0); });
  out.partUps = f.over === 'won' ? partGain(f.ship, gain, f.officers) : [];   /* a won fight teaches every working part, and more to the ones that did something */
  const learn = 1 + stat(f, 'learn', 0), clean = f.over === 'won' && !f.log.some(e => e.t === 'hitTaken' && e.hull > 0) ? stat(f, 'unhurtXp', 0) : 0; if (clean) out.unhurt = clean;
  Object.keys(f.officers).forEach(d => {
    const o = f.officers[d]; if (!o.alive) return;
    o.xp += Math.round((f.xp[d] + clean) * (o.vet ? 1.5 : 1) * learn);   /* veterans learn faster (step 7c) */
    while (o.level < 3 && o.xp >= XP_LEVELS[o.level]) { o.level++; out.levelUps.push({ dept: d, level: o.level }); }
  });
  if (f.casualty) {
    const rl = Math.min(3, Math.max(0, Math.round(stat(f, 'replaceLevel', 0))));
    f.officers[f.casualty.dept] = { level: rl, xp: rl ? XP_LEVELS[rl - 1] : 0, alive: true }; out.replacement = rl;
  }
  return out;
}

/* ---------- read-only view for the UI (and the bot) ---------- */
function view(f) {
  const E = f.enemy, def = D.ENEMIES[f.enemyId];
  return {
    turn: f.turn, over: f.over, range: f.range, hull: f.ship.hull, hullMax: f.ship.hullMax,
    arcs: ARCS.map(a => ({ arc: a, pct: Math.round(100 * f.arcs[a] / arcCap(f)) })),
    power: Object.assign({}, f.power), dodge: Math.round(dodgeChance(f)),
    enemy: { name: E.name || def.name, traits: (E.traits || []).map(t => D.TRAITS[t]),  hull: Math.round(E.hull), hullMax: E.hullMax, screenPips: Math.ceil(E.screen / PIP), screenPipsMax: Math.ceil(E.screenMax / PIP), armour: E.armour, intent: E.scanned > 0 || (E.intent && E.intent.open) ? E.intent : null, scanned: E.scanned, burn: E.burn ? { turns: E.burn.turns, dmg: Math.round(E.burn.dmg), stacks: E.burn.stacks } : null, held: E.held || null, dazed: !!E.dazed, blunted: E.blunt || 0, screenHeld: screenHeld(f),
      tell: (E.intent && E.intent.tell) || null, next: nextSpecial(f), phase: E.phase || null, phaseName: phaseDef(f) ? phaseDef(f).name : null, phases: (def.phases || []).length || null, cloaked: !!E.cloaked, hardened: !!E.hardened, drones: E.dronesMax ? E.drones : null, dronesMax: E.dronesMax || null, armourMax: E.armourMax || null,
      signature: sigDef(f) ? { id: sigDef(f).id, name: sigDef(f).name, text: sigDef(f).text } : null },
    hazard: f.hz ? (h => h && { id: h.id, name: h.name, text: h.text, next: hazardNext(f) })(hazardById(f.hz)) : null, arcLock: f.arcLock ? { arc: f.arcLock.arc, turns: f.arcLock.turns } : null, strain: strain(f),
    weapons: Object.keys(f.weapons).map(sl => ({ slot: sl, part: f.ship.fitted[sl].part, ready: weaponReady(f, sl), wait: weaponWait(f, sl), charge: f.weapons[sl].charge, cd: f.weapons[sl].cd, tubes: f.weapons[sl].tubes ? Object.assign({}, f.weapons[sl].tubes) : null, again: f.weapons[sl].again != null, offline: !partActive(f, sl) })),
    links: links(f.ship), sure: !!f.sure, slip: f.slip ? (f.slip > 1 ? 'all' : 'lance') : null, brace: f.brace ? { arc: f.brace.arc, also: f.brace.also || null } : null, repair: { cost: repairCost(f), next: outParts(f)[0] || null },
    orders: Object.keys(D.DEPT).map(d => ({ dept: d, name: ORDERS[d], ready: orderOk(f, d, ORDERS[d]), level: f.officers[d].level, alive: f.officers[d].alive })),
    timeline: timeline(f, 3), first: goesFirst(f) ? 'you' : 'enemy', speed: { you: Math.round(playerSpeed(f) * 10) / 10, enemy: E.speed }, braceCut: Math.round(braceCut(f) * 100), offline: Object.keys(f.ship.offline), acted: !!f.acted
  };
}

/* for the boss files: their special moves are written with these */
const kit = { special, pick, rnd, stat, log, enemyAttack: (f, atk, arc, mul) => enemyAttack(f, D.ENEMIES[f.enemyId].attacks.find(a => a.id === atk), arc, mul), hurtFoe, settleFoe, backAt, knockPart, bracedAt, anchored, heldBack, makeIntent, enterPhase, mendHull, takeHit, restorePart, teamCount, isGun, partById, canLose, ARCS, ARC_NAME, RANGES, rangeIdx, PIP };
const api = { SPECIAL, kit, goesFirst, scanReads, fleeChance, BLOW_MAX, KNOCK, FIRE, XP, expectedShot, expectedFire, shotPower, nextSpecial, hazardNext, hazardById, strain, STRAIN_AT, partReady, partGain, teamCount, links, linked, burning, screenHeld, canLose, outParts, isGun, isTubes, weaponWait, reloadTurns, arcCap, refreshHull, slotOpen, bracedAt, rating, luck, weaponPowerMul, ARC_CAP, PIP_SIZE: PIP, hitChance, weaponReady, repairCost, once, rnd, ARCS, RANGES, XP_LEVELS, ORDERS, PIP, newShip, newOfficers, fitPart, slotsAvailable, start, act, order, legal, setPower, finish, view, stat, wstat, ceiling, timeline, channelPower, dodgeChance, partById, slotById, arcRegen, lanceRecharge, playerSpeed };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RunCore = api;
})(typeof window !== 'undefined' ? window : globalThis);

