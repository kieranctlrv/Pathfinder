/* Every boss, checked the same way: whole Runs, nobody else's words, every bank it must bring.  node tests/bosses.js [boss] */
const M = require('../src/run/run-map.js'), B = require('../src/run/run-bosses.js'), D = require('../src/run/run-data.js'), EV = require('../src/run/run-events.js'), C = require('../src/run/run-core.js');
let bad = 0; const no = (b, t) => { bad++; console.log('BAD  ' + b.id + ': ' + t); };
const walk = (o, f, p) => { if (typeof o === 'string') f(o, p); else if (o && typeof o === 'object' && !(o instanceof RegExp)) Object.keys(o).forEach(k => walk(o[k], f, p + '.' + k)); };
const only = process.argv[2];
B.LIST.filter(b => !only || b.id === only).forEach(b => {
  ['id', 'foe', 'name', 'short', 'title', 'he', 'him', 'his', 'mine', 'about', 'hunter', 'hunterTag', 'traceName', 'traceLook', 'traceMore', 'face', 'brief', 'entrance', 'won', 'hunters', 'tx', 'phaseLines', 'hail', 'epilogue', 'lines'].forEach(k => { if (!b[k]) no(b, 'missing ' + k); });
  if (!b.face || !b.face.who || !b.face.boss && b.id !== 'kael') no(b, 'face needs who and boss:1');
  const E = EV.EVENTS.filter(e => e.boss === b.id), tr = E.filter(e => e.kind === 'kael'), own = E.filter(e => e.kind !== 'kael');
  for (let s = 1; s <= 5; s++) { if (!tr.some(e => e.part === s)) no(b, 'no trace for sector ' + s); if (b.id !== 'kael' && own.filter(e => s >= e.sectors[0] && s <= e.sectors[1]).length < 4) no(b, 'fewer than 4 of its own encounters in sector ' + s); }
  if (b.id !== 'kael') { const L = b.lines, need = { log: ['trace', 'kael'], voice: ['arrive_trace', 'ev_kael'], offers: ['trace'], arr: ['trace'], hail: ['rear0', 'rear1', 'rear2', 'rearx', 'shop', 'post', 'chatter'] };
    Object.keys(need).forEach(g => need[g].forEach(k => { const n = ((L[g] || {})[k] || []).length; if (n < 3) no(b, 'lines.' + g + '.' + k + ' has ' + n + ', wants 3 or more'); })); }
  /* nobody else's boss in its words, no dashes, no unknown slots */
  walk([b.brief, b.tx, b.phaseLines, b.hail, b.epilogue, b.lines, b.about, b.entrance, E, Object.values(b.enemies || {}).map(e => [e.name, e.about, e.answer, e.phases])], t => { if (!B.ok(t, b)) no(b, 'names somebody else: ' + t.slice(0, 90)); if (/\u2014|\u2013/.test(t)) no(b, 'dash: ' + t.slice(0, 80)); const q = /\{(\w+)\}/.exec(B.fill(t, b).replace(/\{(science|security|operations|engineering|medical|foe|gun|team|won|safe|risky|sec|next|lum|part|beyond|turns|sector|nm|n|a|A|ops|med|eng)\}/g, '')); if (q) no(b, 'unknown slot {' + q[1] + '}: ' + t.slice(0, 80)); }, '');
  Object.values(b.hunters || {}).concat(Object.values(b.guardians || {}), Object.values(b.contacts || {})).forEach(x => [].concat(x).forEach(f => { if (!D.ENEMIES[f]) no(b, 'no such ship: ' + f); }));
  const def = D.ENEMIES[b.foe]; if (!def || !(def.phases || []).length) no(b, 'its ship needs phases');
  /* encounters: what the player meets */
  const R0 = M.newRun({ seed: 'BOSSTEST', boss: b.id }); if (R0.boss !== b.id) no(b, 'newRun did not take the boss');
  let mine = 0, all = 0, other = 0; for (let i = 0; i < 400; i++) { const R = M.newRun({ seed: 'B' + i, boss: b.id }); R.sector = 1 + i % 5; let x = i; const r = () => { x = (x * 16807 + 7) % 2147483647; return x / 2147483647; }; for (let k = 0; k < 4; k++) { const q = EV.pickEvent(R, r), e = EV.byId(q.ev); all++; if (e.boss === b.id) mine++; else if (e.boss) other++; R.evSeen.push(e.id); } }
  /* no fight without an answer: at least one gun is always left, and every one of its fights ends */
  const foes = [...new Set([].concat(...Object.values(b.hunters), Object.values(b.guardians || {}), b.foe))];
  for (let i = 0; i < 60; i++) foes.forEach(foe => { const R = M.newRun({ seed: 'GUN' + i, boss: b.id }); R.sector = foe === b.foe ? 5 : 4; R.passage = 5; R.flags.before = 1; R.cards = [{ type: 'guardian', foe, id: 1, found: 1, p: [4, 0, 0], d: 4, fuel: 1, threat: 0 }]; M.fold(R, 0, { noIntercept: true }); const f = R.fight; let g = 0;
    while (!f.over && g++ < 260) { const w = C.view(f).weapons.filter(x => x.ready); f.ship.hull = Math.max(f.ship.hull, 120); const r = C.act(f, w.length ? { type: 'fire', slot: w[g % w.length].slot } : { type: 'brace', arc: C.ARCS[g % 4] }); if (f.ship.offline.w1 && f.ship.offline.w2) { no(b, 'both weapons out against ' + foe); break; } }
    if (!f.over && !(f.ship.offline.w1 && f.ship.offline.w2)) no(b, 'a fight with ' + foe + ' did not end'); });
  if (other) no(b, other + ' encounters from another boss'); console.log('     ' + b.id + ': ' + tr.length + ' traces, ' + own.length + ' encounters of its own, ' + Math.round(mine / all * 100) + '% of what you meet');
});
console.log(bad ? 'bosses: ' + bad + ' problems' : 'bosses: all good'); process.exit(bad ? 1 : 0);
