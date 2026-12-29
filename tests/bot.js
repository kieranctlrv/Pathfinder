/* The test bot: plays one seeded Run and times it. Used by balance.js (numbers) and engine.js (asserts).
   skill 'simple' (default): fires the best ready weapon, braces a blow it has been warned about, scans when nothing is loaded. No officer orders, no range work.
   BOT_HP and BOT_DMG in the environment replace the two dials in DIFFICULTY, to try a harder or softer game.
   skill 'good': the same, plus officer orders and range changes. The simple bot is a floor for a person, the good one is closer to a careful player. */
/* skill 'skilled' and 'careless' live in bot-skilled.js. opt.noise: chance of taking the second-best option, drawn from opt.nseed (the Run's own dice are untouched). */
const POL = require('./bot-skilled.js');
const M = require('../src/run/run-map.js'), C = require('../src/run/run-core.js'), D = require('../src/run/run-data.js');
/* seconds of real play per thing, for the minutes estimate */
const T = { turn: 8, fight: 14, scan: 9, pick: 6, arrive: 5, wreck: 20, trace: 20, outpost: 25, shop: 45, event: 30, drop: 6, gate: 60 };
const passagesOf = (R, n) => M.passages ? M.passages(R, n) : (n === 5 ? 6 : 7);
const foldMin = (R, d, w) => M.foldMinutes ? M.foldMinutes(R, d, w) : 410.9 * d / Math.pow(w, 10 / 3);
/* which way to a place: through trouble when it can be afforded, else round it */
const wayTo = (R, ix, w) => { const L = M.routes(R, ix), ok = L.filter(r => R.ship.lumite + 1e-9 >= M.fuelFor(R, ix, w, r.id)), D = L[0]; if (L.length < 2 || ok.length < 2) return ok[0] || D; const S = R.ship; if (D.quiet) return S.lumite - M.fuelFor(R, ix, w, 'direct') > 3 ? D : L[1]; return S.hull / S.hullMax > (D.fuel < 1 ? 0.6 : 0.8) ? D : L[1]; };
const shot = (f, sl) => C.expectedShot(f, sl) + C.expectedFire(f, sl) * 0.6;

