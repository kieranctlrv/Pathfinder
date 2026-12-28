/* Two more ways to play, for balance.js: SKILLED plays like a competent person, CARELESS like someone clicking the loudest button.
   Both use only what the screen shows: the kind of the enemy's next move always, its arc only after a scan or when the move is open,
   blips only once identified. A policy answers: prep, fight, choose, offers, event, refit.
   ctx: { opt, noise(p): true with chance p, note(kind, id) for usage counts }. opt.ban: ['order:alpha', ...] leaves a tool out, to measure what it is worth. */
const M = require('../src/run/run-map.js'), C = require('../src/run/run-core.js'), D = require('../src/run/run-data.js'), EV = require('../src/run/run-events.js');
const ARC = C.ARCS, RI = r => C.RANGES.indexOf(r), wslots = f => Object.keys(f.weapons);
const kinetic = p => !!p.base.find(e => e.key === 'w.kinetic');
const frac = R => R.ship.hull / R.ship.hullMax;
const banned = (x, k) => !!(x.opt.ban && x.opt.ban.indexOf(k) >= 0);

/* ---------- fights ---------- */
/* what the enemy's visible move will cost the hull, if we brace `brace` (or nothing) and call the evasive order or not */
function blow(f, brace, evade) {
  const E = f.enemy, def = D.ENEMIES[f.enemyId], raw = E.intent; if (!raw || !raw.atk) return 0;
  const at = def.attacks.find(a => a.id === raw.atk), it = C.view(f).enemy.intent, kin = at.kind === 'kinetic', arcs = it && it.arc ? [it.arc] : at.arcs === 'side' ? ['port', 'stbd'] : ARC;
  let d = at.dmg * f.dmgScale * ((D.INTENTS[raw.id] || {}).mul || 1) * (1 + 0.06 * C.strain(f)); if (E.dronesMax) d *= E.drones / E.dronesMax; if (raw.id === 'ambush' && E.scanned > 0) d *= 0.6;
  if (f.sig === 2 && f.range === 'long') d *= D.SIGNATURES[2].longMul;
  d *= 1 - Math.min(0.75, C.stat(f, kin ? 'kinRes' : 'enRes', 0));
  const dodge = Math.min(95, C.dodgeChance(f) + (evade ? 30 : 0) + (brace ? 10 : 0)), land = (1 - dodge / 100) * Math.min(1, ((E.acc || 80) + C.stat(f, 'enemyAcc', 0)) / 100), cut = 0.4 + 0.2 * Math.min(C.channelPower(f, 'shields'), 40) / 40;
  return land * arcs.reduce((a, arc) => { const x = brace === arc ? d * (1 - cut) : d, ab = Math.min(f.arcs[arc], x); return a + (x - ab) * (1 - Math.min(0.8, C.stat(f, 'armour', 0) / 100)) * 1.1 + ab * 0.3; }, 0) / arcs.length;
}
/* the enemy's usual damage a turn, as a player learns to expect it */
function foeDpt(f) { const E = f.enemy, def = D.ENEMIES[f.enemyId], T = def.phases ? def.phases[(E.phase || 1) - 1].intents : def.intents, w = T.reduce((a, i) => a + i.w, 0); return Math.max(4, T.reduce((a, i) => { const at = i.atk && def.attacks.find(z => z.id === i.atk); return a + (at ? at.dmg * i.w : 0); }, 0) / w * f.dmgScale * 0.5 * (E.dronesMax ? E.drones / E.dronesMax : 1)); }
/* our damage a turn at a range: the best ready weapon each turn, over a short cycle */
function pace(f, range) { const was = f.range; f.range = range; let s = 0, n = 0; wslots(f).map(sl => ({ s: C.expectedShot(f, sl), r: C.wstat(f, sl, 'w.kinetic', 0) ? 2 : C.lanceRecharge(f, sl), off: !!f.ship.offline[sl] })).filter(w => !w.off).sort((a, b) => b.s - a.s).forEach(w => { const use = Math.min(1 / w.r, 1 - n); if (use > 0) { s += w.s * use; n += use; } }); f.range = was; return Math.max(4, s); }

