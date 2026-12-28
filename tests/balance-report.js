/* Balance reports across many seeded Runs, on two processes.   node tests/balance-report.js <report> [n]
   all [400]      careless, simple and skilled, fresh and trained: win rate with a 95% interval, minutes, where and to whom Runs are lost, fight lengths, threat
   spread [60]    n seeds, each replayed 10 times by the skilled bot with different slips: how much a Run is the seed and how much the player
   economy [200]  stores at each gate, spending, what is left at the end
   worth [200]    fresh skilled Runs with one tool or part changed: what each is worth. Second word picks a group: orders, weapons, parts, ups, drills
                 parts: the Run opens with the part fitted. ups: the same, with each of its two upgrades already earned
  teams [300]    a skilled bot that has made up its mind to build one team, against one that takes what comes; and how often each link was up
  ships [300]    the three starting ships, skilled and simple
   events [400]   how often each encounter choice is taken when offered
   crew [40]      careers: how many Runs until the crew is trained, buying after every Run (the prices in ui-crew.js)
   exploit [200]  tricks that ought not to pay
   The skilled bot slips (takes its second-best idea) one time in ten in fights, one in five on the map: BOT_NOISE changes it. */
const cp = require('child_process'), B = require('./bot.js'), { M, C, D } = B, PL = require('./bot-skilled.js');
const NOISE = +(process.env.BOT_NOISE || 0.1), SEED = process.env.BOT_SEED || 'B';
const avg = a => a.length ? a.reduce((p, x) => p + x, 0) / a.length : 0, f1 = x => x.toFixed(1), pct = (a, b) => (b ? 100 * a / b : 0).toFixed(0) + '%';
const wilson = (w, n) => { const z = 1.96, p = w / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [100 * (c - h) / d, 100 * (c + h) / d]; };
const rate = (w, n) => { const [a, b] = wilson(w, n); return (100 * w / n).toFixed(1).padStart(5) + '% (' + f1(a) + ' to ' + f1(b) + ')'; };

/* one job = one Run, described in plain JSON so it can cross to a worker */
function runJob(j) {
  const o = Object.assign({ skill: j.skill, crew: j.crew, noise: j.skill === 'skilled' ? NOISE : 0, nseed: j.nseed || 1, ban: j.ban, crewData: j.crewData, skipGuardian: j.skipGuardian, noSail: j.noSail, trick: j.trick, ship: j.ship, team: j.team, up: j.up }, {});
  if (j.fit) o.setup = R => j.fit.forEach(([sl, p, up]) => { if (C.isGun(sl) && R.ship.unlocked.indexOf(sl) < 0) R.ship.unlocked.push(sl); C.fitPart(R.ship, sl, p, up == null ? 0 : 1, up); });
  const r = B.play(j.seed, o); delete r.R; if (!j.officers) delete r.officers; return r;
}

function runAll(jobs) { return new Promise(done => { const out = new Array(jobs.length); let at = 0, left = jobs.length; if (!left) return done(out); const size = 10;
  for (let k = 0; k < 2; k++) { const w = cp.fork(__filename, [], { env: Object.assign({}, process.env, { BAL_WORKER: 1 }) }); let from = 0, n = 0; const next = () => { if (at >= jobs.length) { w.kill(); return; } from = at; n = Math.min(size, jobs.length - at); at += n; w.send(jobs.slice(from, from + n)); };
    w.on('message', rs => { rs.forEach((r, i) => { if (r.err) { console.log('ERROR ' + r.err); process.exitCode = 1; } out[from + i] = r; }); left -= n; next(); if (!left) done(out); }); next(); } }); }
const seeds = n => Array.from({ length: n }, (_, i) => SEED + (i + 1)), good = rs => rs.filter(r => r && !r.err);

