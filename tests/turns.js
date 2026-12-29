/* The turn system, checked from outside (playtest 2026-12-28, 13). Plays thousands of random fights and, after every single action,
   works the turn out again from the rules a player is told, without calling the engine's own turn code, then compares.
     node tests/turns.js [fights]
   What it holds the engine to:
     order     one action each a turn, in the order the rules give, and the order the screen promised before you pressed COMMIT
     counting  the turn number goes up by exactly one; a free move or an officer order never spends the turn
     damage    both hulls and the enemy's screen end where the log's own numbers say they should: nothing is taken twice or not written down
     guns      a lance fired now is back two turns on (three with weapons starved); each torpedo tube comes back on its own count; nothing fires unloaded
     odds      what lands matches the percentage on the button
     tells     a warned blow comes on the side it was shown for; "in 3 turns" means three; a scan shows as many moves as it says
     orders    an officer order works once a fight and is then used up; an end is an end */
'use strict';
const M = require('../src/run/run-map.js'), C = require('../src/run/run-core.js'), D = require('../src/run/run-data.js'), RB = require('../src/run/run-bosses.js');
const N = +process.argv[2] || 3000, bad = {}, seen = {}; let fights = 0, turns = 0, checks = 0;
let sd = 20261228; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, pick = a => a[Math.floor(rnd() * a.length)];
const say = (k, msg) => { const b = bad[k] = bad[k] || { n: 0, first: msg, all: {} }; b.n++; b.all[msg.slice(0, 90)] = (b.all[msg.slice(0, 90)] || 0) + 1; }, ok = (k, c, msg) => { checks++; if (!c) say(k, typeof msg === 'function' ? msg() : msg); };
const tally = (k, n) => { seen[k] = (seen[k] || 0) + (n || 1); };
const parts = Object.values(D.partById ? {} : {}), PARTS = require('../src/run/run-parts.js');
const list = PARTS.LIST || PARTS.PARTS || Object.values(PARTS.byId), odds = {}, foes = Object.keys(D.ENEMIES);

function ship() {
  const R = M.newRun({ seed: 'T' + Math.floor(rnd() * 1e9), boss: pick(RB.LIST).id, ship: pick(D.SHIPS).id }), S = R.ship; S.unlocked = ['w1', 'w2', 'w3', 'w4']; S.salvage = 60;
  D.SLOTS.forEach(s => { const gun = C.isGun(s.id), L = list.filter(p => p.slot === (gun ? 'weapon' : s.id)); if (L.length && (rnd() < 0.6 || !S.fitted[s.id])) S.fitted[s.id] = { part: pick(L).id, xp: 0, up: rnd() < 0.5 ? null : rnd() < 0.5 ? 0 : 1 }; });
  if (rnd() < 0.3) S.coil = 1; C.refreshHull && C.refreshHull(S); R.sector = 1 + Math.floor(rnd() * 5); R.passage = 3;
  const p = { propulsion: 0, shields: 0, sensors: 0, weapons: 0 }; for (let i = 0; i < 20; i++) { let c; do c = pick(D.CHANNELS); while (p[c] >= 60); p[c] += 5; } R.power = p; return R;
}
/* who goes first, from the rules on the screen: slow moves wait for you; fleeing, bracing and a Needle Lance jump the queue; else the faster ship, ties to you */
function whoFirst(f, a, B) {
  const it = f.enemy.intent, W = (sl, k) => C.expectedShot && f.ship.fitted[sl] ? partKey(f, sl, k) : 0, S = k => C.stat(f, k, 0);
  if (it && it.slow) return 'you';
  if (a.type === 'flee' || a.type === 'brace') return 'you';
  if (a.type === 'pass' && S('anchor') > 0) return 'you';
  if (a.type === 'fire' && W(a.slot, 'w.first')) return 'you';
  if (a.type === 'alpha' && B.guns.some(g => g.ready && W(g.sl, 'w.first'))) return 'you';
  if (f.wakeAt != null && B.turn - f.wakeAt === 1) return 'you';
  if (B.turn === 1 && S('actFirst') > 0) return 'you';
  return B.speed >= B.espeed ? 'you' : 'enemy';
}
function partKey(f, sl, k) { const q = f.ship.fitted[sl], p = C.partById(q.part); return p.fx.base.concat(q.up != null ? p.fx.up[q.up] : []).reduce((n, e) => n + (e.key === k ? e.v : 0), 0); }