function fightSkilled(f, x) {
  const L = C.legal(f), E = f.enemy, v = C.view(f), it = v.enemy.intent, raw = E.intent, kind = raw.id, ready = n => !banned(x, 'order:' + n) && v.orders.find(o => o.name === n).ready;
  const rate = foeDpt(f) / pace(f, f.range), left = E.hull + E.screen * 0.7, turnsLeft = left / pace(f, f.range), off = Object.keys(f.ship.offline).filter(s => f.ship.offline[s].frac < 1);
  const say = (n, a) => { const r = C.order(f, n, a || {}); if (r.ok) x.note('order', n); return r.ok; };
  /* officers first: orders are free */
  const guns = off.filter(s => /^sec\.w/.test(s));
  if (off.some(s => f.ship.offline[s].frac < 0.5) && ready('triage') && (guns.length || turnsLeft < 4 || off.length > 1)) say('triage');
  const b0 = blow(f), first = v.first === 'you' || raw.slow;
  const fires = L.filter(a => a.type === 'fire').map(a => ({ a, s: Math.min(C.expectedShot(f, a.slot), left) })).sort((p, q) => q.s - p.s);
  const opts = [], put = (a, s, tag) => { if (a) opts.push({ a, s, tag }); };
  /* fire what suits the target; a torpedo has a price when the racks are low */
  const kill = s => s >= E.hull + E.screen && E.screen <= 0 ? (first ? b0 : 0) + 6 : 0;
  fires.forEach(o => { const kin = C.wstat(f, o.a.slot, 'w.kinetic', 0) && !C.isSlug(f, o.a.slot); put(o.a, o.s * rate + kill(o.s) - (kin && f.ship.torpedoes < 4 && !f.meta.guardian ? 1.5 : 0), 'fire'); });
  const sum = fires.reduce((a, o) => a + o.s, 0), relay = kind === 'relay' ? E.screenMax * 0.7 * rate : 0, nx = v.enemy.next;
  if (relay) opts.forEach(o => { if (o.tag === 'fire' && o.s / rate > 28) o.s += relay * 0.8; });
  if (fires.length > 1 && ready('alpha') && !E.hardened) { const spare = fires.length > 2 ? 0.6 : nx && nx.in === 1 ? 0.4 : 0.95; put({ type: 'alpha' }, (sum - fires[1].s * spare) * rate + kill(sum) + (sum > 35 ? relay : 0), 'alpha'); }
  /* brace the arc we know, or guess a side against a broadside */
  if (raw.atk) L.filter(a => a.type === 'brace' && (!it || !it.arc || a.arc === it.arc)).forEach(a => put(a, b0 - blow(f, a.arc), 'brace'));
  if (kind === 'board') put(L.find(a => a.type === 'brace' && a.arc === it.arc), 14, 'brace');
  /* scan: to find a cloaked ship, or to read the arc when nothing is loaded */
  if (!banned(x, 'scan')) put({ type: 'scan' }, E.cloaked && !(E.scanned > 0) ? b0 * 0.4 + 1 : E.scanned > 0 ? 0 : b0 > 12 ? 2 : 3, 'scan');
  /* range: what it does to our own guns, and the ways it answers a hook or a snare */
  if (!banned(x, 'range')) [-1, 1].forEach(d => { const ni = RI(f.range) + d; if (ni < 0 || ni > 2) return; const nr = C.RANGES[ni]; if (f.shear && f.shear.turn <= f.turn + 1) return;
    let s = (pace(f, nr) - pace(f, f.range)) * rate * Math.min(4, turnsLeft); if (d < 0 && f.arcLock) s += 6; if (d < 0 && kind === 'board') s += 12; if (d < 0 && kind === 'lock' && nr === 'long') s += 6; if (f.sig === 2 && f.range === 'long' && d > 0) s += 8; put({ type: 'range', dir: d }, s, 'range'); });
  if (off.length && L.some(a => a.type === 'repair')) { const sl = off[0], w = /^sec\.w/.test(sl); put({ type: 'repair' }, w ? (wslots(f).length - guns.length < 2 ? 22 : 8) * Math.min(1, turnsLeft / 3) : sl === 'eng.hull' || sl === 'sci.array' ? 7 : guns.length ? 4 : 1.5, 'repair'); }
  put({ type: 'pass' }, -1, 'pass');
  opts.sort((p, q) => q.s - p.s);
  const ch = x.noise(1) && opts.length > 1 ? opts[1] : opts[0], bl = blow(f, ch.a.type === 'brace' ? ch.a.arc : null);
  if (raw.atk && ready('dodge') && (raw.heavy || bl > 18 || (turnsLeft < 2.5 && bl > 6))) say('dodge');
  else if (kind === 'board' && ch.tag !== 'brace' && ch.tag !== 'range' && ready('dodge')) say('dodge');
  if (/fire|alpha/.test(ch.tag) && !E.mark && ready('weakpoint')) { const has = p => D.ENEMIES[f.enemyId].parts.some(q => q.id === p); if (E.screen >= 30 && has('screen')) say('weakpoint', { part: 'screen' }); else if (E.armour >= 2 && has('belt') && turnsLeft > 2) say('weakpoint', { part: 'belt' }); }
  if (ready('reroute') && (raw.atk || f.turn > 2)) say('reroute', { channel: f.power.weapons < 40 ? 'weapons' : ch.tag === 'brace' ? 'shields' : 'propulsion' });
  x.note('act', ch.tag); if (ch.a.type === 'fire') x.note('weapon', f.ship.fitted[ch.a.slot].part);
  return ch.a;
}
/* the player's dials: guns first, then engines and shields; sensors up while looking around, which costs nothing */
const SAIL = { propulsion: 15, shields: 15, sensors: 60, weapons: 10 };
function power(R, p) { const c = {}; let over = 0; const f = { ship: R.ship, officers: R.officers, power: R.power, boosts: [], flags: {}, enemy: {}, weapons: {} }; D.CHANNELS.forEach(k => { c[k] = Math.min(p[k], C.ceiling(f, k)); over += p[k] - c[k]; }); if (over) D.CHANNELS.forEach(k => { const g = Math.min(over, C.ceiling(f, k) - c[k]); c[k] += g; over -= g; }); return M.setPower(R, c); }