function fightTurn(f, skill) {
  const L = C.legal(f), E = f.enemy, v = C.view(f), it = v.enemy.intent, has = t => t === 'repair' && !C.outParts(f).length ? undefined : L.find(a => a.type === t);
  const brace = arc => L.find(a => a.type === 'brace' && a.arc === arc);
  const fire = L.filter(a => a.type === 'fire').map(a => ({ a, s: shot(f, a.slot) })).sort((x, y) => y.s - x.s);
  const weaponDown = Object.keys(f.ship.offline).some(C.isGun);
  if (skill === 'good') {
    if (it && it.heavy) C.order(f, 'dodge', {});
    if (E.screen > 30) C.order(f, 'weakpoint', { part: 'screen' }); else if (E.armour >= 4 && f.turn > 3) C.order(f, 'weakpoint', { part: 'belt' });
    if (Object.keys(f.ship.offline).length) C.order(f, 'triage', {});
    if (fire.length > 1) C.order(f, 'reroute', { channel: 'weapons' });
    if (fire.length > 1 && !(it && it.heavy) && !E.cloaked) { const o = v.orders.find(x => x.name === 'alpha'); if (o && o.ready) return { type: 'alpha' }; }
  }
  if (it && it.heavy && it.arc && brace(it.arc)) return brace(it.arc);
  if (E.cloaked && !(E.scanned > 0)) return has('scan');
  if (E.hardened && has('repair') && weaponDown) return has('repair');
  if (weaponDown && has('repair') && fire.length < 2) return has('repair');
  if (fire.length) return fire[0].a;
  if (skill === 'good' && f.arcLock && L.some(a => a.type === 'range' && a.dir === -1) && f.range !== 'long') return { type: 'range', dir: -1 };
  if (!(E.scanned > 0)) return has('scan');
  if (it && it.arc && brace(it.arc)) return brace(it.arc);
  return has('repair') || has('brace') || has('pass');
}
/* a person who reads the cards: a part of a team goes in where a plain one was, or where it makes a link; the rest are sold. The first upgrade on the list is taken */
function manage(R) {
  const S = R.ship; let g = 0;
  Object.keys(S.offline).sort((a, b) => C.isGun(b) - C.isGun(a)).forEach(sl => M.repairPart(R, sl));
  while (R.ship.hold.length && g++ < 30) {
    const h = R.ship.hold[0], p = C.partById(h.part), S = R.ship, plain = sl => !C.partById(S.fitted[sl].part).team; let to = null;
    if (h.out) { M.sellHold(R, 0); continue; }
    if (p.slot === 'weapon') { const ws = C.slotsAvailable(S).map(s => s.id).filter(C.isGun); to = ws.find(s => !S.fitted[s]) || ws.find(s => plain(s) && C.wstat({ ship: S }, s, 'w.kinetic', 0) === (p.fx.base.some(e => e.key === 'w.kinetic') ? 1 : 0)); }
    else { const pv = M.partPreview(R, h.part); if (plain(p.slot) || (pv.makes.length && !pv.breaks.length)) to = p.slot; }
    if (!to || !M.fitFromHold(R, 0, to).ok) { M.sellHold(R, 0); continue; }
    const back = R.ship.hold.length - 1; if (back >= 0) M.sellHold(R, back);
  }
  Object.keys(R.ship.fitted).forEach(sl => { if (M.partReady(R.ship.fitted[sl])) M.upgradePart(R, sl, 0); });
}
function play(seed, opt) {
  opt = opt || {};
  const crew = opt.crew === 'max' ? { drill: { accuracy: 9, dodge: 9, casualty: -6, scanRange: 1.5, 'reroute.boost': 15 }, academy: { engineering: 2, operations: 2, science: 2, security: 2, medical: 2 } } : null;
  const R = M.newRun({ seed, crew: opt.crewData || crew, ship: opt.ship, boss: opt.boss || 'kael' }), out = { seed, fights: [], mix: {}, secs: 0, secSector: {}, order: [], quiet: 0, use: {}, spent: {}, eco: [] };
  if (opt.team && R.favoured.indexOf(opt.team) < 0) R.favoured[0] = opt.team;
  if (process.env.BOT_HP) R.diff = +process.env.BOT_HP; if (process.env.BOT_DMG) R.diffDmg = +process.env.BOT_DMG;   /* try other dials without editing DIFFICULTY */
  if (opt.setup) opt.setup(R);
  let nr = (opt.nseed || 0) * 7919 + 17; const nrnd = () => { nr = (nr * 16807 + 11) % 2147483647; return nr / 2147483647; }; for (let i = 0; i < 5; i++) nrnd();
  const P = POL[opt.skill] || null, x = { opt, st: {}, noise: k => opt.noise ? nrnd() < opt.noise * k : false, note: (k, id) => { const u = out.use[k] = out.use[k] || {}; u[id] = (u[id] || 0) + 1; }, spend: (k, n) => { out.spent[k] = (out.spent[k] || 0) + n; } };
  let ecoAt = 0; const eco = () => { if (R.sector !== ecoAt) { ecoAt = R.sector; out.eco[R.sector] = { salvage: R.ship.salvage, lumite: R.ship.lumite, data: R.data, hull: R.ship.hull }; } };
  const add = s => { out.secs += s; out.secSector[R.sector] = (out.secSector[R.sector] || 0) + s; };
  const note = t => { const m = out.mix[R.sector] = out.mix[R.sector] || {}; m[t] = (m[t] || 0) + 1; };
  let g = 0, seenFight = null, dirs = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], ds = 0, hint = null, scanned = 0;
  while (!R.over && g++ < 6000) {
    if (opt.step) opt.step(R);
    eco();
    if (P && R.phase !== 'fight') {
      if (R.phase === 'choose') {
        P.manage(R, x); const a = P.choose(R, x);
        if (a.stuck) { M.endRun(R, 'lost', 'STRANDED'); break; }
        if (a.scan) { const r = M.scan(R, a.scan); x.st.hint = r && r.hint || null; if (!(r && r.intercept)) { add(T.scan); note('scan'); } continue; }
        const c = R.cards[a.fold], ic = M.meetIntercept(R, { kind: 'fold', ix: a.fold, factor: a.factor }); if (ic && !ic.slipped) continue;
        const wy = wayTo(R, a.fold, a.factor), mins = foldMin(R, wy.d, a.factor); M.passTime(R, mins, false, wy.quiet); note('way ' + wy.id + ' ' + (wy.kind || 'clear')); M.passTime(R, 3, true); add(T.pick + T.arrive + mins / 0.4125);
        x.note('card', c.type); const r = M.fold(R, a.fold, { factor: a.factor, route: wy.id, noIntercept: true }); if (!r.ok) throw new Error('fold refused: ' + r.why);
        if (c.type !== 'contact' && c.type !== 'guardian') { note(c.type); add(T[c.type] || (c.type === 'anomaly' ? T.event : 0)); } out.order.push(c.type);
      } else if (R.phase === 'offers') P.offers(R, x);
      else if (R.phase === 'event') { if (R.event.done) M.eventNext(R); else { const i = P.event(R, x), toll = R.event.toll; if (M.eventChoice(R, i).ok === false) throw new Error('choice refused: ' + R.event.id + ' ' + i); if (toll) x.note('toll', i === 2 ? 'fight' : 'pay'); } }
      else if (R.phase === 'refit') { P.refit(R, x); M.leaveGate(R); } else break;
      continue;
    }
    if (R.phase === 'choose') {
      manage(R);
      const seen = R.cards.filter(c => c.found).length, fixed = R.cards.some(c => c.type === 'gate' || c.type === 'guardian');
      if (!seen || (seen < 2 && !fixed && scanned !== R.sector * 10 + R.passage)) { scanned = R.sector * 10 + R.passage;   /* one look round for a choice, then go */
         const r = M.scan(R, { dir: hint || dirs[ds++ % 6], mode: hint && hint.focus ? 'focus' : 'sweep' }); hint = r && r.hint || null; if (!(r && r.intercept)) { add(T.scan); note('scan'); } continue; }
      let best = -1, bs = -1e9;
      R.cards.forEach((c, i) => {
        if (!c.found || R.ship.lumite + 1e-9 < M.leastFuel(R, i, 2)) return;
        let s = { gate: 100, guardian: 90, shop: R.ship.salvage > 8 ? 60 : 5, wreck: 40, trace: 42, outpost: 20, anomaly: 25, contact: 30 }[c.type] || 0;
        if (c.type === 'contact' && R.ship.hull < R.ship.hullMax * 0.5) s = 0;
        s -= c.fuel * 3; if (s > bs) { bs = s; best = i; }
      });
      if (best < 0) {   /* nothing in reach: look for something nearer, then give up */
        if (R.cards.some(c => !c.found) && (R.pulses || 0) < 4) { const r = M.scan(R, { dir: hint || dirs[ds++ % 6], mode: 'sweep' }); hint = r && r.hint || null; add(T.scan); note('scan'); continue; }
        M.endRun(R, 'lost', 'STRANDED'); break; }
      const c = R.cards[best], w = [5, 4, 3, 2].find(x => R.ship.lumite + 1e-9 >= M.leastFuel(R, best, x)) || 2;
      const ic = M.meetIntercept(R, { kind: 'fold', ix: best, factor: w }); if (ic && !ic.slipped) continue;
      const wy = wayTo(R, best, w), mins = foldMin(R, wy.d, w); M.passTime(R, mins, false, wy.quiet); M.passTime(R, 3, true);
      add(T.pick + T.arrive + mins / 0.4125); ds = 0; hint = null;
      const r = M.fold(R, best, { factor: w, route: wy.id, noIntercept: true }); if (!r.ok) throw new Error('fold refused: ' + r.why);
      if (c.type !== 'contact' && c.type !== 'guardian') { note(c.type); add(T[c.type] || (c.type === 'anomaly' ? T.event : 0)); }
      out.order.push(c.type);
    } else if (R.phase === 'fight') {
      const f = R.fight;
      if (P && !f.botSeen) { f.botSeen = 1; P.prep(R); }
      if (f !== seenFight && !f.botSeen) { f.botSeen = 1; if ((opt.power || 'offence') === 'offence' && R.power.weapons < 40) M.setPower(R, { propulsion: 10, shields: 20, sensors: 10, weapons: 60 }); }
      if (f.over) {
        const kind = f.meta.guardian ? 'guardian' : f.meta.hunt != null ? 'intercept' : 'contact'; note(kind === 'intercept' ? 'intercept' : kind);
        out.fights.push({ s: R.sector, kind, foe: f.enemyId, turns: f.turn, over: f.over, hull: Math.round(100 * f.ship.hull / f.ship.hullMax), lost: Math.round(f.meta.hull0 - f.ship.hull), name: f.enemy.name || f.enemyId, phase: f.enemy.phase, traits: f.enemy.traits, hard: f.meta.hard, orders: f.orders && Object.keys(f.orders).filter(k => f.orders[k].uses), ship: opt.keepShip ? JSON.parse(JSON.stringify(f.ship.fitted)) : undefined });
        add(T.fight + T.turn * f.turn); if (f.over === 'won') add(T.drop);
        out.links = out.links || {}; C.links(f.ship).forEach(l => { if (l.n) out.links[l.team + l.n] = (out.links[l.team + l.n] || 0) + 1; });
        M.resolveFight(R); continue; }
      if (f.turn > 150) { out.stuck = 1; break; }
      { const a = P ? P.fight(f, x) : fightTurn(f, opt.skill), r = C.act(f, a); if (!r.ok) throw new Error('move refused: ' + JSON.stringify(a) + ' ' + r.why); } if (opt.onTurn) opt.onTurn(f); if (!f.over) M.applyPending(R);
    } else if (R.phase === 'offers') {
      const O = R.offers; if (!O.taken && O.free.length) { const o = O.free.find(x => !x.risk) || O.free[0]; M.claim(R, o.id); }
      if (O.shop || O.trader) O.paid.forEach(o => { if (o.kind === 'repair' && R.ship.hull < R.ship.hullMax * 0.7) M.claim(R, o.id); if (o.kind === 'lumite' && R.ship.lumite < 5) M.claim(R, o.id); if (o.kind === 'part' && R.ship.salvage > o.price + 8) M.claim(R, o.id); });
      manage(R); M.leave(R);
    } else if (R.phase === 'event') {
      const n = R.event.choices.length; let i = R.event.toll ? (R.ship.hull < R.ship.hullMax * 0.6 ? 0 : n - 1) : 0, ok = false;
      for (let k = 0; k < n && !ok; k++) ok = M.eventChoice(R, (i + k) % n).ok !== false;
      if (R.phase === 'event') M.leave(R);
    } else if (R.phase === 'refit') {
      if (R.offers) { if (R.ship.hull < R.ship.hullMax * 0.5) M.refit(R, 'hull'); R.offers.paid.forEach(o => { if (o.price + 6 <= R.ship.salvage && R.ship.hold.length < 5) { M.claim(R, o.id); manage(R); } }); }
      manage(R); while (R.ship.hull < R.ship.hullMax * 0.9 && M.refit(R, 'hull').ok) { }
      if (R.ship.lumite < 7) M.refit(R, 'lumite');
      ['w1', 'w2', 'w3', 'w4', 'shields', 'plating', 'reactor'].forEach(s => { while (R.ship.salvage > 13 && M.refit(R, 'tune', s).ok) { } }); manage(R);
      M.leaveGate(R);
    } else break;
  }
  if (!R.over) out.stuck = out.stuck || 1;
  out.end = { salvage: R.ship.salvage, lumite: Math.round(R.ship.lumite * 10) / 10, data: R.data, hull: R.ship.hull, earned: R.stats.dataEarned }; out.stats = R.stats; out.officers = R.officers; out.fit = {}; Object.keys(R.ship.fitted).forEach(sl => { const q = R.ship.fitted[sl]; out.fit[sl] = q.part + (q.up == null ? '' : '+' + q.up); }); out.favoured = R.favoured;
  out.over = R.over; out.why = R.why; out.sector = R.sector; out.passage = R.passage; out.R = R; out.min = out.secs / 60;
  return out;
}
module.exports = { play, fightTurn, manage, passagesOf, T, M, C, D };
