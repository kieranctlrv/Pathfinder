/* Engine tests: rules, not balance.   node tests/engine.js [seeds]   (default 300)
   Determinism, no NaN or negative stores, every enemy's special fires and can be countered, hazards apply and clear,
   save and restore in every phase, and no Run gets stuck. */
const assert = require('assert'), B = require('./bot.js'), { M, C, D } = B, N = +(process.argv[2] || 300);
let n = 0; const test = (name, fn) => { try { fn(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + (e.stack || e).split('\n').slice(0, 4).join('\n     ')); process.exitCode = 1; } };
const fight = (foe, seed, o, power) => { const s = C.newShip(); s.hull = s.hullMax = 5000; return C.start(s, C.newOfficers(), foe, seed || 7, power, o); };
const did = (f, id) => f.log.some(e => e.t === 'special' && e.id === id), last = (f, id) => f.log.filter(e => e.t === 'special' && e.id === id).pop();
const until = (f, ok, act) => { let g = 0; while (!f.over && !ok() && g++ < 40) C.act(f, act ? act(f) : { type: 'pass' }); assert(ok(), 'never happened: ' + f.enemyId); return f; };
const scanNums = (o, path) => { if (typeof o === 'number') assert(isFinite(o), 'not a number at ' + path); else if (o && typeof o === 'object') Object.keys(o).forEach(k => scanNums(o[k], path + '.' + k)); };

