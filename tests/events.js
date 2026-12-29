/* Run events: every encounter valid, reachable and resolvable; text rules; prices honest; people and Kael progress.
   node tests/events.js            checks (exit 1 on any failure)
   node tests/events.js values     also prints what each choice is worth, in salvage */
const EV = require('../src/run/run-events.js'), M = require('../src/run/run-map.js'), D = require('../src/run/run-data.js');
const bad = [], fail = (id, t) => bad.push(id + ': ' + t);
const words = t => String(t).split(/\s+/).filter(Boolean).length;
const KINDS = ['anomaly', 'distress', 'colony', 'signal', 'person', 'kael'], STANCE = ['kind', 'honest', 'practical', 'bold'];
const COST = ['salvage', 'lumite', 'data', 'hull', 'hours', 'threat'], REW = ['salvage', 'lumite', 'data', 'hull', 'part', 'threat', 'gate', 'xp'], PEN = ['salvage', 'lumite', 'data', 'hull', 'threat', 'part'];
const DEPT = Object.keys(D.DEPT), FIGHTS = ['wrecker', 'cordon', 'toll'];

/* ---- text rules ---- */
const BANNED = /\b(warp|phasers?|photon|starfleet|federation|klingons?|vulcans?|romulans?|ferengi|borg|enterprise|dilithium|subspace|holodeck|replicators?|transporters?|stardate|tricorder|beam (us|me|him|her|them) up|engage|make it so|lcars|starbase|morale|jump|hunt|hunting)\b/i;
const text = (id, t, lo, hi) => {
  if (typeof t !== 'string' || !t.trim()) return fail(id, 'empty text');
  if (/[\u2013\u2014]/.test(t) || / - /.test(t)) fail(id, 'dash: ' + t.slice(0, 60));
  const b = BANNED.exec(t); if (b) fail(id, 'banned word "' + b[0] + '"');
  const n = words(t); if (n < lo || n > hi) fail(id, n + ' words, wanted ' + lo + ' to ' + hi + ': ' + t.slice(0, 50));
  (t.match(/\{[^}]*\}/g) || []).forEach(k => { if (!/^\{(boss|he|him|his|He|His|hunter|Hunter)\}$/.test(k) && DEPT.indexOf(k.slice(1, -1)) < 0) fail(id, 'unknown token ' + k); });
  if ((t.match(/"/g) || []).length % 2) fail(id, 'odd number of quote marks');
  if (/ {2}|undefined|NaN/.test(t)) fail(id, 'stray text');
};
const nums = (id, o, allowed, what) => Object.keys(o || {}).forEach(k => { if (allowed.indexOf(k) < 0) fail(id, 'unknown ' + what + ' ' + k); if (k === 'xp') Object.keys(o.xp).forEach(d => { if (DEPT.indexOf(d) < 0 || !(o.xp[d] > 0)) fail(id, 'bad xp'); }); else if (!Number.isFinite(o[k]) || (k === 'threat' && what === 'reward' ? o[k] >= 0 : o[k] <= 0)) fail(id, 'bad ' + what + ' ' + k); });

const ids = {}, lines = {}, once = (id, t) => { if (lines[t]) fail(id, 'same line as ' + lines[t]); lines[t] = id; };
const beats = e => [[e.id, e.text, e.choices]].concat(Object.keys(e.stages || {}).map(k => [e.id + '/' + k, e.stages[k].text, e.stages[k].choices]));
EV.EVENTS.forEach(e => {
  if (ids[e.id]) fail(e.id, 'duplicate id'); ids[e.id] = 1;
  if (KINDS.indexOf(e.kind) < 0) fail(e.id, 'kind'); if (!e.name || e.name.length > 30) fail(e.id, 'name'); if (!e.tone) fail(e.id, 'tone');
  if (!(e.sectors[0] >= 1 && e.sectors[1] <= 5 && e.sectors[0] <= e.sectors[1])) fail(e.id, 'sectors');
  const used = {};
  (e.texts || []).forEach(t => { text(e.id, t, 5, 60); once(e.id, t); });
  beats(e).forEach(([id, t, L]) => {
    text(id, t, e.texts ? 5 : 22, 62); if (!e.texts) once(id, t);
    if (!(L.length >= 2 && L.length <= 4)) fail(id, L.length + ' choices');
    L.forEach((c, i) => { const cid = id + '#' + i;
      text(cid, c.label, 1, 8); if (c.label.length > 34) fail(cid, 'label too long');
      nums(cid, c.cost, COST, 'cost'); nums(cid, c.reward, REW, 'reward'); if (STANCE.indexOf(c.st) < 0) fail(cid, 'stance');
      if (c.next) { if (!e.stages || !e.stages[c.next]) fail(cid, 'broken next'); used[c.next] = 1; } else { text(cid, c.out, 6, 52); once(cid, c.out); }
      if (c.risk) { if (!(c.risk.chance > 0 && c.risk.chance < 100) || !c.risk.penalty) fail(cid, 'risk'); nums(cid, c.risk.penalty, PEN, 'penalty'); text(cid, c.bad, 5, 52); once(cid, c.bad); } else if (c.bad) fail(cid, 'bad text without a risk');
      [c.fight, c.risk && c.risk.fight].filter(Boolean).forEach(f => { if (FIGHTS.indexOf(f) < 0 && !D.ENEMIES[f]) fail(cid, 'unknown fight ' + f); for (let s = 1; s <= 5; s++) if (!D.ENEMIES[EV.foe({ sector: s }, f, D.ENEMIES)]) fail(cid, 'no foe'); });
      if (c.need && c.need.dept && DEPT.indexOf(c.need.dept) < 0) fail(cid, 'need'); if (c.need && c.need.slot && !D.SLOTS.some(s => s.id === c.need.slot)) fail(cid, 'need slot');
      if (c.say) { if (DEPT.indexOf(c.say[0]) < 0) fail(cid, 'say'); text(cid, c.say[1], 3, 26); }
      if (e.kind === 'person' && !(c.rel >= -1 && c.rel <= 2)) fail(cid, 'rel'); if (e.kind === 'person' && e.beat && !c.later) fail(cid, 'no later line'); if (c.later) { text(cid, c.later, 5, 34); once(cid, c.later); }
      if (e.kind === 'kael' && e.boss === 'kael' && ['answer', 'study', 'close'].indexOf(c.key) < 0) fail(cid, 'kael key');
    });
    /* a poor, battered ship with a green crew must still have a way out */
    for (let s = e.sectors[0]; s <= e.sectors[1]; s++) { const R = M.newRun({ seed: 'POOR' }); R.sector = s; R.ship.salvage = R.ship.lumite = 0; R.data = 0; R.ship.hull = 1; if (!L.some(c => !M.eventLock(R, c))) fail(id, 'no way out when broke'); }
  });
  Object.keys(e.stages || {}).forEach(k => { if (!used[k]) fail(e.id, 'stage never reached: ' + k); });
});
/* the other banks */
Object.keys(EV.PEOPLE).forEach(w => { const P = EV.PEOPLE[w]; text(w, P.first, 5, 30); P.hello.forEach(b => { if (b.length < 2) fail(w, 'few greetings'); b.forEach(t => { text(w, t, 3, 30); once(w, t); }); });
  for (let b = 0; b <= 4; b++) if (!EV.EVENTS.some(e => e.who === w && e.beat === b)) fail(w, 'missing beat ' + b); });
for (let s = 1; s <= 5; s++) if (EV.EVENTS.filter(e => e.kind === 'kael' && e.part === s).length < 3) fail('kael', 'part ' + s);
Object.keys(EV.KAEL_TX).forEach(s => EV.KAEL_TX[s].forEach(v => v.forEach(t => text('kael_tx' + s, t, 4, 24))));
Object.keys(EV.KAEL_HAIL.open).forEach(k => EV.KAEL_HAIL.open[k].forEach(t => text('kael_hail', t, 5, 26))); EV.KAEL_HAIL.case.concat(EV.KAEL_HAIL.close).forEach(t => text('kael_hail', t, 5, 28));
[2, 3].forEach(p => EV.KAEL_PHASE[p].forEach(t => text('kael_phase', t, 3, 24)));
EV.EPILOGUE.win.forEach(t => text('epilogue', t, 15, 60)); Object.values(EV.EPILOGUE.byStance).forEach(t => text('epilogue', t, 8, 40));
Object.keys(EV.EPILOGUE.loss).forEach(k => EV.EPILOGUE.loss[k].forEach(t => text('epilogue ' + k, t, 8, 50)));
Object.keys(D.ENEMIES).filter(k => !require('../src/run/run-bosses.js').LIST.some(b => (b.enemies || {})[k])).forEach(k => { if (!EV.EPILOGUE.loss[k]) fail('epilogue', 'no loss lines for ' + k); });

/* ---- no option strictly best: what a choice is worth, resource by resource ---- */
const PRICE = { salvage: 1, lumite: 1.4, data: 0.25, hull: 0.12, part: 11, threat: -0.4, xp: 0.9, gate: 3.5, rel: 0 };
function value(c, s) { const v = {}, q = c.risk ? c.risk.chance / 100 : 0;
  const put = (o, m, isCost) => Object.keys(o || {}).forEach(k => { let kk = k, x = o[k]; if (k === 'xp') return Object.keys(x).forEach(d => v['xp.' + d] = (v['xp.' + d] || 0) + m * x[d]);
    if (k === 'hours') { kk = 'threat'; x = x * 5 * (1 + 0.3 * (s - 1)); return v.threat = (v.threat || 0) + m * x; }
    x = EV.scaled({ sector: s }, k, x); if (k === 'threat') return v.threat = (v.threat || 0) + m * x; if (k === 'part' && isCost) x = 0.4; v[kk] = (v[kk] || 0) + (isCost ? -1 : 1) * m * x; });
  put(c.cost, 1, true); put(c.reward, 1 - q, false); if (c.risk) put(c.risk.penalty, q, true); if (c.rel) v.rel = c.rel; return v; }
const worth = v => Object.keys(v).reduce((a, k) => a + v[k] * (PRICE[k.split('.')[0]] || 0), 0);
const better = (a, b) => { const K = [...new Set(Object.keys(a).concat(Object.keys(b)))]; const d = K.map(k => ((a[k] || 0) - (b[k] || 0)) * (k === 'threat' ? -1 : 1)); return d.every(x => x >= -1e-9) && d.some(x => x > 1e-9); };
const all = [];
EV.EVENTS.forEach(e => beats(e).forEach(([id, t, L]) => {
  const s = Math.round((e.sectors[0] + e.sectors[1]) / 2), V = L.map(c => c.next || c.fight || (c.risk && c.risk.fight) ? null : value(c, s));
  V.forEach((a, i) => { if (!a) return; const w = worth(a); all.push(w); if (w > 9.5 || w < -2.5) fail(id + '#' + i, 'worth ' + w.toFixed(1) + ' salvage, out of line'); /* a gamble only wins outright if it does so when it fails */
    const sure = L[i].risk ? value(Object.assign({}, L[i], { risk: { chance: 100, penalty: L[i].risk.penalty } }), s) : a;
    V.forEach((b, j) => { if (b && i !== j && !L[i].need && better(sure, b)) fail(id, '"' + L[i].label + '" beats "' + L[j].label + '" outright'); }); });
  if (process.argv[2] === 'values') console.log(id.padEnd(22), V.map((v, i) => L[i].label.slice(0, 22) + ' ' + (v ? worth(v).toFixed(1) : '?')).join(' | '));
}));

/* ---- every choice resolves, in every sector it can appear in, both ways, with clean numbers ---- */
const sane = (R, id) => { const s = R.ship; [['salvage', s.salvage], ['lumite', s.lumite], ['data', R.data], ['hull', s.hull], ['threat', R.threat], ['time', R.shipMin]].forEach(([k, v]) => { if (!Number.isFinite(v) || v < 0) fail(id, k + ' is ' + v); }); if (R.threat > 100) fail(id, 'threat over 100'); if (s.hull > s.hullMax) fail(id, 'hull over max'); if (s.hold.length > M.stat(R, 'holdSlots', 0)) fail(id, 'hold overflow'); };
let tried = 0;
function walk(e, s, path, rng, full) {
  const R = M.newRun({ seed: 'EV' + rng, people: {} }); R.sector = s; R.passage = 2; R.rng = rng * 7919 + 11; R.data = 40; R.ship.salvage = 30; if (full) while (R.ship.hold.length < M.stat(R, 'holdSlots', 0)) R.ship.hold.push({ part: 'w.heavy', xp: 0, up: null });
  Object.values(R.officers).forEach(o => { o.level = 1; o.xp = 8; }); R.cur = { type: e.kind === 'kael' ? 'trace' : 'anomaly', card: R.cards[0] }; M.openEvent(R, e.id);
  for (const ix of path) {
    const ch = R.event.choices[ix], pv = M.eventPreview(R, ch); if (/NaN|undefined/.test(JSON.stringify(pv))) fail(e.id, 'preview ' + JSON.stringify(pv));
    const r = M.eventChoice(R, ix); if (!r.ok) { fail(e.id, 'choice ' + ix + ' refused: ' + r.why); return; }
    tried++; sane(R, e.id); if (R.event.done && /NaN|undefined/.test(JSON.stringify(R.event.done))) fail(e.id, 'result ' + JSON.stringify(R.event.done.got));
  }
  const back = M.restore(M.save(R)); if (JSON.stringify(back) !== JSON.stringify(JSON.parse(M.save(R)))) fail(e.id, 'does not survive a save');
  const n = M.eventNext(R); if (!n.ok || R.phase === 'event') fail(e.id, 'does not move on'); if (e.kind === 'kael' && R.phase !== 'offers') fail(e.id, 'no trace picks'); sane(R, e.id);
}
EV.EVENTS.forEach(e => { for (let s = e.sectors[0]; s <= e.sectors[1]; s++) e.choices.forEach((c, i) => { const paths = c.next ? e.stages[c.next].choices.map((x, j) => [i, j]) : [[i]]; paths.forEach(p => { for (let k = 1; k <= 6; k++) walk(e, s, p, k, k === 6); }); }); });

/* ---- whole Runs: reachable, no repeats, one or two people, progress across Runs ---- */
let store = { people: {}, recent: [] }; const seen = {}, per = [], ppl = [], N = 400, kinds = {}, parts = {};
for (let i = 0; i < N; i++) {
  let R = M.newRun({ seed: 'LONG' + i, people: store.people, recent: store.recent }), here = []; let g = 0, x = i * 31 + 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  while (!R.over && g++ < 400) {
    R.ship.hull = R.ship.hullMax; R.ship.lumite = 10; R.threat = 0; R.marks = 0; R.intercept = null;
    if (R.phase === 'choose') { R.cards.forEach(c => { c.found = true; }); const r = M.fold(R, Math.floor(rnd() * R.cards.length), { noIntercept: true }); if (!r.ok) { fail('run', r.why); break; } if (R.phase === 'event') { here.push(R.event.id); seen[R.event.id] = 1; kinds[R.event.kind] = (kinds[R.event.kind] || 0) + 1; if (R.event.kind === 'kael') parts[R.event.id] = (parts[R.event.id] || 0) + 1; } }
    else if (R.phase === 'fight') { R.fight.over = 'won'; M.resolveFight(R); }
    else if (R.phase === 'offers') M.leave(R);
    else if (R.phase === 'refit') M.leaveGate(R);
    else if (R.phase === 'event') { if (R.event.done) M.eventNext(R); else { const open = R.event.choices.map((c, j) => j).filter(j => !M.eventLock(R, R.event.choices[j])); M.eventChoice(R, open[Math.floor(rnd() * open.length)]); } sane(R, 'run ' + i); }
  }
  here = here.filter(id => EV.byId(id));   /* a corsair's toll is the engine's own, not an encounter */
  if (new Set(here).size !== here.length) fail('run ' + i, 'repeated an event: ' + here.join(' '));
  const p = here.filter(id => EV.byId(id).kind === 'person').length; ppl.push(p); per.push(here.filter(id => EV.byId(id).kind !== 'kael').length); if (p > 3) fail('run ' + i, p + ' people');
  if (JSON.stringify(require('../src/run/run-bosses.js').lastHail(R, i * 7 + 3)).indexOf('null') >= 0) fail('kael', 'hail');
  store = { people: R.people, recent: store.recent.concat(R.evSeen).slice(-60) };
}
EV.EVENTS.forEach(e => { if (!seen[e.id]) fail(e.id, 'never came up in ' + N + ' Runs'); });
/* an old save (events as plain ANOMALIES entries, cards without a kind) still plays */
{ const R = M.newRun({ seed: 'OLD' }); ['people', 'evRecent', 'evSeen', 'evOffered', 'evMet', 'evTones'].forEach(k => delete R[k]); R.cur = { type: 'anomaly', card: {} }; R.phase = 'event'; R.event = { id: 'dead_relay', name: 'Dead relay', sectors: [1, 5], choices: [{ label: 'Salvage the core', cost: {}, reward: { part: 1 }, risk: { chance: 25, penalty: { hull: 25 } } }, { label: 'Pull the logs', cost: {}, reward: { data: 10 } }, { label: 'Leave', cost: {}, reward: {} }] };
  if (!M.eventChoice(R, 1).ok || R.data !== 10 || !M.eventNext(R).ok || R.phase !== 'choose') fail('old save', 'event'); }

const avg = a => (a.reduce((p, x) => p + x, 0) / a.length).toFixed(1);
console.log('events', EV.EVENTS.length, JSON.stringify(EV.EVENTS.reduce((a, e) => (a[e.kind] = (a[e.kind] || 0) + 1, a), {})), '| choices resolved', tried, '| avg worth', avg(all));
console.log('per Run: encounters', avg(per), 'people', avg(ppl), 'none met', ppl.filter(x => !x).length + '/' + N, JSON.stringify(kinds));
if (ppl.filter(x => x > 2).length > N * 0.05) fail('people', 'too many Runs with three');   /* a skipped caller carried over can make a third */
/* every place says what it is before you fly there, and every trace says what was found (playtest 2026-12-28, 2 and 4) */
const PL = require('../src/run/run-places.js');
EV.EVENTS.forEach(e => { const p = e.kind === 'kael' ? PL.found(e.id) : PL.of(e.id); if (!p) return fail(e.id, e.kind === 'kael' ? 'no word on what was found (run-places.js F)' : 'no place name and reading (run-places.js P)'); const t = p.read || p.what; if (words(t) < 8 || t.length > 165) fail(e.id, 'reading is ' + t.length + ' letters'); if (/[{}\u2014]/.test(p.name + t)) fail(e.id, 'odd mark in its reading'); if (e.kind !== 'kael' && p.name.length > 29) fail(e.id, 'place name too long'); });
PL.ids().concat(PL.foundIds()).forEach(id => { if (!EV.byId(id)) fail(id, 'a reading for an encounter that is not there'); });
if (bad.length) { console.log('FAILED ' + bad.length); [...new Set(bad)].slice(0, 60).forEach(b => console.log('  ' + b)); process.exit(1); }
console.log('events test passed');
