/* Two more ways to play, for balance.js: SKILLED plays like a competent person, CARELESS like someone clicking the loudest button.
   Both use only what the screen shows: the kind of the enemy's next move always, its arc only after a scan or when the move is open,
   blips only once identified. A policy answers: prep, fight, choose, offers, event, refit.
   ctx: { opt, noise(p): true with chance p, note(kind, id) for usage counts }. opt.ban: ['order:alpha', ...] leaves a tool out, to measure what it is worth. */
const M = require('../src/run/run-map.js'), C = require('../src/run/run-core.js'), D = require('../src/run/run-data.js'), EV = require('../src/run/run-events.js');
const ARC = C.ARCS, RI = r => C.RANGES.indexOf(r), wslots = f => Object.keys(f.weapons);
const has = (p, k) => p.fx.base.some(e => e.key === k);
const frac = R => R.ship.hull / R.ship.hullMax;
const banned = (x, k) => !!(x.opt.ban && x.opt.ban.indexOf(k) >= 0);

/* ---------- fights ---------- */
/* what the enemy's visible move will cost the hull, if we brace `brace` (or nothing) and call the evasive order or not */
function blow(f, brace, evade) {
  const E = f.enemy, def = D.ENEMIES[f.enemyId], raw = E.intent; if (!raw || !raw.atk) return 0;
  const at = def.attacks.find(a => a.id === raw.atk), it = C.view(f).enemy.intent, kin = at.kind === 'kinetic', arcs = it && it.arc ? [it.arc] : at.arcs === 'side' ? ['port', 'stbd'] : ARC;
  let d = at.dmg * f.dmgScale * ((D.INTENTS[raw.id] || {}).mul || 1) * (1 + 0.06 * C.strain(f)); if (E.dronesMax) d *= E.drones / E.dronesMax; if (raw.id === 'ambush' && E.scanned > 0) d *= 0.6;
  if (f.sig === 2 && f.range === 'long') d *= D.SIGNATURES[2].longMul;
  if ((C.stat(f, 'decoy', 0) && !f.flags.decoy1) || (f.slip && (!kin || f.slip > 1)) ) return 0;
  if (C.stat(f, 'wall', 0) && !f.flags.wall1) d *= 0.5;
  d *= (1 - Math.min(0.75, C.stat(f, kin ? 'kinRes' : 'enRes', 0))) * (1 - (E.blunt || 0));
  const cap = f.ship.hullMax * (C.stat(f, 'hitCap', 0) || 0.5);
  const dodge = Math.min(95, C.dodgeChance(f) + (evade ? (C.stat(f, 'sureDodge', 0) ? 95 : 30) : 0) + (brace ? 10 : 0)), land = (1 - dodge / 100) * Math.min(1, ((E.acc || 80) + C.stat(f, 'enemyAcc', 0) - (E.dazed ? 40 : 0)) / 100), cut = 0.4 + 0.2 * Math.min(C.channelPower(f, 'shields'), 40) / 40;
  return land * arcs.reduce((a, arc) => { const x = brace === arc || (C.stat(f, 'braceWide', 0) && ({ fore: 'aft', aft: 'fore', port: 'stbd', stbd: 'port' })[brace] === arc) ? d * (1 - cut) : d, ab = Math.min(f.arcs[arc], x); return a + Math.min(cap, (x - ab) * (1 - Math.min(0.8, C.stat(f, 'armour', 0) / 100))) * 1.1 + ab * 0.3; }, 0) / arcs.length;
}
/* the enemy's usual damage a turn, as a player learns to expect it */
function foeDpt(f) { const E = f.enemy, def = D.ENEMIES[f.enemyId], T = def.phases ? def.phases[(E.phase || 1) - 1].intents : def.intents, w = T.reduce((a, i) => a + i.w, 0); return Math.max(4, T.reduce((a, i) => { const at = i.atk && def.attacks.find(z => z.id === i.atk); return a + (at ? at.dmg * i.w : 0); }, 0) / w * f.dmgScale * 0.5 * (E.dronesMax ? E.drones / E.dronesMax : 1)); }
/* our damage a turn at a range: the best ready weapon each turn, over a short cycle */
function pace(f, range) { const was = f.range; f.range = range; let s = 0, n = 0; wslots(f).map(sl => ({ s: C.expectedShot(f, sl), r: C.isTubes(f, sl) ? Math.max(1.3, C.reloadTurns(f, sl) * 0.7) : C.lanceRecharge(f, sl), off: !!f.ship.offline[sl] })).filter(w => !w.off).sort((a, b) => b.s - a.s).forEach(w => { const use = Math.min(1 / w.r, 1 - n); if (use > 0) { s += w.s * use; n += use; } }); f.range = was; return Math.max(4, s); }