test('data: every enemy, intent, trait pool and hazard is complete', () => {
  Object.values(D.ENEMIES).forEach(E => { const tabs = E.phases ? E.phases.map(p => p.intents) : [E.intents]; tabs.forEach(t => t.forEach(i => { assert(D.INTENTS[i.id], E.id + ' ' + i.id); if (i.atk) assert(E.attacks.find(a => a.id === i.atk), E.id + ' lacks ' + i.atk); }));
    [E.rhythm].concat((E.phases || []).map(p => p.rhythm)).filter(Boolean).forEach(r => r.seq.forEach(id => { assert(D.INTENTS[id], id); if (D.INTENTS[id].atk) assert(E.attacks.find(a => a.id === D.INTENTS[id].atk), E.id + ' ' + id); })); assert(M.DIFFICULTY.traitPool[E.id], 'no trait pool ' + E.id); });
  Object.values(M.CONTACTS).concat(Object.values(M.REARGUARD)).forEach(l => l.forEach(id => assert(D.ENEMIES[id], id)));
  for (let s = 1; s <= 5; s++) M.CONTACTS[s].forEach(id => { const r = D.ENEMIES[id].sectors; assert(s >= r[0] && s <= r[1], id + ' is not listed for sector ' + s); });
  assert(!D.HAZARDS[1]); [2, 3, 4, 5].forEach(s => ['id', 'name', 'text', 'fx'].forEach(k => assert(D.HAZARDS[s][k])));
});
test('hook: telegraphed, boards if ignored, held by a brace, snapped by opening the range', () => {
  const tele = f => until(f, () => f.enemy.intent.id === 'board');
  let f = tele(fight('hook', 3)); assert(C.view(f).enemy.tell && C.view(f).enemy.intent.arc, 'shown without a scan'); C.act(f, { type: 'pass' }); assert(did(f, 'board')); assert(did(f, 'injured') || Object.keys(f.ship.offline).length, 'it costs something');
  f = tele(fight('hook', 3)); C.act(f, { type: 'brace', arc: f.enemy.intent.arc }); assert(did(f, 'boardHeld') && !did(f, 'board'));
  f = tele(fight('hook', 3)); C.act(f, { type: 'range', dir: -1 }); assert(did(f, 'boardSnapped') && !did(f, 'board'));
});
test('corsair: names a price, takes salvage or data, or fights', () => {
  const at = () => { const R = M.newRun({ seed: 'TOLL' }); R.sector = 2; R.ship.salvage = 40; R.data = 40; R.cards = [{ type: 'contact', foe: 'corsair', fuel: 1, threat: 0 }]; M.fold(R, 0, { noIntercept: true }); assert.equal(R.phase, 'event'); assert(R.event.toll); return R; };
  let R = at(); assert(M.eventChoice(R, 0).ok); assert(R.ship.salvage < 40 && R.phase === 'choose' && !R.fight); R = at(); assert(M.eventChoice(R, 1).ok); assert(R.data < 40 && R.phase === 'choose');
  R = at(); assert(M.eventChoice(R, 2).ok); assert.equal(R.phase, 'fight'); assert.equal(R.fight.enemyId, 'corsair'); R = at(); R.ship.salvage = 0; assert(!M.eventChoice(R, 0).ok); assert.equal(R.phase, 'event');
});
test('veil: cloaks on a rhythm, shots mostly miss, a scan finds it and softens the ambush', () => {
  const f = fight('veil', 5); until(f, () => f.enemy.cloaked); const v = C.view(f); assert(v.enemy.cloaked && v.enemy.tell && f.enemy.intent.id === 'ambush'); const hid = C.hitChance(f, 'sec.w1'), dark = JSON.parse(JSON.stringify(f)); assert(hid <= 30);
  C.act(f, { type: 'scan' }); assert(!f.enemy.cloaked && last(f, 'decloak').seen === 1); assert(C.hitChance(f, 'sec.w1') > 60); C.act(dark, { type: 'pass' }); assert(last(dark, 'decloak').seen === 0); const at = f.turn; until(f, () => f.enemy.cloaked); assert.equal(f.turn - at, 3, 'a steady rhythm');
});
test('snare: locks an arc (no brace, no regeneration), opening the range breaks it, it lets go by itself', () => {
  let f = fight('snare', 5); until(f, () => f.arcLock); const arc = f.arcLock.arc; assert(!C.legal(f).some(a => a.type === 'brace' && a.arc === arc)); assert(!C.act(f, { type: 'brace', arc }).ok);
  f.arcs[arc] = 10; C.act(f, { type: 'pass' }); assert(f.arcs[arc] <= 10, 'no regeneration'); until(f, () => did(f, 'lockEnds')); assert(!f.arcLock || f.arcLock.turns === 3);
  f = fight('snare', 5); until(f, () => f.arcLock); C.act(f, { type: 'range', dir: -1 }); assert(did(f, 'lockBroken') && !f.arcLock);
  f = fight('snare', 5); C.act(f, { type: 'range', dir: -1 }); until(f, () => did(f, 'lock') || did(f, 'lockMissed'), g => g.range !== 'long' ? { type: 'range', dir: -1 } : { type: 'pass' }); assert(did(f, 'lockMissed'));
});
test('swarm: drones follow the hull, attack follows the drones, torpedoes and spreads bite harder', () => {
  const f = fight('swarm', 5); assert.equal(C.view(f).enemy.drones, 12); until(f, () => did(f, 'dronesLost'), g => C.legal(g).find(a => a.type === 'fire') || { type: 'pass' }); assert(f.enemy.drones < 12);
  const mean = dr => { let t = 0, c = 0; for (let s = 1; s < 60; s++) { const g = fight('swarm', s); g.enemy.hull = g.enemy.hullMax * dr / 12; g.enemy.drones = dr; C.act(g, { type: 'pass' }); const h = g.log.find(e => e.t === 'hitTaken'); if (h) { t += h.dmg; c++; } } return t / c; }; assert(mean(6) < mean(12) * 0.6);
  const g = fight('swarm', 5), r = fight('raider', 5); r.enemy.screen = 0; r.enemy.armour = 0; r.enemy.dodge = 0; assert(C.expectedShot(g, 'sec.w2') > C.expectedShot(r, 'sec.w2') && C.expectedShot(g, 'sec.w1') < C.expectedShot(r, 'sec.w1'));
  f.enemy.hull = f.enemy.hullMax * 0.4; until(f, () => did(f, 'rebuild'));
});
test('guardian signatures 1 to 4 fire and can be answered', () => {
  let f = fight('raider', 4, { sig: 1 }); until(f, () => f.enemy.intent.id === 'fullside'); const v = C.view(f); assert(v.enemy.signature && v.enemy.intent.arc); C.act(f, { type: 'brace', arc: v.enemy.intent.arc }); assert(f.log.some(e => e.t === 'braced') || f.log.some(e => e.t === 'dodge' || e.t === 'enemyMiss'));
  f = fight('lancer', 4, { sig: 2 }); until(f, () => f.enemy.intent.id === 'open');
  f = fight('ironclad', 4, { sig: 3 }); until(f, () => f.enemy.hardened); const a = C.expectedShot(f, 'sec.w2'); f.enemy.hardened = 0; assert(Math.abs(a * 2 - C.expectedShot(f, 'sec.w2')) < a * 0.35);
  const half = () => { const g = fight('screenship', 4, { sig: 4, hp: 4 }); g.enemy.screen = 0; g.enemy.hull = Math.round(g.enemy.hullMax * 0.5) + 1; until(g, () => g.enemy.intent.id === 'relay', x => C.legal(x).find(q => q.type === 'fire') || { type: 'pass' }); return g; };
  f = half(); C.act(f, { type: 'pass' }); assert(did(f, 'relay') && f.enemy.screen > 0); f = half(); f.enemy.took = 40; C.act(f, { type: 'pass' }); assert(did(f, 'relayFailed'));
});
test('Kael: three announced phases on one hull bar, no skipping, and each changes his fight', () => {
  const f = fight('kael', 9); assert.equal(f.enemy.phase, 1); assert(f.enemy.screenMax > 0); const seen = {};
  until(f, () => f.over === 'won', g => { seen[g.enemy.phase] = (seen[g.enemy.phase] || 0) + 1; g.ship.torpedoes = 9; g.enemy.screen = Math.min(g.enemy.screen, 20); return C.legal(g).find(a => a.type === 'fire') || { type: 'pass' }; });
  assert(seen[1] && seen[2] && seen[3]); assert.deepEqual(f.log.filter(e => e.id === 'phase').map(e => e.phase), [1, 2, 3]);
  const g = fight('kael', 9); g.enemy.screen = 0; g.enemy.hull = Math.round(g.enemy.hullMax * 0.66) + 1; g.weapons['sec.w2'].reload = 0; g.ship.drill = { accuracy: 90 }; C.act(g, { type: 'fire', slot: 'sec.w2' }); assert.equal(g.enemy.phase, 2); assert.equal(g.enemy.hull, Math.round(g.enemy.hullMax * 0.66)); assert.equal(g.enemy.screenMax, 0); assert(g.log.concat().some(e => e.intent === 'reform') || g.enemy.intent.id === 'reform' );
});
test('Kael: no single blow takes more than half a healthy hull, and a brace takes the worst off', () => {
  let worst = 0, braced = 0; for (let s = 1; s <= 120; s++) for (const br of [0, 1]) { const R = M.newRun({ seed: 'K' + s }); R.sector = 5; R.passage = 5; R.cards = [{ type: 'guardian', foe: 'kael', fuel: 0, threat: 0 }]; M.fold(R, 0, { noIntercept: true }); const f = R.fight; f.ship.hull = 9999;   /* outlives the test, on a 200-hull ship */ const ph = 1 + s % 3; f.enemy.hull = f.enemy.hullMax * [1, 0.6, 0.3][ph - 1]; f.enemy.phase = ph; f.enemy.wait = 0; f.enemy.queue = null;
    for (let t = 0; t < 8; t++) { const it = C.view(f).enemy.intent; C.act(f, br && it && it.heavy && it.arc ? { type: 'brace', arc: it.arc } : { type: 'pass' }); } f.log.filter(e => e.t === 'hitTaken').forEach(e => { if (br) { if (e.hull > braced) braced = e.hull; } else if (e.hull > worst) worst = e.hull; }); }
  console.log('     worst single hit, hull: ' + worst + ', when every warning is braced: ' + braced); assert(worst <= 100, worst); assert(braced < worst);
});
test('hazards: debris, fog, turrets and shear apply, are announced, bind both sides, and clear with the sector', () => {
  const R = M.newRun({ seed: 'HZ' }); assert.equal(M.hazard(R), null); const base = M.stat(R, 'foldCost', 1), reach = M.scanReach(R, 'sweep'); R.sector = 4; assert(M.stat(R, 'foldCost', 1) > base); R.sector = 3; assert(M.scanReach(R, 'sweep') < reach); R.sector = 1; assert.equal(M.stat(R, 'foldCost', 1), base);
  let a = fight('lancer', 5), b = fight('lancer', 5, { hz: 'debris' }); a.range = b.range = 'close'; assert(C.expectedShot(b, 'sec.w1') < C.expectedShot(a, 'sec.w1')); assert.equal(C.expectedShot(b, 'sec.w2'), C.expectedShot(a, 'sec.w2'));
  b = fight('lancer', 5, { hz: 'ionfog' }); assert(b.enemy.screenMax < a.enemy.screenMax && b.arcs.fore < a.arcs.fore);
  b = fight('ironclad', 5, { hz: 'deadlanes' }); const nx = C.view(b).hazard.next; assert.equal(nx.id, 'turret'); const eh = b.enemy.hull + b.enemy.screen; until(b, () => did(b, 'turret')); assert.equal(last(b, 'turret').arc, nx.arc); assert(b.enemy.hull + b.enemy.screen < eh); for (let i = 0; i < 6; i++) C.act(b, { type: 'pass' }); assert.equal(b.log.filter(e => e.id === 'turret').length, 2);
  b = fight('ironclad', 5, { hz: 'shear' }); const say = C.view(b).hazard.next, r0 = C.RANGES.indexOf(b.range); while (!did(b, 'shear')) C.act(b, { type: 'pass' }); assert.equal(b.turn, 4); assert(C.RANGES.indexOf(b.range) - r0 === say.dir || b.log.some(e => e.intent === 'close' || e.intent === 'open'));
  b = fight('ironclad', 5, { hz: 'deadlanes' }); b.ship.hull = 3; b.arcs = { fore: 0, aft: 0, port: 0, stbd: 0 }; b.turn = 2; b.enemy.intent = { id: 'hold' }; C.act(b, { type: 'pass' }); assert(b.ship.hull >= 1 && !b.over, 'a hazard never finishes the ship');
});
test('no stalemate: with every weapon but one broken and no torpedoes, a fight still ends', () => {
  ['screenship', 'ironclad', 'swarm', 'kael', 'raider'].forEach(foe => { const s = C.newShip(); s.torpedoes = 0; s.salvage = 0; s.offline['sec.w1'] = { frac: 0, t: 0 }; s.hull = s.hullMax = 4000; const f = C.start(s, C.newOfficers(), foe, 11, null, { hp: 2.5, traits: ['menders'] }); let g = 0; while (!f.over && g++ < 80) C.act(f, C.legal(f).find(a => a.type === 'fire') || { type: 'pass' }); assert(f.over, foe + ' still going at turn ' + f.turn); });
});
test('a part lost on the map no longer breaks the next fight', () => { const s = C.newShip(); s.offline['sci.comms'] = true; const f = C.start(s, C.newOfficers(), 'cutter', 1); C.act(f, { type: 'pass' }); });
test('sector plans: guardians, gates, and a real choice every time', () => {
  for (let s = 1; s <= 5; s++) { const p = M.PLANS[2][s - 1]; assert.equal(M.passages(null, s), p.length); assert.equal(p[M.guardianAt(null, s) - 1], 'guardian'); assert.equal(M.gateAt(null, s), s < 5 ? p.length : 0); assert(p.indexOf('trace') >= 0 && p.indexOf('shop') >= 0); }
});
test('older saves keep their seven passages and still play to the end', () => {
  const R = M.newRun({ seed: 'OLD' }); delete R.plan; R.passage = 5; const O = M.restore(M.save(R)); assert.equal(M.passages(O), 7); assert.equal(M.guardianAt(O), 6); O.sector = 5; assert.equal(M.passages(O), 6);
});
test('a trained crew still shoots with the sensor array down', () => { const f = fight('raider', 5); f.enemy.dodge = 0; f.ship.drill = { accuracy: 9 }; f.ship.offline['sci.array'] = { frac: 0, t: 0 }; assert(C.hitChance(f, 'sec.w1') >= 55); });
const seeds = []; for (let i = 0; i < N; i++) seeds.push('E' + i);
test(N + ' seeds: no stuck Run, no NaN, nothing negative, never three alike, saves hold in every phase', () => {
  const phases = {}, wins = [];
  seeds.forEach((sd, i) => { let k = 0;
    const step = R => { ['hull', 'torpedoes', 'lumite', 'salvage'].forEach(x => assert(R.ship[x] >= 0 && isFinite(R.ship[x]), sd + ' ' + x + ' ' + R.ship[x])); assert(R.data >= 0 && R.threat >= 0 && R.threat <= 100);
      if (R.phase === 'choose' && R.cards.length > 1) assert(R.cards.some(c => c.type !== 'contact'), sd + ': only fights on offer');
      if (k++ % 25 === i % 25) { scanNums(R, sd); const t = M.save(R), Q = M.restore(t); assert.equal(M.save(Q), t); phases[R.phase] = (phases[R.phase] || 0) + 1; } };
    const r = B.play(sd, { crew: i % 2 ? 'max' : null, skill: i % 3 ? 'simple' : 'good', step }); assert(r.over && !r.stuck, sd + ' stuck in ' + r.R.phase + ' sector ' + r.sector); if (r.over === 'won') wins.push(sd);
    r.fights.forEach(x => assert(x.turns <= 45, sd + ' ' + x.name + ' ran ' + x.turns + ' turns')); for (let j = 2; j < r.order.length; j++) assert(!(r.order[j] === r.order[j - 1] && r.order[j] === r.order[j - 2]), sd + ' three alike: ' + r.order[j]); });
  ['choose', 'fight', 'offers', 'event', 'refit'].forEach(p => assert(phases[p], 'never saved in ' + p)); console.log('     saved and restored in', phases, 'won', wins.length);
});
test('same seed, same Run; and a Run restored from a save goes on exactly as it would have', () => {
  seeds.slice(0, 40).forEach(sd => { const a = B.play(sd), b = B.play(sd); assert.equal(M.save(a.R), M.save(b.R));
    const R = M.newRun({ seed: sd }); R.cards[0].found = true; M.fold(R, 0, { noIntercept: true }); if (R.phase !== 'fight') return; const Q = M.restore(M.save(R)); for (let i = 0; i < 12 && !R.fight.over; i++) { const act = B.fightTurn(R.fight); C.act(R.fight, act); C.act(Q.fight, act); } assert.equal(JSON.stringify(R.fight), JSON.stringify(Q.fight)); });
});
console.log(process.exitCode ? 'engine tests FAILED' : n + ' engine tests passed');