async function all(n) {
  for (const [skill, crew] of [['careless'], ['simple'], ['skilled'], ['careless', 'max'], ['simple', 'max'], ['skilled', 'max']]) {
    const rs = good(await runAll(seeds(n).map(seed => ({ seed, skill, crew })))), won = rs.filter(r => r.over === 'won'), lost = rs.filter(r => r.over !== 'won');
    console.log('\n' + (skill + ', ' + (crew ? 'trained' : 'fresh')).padEnd(20), rate(won.length, rs.length), ' won Run', f1(avg(won.map(r => r.min))), 'min', ' stuck', rs.filter(r => r.stuck).length);
    const S = {}, F = {}; lost.forEach(r => { S[r.sector] = (S[r.sector] || 0) + 1; const l = r.fights[r.fights.length - 1], k = /STRAND/.test(r.why || '') ? 'stranded' : l ? l.foe + (l.kind === 'guardian' ? ' G' : '') : '-'; F[k] = (F[k] || 0) + 1; });
    console.log('  lost in sector:', [1, 2, 3, 4, 5].map(s => s + ' ' + pct(S[s] || 0, lost.length)).join('  '), '  (of all Runs in S1: ' + pct(S[1] || 0, rs.length) + ')\n  lost to:', Object.keys(F).sort((a, b) => F[b] - F[a]).slice(0, 9).map(k => k + ' ' + pct(F[k], lost.length)).join('  '));
    const K = {}; rs.forEach(r => r.fights.forEach(x => { const k = x.foe === 'kael' ? 'Kael' : 'S' + x.s + (x.kind === 'guardian' ? ' guardian' : x.kind === 'intercept' ? ' intercept' : ' contact'); (K[k] = K[k] || []).push(x); }));
    console.log('  turns (middle 80%, longest), hull lost: ' + Object.keys(K).sort().map(k => { const t = K[k].map(x => x.turns).sort((a, b) => a - b); return k + ' ' + f1(avg(t)) + ' (' + t[Math.floor(t.length * 0.1)] + '-' + t[Math.floor(t.length * 0.9)] + ', ' + t[t.length - 1] + ') h' + avg(K[k].map(x => x.lost)).toFixed(0); }).join(' | '));
    console.log('  intercepts met per sector finished:', [1, 2, 3, 4, 5].map(s => { const R = rs.filter(r => r.sector > s || (s === 5 && r.over === 'won')); return R.length ? f1(avg(R.map(r => (r.mix[s] || {}).intercept || 0))) : '-'; }).join('  '));
  }
}
async function spread(n) {
  for (const crew of [undefined, 'max']) { const jobs = [].concat(...seeds(n).map(seed => Array.from({ length: 10 }, (_, k) => ({ seed, skill: 'skilled', crew, nseed: k + 1 })))), rs = await runAll(jobs), per = []; for (let i = 0; i < n; i++) per.push(rs.slice(i * 10, i * 10 + 10).filter(r => r.over === 'won').length);
    const p = avg(per) / 10, v = avg(per.map(x => (x - p * 10) ** 2)) * n / (n - 1), bin = 10 * p * (1 - p), seedVar = Math.max(0, (v - bin) / 90), hist = Array(11).fill(0); per.forEach(x => hist[x]++);
    console.log((crew ? 'trained' : 'fresh') + ': skilled wins ' + (100 * p).toFixed(1) + '% over ' + n * 10 + ' Runs. Seeds by wins out of 10:', hist.map((h, i) => i + ':' + h).join(' '));
    console.log('  spread of the true win rate between seeds: +/-' + (100 * Math.sqrt(seedVar)).toFixed(0) + ' points; share of a result set by the seed: ' + pct(seedVar, p * (1 - p)) + '; never won ' + hist[0] + ', always won ' + hist[10]); }
}
async function economy(n) {
  for (const [skill, crew] of [['careless'], ['simple'], ['skilled'], ['skilled', 'max']]) { const rs = good(await runAll(seeds(n).map(seed => ({ seed, skill, crew })))), K = ['salvage', 'lumite', 'data', 'hull'], row = a => K.map(k => k + ' ' + f1(avg(a.map(x => x[k])))).join('  ');
    console.log('\n' + skill + ', ' + (crew ? 'trained' : 'fresh')); for (let s = 2; s <= 5; s++) { const a = rs.map(r => r.eco[s]).filter(Boolean); if (a.length) console.log('  into S' + s, 'n', a.length, ' ', row(a)); }
    [['at a win', 'won'], ['at a loss', 'lost']].forEach(([t, o]) => { const a = rs.filter(r => r.over === o).map(r => r.end); if (a.length) console.log('  ' + t, 'n', a.length, ' ', row(a), ' data earned', f1(avg(a.map(x => x.earned)))); });
    const add = pick => { const t = {}; rs.forEach(r => { const o = pick(r) || {}; Object.keys(o).forEach(k => { t[k] = (t[k] || 0) + o[k] / rs.length; }); }); return Object.keys(t).sort((a, b) => t[b] - t[a]).slice(0, 14).map(k => k + ' ' + f1(t[k])).join(', '); };
    console.log('  spent a Run: ' + add(r => r.spent)); ['tune', 'up', 'buy', 'took', 'seen', 'fit', 'weapon', 'act', 'order', 'card', 'toll'].forEach(k => { const s = add(r => r.use && r.use[k]); if (s) console.log('  ' + k + ': ' + s); }); }
}
async function worth(n, only) {
  const G = [], g = (grp, name, o) => { if (!only || only === grp) G.push([grp, name, o]); };
  g('base', 'nothing changed', {}); if (only) G.push(['base', 'nothing changed', {}]);
  ['alpha', 'dodge', 'weakpoint', 'triage', 'reroute'].forEach(k => g('orders', 'without ' + k, { ban: ['order:' + k] })); g('orders', 'without any', { ban: ['alpha', 'dodge', 'weakpoint', 'triage', 'reroute'].map(k => 'order:' + k) }); g('orders', 'never scans', { ban: ['scan'] }); g('orders', 'never moves', { ban: ['range'] });
  const at = p => p.slot === 'weapon' ? (p.fx.base.some(e => e.key === 'w.kinetic') ? 'w2' : 'w1') : p.slot;
  D.PARTS.filter(p => p.slot === 'weapon').forEach(p => g('weapons', at(p) + ' ' + p.name, { fit: [[at(p), p.id]] }));
  D.PARTS.filter(p => p.slot !== 'weapon' && p.team).forEach(p => g('parts', p.slot + ' ' + p.name, { fit: [[p.slot, p.id]] })); g('parts', 'sickbay Training Ward', { fit: [['sickbay', 'sick.train']] });
  D.PARTS.forEach(p => [0, 1].forEach(i => g('ups', p.name + ': ' + p.up[i].name, { fit: [[at(p), p.id, i]] })));
  const DR = { gunnery: { accuracy: 9 }, helm: { dodge: 9 }, damage: { casualty: -6 }, sensor: { scanRange: 1.5 }, power: { 'reroute.boost': 15 } }; Object.keys(DR).forEach(k => g('drills', 'drill ' + k, { crewData: { drill: DR[k] } })); Object.keys(D.DEPT).forEach(d => g('drills', 'academy ' + d, { crewData: { academy: { [d]: 2 } } }));
  const S = seeds(n), res = await runAll([].concat(...G.map(q => S.map(seed => Object.assign({ seed, skill: 'skilled' }, q[2])))));
  G.forEach((q, i) => { const a = good(res.slice(i * n, i * n + n)); console.log(q[0].padEnd(8), q[1].padEnd(48), rate(a.filter(r => r.over === 'won').length, a.length), ' sectors', (avg(a.map(r => r.over === 'won' ? 5.5 : r.sector - 1 + r.passage / 10))).toFixed(2)); });
}
const line = (name, a) => { a = good(a); const L = {}; a.forEach(r => Object.keys(r.links || {}).forEach(k => { L[k] = (L[k] || 0) + r.links[k]; })); const F = a.reduce((t, r) => t + r.fights.length, 0); console.log(name.padEnd(22), rate(a.filter(r => r.over === 'won').length, a.length), ' sectors', avg(a.map(r => r.over === 'won' ? 5.5 : r.sector - 1 + r.passage / 10)).toFixed(2), ' won Run', f1(avg(a.filter(r => r.over === 'won').map(r => r.min))), 'min | links up, share of fights:', Object.keys(L).sort().map(k => k + ' ' + pct(L[k], F)).join('  ')); };
async function teams(n) { for (const skill of ['skilled']) { const T = [undefined].concat(Object.keys(require('../src/run/run-parts.js').TEAMS)), S = seeds(n), rs = await runAll([].concat(...T.map(team => S.map(seed => ({ seed, skill, team }))))); T.forEach((t, i) => line(skill + ' ' + (t || 'takes what comes'), rs.slice(i * n, i * n + n))); } }
async function ships(n) { for (const skill of ['skilled', 'simple']) { const T = D.SHIPS.map(x => x.id), S = seeds(n), rs = await runAll([].concat(...T.map(ship => S.map(seed => ({ seed, skill, ship }))))); T.forEach((t, i) => line(skill + ' ' + t, rs.slice(i * n, i * n + n))); } }
async function events(n) {
  const rs = good(await runAll(seeds(n).map(seed => ({ seed, skill: 'skilled' })))), seen = {}, took = {}; rs.forEach(r => { Object.keys(r.use.evseen || {}).forEach(k => { seen[k] = (seen[k] || 0) + r.use.evseen[k]; }); Object.keys(r.use.evtook || {}).forEach(k => { took[k] = (took[k] || 0) + r.use.evtook[k]; }); });
  const by = {}; Object.keys(seen).forEach(k => { const [e, i] = k.split('#'); (by[e] = by[e] || [])[+i] = [took[k] || 0, seen[k]]; });
  let never = 0, always = 0; Object.keys(by).sort().forEach(e => { const L = by[e].map(a => Math.round(100 * a[0] / a[1])); if (by[e][0][1] < 8) return; if (L.some(x => x === 0)) never++; if (L.some(x => x === 100)) always++; console.log(e.padEnd(24), 'n', String(by[e][0][1]).padStart(4), ' ', L.map(x => String(x).padStart(3) + '%').join('  ')); }); console.log('encounters with a choice never taken', never, ', with one always taken', always);
}
/* the prices and the commendation rules, as ui-crew.js has them (it is screen code, so they are read out of the file) */
function crewRules() { const src = require('fs').readFileSync(require('path').join(__dirname, '../src/run/ui-crew.js'), 'utf8'), get = re => { const m = re.exec(src); if (!m) throw new Error('ui-crew.js changed: ' + re); return m; };
  const drills = {}; src.replace(/\n {2}(\w+):\{n:'[^']*',d:'(\w+)',t:'[^']*',key:'([^']+)',per:(-?[\d.]+),cost:\[([\d,]+)\]/g, (_, id, d, key, per, cost) => { drills[id] = { key, per: +per, cost: cost.split(',').map(Number) }; }); const arr = re => get(re)[1].split(',').map(Number);
  return { drills, academy: arr(/CREW_ACADEMY_COST=\[([\d,]+)\]/), slots: arr(/CREW_SLOT_COST=\[([\d,]+)\]/), sector: +get(/R\.sector-1\)\*(\d+)/)[1], guardian: +get(/guardians\|\|0\)\*(\d+)/)[1], win: +get(/add\((\d+),'KAEL BEATEN'\)/)[1] }; }