/* ---------- ship: parts, repairs, prices ---------- */
/* how good a set of weapons is: damage over eight turns, one action a turn, against a middling ship */
function guns(ship) {
  const W = ['sec.w1', 'sec.w2', 'sec.w3', 'sec.w4'].map(s => ship.fitted[s]).filter(Boolean).map(f => { const p = C.partById(f.part), g = k => p.base.filter(e => e.key === k).reduce((a, e) => a + e.v * (1 + 0.2 * (f.tier - 1)), 0) + p.perks.filter(q => (f.lv || 0) >= q.l).reduce((a, q) => a + q.e.filter(e => e.key === k).reduce((b, e) => b + e.v, 0), 0); const kin = kinetic(p);
    return { kin, d: g('w.dmg') * Math.max(1, Math.floor(g('w.shots') || 1)) * (kin ? 0.95 : 1.05), every: kin ? 2 : Math.max(1, 2 + g('w.recharge')), cost: kin ? g('w.cost') : 0, at: 0 }; });
  let tot = 0; for (let t = 0; t < 8; t++) { const r = W.filter(w => w.at <= t).sort((a, b) => b.d - a.d - (b.cost - a.cost) * 2)[0]; if (r) { tot += r.d - r.cost * 2; r.at = t + r.every; } }
  const mix = W.some(w => w.kin) && W.some(w => !w.kin); return tot / 8 * (mix ? 1 : 0.88);
}
/* a player's reading of the other parts, in salvage: how much better than the starter one of the same Mk is */
const LIKE = { 'sec.coupling.cap': 1, 'eng.shield.bulwark': 6, 'eng.shield.reson': 3, 'eng.emit.wide': 1, 'eng.emit.focus': 3, 'eng.defl.refl': 1, 'eng.defl.layer': 3, 'eng.cap.thr': 6, 'eng.cap.res': 4, 'eng.fold.long': 2, 'eng.fold.quiet': 2, 'eng.reactor.heavy': 1, 'eng.reactor.surge': 1,
  'eng.hull.react': 1, 'eng.hull.abl': 9, 'ops.engine.burst': 2, 'ops.engine.eff': 0.5, 'ops.thr.vector': 2, 'ops.thr.evade': 2, 'ops.fuel.ext': 1, 'ops.fuel.compact': 1, 'ops.cargo.reinf': 0.5, 'ops.cargo.scav': 4, 'sci.array.long': 2, 'sci.array.track': 1, 'sci.proc.tact': 1, 'sci.proc.analytic': 3,
  'sci.jam.screen': 3, 'sci.jam.decoy': 3, 'sci.comms.courier': 2, 'sci.comms.listen': 0.5, 'med.dc.rapid': 3, 'med.dc.fire': 1, 'med.repair.fab': 2, 'med.repair.field': 8, 'med.deck.trauma': 1, 'med.deck.train': 0.5 };
