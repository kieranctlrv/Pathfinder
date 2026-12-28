/* Balance report: plays N seeded Runs with the test bot (tests/bot.js) and says where they end, how long they take and what is in them.
   node tests/balance.js [runs]         (default 100)
   BOT_CREW=max      a fully trained crew        BOT_SKILL=good    uses officer orders and range
   BOT_POWER=balanced keeps the starting routing  BOT_SEED=X        seed prefix (default B) */
const B = require('./bot.js'), N = +(process.argv[2] || 100);
const opt = { crew: process.env.BOT_CREW, skill: process.env.BOT_SKILL || 'simple', power: process.env.BOT_POWER || 'offence' };
const res = [], errs = [];
for (let i = 1; i <= N; i++) { const seed = (process.env.BOT_SEED || 'B') + i; try { const r = B.play(seed, opt); delete r.R; res.push(r); } catch (e) { errs.push(seed + ': ' + e.stack.split('\n').slice(0, 3).join(' ')); } }
const avg = a => a.length ? a.reduce((p, x) => p + x, 0) / a.length : 0, f1 = x => x.toFixed(1), pc = (a, b) => (b ? 100 * a / b : 0).toFixed(0) + '%';
console.log('errors', errs.length, errs.slice(0, 3), 'stuck', res.filter(r => r.stuck).map(r => r.seed).slice(0, 8));
const ends = {}; res.forEach(r => { const k = (r.over || 'stuck') + ' S' + r.sector + (/STRAND/.test(r.why || '') ? ' stranded' : ''); ends[k] = (ends[k] || 0) + 1; });
const won = res.filter(r => r.over === 'won');
console.log('crew', opt.crew || 'fresh', '| skill', opt.skill, '| won', won.length, 'of', res.length, '(' + pc(won.length, res.length) + ')'); console.log(ends);
const srt = won.map(r => r.min).sort((a, b) => a - b);
console.log('\nMINUTES  won Runs avg', f1(avg(srt)), srt.length ? '(' + f1(srt[Math.floor(srt.length * .1)]) + ' to ' + f1(srt[Math.floor(srt.length * .9)]) + ')' : '', '| all Runs avg', f1(avg(res.map(r => r.min))));
console.log('\nSECTOR MIX (per Run that finished the sector)');
for (let s = 1; s <= 5; s++) { const R = res.filter(r => r.sector > s || (s === 5 && r.over === 'won')); if (!R.length) continue; const keys = ['scan', 'contact', 'intercept', 'guardian', 'wreck', 'trace', 'outpost', 'shop', 'anomaly', 'gate'];
  const F = [].concat(...R.map(r => r.fights.filter(x => x.s === s)));
  console.log('S' + s, 'min', f1(avg(R.map(r => (r.secSector[s] || 0) / 60))).padStart(5), '|', keys.map(k => k + ' ' + f1(avg(R.map(r => (r.mix[s] || {})[k] || 0)))).join('  '), '| turns/fight', f1(avg(F.map(x => x.turns)))); }
const table = (title, key, sort) => { console.log('\n' + title); const by = {}; res.forEach(r => r.fights.forEach(x => (by[key(x)] = by[key(x)] || []).push(x)));
  Object.keys(by).sort(sort).forEach(k => { const a = by[k]; console.log(k.padEnd(22), 'n', String(a.length).padStart(4), ' won', pc(a.filter(x => x.over === 'won').length, a.length).padStart(4), ' turns', f1(avg(a.map(x => x.turns))).padStart(5), ' longest', String(Math.max(...a.map(x => x.turns))).padStart(3), ' hull lost', f1(avg(a.map(x => x.lost))).padStart(5), ' hull after', avg(a.map(x => x.hull)).toFixed(0) + '%'); }); };
table('FIGHTS BY SECTOR AND KIND', x => 'S' + x.s + ' ' + x.kind); table('FIGHTS BY ENEMY', x => x.foe + (x.kind === 'guardian' ? ' (guardian)' : ''));
const long = [].concat(...res.map(r => r.fights.filter(x => x.turns > 30).map(x => r.seed + ' S' + x.s + ' ' + x.name + ' t' + x.turns))); console.log('\nfights over 30 turns:', long.length, long.slice(0, 8));
let trip = 0, sets = 0; res.forEach(r => { for (let i = 2; i < r.order.length; i++) { sets++; if (r.order[i] === r.order[i - 1] && r.order[i] === r.order[i - 2]) trip++; } }); console.log('same place type three times running:', trip, 'of', sets);