function commendations(r, X) { const st = r.stats, al = Object.values(r.officers).filter(o => o.alive); return (r.over === 'won' ? 5 : r.sector - 1) * X.sector + (st.guardians || 0) * X.guardian + (st.interceptsWon || 0) + (st.promos || 0) + al.filter(o => o.level >= 1).length + (r.over === 'won' ? X.win : 0); }
async function crew(n) {
  const X = crewRules(), total = Object.values(X.drills).reduce((a, d) => a + d.cost.reduce((p, c) => p + c, 0), 0) + 5 * X.academy.reduce((p, c) => p + c, 0); console.log('price of a fully trained crew (drills and academy):', total, ' cheapest first buy:', Math.min(...Object.values(X.drills).map(d => d.cost[0])));
  for (const skill of ['careless', 'simple', 'skilled']) { const C0 = Array.from({ length: n }, () => ({ cm: 0, drills: {}, academy: {}, done: 0, idle: 0, first: 0, wins: 0, got: [] }));
    for (let run = 1; run <= 40; run++) { const live = C0.map((c, i) => ({ c, i })).filter(o => !o.c.done); if (!live.length) break;
      const rs = await runAll(live.map(({ c, i }) => ({ seed: 'CR' + i + 'X' + run, skill, nseed: run, officers: 1, crewData: { academy: c.academy, drill: Object.keys(c.drills).reduce((a, k) => { a[X.drills[k].key] = X.drills[k].per * c.drills[k]; return a; }, {}) } })));
      live.forEach(({ c }, j) => { const got = commendations(rs[j], X); c.got.push(got); c.cm += got; if (rs[j].over === 'won') { c.wins++; if (!c.first) c.first = run; } let bought = 0;
        for (;;) { const L = Object.keys(X.drills).filter(k => (c.drills[k] || 0) < 3).map(k => ({ cost: X.drills[k].cost[c.drills[k] || 0], go: () => { c.drills[k] = (c.drills[k] || 0) + 1; } })).concat(Object.keys(D.DEPT).filter(d => (c.academy[d] || 0) < 2).map(d => ({ cost: X.academy[c.academy[d] || 0], go: () => { c.academy[d] = (c.academy[d] || 0) + 1; } }))).sort((a, b) => a.cost - b.cost); if (!L.length) { c.done = run; break; } if (L[0].cost > c.cm) break; c.cm -= L[0].cost; L[0].go(); bought++; } if (!bought && !c.done) c.idle++; }); }
    const d = C0.map(c => c.done || 41).sort((a, b) => a - b), fw = C0.map(c => c.first || 41).sort((a, b) => a - b); console.log(skill.padEnd(9), 'Runs to a trained crew: middle', d[Math.floor(n / 2)], ' range', d[Math.floor(n * .1)] + ' to ' + d[Math.floor(n * .9)], '| commendations a Run', f1(avg([].concat(...C0.map(c => c.got)))), ' the first Run', f1(avg(C0.map(c => c.got[0]))), '| Runs with nothing to buy', f1(avg(C0.map(c => c.idle))), '| first win: middle Run', fw[Math.floor(n / 2)] > 40 ? 'over 40' : fw[Math.floor(n / 2)]); }
}
async function exploit(n) {
  for (const [name, o] of [['nothing', {}], ['doubles back past the guardian', { skipGuardian: 1 }], ['scans every passage dry', { trick: 'scanall' }], ['flees every ordinary fight', { trick: 'flee' }], ['braces to regenerate before the last blow', { trick: 'stall' }], ['reroutes power every turn', { trick: 'dials' }], ['opens every tube at once and waits', { trick: 'hoard' }], ['folds as slowly as it can', { trick: 'slow' }]]) { const a = good(await runAll(seeds(n).map(seed => Object.assign({ seed, skill: 'skilled' }, o)))), T = [].concat(...a.map(r => r.fights.map(x => x.turns))); console.log(name.padEnd(44), rate(a.filter(r => r.over === 'won').length, a.length), ' min', f1(avg(a.map(r => r.min))), ' turns a fight', f1(avg(T)), 'longest', Math.max(...T), ' guardians beaten', f1(avg(a.map(r => r.stats.guardians || 0))), ' fled', f1(avg(a.map(r => r.stats.fled || 0)))); }
}
function main() { const F = { all: [all, 400], spread: [spread, 60], economy: [economy, 200], worth: [worth, 200], teams: [teams, 300], ships: [ships, 300], events: [events, 400], crew: [crew, 40], exploit: [exploit, 200] }, q = F[process.argv[2] || 'all']; if (!q) { console.log('reports: ' + Object.keys(F).join(', ')); return; } const n = +(process.argv[3] || q[1]); if (process.argv[2] === 'worth') q[0](n, process.argv[4]); else q[0](n); }
if (process.send && process.env.BAL_WORKER) { process.on('message', js => { process.send(js.map(j => { try { return runJob(j); } catch (e) { return { err: j.seed + ' ' + e.stack.split('\n').slice(0, 3).join(' ') }; } })); }); }
else main();