const TIER = { 'eng.hull': 3, 'eng.shield': 1.5, 'ops.thrusters': 2, 'sci.jammer': 1.5, 'eng.deflector': 1.5, 'med.repair': 1, 'eng.emitters': 1, 'sci.array': 1.5 };   /* what a Mk is worth in a slot that has something to strengthen */
const like = fit => (LIKE[fit.part] || 0) * (1 + 0.25 * (fit.tier - 1)) + (fit.tier - 1) * (TIER[C.partById(fit.part).slot] || 0.3) + (fit.lv || 0) * 1.2;
/* where a part would go and how much it would help, in salvage */
function bestFit(R, h) {
  const p = C.partById(h.part), lv = h.lv != null ? h.lv : C.partLevel(h.xp || 0), nu = { part: h.part, tier: h.tier, lv };
  if (p.slot !== 'weapon') { const cur = R.ship.fitted[p.slot]; return { slot: p.slot, gain: cur ? like(nu) - like(cur) + (R.ship.offline[p.slot] ? 2 : 0) : 5 }; }
  const g0 = guns(R.ship); let best = { slot: null, gain: -9 };
  ['sec.w1', 'sec.w2', 'sec.w3', 'sec.w4'].filter(s => R.ship.unlocked.indexOf(s) >= 0).forEach(s => { const fit = Object.assign({}, R.ship.fitted, { [s]: nu }), g = (guns({ fitted: fit }) - g0) * 1.1 + (R.ship.fitted[s] ? 0 : 1.5); if (g > best.gain) best = { slot: s, gain: g }; });
  return best;
}
function manage(R, x) {
  Object.keys(R.ship.offline).sort((a, b) => /^sec\.w/.test(b) - /^sec\.w/.test(a)).forEach(sl => M.repairPart(R, sl));
  let g = 0; while (R.ship.hold.length && g++ < 40) { const h = R.ship.hold[0], b = bestFit(R, h), old = b.slot && R.ship.fitted[b.slot]; if (b.gain > 0.4 && M.fitFromHold(R, 0, b.slot).ok) { x.note('fit', h.part); if (old) { const i = R.ship.hold.findIndex(q => q.part === old.part && q.tier === old.tier); if (i >= 0) M.sellFromHold(R, i); } } else M.sellFromHold(R, 0); }
}
/* what a thing is worth to this ship right now, in salvage */
const cap = R => M.stat(R, 'lumiteCap', 10), hullPrice = R => frac(R) < 0.35 ? 0.3 : frac(R) < 0.65 ? 0.17 : 0.09;
function worth(R, k, n) {
  if (k === 'salvage') return n; if (k === 'data') return n * 0.12; if (k === 'xp') return n * 0.6;
  if (k === 'hull') return n > 0 ? Math.min(n, R.ship.hullMax - R.ship.hull) * hullPrice(R) : n * hullPrice(R) * 1.2;
  if (k === 'lumite') { const have = R.ship.lumite; return n > 0 ? Math.min(n, cap(R) - have) * (have < 4 ? 2.5 : have < 7 ? 1.2 : 0.4) : n * (have < 4 ? 4 : have < 7 ? 1.5 : 0.8); }
  if (k === 'torpedoes') { const have = R.ship.torpedoes; return n * (n > 0 ? (have < 4 ? 2.4 : have < 8 ? 1.4 : 0.5) : (have < 5 ? 2.6 : 1.3)); }
  if (k === 'threat') { const mk = [25, 50, 75][R.marks]; return -n * (n > 0 && mk && R.threat + n >= mk ? 0.8 : 0.3); }
  if (k === 'part') return 5 + R.sector * 0.7; return 0;
}
const fightCost = (R, foe, hard) => { const E = D.ENEMIES[foe]; return (E ? E.hull / 110 : 1) * (16 + 6 * R.sector) * (hard ? 1.25 : 1); };
const fightWorth = (R, foe, hard) => (hard ? 9 : 5.5) + R.sector * 0.8 + 3.5 - fightCost(R, foe, hard) * hullPrice(R) * 1.2 - (frac(R) < 0.35 ? 25 : 0) - 1.5;
function offerWorth(R, o) {
  let v = o.kind === 'part' ? Math.max(bestFit(R, o).gain * 1.6, (3 + 2 * o.tier) * 0.5) + (o.bonus || 0) : worth(R, o.kind, o.amount);
  if (o.risk) { const k = o.risk; v += k.type === 'part' ? -3.5 : worth(R, k.type, k.type === 'threat' ? k.amount : -k.amount); } return v;
}
function choiceWorth(R, ch) {
  const c = ch.cost || {}, w = ch.reward || {}, q = ch.risk ? ch.risk.chance / 100 : 0, sc = (k, n) => EV.scaled(R, k, n); let v = 0;
  Object.keys(c).forEach(k => { v += k === 'hours' ? worth(R, 'threat', c[k] * 8 * (1 + M.SECTOR_THREAT * (R.sector - 1))) : k === 'threat' ? worth(R, 'threat', c[k]) : worth(R, k, -(R.event.toll ? c[k] : sc(k, c[k]))); });
  Object.keys(w).forEach(k => { v += (1 - q) * (k === 'xp' ? Object.keys(w.xp).reduce((a, d) => a + worth(R, 'xp', w.xp[d]), 0) : k === 'gate' ? 2 : k === 'part' ? worth(R, 'part') : worth(R, k, k === 'threat' ? w[k] : sc(k, w[k]))); });
  if (ch.risk) { const p = ch.risk.penalty || {}; Object.keys(p).forEach(k => { v += q * (k === 'part' ? -3.5 : k === 'threat' ? worth(R, k, p[k]) : worth(R, k, -sc(k, p[k]))); }); if (ch.risk.fight) v += q * fightWorth(R, EV.foe(R, ch.risk.fight, D.ENEMIES)); }
  if (ch.fight) v += fightWorth(R, R.event.toll ? R.event.foe : EV.foe(R, ch.fight, D.ENEMIES), R.event.hard);
  if (ch.next) v += 4; return v;
}