function fightSkilled(f, x) {
  const L = C.legal(f), E = f.enemy, v = C.view(f), it = v.enemy.intent, raw = E.intent, kind = raw.part ? 'board' : raw.id, ready = n => !banned(x, 'order:' + n) && v.orders.find(o => o.name === n).ready;
  const rate = foeDpt(f) / pace(f, f.range), left = E.hull + E.screen * 0.7, turnsLeft = left / pace(f, f.range), off = C.outParts(f);
  const say = (n, a) => { const r = C.order(f, n, a || {}); if (r.ok) x.note('order', n); return r.ok; };
  /* officers first: orders are free */
  const guns = off.filter(C.isGun);
  if (off.length && ready('triage') && (guns.length || turnsLeft < 4 || off.length > 1)) say('triage');
  const b0 = blow(f), first = v.first === 'you' || raw.slow;
  const fires = L.filter(a => a.type === 'fire').map(a => ({ a, s: Math.min(C.expectedShot(f, a.slot) + C.expectedFire(f, a.slot) * Math.min(1, turnsLeft / 4), left) })).sort((p, q) => q.s - p.s);
  const opts = [], put = (a, s, tag) => { if (a) opts.push({ a, s, tag }); };
  const kill = s => s >= E.hull + E.screen && E.screen <= 0 ? (first ? b0 : 0) + 6 : 0;
  fires.forEach(o => { put(o.a, o.s * rate + kill(o.s) + (C.wstat(f, o.a.slot, 'w.blunt', 0) + C.wstat(f, o.a.slot, 'w.daze', 0) * 0.4) * b0 * (first ? 0.8 : 0.4), 'fire'); });
  const sum = fires.reduce((a, o) => a + o.s, 0), relay = kind === 'relay' ? E.screenMax * 0.7 * rate : 0, nx = v.enemy.next;
  if (relay) opts.forEach(o => { if (o.tag === 'fire' && o.s / rate > 28) o.s += relay * 0.8; });
  if (fires.length > 1 && ready('alpha') && !E.hardened) { const spare = fires.length > 2 ? 0.6 : nx && nx.in === 1 ? 0.4 : 0.95; put({ type: 'alpha' }, (sum - fires[1].s * spare) * rate + kill(sum) + (sum > 35 ? relay : 0), 'alpha'); }
  /* brace the arc we know, or guess a side against a broadside */
  if (raw.atk) L.filter(a => a.type === 'brace' && (!it || !it.arc || a.arc === it.arc)).forEach(a => put(a, b0 - blow(f, a.arc) + (C.linked(f, 'bulwark', 2) && it && it.arc ? 5 + (C.linked(f, 'bulwark', 3) ? 14 * rate : 0) : 0), 'brace'));
  if (kind === 'board') put(L.find(a => a.type === 'brace' && a.arc === it.arc), 14, 'brace');
  /* scan: to find a cloaked ship, or to read the arc when nothing is loaded */
  if (!banned(x, 'scan')) put({ type: 'scan' }, E.cloaked && !(E.scanned > 0) ? b0 * 0.4 + 1 : (E.scanned > 0 ? 0 : b0 > 12 ? 2 : 3) + Math.min(E.screen, C.stat(f, 'scanStrip', 0)) * rate * 0.8 + C.stat(f, 'scanMend', 0) * 0.2, 'scan');
  const lanceIn = raw.atk && D.ENEMIES[f.enemyId].attacks.find(a => a.id === raw.atk).kind !== 'kinetic', slip = C.stat(f, 'moveDodge', 0) && !f.slip && raw.atk && (lanceIn || C.stat(f, 'moveDodge', 0) > 1) ? b0 * (first ? 0.95 : 0.5) + (C.linked(f, 'ghost', 2) ? 1.5 : 0) : 0, wake = d => C.stat(f, 'wake', 0) && (d < 0 || C.stat(f, 'wakeIn', 0)) ? Math.max(0, C.FIRE * (3 + (C.linked(f, 'ember', 2) ? 2 : 0)) - (E.burn ? E.burn.dmg * E.burn.turns : 0)) * rate * Math.min(1, turnsLeft / 4) : 0, freeMove = C.stat(f, 'freeRangeChange', 0) && !f.flags.freeRange;
  /* range: what it does to our own guns, and the ways it answers a hook or a snare */
  if (!banned(x, 'range')) [-1, 1].forEach(d => { const ni = RI(f.range) + d; if (ni < 0 || ni > 2) return; const nr = C.RANGES[ni]; if (f.shear && f.shear.turn <= f.turn + 1) return;
    let s = (pace(f, nr) - pace(f, f.range)) * rate * Math.min(4, turnsLeft) + slip + wake(d) + (freeMove && fires.length ? fires[0].s * rate * 0.8 : 0) - (freeMove ? 2 : 0); if (d < 0 && f.arcLock) s += 6; if (d < 0 && kind === 'board') s += 12; if (d < 0 && kind === 'lock' && nr === 'long') s += 6; if (f.sig === 2 && f.range === 'long' && d > 0) s += 8; put({ type: 'range', dir: d }, s, 'range'); });
  if (C.outParts(f).length && L.some(a => a.type === 'repair')) { const sl = C.outParts(f)[0], w = C.isGun(sl); put({ type: 'repair' }, w ? (wslots(f).length - guns.length < 2 ? 22 : 8) * Math.min(1, turnsLeft / 3) : sl === 'plating' || sl === 'sensors' ? 7 : guns.length ? 4 : 1.5, 'repair'); }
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
/* how good a set of weapons is: damage over eight turns, one action a turn, against a middling ship. VAL: what a weapon does beyond its number */
const VAL = { 'w.arc': 1.1, 'w.ion': 0.95, 'w.burn': 1.6, 'w.scorch': 1.1, 'w.needle': 1.03, 'w.seek': 1.1, 'w.heavy': 1, 'w.flak': 1.12 };
function guns(ship) {
  const lit = Object.keys(ship.fitted).some(s => ['w.burn', 'drive.ember', 'react.ember'].indexOf(ship.fitted[s].part) >= 0);
  const W = ['w1', 'w2', 'w3', 'w4'].map(s => ship.fitted[s]).filter(Boolean).map(q => { const p = C.partById(q.part), g = k => p.fx.base.concat(q.up != null ? p.fx.up[q.up] : []).filter(e => e.key === k).reduce((a, e) => a + e.v, 0), kin = has(p, 'w.kinetic');
    return { kin, d: g('w.dmg') * (VAL[q.part] || 1) * (kin ? 0.95 : 1.05) * (q.up != null ? 1.12 : 1) * (q.part === 'w.scorch' && lit ? 1.25 : 1), every: kin ? g('w.reload') : 2 + g('w.recharge'), n: kin ? 2 : 1, at: 0 }; });
  let tot = 0; for (let t = 0; t < 8; t++) { W.forEach(w => { if (w.n < (w.kin ? 2 : 1) && w.at <= t) { w.n++; w.at = t + w.every; } }); const r = W.filter(w => w.n > 0).sort((a, b) => b.d - a.d)[0]; if (r) { tot += r.d; if (r.n === (r.kin ? 2 : 1)) r.at = t + r.every; r.n--; } }
  const mix = W.some(w => w.kin) && W.some(w => !w.kin); return tot / 8 * (mix ? 1 : 0.88);
}
/* a player's reading of the other parts, in salvage: how much better than the plain one it is, and which upgrade to take */
const LIKE = { 'react.storm': 3, 'sh.storm': 5, 'sen.storm': 3, 'drive.storm': 4, 'react.ember': 4, 'drive.ember': 3, 'pl.ember': 3, 'bay.ember': 3, 'drive.ghost': 3, 'thr.ghost': 5, 'sen.ghost': 5, 'bay.ghost': 3, 'sh.wall': 5, 'pl.wall': 6, 'thr.wall': 3, 'sick.wall': 4, 'sick.train': 2 };
const UP = { 'w.lance': 1, 'sh.storm': 1, 'react.ember': 1, 'pl.ember': 1, 'pl.wall': 1, 'thr.ghost': 1, 'sick.wall': 1, 'w.torp': 1, 'drive.std': 0, 'thr.std': 1, 'bay.std': 1, 'react.std': 0, 'sh.std': 1, 'pl.std': 0, 'sen.std': 0, 'sick.std': 0 };
const LINK = 5;                       /* what a link is worth to a player, on top of the parts themselves */
const linkSum = (R, fitted, want) => { const o = {}; Object.keys(fitted).forEach(s => { const t = C.partById(fitted[s].part).team; if (t) o[t] = (o[t] || 0) + 1; }); return Object.keys(o).reduce((a, t) => a + (o[t] >= 3 ? 2.2 : o[t] >= 2 ? 1 : 0.15) * LINK + (t === want ? 9 * o[t] : 0), 0); };
const like = q => (LIKE[q.part] || 0) + (q.up != null ? 2.5 : (q.xp || 0) * 1.2);
/* where a part would go and how much it would help, in salvage. opt.team: a player who has made up their mind */
function bestFit(R, h, want) {
  const p = C.partById(h.part), S = R.ship, nu = { part: h.part, xp: h.xp || 0, up: h.up == null ? null : h.up }, l0 = linkSum(R, S.fitted, want), wp = want && p.team !== want; let best = { slot: null, gain: -9 };
  const g0 = p.slot === 'weapon' ? guns(S) : 0;
  C.slotsAvailable(S).map(s => s.id).filter(s => p.slot === 'weapon' ? C.isGun(s) : s === p.slot).forEach(s => {
    const cur = S.fitted[s], fit = Object.assign({}, S.fitted, { [s]: nu }); let g = linkSum(R, fit, want) - l0 + (S.offline[s] ? 2 : 0);
    g += p.slot === 'weapon' ? (guns({ fitted: fit }) - g0) * 1.1 + (cur ? 0 : 1.5) : like(nu) - (cur ? like(cur) : -5); if (h.out) g -= 3; if (g > best.gain) best = { slot: s, gain: g }; });
  return best;
}
function manage(R, x) {
  Object.keys(R.ship.offline).sort((a, b) => C.isGun(b) - C.isGun(a)).forEach(sl => M.repairPart(R, sl));
  let g = 0; while (R.ship.hold.length && g++ < 40) { const h = R.ship.hold[0], b = bestFit(R, h, x.opt.team); if (b.gain > 0.4 && M.fitFromHold(R, 0, b.slot).ok) { x.note('fit', h.part); if (R.ship.hold.length) { const k = R.ship.hold.length - 1; if (bestFit(R, R.ship.hold[k], x.opt.team).gain <= 0.4) M.sellHold(R, k); } } else M.sellHold(R, 0); }
  Object.keys(R.ship.fitted).forEach(sl => { const q = R.ship.fitted[sl]; if (M.partReady(q)) { const ix = x.opt.up && x.opt.up[q.part] != null ? x.opt.up[q.part] : UP[q.part] != null ? UP[q.part] : 0; M.upgradePart(R, sl, ix); x.note('up', q.part + '+' + ix); } });
}
/* what a thing is worth to this ship right now, in salvage */
const cap = R => M.stat(R, 'lumiteCap', 10), hullPrice = R => frac(R) < 0.35 ? 0.3 : frac(R) < 0.65 ? 0.17 : 0.09;
function worth(R, k, n) {
  if (k === 'salvage') return n; if (k === 'data') return n * 0.12; if (k === 'xp') return n * 0.6;
  if (k === 'hull') return n > 0 ? Math.min(n, R.ship.hullMax - R.ship.hull) * hullPrice(R) : n * hullPrice(R) * 1.2;
  if (k === 'lumite') { const have = R.ship.lumite; return n > 0 ? Math.min(n, cap(R) - have) * (have < 4 ? 2.5 : have < 7 ? 1.2 : 0.4) : n * (have < 4 ? 4 : have < 7 ? 1.5 : 0.8); }
  if (k === 'threat') { const mk = [25, 50, 75][R.marks]; return -n * (n > 0 && mk && R.threat + n >= mk ? 0.8 : 0.3); }
  if (k === 'part') return 5 + R.sector * 0.7; return 0;
}
const fightCost = (R, foe, hard) => { const E = D.ENEMIES[foe]; return (E ? E.hull / 110 : 1) * (16 + 6 * R.sector) * (hard ? 1.25 : 1); };
const fightWorth = (R, foe, hard) => (hard ? 9 : 5.5) + R.sector * 0.8 + 3.5 - fightCost(R, foe, hard) * hullPrice(R) * 1.2 - (frac(R) < 0.35 ? 25 : 0) - 1.5;
function offerWorth(R, o, x) {
  let v = o.kind === 'part' ? Math.max(bestFit(R, o, x && x.opt.team).gain * 1.6, M.saleValue(R, o)) + (o.bonus || 0) : worth(R, o.kind, o.amount);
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
  const go = R.cards.map((c, i) => ({ c, i })).filter(o => o.c.found && !o.c.visited && R.ship.lumite + 1e-9 >= M.leastFuel(R, o.i, 2)).map(o => Object.assign(o, { v: cardWorth(R, o.c) })).sort((a, b) => b.v - a.v);
  const fixed = R.cards.some(c => c.type === 'gate' || c.type === 'guardian'), hidden = R.cards.some(c => c.p && !c.id), best = go[0];
  if (hidden && !fixed && st.n < 2 && (!best || best.v < 5) || (!best && st.n < 4)) { const h = heading(R), dirs = h ? [h].concat(DIRS.slice().sort((a, b) => (b[0] * h[0] + b[1] * h[1] + b[2] * h[2]) - (a[0] * h[0] + a[1] * h[1] + a[2] * h[2]))) : DIRS; const d = st.hint || dirs[st.n % dirs.length]; st.n++; return { scan: { dir: d, mode: st.hint && st.hint.focus ? 'focus' : 'sweep' } }; }
  if (!best) return { stuck: 1 };
  if (x.opt.skipGuardian && fixed) { const back = go.find(o => o.c.old && o.c.type !== 'contact' && R.cards.some(c => c.type === 'guardian')); if (back) return { fold: back.i, factor: 4 }; }
  const o = go.length > 1 && x.noise(2) && !fixed ? go[1] : best, spare = R.ship.lumite - 1.1 * (M.passages(R) - R.passage), hot = R.threat + 6 >= ([25, 50, 75][R.marks] || 101);
  const w = [hot || spare > 5 ? 7 : 6, 5, 4, 3, 2].find((k, i) => R.ship.lumite + 1e-9 >= M.leastFuel(R, o.i, k) && (i > 0 || spare > 2.5) && (k !== 5 || spare > 0)) || 2;
  return { fold: o.i, factor: w };
}
function buyAll(R, x) {
  const O = R.offers; let g = 0; while (g++ < 6) { const keep = Object.keys(R.ship.offline).length * 3, b = O.paid.filter(o => !o.sold && o.price + keep <= R.ship.salvage).map(o => ({ o, v: offerWorth(R, o, x) - o.price * (O.shop && R.sector < 5 ? 0.75 : R.sector === 5 ? 0.4 : 0.8) })).sort((p, q) => q.v - p.v)[0]; if (!b || b.v <= 0.3 || !M.claim(R, b.o.id).ok) break; x.note('buy', b.o.kind); x.spend('buy ' + b.o.kind, b.o.price); manage(R, x); }
}
function offersSkilled(R, x) {
  const O = R.offers;
  if (!O.taken && O.free.length) { const L = O.free.map(o => ({ o, v: offerWorth(R, o, x) })).sort((a, b) => b.v - a.v), ch = L.length > 1 && x.noise(2) ? L[1] : L[0]; L.forEach(q => x.note('seen', (q.o.risk ? 'risky ' : 'safe ') + q.o.kind)); if (M.claim(R, ch.o.id).ok) { x.note('took', (ch.o.risk ? 'risky ' : 'safe ') + ch.o.kind); manage(R, x); } }
  buyAll(R, x);
  while (O.shop && R.phase === 'offers' && R.data >= M.rerollCost(R.offers) && R.ship.salvage >= 16 && R.offers.rerolls < 3 && !R.offers.paid.some(o => o.kind === 'part' && !o.sold && offerWorth(R, o, x) > o.price * 0.75)) { const c = M.rerollCost(R.offers); if (!M.reroll(R).ok) break; x.spend('data: new stock', c); buyAll(R, x); }
  manage(R, x); M.leave(R);
}
function eventSkilled(R, x) {
  const E = R.event, L = E.choices.map((c, i) => ({ i, c, v: M.eventLock(R, c) ? null : choiceWorth(R, c) })).filter(o => o.v != null && !(E.toll && ((o.c.cost.salvage || 0) > R.ship.salvage || (o.c.cost.data || 0) > R.data))).sort((a, b) => b.v - a.v);
  const ch = L.length > 1 && x.noise(2) ? L[1] : L[0]; E.choices.forEach((c, i) => x.note('evseen', E.id + (E.stage ? '/' + E.stage : '') + '#' + i)); x.note('evtook', E.id + (E.stage ? '/' + E.stage : '') + '#' + ch.i); x.note('evcost', Object.keys(ch.c.cost || {}).join('+') || 'free'); return ch.i;
}
function refitSkilled(R, x) {
  manage(R, x); const S = R.ship, buy = (what, arg) => { const s0 = S.salvage, r = M.refit(R, what, arg); if (r.ok) x.spend('gate ' + what, s0 - S.salvage); return r.ok; };
  if (S.hull < S.hullMax * 0.6) buy('hull'); if (R.offers) buyAll(R, x);
  while (S.hullMax - S.hull > 25 && buy('hull')) { } while (S.lumite < Math.min(7, cap(R) - 3) && buy('lumite')) { }
  /* then time on the bench for whatever is nearest its upgrade */
  let g = 0; while (g++ < 20 && S.salvage >= 10) { const W = { w1: 3, w2: 3, w3: 3, w4: 3, plating: 2.5, shields: 2.5, thrusters: 2, reactor: 1.5, drive: 1.2 }, up = Object.keys(S.fitted).filter(s => M.tuneCost(R, s) != null).map(s => ({ s, v: (W[s] || 1) * (S.fitted[s].xp >= 0.5 ? 2 : 1) })).sort((a, b) => b.v - a.v)[0]; if (!up || !buy('tune', up.s)) break; x.note('tune', up.s); }
  manage(R, x);
  while (S.hullMax - S.hull > 5 && S.salvage > 9 && buy('hull')) { }
}
const skilled = {
  prep: R => { M.setPower(R, { propulsion: 10, shields: 20, sensors: 10, weapons: 60 }).ok; power(R, { propulsion: 30, shields: 20, sensors: 0, weapons: 50 }); },
  fight: fightSkilled, choose: chooseSkilled, offers: offersSkilled, event: eventSkilled, refit: refitSkilled, manage
};

/* ---------- careless: biggest gun, first option, no upkeep ---------- */
const careless = {
  prep: () => { },
  fight: (f, x) => { const L = C.legal(f), fire = L.filter(a => a.type === 'fire').sort((a, b) => C.wstat(f, b.slot, 'w.dmg', 0) - C.wstat(f, a.slot, 'w.dmg', 0)); if (fire.length) return fire[0]; const down = Object.keys(f.ship.offline).some(C.isGun); return down && L.find(a => a.type === 'repair') || { type: 'scan' }; },
  choose: (R, x) => { const i = R.cards.findIndex((c, i) => c.found && !c.visited && R.ship.lumite + 1e-9 >= M.leastFuel(R, i, 2)); if (i < 0) { const st = x.st; st.n = (st.n || 0) + 1; return (R.pulses || 0) > 4 ? { stuck: 1 } : { scan: { dir: st.hint || DIRS[st.n % 6], mode: st.hint && st.hint.focus ? 'focus' : 'sweep' } }; } return { fold: i, factor: [5, 4, 3, 2].find(k => R.ship.lumite + 1e-9 >= M.leastFuel(R, i, k)) || 2 }; },
  offers: (R, x) => { const O = R.offers; if (!O.taken && O.free.length) M.claim(R, O.free[0].id); (O.paid || []).forEach(o => { if (o.kind === 'part') M.claim(R, o.id); }); careless.manage(R); M.leave(R); },
  event: (R) => { const L = R.event.choices.map((c, i) => i).filter(i => !M.eventLock(R, R.event.choices[i])); return R.event.toll ? 2 : L[0]; },
  refit: R => { (R.offers && R.offers.paid || []).slice(0, 2).forEach(o => M.claim(R, o.id)); careless.manage(R); while (R.ship.hull < R.ship.hullMax * 0.6 && M.refit(R, 'hull').ok) { } if (R.ship.lumite < 5) M.refit(R, 'lumite'); ['w1', 'w2'].forEach(s => M.refit(R, 'tune', s)); },
  manage: R => { let g = 0; while (R.ship.hold.length && g++ < 20) { const p = C.partById(R.ship.hold[0].part), empty = C.slotsAvailable(R.ship).map(s => s.id).filter(C.isGun).find(s => !R.ship.fitted[s]); if (!(p.slot === 'weapon' && empty && M.fitFromHold(R, 0, empty).ok)) M.sellHold(R, 0); } Object.keys(R.ship.offline).filter(C.isGun).forEach(s => M.repairPart(R, s)); }
};
module.exports = { skilled, careless, blow, guns, power };