for (let n = 0; n < N; n++) {
  const R = ship(), foe = pick(foes), guard = rnd() < 0.3 && R.sector < 5, big = !!(D.ENEMIES[foe].phases);
  R.cards = [{ type: guard ? 'guardian' : 'contact', foe, id: true, found: true, p: [4, 0, 0], d: 4, fuel: 0.1, threat: 0, hard: rnd() < 0.3 }]; if (D.ENEMIES[foe].toll) R.cards[0].type = guard ? 'guardian' : 'contact';
  R.flags.before = 1; const r0 = M.fold(R, 0, { noIntercept: true }); if (R.phase === 'event') { M.eventChoice(R, R.event.choices.length - 1); } const f = R.fight; if (!f) { tally('no fight ' + foe); continue; }
  fights++; const uses = {}, warned = [], gone = {}, reads = { left: 0 }; let promise = null, guard0 = 0;
  while (!f.over && guard0++ < 120) {
    const v = C.view(f), E = f.enemy;
    if (rnd() < 0.12) { const p = Object.assign({}, R.power), a = pick(D.CHANNELS), b = pick(D.CHANNELS); if (a !== b && p[a] >= 5 && p[b] <= 55) { p[a] -= 5; p[b] += 5; const t = f.turn; M.setPower(R, p); ok('power spends a turn', f.turn === t && !f.acted, 'turn moved'); } }
    /* officer orders: free, once */
    if (rnd() < 0.2) { const o = pick(['reroute', 'dodge', 'weakpoint', 'triage']), t = f.turn, h = E.hull, was = C.view(f).orders.find(x => x.name === o).ready, r = C.order(f, o, { channel: pick(D.CHANNELS), part: D.ENEMIES[foe].parts[0].id });
      ok('an order spends the turn', f.turn === t && !f.acted && E.hull === h, o); ok('order button lies', r.ok === was, () => o + ' shown ' + was + ' worked ' + r.ok); if (r.ok) { uses[o] = (uses[o] || 0) + 1; tally('order ' + o); ok('order used too often', uses[o] <= 1 + C.stat(f, 'order.uses.' + o, 0) + (o === 'reroute' && f.flags.fastRR ? 1 : 0), o + ' ' + uses[o]); } }
    /* what the screen promises, now */
    const w = C.view(f), guns = w.weapons.map(g => ({ sl: g.slot, ready: g.ready, tubes: g.tubes && Object.assign({}, g.tubes), charge: g.charge, off: g.offline }));
    const L = C.legal(f).filter(a => !(a.type === 'range' && ((a.dir > 0 && f.range === 'close') || (a.dir < 0 && f.range === 'long')))).filter(a => a.type !== 'flee' || rnd() < 0.05); if (w.orders.find(o => o.name === 'alpha').ready && guns.some(g => g.ready) && rnd() < 0.1) L.push({ type: 'alpha' });
    const fire = L.filter(a => a.type === 'fire'), a = fire.length && rnd() < 0.55 ? pick(fire) : pick(L);
    const B = { turn: f.turn, hull: f.ship.hull, eh: E.hull, es: E.screen, arcs: Object.assign({}, f.arcs), range: f.range, guns, speed: w.speed.you, espeed: E.speed, phase: E.phase, log: f.log.length, intent: E.intent && Object.assign({}, E.intent), shown: w.enemy.intent && Object.assign({}, w.enemy.intent), tell: w.enemy.tell, salvage: f.ship.salvage, acc: a.type === 'fire' ? C.hitChance(f, a.slot, C.isTubes(f, a.slot)) : null, sure: f.sure, held: f.ship.offline, scanned: E.scanned, reads: C.scanReads(f) };
    const exp = whoFirst(f, a, B), told = C.goesFirst ? C.goesFirst(f, a) : w.first, power = C.channelPower(f, 'weapons');
    if (w.enemy.next && !gone.next) { gone.next = { id: w.enemy.next.id, at: f.turn + w.enemy.next.in, phase: E.phase }; }
    const r = C.act(f, a), log = f.log.slice(B.log), of = t => log.filter(e => e.t === t);
    ok('a legal move was refused', r.ok, () => JSON.stringify(a) + ' ' + r.why); if (!r.ok) break;
    if (r.free) { tally('free move'); ok('a free move spends the turn', f.turn === B.turn && !of('enemy').length && !f.acted, 'turn ' + f.turn); continue; }
    turns++; tally('did ' + a.type);
    /* order and counting */
    const F = of('first'); ok('not one opening a turn', F.length === 1, F.length + ' openings');
    ok('order: rules', F[0] && F[0].who === exp, () => a.type + (a.slot ? ' ' + f.ship.fitted[a.slot].part : '') + ': rules say ' + exp + ', engine ' + (F[0] || {}).who + ' (turn ' + B.turn + ', ' + B.speed + ' v ' + B.espeed + ')');
    ok('order: what the screen promised', F[0] && F[0].who === (told === true ? 'you' : told === false ? 'enemy' : told), () => a.type + ' turn ' + B.turn + ': screen ' + told + ', engine ' + F[0].who);
    ok('enemy moved more than once', of('enemy').length <= 1, foe); ok('enemy missed its move', of('enemy').length === 1 || f.over, foe + ' ' + a.type);
    const ei = log.findIndex(e => e.t === 'enemy'), mine = log.findIndex(e => ({ fire: /^(hit|miss)$/, scan: /^scan$/, range: /^range$/, brace: /^brace$/, pass: /^pass$/, flee: /^fled|^fleeFailed/, repair: /^repair$/, alpha: /^order$/ })[a.type].test(e.t));
    if (ei >= 0 && mine >= 0) ok('events out of order', (mine < ei) === (F[0].who === 'you'), a.type + ' ' + foe);
    if (!f.over) { ok('turn did not go up by one', f.turn === B.turn + 1, B.turn + ' to ' + f.turn); ok('next turn is not open', !f.acted, ''); } else ok('something happened after the end', !log.slice(log.findIndex(e => /^(won|lost|fled)$/.test(e.t)) + 1).some(e => /^(hit|hitTaken|enemy|burn|scan|brace)$/.test(e.t)), () => log.map(e => e.t).join(' '));
    /* damage, from the log's own numbers. Each line is rounded, so allow half a point a line */
    const sum = (L2, k) => L2.reduce((s, e) => s + (e[k] || 0), 0), tol = L2 => 0.51 * L2.length + 0.02, tk = of('hitTaken'), mend = of('mend').filter(e => e.hull != null);
    { const sp0 = log.filter(e => e.t === 'special' && e.d && e.d.ph), want = B.hull - sum(tk, 'hull') + sum(mend, 'hull') - sp0.reduce((s, e) => s + e.d.ph, 0); ok('our hull does not add up', Math.abs(Math.max(0, want) - f.ship.hull) <= tol(tk.concat(mend, sp0)), () => foe + ': ' + B.hull.toFixed(1) + ' to ' + f.ship.hull.toFixed(1) + ', log says ' + want + ' ' + log.map(e => e.t).join(' ')); }
    { const h = of('hit'), bk = of('back'), bu = of('burn'), sp = log.filter(e => e.t === 'special' && e.d && e.d.eh != null), rb = log.some(e => e.t === 'special' && /rebuild|mend|patch|heal/i.test(e.id)); const want = B.eh - sum(h, 'hull') - sum(bk, 'hull') - sum(bu, 'dmg') - sp.reduce((s, e) => s + e.d.eh, 0);
      if (!rb) ok('their hull does not add up', Math.abs(Math.max(0, want) - E.hull) <= tol(h.concat(bk, bu, sp)), () => foe + ': ' + B.eh.toFixed(1) + ' to ' + E.hull.toFixed(1) + ', log says ' + want.toFixed(1) + ' ' + log.map(e => e.t + (e.id ? ':' + e.id : '')).join(' ')); else tally('rebuilt');
      ok('a hull went below nothing', E.hull >= 0 && f.ship.hull >= 0 && E.screen >= -1e-6 && Object.values(f.arcs).every(x => x >= -1e-6), foe); ok('won with hull left', f.over !== 'won' || E.hull <= 0, foe + ' ' + E.hull); ok('beaten but still fighting', E.hull > 0 || f.over, foe); }
    /* guns */
    const shot = of('hit').concat(of('miss')), came = of('again').map(e => e.slot);
    if (a.type === 'fire') { const g = guns.find(x => x.sl === a.slot); ok('fired unloaded', g.ready, a.slot); if (!came.length) ok('the wrong gun fired', shot.every(e => e.slot === a.slot), () => a.slot + ' ' + shot.map(e => e.slot)); }
    else if (a.type !== 'alpha') ok('a gun fired by itself', shot.every(e => came.indexOf(e.slot) >= 0), a.type);
    if (!f.over) guns.forEach(g => { const x = f.weapons[g.sl]; if (!x || f.ship.offline[g.sl] || g.off) return; const fired = (a.type === 'fire' && a.slot === g.sl) || (a.type === 'alpha' && g.ready), help = of('charged').length || log.some(e => e.t === 'link' && e.team === 'ghost') || (a.type === 'brace' && partKey(f, g.sl, 'w.braceCharge')) || log.some(e => e.t === 'recover' && e.slot === g.sl);   /* a gun knocked out and mended starts its charge again */
      if (g.tubes) { const out = fired ? (partKey(f, g.sl, 'w.salvo') ? g.tubes.n : 1) : 0, T = x.tubes; ok('tube count', T.n >= g.tubes.n - out && T.n <= Math.min(T.max, g.tubes.n - out + 1), () => g.sl + ' had ' + g.tubes.n + ' fired ' + out + ' has ' + T.n);
        if (!help) { const wait = out ? (g.tubes.reloadIn > 0 ? g.tubes.reloadIn : C.reloadTurns(f, g.sl)) : g.tubes.reloadIn; if (T.max > g.tubes.n - out) ok('tube reload count', wait - 1 <= 0 ? T.n === g.tubes.n - out + 1 : T.n === g.tubes.n - out && T.reloadIn === wait - 1, () => 'waiting ' + wait + ', now ' + T.n + ' in ' + T.reloadIn); } }
      else if (fired && !help) { const spare = g.charge > 1, slow = (C.channelPower(f, 'weapons') < 10) !== (power < 10); if (!spare && !slow) ok('lance recharge', C.weaponReady(f, g.sl) === ((power < 10 ? 3 : 2) + partKey(f, g.sl, 'w.recharge') <= 1), () => f.ship.fitted[g.sl].part + ' ' + a.type + ' off ' + Object.keys(f.ship.offline) + ' ' + log.map(e => e.t + (e.slot ? ':' + e.slot : '')).join(' ')); gone['l' + g.sl] = spare ? null : { at: B.turn + Math.max(1, (power < 10 ? 3 : 2) + partKey(f, g.sl, 'w.recharge')), p: power < 10 }; }
      if (!g.tubes && help) gone['l' + g.sl] = null; const q = gone['l' + g.sl]; if (q && !fired && f.turn >= q.at) { ok('a lance never came back on time', C.weaponReady(f, g.sl), () => f.ship.fitted[g.sl].part + ' due turn ' + q.at); gone['l' + g.sl] = null; } if (q && !fired && f.turn < q.at) ok('a lance came back early', !C.weaponReady(f, g.sl), () => 'due ' + q.at + ' at ' + f.turn); });
    /* a fight often ends on a hit, so what lands runs a little over what the button says: never under. Only plain single shots, bucketed by what the button said */
    if (a.type === 'fire' && !B.sure && !came.length && F[0].who === 'you') { const s = shot[0]; if (s) { const k = Math.round(B.acc / 10) * 10, o = odds[k] = odds[k] || { n: 0, hit: 0, p: 0 }; o.n++; o.p += B.acc; if (s.t === 'hit') o.hit++; } }
    /* tells */
    const en = of('enemy')[0]; if (en && B.shown && B.shown.arc && en.arc) ok('the blow came on another side', en.arc === B.shown.arc, () => foe + ' ' + B.shown.id + ' shown ' + B.shown.arc + ' came ' + en.arc);
    if (en && B.shown && !log.some(e => e.t === 'special' && (e.id === 'phase' || (e.id === 'relayFailed' && /qyours|qthrow/.test(B.shown.id))))) ok('it did something other than shown', en.intent === B.shown.id, () => foe + ' shown ' + B.shown.id + ' did ' + en.intent);
    if (a.type === 'scan' && !f.over && !big && !f.ship.offline.sensors && !B.held.sensors && !log.some(e => e.slot === 'sensors' && /offline|recover/.test(e.t))) { reads.left = B.reads; reads.from = f.turn; }
    if (reads.left != null && reads.from && !f.over) { const k = f.turn - reads.from + 1, see = !!f.enemy.scanned; if (a.type === 'scan') { } if (k <= reads.left) ok('a scan ran out early', see, () => 'said ' + reads.left + ', gone after ' + (k - 1) + ' ' + foe + ' ' + (f.sig || '') + (f.enemy.traits || []) + ' now ' + f.enemy.scanned + ' reads ' + C.scanReads(f) + ' off ' + Object.keys(f.ship.offline)); else { ok('a scan lasts longer than it says', !see, () => 'said ' + reads.left); reads.from = 0; } }
    if (gone.next && !f.over) { const g = gone.next; if (f.enemy.phase !== g.phase || f.enemy.intent.id === 'relay' || log.some(e => e.t === 'special' && /phase|relay|conblind/.test(e.id)) || of('anchored').length) gone.next = null; else if (f.turn === g.at) { ok('"in N turns" was wrong', f.enemy.intent.id === g.id, () => foe + ' promised ' + g.id + ', got ' + f.enemy.intent.id); gone.next = null; } }
    ok('cost of a repair', a.type !== 'repair' || B.salvage - f.ship.salvage === C.repairCost(f) || f.over, B.salvage + ' ' + f.ship.salvage);
  }
  if (!f.over) tally('ran past 120'); else tally('ended ' + f.over);
}
console.log(fights + ' fights, ' + turns + ' turns, ' + checks + ' checks'); console.log(Object.keys(seen).sort().map(k => k + ' ' + seen[k]).join(', '));
Object.keys(odds).sort((a, b) => a - b).forEach(k => { const o = odds[k], said = o.p / o.n, got = 100 * o.hit / o.n; if (o.n > 200) { console.log('  button says ' + said.toFixed(1) + '%, landed ' + got.toFixed(1) + '% of ' + o.n); ok('odds', got > said - (o.n > 1000 ? 2.5 : 5) && got < said + (o.n > 1000 ? 7 : 12), said.toFixed(1) + ' v ' + got.toFixed(1)); } });
const K = Object.keys(bad); K.sort((a, b) => bad[b].n - bad[a].n).forEach(k => console.log('BAD  ' + k + '  x' + bad[k].n + '   e.g. ' + bad[k].first + (process.env.V ? '\n     ' + Object.entries(bad[k].all).sort((x, y) => y[1] - x[1]).slice(0, 14).map(e => e[1] + '  ' + e[0]).join('\n     ') : ''))); console.log(K.length ? 'turns FAILED' : 'turns: all good'); process.exitCode = K.length ? 1 : 0;