/* ---------- the map ---------- */
function cardWorth(R, c) {
  if (c.type === 'gate') return 50; if (c.type === 'guardian') return 40;   /* fixed places are always known */
  const S = R.ship; let v;
  if (!c.id) v = 3 - (frac(R) < 0.5 ? 6 : 0);                               /* an unread blip is usually a contact or an outpost */
  else if (c.type === 'contact') { v = fightWorth(R, c.foe, c.hard); if (D.ENEMIES[c.foe].toll) v = Math.max(v, -4); }
  else if (c.type === 'shop') v = S.salvage < 6 ? 1 : 3 + Math.min(9, S.salvage * 0.35) + (frac(R) < 0.6 ? 4 : 0);
  else if (c.type === 'outpost') v = S.salvage < 5 ? 0.5 : 1.5 + Math.min(5, S.salvage * 0.25);
  else v = { wreck: 9, trace: 10.5, anomaly: 5.5 }[c.type] || 0;
  return v - (S.lumite < 5 ? 2.2 : 0.9) * c.fuel;
}
function heading(R) { const p = R.pos || [0, 0, 0], l = Math.hypot(p[0], p[1], p[2]); return l > 1 ? p.map(x => x / l) : null; }   /* places lean the way we have been going */
const DIRS = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function chooseSkilled(R, x) {
  if (!x.opt.noSail) power(R, SAIL);
  const st = x.st, key = R.sector * 10 + R.passage; if (st.key !== key) { st.key = key; st.n = 0; st.hint = null; }
  const go = R.cards.map((c, i) => ({ c, i })).filter(o => o.c.found && !o.c.visited && R.ship.lumite + 1e-9 >= o.c.fuel * M.foldFuelMult(2)).map(o => Object.assign(o, { v: cardWorth(R, o.c) })).sort((a, b) => b.v - a.v);
  const fixed = R.cards.some(c => c.type === 'gate' || c.type === 'guardian'), hidden = R.cards.some(c => c.p && !c.id), best = go[0];
  if (hidden && !fixed && st.n < 4 && (!best || best.v < 5) || (!best && st.n < 7)) { const h = heading(R), dirs = h ? [h].concat(DIRS.slice().sort((a, b) => (b[0] * h[0] + b[1] * h[1] + b[2] * h[2]) - (a[0] * h[0] + a[1] * h[1] + a[2] * h[2]))) : DIRS; const d = st.hint || dirs[st.n % dirs.length]; st.n++; return { scan: { dir: d, mode: st.hint && st.hint.focus ? 'focus' : 'sweep' } }; }
  if (!best) return { stuck: 1 };
  if (x.opt.skipGuardian && fixed) { const back = go.find(o => o.c.old && o.c.type !== 'contact' && R.cards.some(c => c.type === 'guardian')); if (back) return { fold: back.i, factor: 4 }; }
  const o = go.length > 1 && x.noise(2) && !fixed ? go[1] : best, spare = R.ship.lumite - 1.1 * (M.passages(R) - R.passage), hot = R.threat + 6 >= ([25, 50, 75][R.marks] || 101);
  const w = [hot || spare > 5 ? 7 : 6, 5, 4, 3, 2].find((k, i) => R.ship.lumite + 1e-9 >= o.c.fuel * M.foldFuelMult(k) && (i > 0 || spare > 2.5) && (k !== 5 || spare > 0)) || 2;
  return { fold: o.i, factor: w };
}
function buyAll(R, x) {
  const O = R.offers; let g = 0; while (g++ < 6) { const keep = Object.keys(R.ship.offline).length * 3, b = O.paid.filter(o => !o.sold && o.price + keep <= R.ship.salvage).map(o => ({ o, v: offerWorth(R, o) - o.price * (O.shop && R.sector < 5 ? 0.75 : R.sector === 5 ? 0.4 : 0.8) })).sort((p, q) => q.v - p.v)[0]; if (!b || b.v <= 0.3 || !M.claim(R, b.o.id).ok) break; x.note('buy', b.o.kind); x.spend('buy ' + b.o.kind, b.o.price); manage(R, x); }
}
function offersSkilled(R, x) {
  const O = R.offers;
  if (!O.taken && O.free.length) { const L = O.free.map(o => ({ o, v: offerWorth(R, o) })).sort((a, b) => b.v - a.v), ch = L.length > 1 && x.noise(2) ? L[1] : L[0]; L.forEach(q => x.note('seen', (q.o.risk ? 'risky ' : 'safe ') + q.o.kind)); if (M.claim(R, ch.o.id).ok) { x.note('took', (ch.o.risk ? 'risky ' : 'safe ') + ch.o.kind); manage(R, x); } }
  buyAll(R, x);
  while (O.shop && R.phase === 'offers' && R.data >= M.rerollCost(R.offers) && R.ship.salvage >= 16 && R.offers.rerolls < 3 && !R.offers.paid.some(o => o.kind === 'part' && !o.sold && offerWorth(R, o) > o.price * 0.75)) { const c = M.rerollCost(R.offers); if (!M.reroll(R).ok) break; x.spend('data: new stock', c); buyAll(R, x); }
  manage(R, x); M.leave(R);
}
function eventSkilled(R, x) {
  const E = R.event, L = E.choices.map((c, i) => ({ i, c, v: M.eventLock(R, c) ? null : choiceWorth(R, c) })).filter(o => o.v != null && !(E.toll && ((o.c.cost.salvage || 0) > R.ship.salvage || (o.c.cost.data || 0) > R.data))).sort((a, b) => b.v - a.v);
  const ch = L.length > 1 && x.noise(2) ? L[1] : L[0]; E.choices.forEach((c, i) => x.note('evseen', E.id + (E.stage ? '/' + E.stage : '') + '#' + i)); x.note('evtook', E.id + (E.stage ? '/' + E.stage : '') + '#' + ch.i); x.note('evcost', Object.keys(ch.c.cost || {}).join('+') || 'free'); return ch.i;
}
function refitSkilled(R, x) {
  manage(R, x); const S = R.ship, buy = (what, arg) => { const s0 = S.salvage, r = M.refit(R, what, arg); if (r.ok) x.spend('gate ' + what, s0 - S.salvage); return r.ok; };
  while (S.hullMax - S.hull > 25 && buy('hull')) { } while (S.torpedoes < 6 && buy('torpedoes')) { } while (S.lumite < Math.min(7, cap(R) - 3) && buy('lumite')) { }
  /* then the best Mk for the money, keeping a little for repairs */
  let g = 0; while (g++ < 30) { const up = Object.keys(S.fitted).filter(s => S.fitted[s].tier < 3).map(s => { const f = S.fitted[s], n = Object.assign({}, S.fitted, { [s]: Object.assign({}, f, { tier: f.tier + 1 }) }), v = /^sec\.w/.test(s) ? (guns({ fitted: n }) - guns(S)) * 1.6 : (like(n[s]) - like(f)) * 1.2; const c = M.tierCost(R, s) || 1e9; return { s, v: v / c, c }; }).filter(o => o.v > 0.12 && S.salvage - o.c >= 4).sort((a, b) => b.v - a.v)[0]; if (!up || !buy('tier', up.s)) break; x.note('tier', up.s); }
  while (S.hullMax - S.hull > 5 && S.salvage > 9 && buy('hull')) { } while (S.torpedoes < 10 && S.salvage > 9 && buy('torpedoes')) { }
}
const skilled = {
  prep: R => { M.setPower(R, { propulsion: 10, shields: 20, sensors: 10, weapons: 60 }).ok; power(R, { propulsion: 30, shields: 20, sensors: 0, weapons: 50 }); },
  fight: fightSkilled, choose: chooseSkilled, offers: offersSkilled, event: eventSkilled, refit: refitSkilled, manage
};

/* ---------- careless: biggest gun, first option, no upkeep ---------- */
const careless = {
  prep: () => { },
  fight: (f, x) => { const L = C.legal(f), fire = L.filter(a => a.type === 'fire').sort((a, b) => C.wstat(f, b.slot, 'w.dmg', 0) - C.wstat(f, a.slot, 'w.dmg', 0)); if (fire.length) return fire[0]; const down = Object.keys(f.ship.offline).filter(s => /^sec\.w/.test(s)).length >= Object.keys(f.weapons).length - 1; return down && L.find(a => a.type === 'repair') || { type: 'scan' }; },
  choose: (R, x) => { const i = R.cards.findIndex(c => c.found && !c.visited && R.ship.lumite + 1e-9 >= c.fuel * M.foldFuelMult(2)); if (i < 0) { const st = x.st; st.n = (st.n || 0) + 1; return (R.emptyScans || 0) > 7 ? { stuck: 1 } : { scan: { dir: st.hint || DIRS[st.n % 6], mode: st.hint && st.hint.focus ? 'focus' : 'sweep' } }; } return { fold: i, factor: [5, 4, 3, 2].find(k => R.ship.lumite + 1e-9 >= R.cards[i].fuel * M.foldFuelMult(k)) || 2 }; },
  offers: (R, x) => { const O = R.offers; if (!O.taken && O.free.length) M.claim(R, O.free[0].id); (O.paid || []).forEach(o => { if (o.kind === 'part') M.claim(R, o.id); }); careless.manage(R); M.leave(R); },
  event: (R) => { const L = R.event.choices.map((c, i) => i).filter(i => !M.eventLock(R, R.event.choices[i])); return R.event.toll ? 2 : L[0]; },
  refit: R => { careless.manage(R); while (R.ship.hull < R.ship.hullMax * 0.6 && M.refit(R, 'hull').ok) { } if (R.ship.lumite < 5) M.refit(R, 'lumite'); while (R.ship.torpedoes < 4 && M.refit(R, 'torpedoes').ok) { } ['sec.w1', 'sec.w2'].forEach(s => M.refit(R, 'tier', s)); },
  manage: R => { let g = 0; while (R.ship.hold.length && g++ < 20) { const p = C.partById(R.ship.hold[0].part), empty = ['sec.w1', 'sec.w2', 'sec.w3', 'sec.w4'].find(s => R.ship.unlocked.indexOf(s) >= 0 && !R.ship.fitted[s]); if (!(p.slot === 'weapon' && empty && M.fitFromHold(R, 0, empty).ok)) M.sellFromHold(R, 0); } const G = Object.keys(R.ship.offline).filter(s => /^sec\.w/.test(s)); if (G.length >= Object.keys(R.ship.fitted).filter(s => /^sec\.w/.test(s)).length - 1) G.forEach(s => M.repairPart(R, s)); }
};
module.exports = { skilled, careless, blow, guns, power };
