/* Captain Thea Ambry of CNS Evensong: a sister ship of ours, posted missing fourteen years ago and still on her last order.
   Why: one winter somebody was sending forged orders. The Hall's Countersign Office told her to gather the outlying towns and trust nobody
   who could not give the word for the day. She let it slide once, for a clerk who sounded tired, and lost a town by it. Then the office was
   closed, so there has been no word since, and she has been asking for one every morning and stopping everybody who hasn't got it.
   The fight: she flies the way we do. She scans us and fires at our thinnest shield, braces against the gun we used last, and fires two tubes
   that then have to be loaded. Each Run she carries two of our four teams (from the seed): one from the start, the other from phase 2.
   Keys: answer, study, close (traces); stores, tubes, voice, office, sorrel, clerk, letter, applegarth, waited, helped (encounters); stood, listened (before). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = B => make(B, require('./run-events.js'), require('./run-core.js'), require('./run-data.js')); else make(root.RunBosses, root.RunEvents, root.RunCore, root.RunData); })(typeof self !== 'undefined' ? self : this, function (B, EV, RC, D) {
const kit = RC.kit, NAME = kit.ARC_NAME;
const C = (label, fx, out, bad) => Object.assign({ label, cost: {}, reward: {}, out }, fx || {}, bad ? { bad } : {});

/* ==================== THE FIGHT ==================== */
/* our four teams, turned round. t: the rule in one line; tell: said when it starts; turn: what it makes the ship do more of */
const FITS = {
  storm:   { name: 'Storm',   turn: 'constrike', t: 'A lance hit on a side you have not braced feeds its screen.', tell: 'Storm parts: a lance hit on an unbraced side feeds its screen. Brace, and it gets nothing' },
  ember:   { name: 'Ember',   turn: 'contubes',  t: 'A torpedo hit on a side you have not braced sets us burning. Bracing any side puts it out.', tell: 'Ember parts: its torpedoes start fires. Brace any side to put one out' },
  ghost:   { name: 'Ghost',   turn: 'constrike', t: 'Until you scan it, your shots are 20 less likely to hit.', tell: 'Ghost parts: it is hard to pin down until you scan it' },
  bulwark: { name: 'Bulwark', turn: 'conbrace',  t: 'Hit it with the gun it braced against and some of the blow comes back.', tell: 'Bulwark parts: hit it where it has braced and it throws some of the blow back' }
};
const IDS = Object.keys(FITS), SLIDE = 20, BURN = 6, BURN_TURNS = 3, THROW = 0.6;
Object.keys(FITS).forEach(k => { D.TRAITS['con_' + k] = { id: 'con_' + k, name: FITS[k].name + ' fit', t: FITS[k].t, mod: {} }; });
/* two different teams from the Run's seed, in order */
function fitsOf(seed) { let h = 2166136261 >>> 0; const s = String(seed) + ':evensong'; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h = (h ^ (h >>> 13)) >>> 0; const i = h % 4, j = (i + 1 + Math.floor(h / 4) % 3) % 4; return [IDS[i], IDS[j]]; }
const isShip = f => f.enemyId === 'evensong';
const on = (E, k) => !!E.teams && (E.teams[0] === k || (E.phase > 1 && E.teams[1] === k));
/* before every move: what she is carrying, said once, and how hard she is to hit */
function dress(f, E) {
  if (!isShip(f)) return;
  if (!E.teams) { E.teams = fitsOf(f.rng); E.traits = ['con_' + E.teams[0]]; }
  if (E.phase > 1 && E.teams[1] && !E.second) { E.second = 1; E.traits = E.teams.map(k => 'con_' + k); kit.special(f, 'conteam', FITS[E.teams[1]].tell); }
  E.dodge = D.ENEMIES.evensong.phases[(E.phase || 1) - 1].dodge + (on(E, 'ghost') && !(E.scanned > 1) ? SLIDE : 0);
}
const say = (it, t) => { it.tell = t.replace(/\{arc\}/g, NAME[it.arc] || ''); };
/* our thinnest shield, which is what a scan is for */
function thin(f) { const L = kit.ARCS.slice().sort((a, b) => f.arcs[a] - f.arcs[b]), low = L.filter(a => f.arcs[a] <= f.arcs[L[0]] + 0.5); return low.length > 1 ? kit.pick(f, low) : low[0]; }
/* the kind of gun we fired last */
function lastGun(f) { for (let i = f.log.length - 1; i >= 0; i--) { const e = f.log[i]; if ((e.t === 'hit' || e.t === 'miss') && e.slot) return e.kin ? 'tubes' : 'lances'; } return 'lances'; }
/* damage with no roll: shield first, and never the last of the hull */
function sting(f, n, arc, id, text) {
  const a = arc ? Math.min(f.arcs[arc], n) : 0, h = Math.min(n - a, Math.max(0, f.ship.hull - 1)); if (arc) f.arcs[arc] -= a; f.ship.hull -= h;
  kit.special(f, id, text(Math.round(a), Math.round(h)), { arc: arc || undefined, d: { ph: Math.round(h), arc: arc || undefined, ap: arc ? a / RC.arcCap(f) * 100 : 0 } });
}
/* our own fire, at the start of each of her moves */
function smoulder(f, E) {
  if (!(E.lit > 0)) return;
  if (f.brace) { E.lit = 0; kit.special(f, 'conout', 'Braced, and damage control gets to the fire. It is out'); return; }
  E.lit--; sting(f, BURN * f.dmgScale, null, 'conburn', (a, h) => 'We are burning: ' + h + ' hull. ' + (E.lit ? 'Brace any side to put it out' : 'It burns itself out'));
}
/* one shot of hers, and what her fit makes of it */
function shoot(f, E, atk, arc, mul) {
  if (f.over) return; const n = f.log.length, ph = E.phase; kit.enemyAttack(f, atk, arc, mul); if (f.over || E.phase !== ph) return;
  const L = f.log.slice(n); if (!L.some(e => e.t === 'hitTaken') || L.some(e => e.t === 'braced')) return;
  if (atk === 'lance' && on(E, 'storm') && E.screen < E.screenMax && !kit.heldBack(f, 'feed its screen')) { E.screen = Math.min(E.screenMax, E.screen + kit.PIP); kit.special(f, 'confeed', 'Storm: the hit feeds its screen. Bracing would have stopped it'); }
  if (atk === 'torp' && on(E, 'ember') && !(E.lit > 0)) { E.lit = BURN_TURNS; kit.special(f, 'conlight', 'Ember: we are on fire. Brace any side to put it out'); }
}
/* what she does when no drill is running, weighted by what she is carrying */
function choose(f, E) {
  const W = isShip(f) ? { constrike: 6, contubes: E.shut && !(E.phase > 1) ? 0 : 3, conbrace: E.phase > 2 && !on(E, 'bulwark') ? 0 : 2 } : { constrike: 3, contubes: 3, conbrace: 3 };
  if (E.teams) E.teams.forEach(k => { if (on(E, k) && W[FITS[k].turn]) W[FITS[k].turn] += 2; });
  if (E.lastMove === 'conbrace' || E.lastMove === 'contubes') W[E.lastMove] = 0;
  if (E.wait === 0) W.contubes = 0;   /* tubes need a turn to load after, and there isn't one before the move it has already told us about */
  const K = Object.keys(W), T = K.reduce((a, k) => a + W[k], 0); let r = kit.rnd(f) * T; for (const k of K) if ((r -= W[k]) < 0) return k; return 'constrike';
}
const ready = {
  conturn(f, E) { const k = choose(f, E); E.lastMove = k; E.intent = kit.makeIntent(f, k, k === 'constrike' ? 'lance' : null); if (ready[k]) ready[k](f, E, E.intent); else dress(f, E); },
  conscan(f, E) { dress(f, E); },
  constrike(f, E, it) { dress(f, E); if (on(E, 'ghost') && !(E.scanned > 1)) say(it, 'It keeps slipping sideways. Scan it and your shots will find it again.'); else if (on(E, 'storm')) say(it, 'A hit on a side you have not braced will feed its screen.'); },
  conshot(f, E, it) { dress(f, E); it.arc = thin(f); say(it, 'It has read us. This shot goes for our thinnest shield, {arc}. Brace {arc}' + (on(E, 'storm') ? ', or the hit feeds its screen.' : '.')); },
  conbrace(f, E, it) { dress(f, E); E.guard = lastGun(f); it.guard = E.guard; const back = on(E, 'bulwark') ? ', and some of the blow comes back at you.' : '.'; say(it, E.guard === 'tubes' ? 'You fired torpedoes last, so it has braced against them. They do half this turn' + back + ' Lances do not.' : 'You fired lances last, so it has braced against them. They do half this turn' + back + ' Torpedoes do not.'); },
  contubes(f, E, it) { dress(f, E); say(it, (E.jam ? 'One of its tubes is open on your {arc} side. The other is jammed. ' : 'Both its tubes are open on your {arc} side. ') + (on(E, 'ember') ? 'Brace {arc}, or the hit starts a fire.' : 'Brace {arc}. After this it has to load.')); },
  conload(f, E) { dress(f, E); },
  concharge(f, E) { dress(f, E); },
  conalpha(f, E) { dress(f, E); }
};
const loadNext = E => { if (!(E.queue && E.queue.length)) E.queue = ['conload']; else if (E.queue[0] !== 'conload' && E.queue[0] !== 'reform') E.queue.unshift('conload'); };
const specials = {
  conturn() { },
  conscan(f, E) { smoulder(f, E); if (E.blind) { E.blind = 0; E.queue = null; kit.special(f, 'conblind', 'It scans us and learns nothing. Somebody aboard has pulled the plug'); return; } kit.special(f, 'conscan', 'It has scanned us. It knows which of our shields is thinnest'); },
  constrike(f, E, it) { smoulder(f, E); shoot(f, E, 'lance', it.arc, 1); },
  conshot(f, E, it) { smoulder(f, E); shoot(f, E, 'lance', it.arc, D.INTENTS.conshot.mul); },
  contubes(f, E, it) { smoulder(f, E); const ph = E.phase; for (let i = 0; i < (E.jam ? 1 : 2); i++) if (E.phase === ph) shoot(f, E, 'torp', it.arc, 1); if (!f.over && E.phase === ph) loadNext(E); },
  conload(f, E) { smoulder(f, E); kit.special(f, 'conload', 'It loads its tubes'); },
  conbrace(f, E, it) {
    smoulder(f, E); if (!on(E, 'bulwark')) return;
    const n = f.log.reduce((a, e) => a + (e.t === 'hit' && e.turn === f.turn && (it.guard === 'tubes') === !!e.kin ? e.screen + e.hull : 0), 0); if (!(n > 0)) return;
    sting(f, n * THROW, 'fore', 'conback', (a, h) => 'Bulwark: it was braced for that. ' + (a ? a + ' off our fore shield' : '') + (a && h ? ' and ' : '') + (h ? h + ' hull' : ''));
  },
  concharge(f, E) { smoulder(f, E); kit.special(f, 'concharge', 'Its reactor winds up. Next turn everything it has goes off at once'); },
  conalpha(f, E, it) { smoulder(f, E); const ph = E.phase; shoot(f, E, 'lance', it.arc, 0.58); for (let i = 0; i < 2; i++) if (E.phase === ph) shoot(f, E, 'torp', it.arc, 0.47); }
};
const intents = {
  conturn:  { name: 'Next move', ready: ready.conturn },
  constrike:{ name: 'Lance', line: 'Its lance goes for your {arc} side', ready: ready.constrike },
  conscan:  { name: 'Scan', open: 1, slow: 1, line: 'It scans us', tell: 'It is scanning us, just as we would. Next turn it fires at whichever of our shields is thinnest.', ready: ready.conscan },
  conshot:  { name: 'Read shot', open: 1, heavy: 1, slow: 1, atk: 'lance', mul: 1.05, line: 'The read shot goes for your {arc} side', ready: ready.conshot },
  conbrace: { name: 'Brace', open: 1, slow: 1, line: 'It holds its brace', ready: ready.conbrace },
  contubes: { name: 'Both tubes', open: 1, heavy: 1, slow: 1, atk: 'torp', mul: 2, line: 'Its tubes fire at your {arc} side', tell: 'Both its tubes are open on your {arc} side. Brace {arc}. After this it has to load them.', ready: ready.contubes },
  conload:  { name: 'Loading', open: 1, beat: 1, slow: 1, line: 'It loads its tubes', tell: 'Its tubes are empty and every hand is loading. It can\'t fire or brace this turn.', ready: ready.conload },
  concharge:{ name: 'Overcharge', open: 1, slow: 1, line: 'It overcharges', tell: 'It is overcharging its reactor. Next turn it fires everything at once, the way we would.', ready: ready.concharge },
  conalpha: { name: 'Everything at once', open: 1, heavy: 1, slow: 1, atk: 'lance', mul: 1.17, line: 'Lance and tubes together, at your {arc} side', tell: 'Lance and tubes together, all aimed at your {arc} side. Brace {arc}.', ready: ready.conalpha }
};
const enemies = {
  evensong: { id: 'evensong', name: 'CNS Evensong', faction: 'Lost Concord', role: 'sister ship', sectors: [5, 5], hull: 278, screenPips: 4, armourPips: 2, speed: 10, accuracy: 85, dodge: 0, weakSide: 'aft',
    about: 'A ship like ours, flown the way we fly.', answer: 'Brace the side it has read. Switch guns when it braces. Hit it hardest while it loads.',
    attacks: [{ id: 'lance', dmg: 57, kind: 'energy', arcs: 'any' }, { id: 'torp', dmg: 34, kind: 'kinetic', arcs: 'any' }], intents: [{ id: 'conturn', w: 1, atk: 'lance' }],
    phases: [
      { at: 1, name: 'By the book', text: 'It scans you, then fires at your thinnest shield. It braces against whichever gun you fired last.', screen: 4, armour: 2, speed: 10, dodge: 0, take: 1, intents: [{ id: 'conturn', w: 1, atk: 'lance' }], rhythm: { first: 0, every: 3, seq: ['conscan', 'conshot'] } },
      { at: 0.66, name: 'Covers off', text: 'Its screen thins. Anything it was keeping under covers, it uses now.', screen: 3, armour: 3, speed: 10, dodge: 0, take: 1, intents: [{ id: 'conturn', w: 1, atk: 'lance' }], rhythm: { first: 1, every: 3, seq: ['conscan', 'conshot'] } },
      { at: 0.33, name: 'Everything at once', text: 'It overcharges, then fires all it has at one side. Your hits land harder now.', screen: 2, armour: 0, speed: 12, dodge: 5, take: 1.25, intents: [{ id: 'conturn', w: 1, atk: 'lance' }], rhythm: { first: 1, every: 2, seq: ['concharge', 'conalpha'] } }],
    parts: [{ id: 'screen', name: 'Screen array' }, { id: 'belt', name: 'Armour belt' }, { id: 'engine', name: 'Engine core' }] },
  pinnace: { id: 'pinnace', name: 'Evensong Pinnace', faction: 'Lost Concord', role: 'scout', sectors: [1, 3], hull: 74, screenPips: 1, armourPips: 0, speed: 13, accuracy: 78, dodge: 12, weakSide: 'aft', traitPool: ['fast', 'marksman', 'ghost'],
    about: 'Scans you, then shoots where you are thin.', answer: 'After it scans, brace your thinnest shield. It always goes there.',
    attacks: [{ id: 'lance', dmg: 26, kind: 'energy', arcs: 'any' }], intents: [{ id: 'constrike', w: 5, atk: 'lance' }, { id: 'close', w: 1 }], rhythm: { first: 0, every: 2, seq: ['conscan', 'conshot'] }, parts: [{ id: 'screen', name: 'Screen array' }, { id: 'engine', name: 'Engine core' }] },
  consort: { id: 'consort', name: 'Evensong Consort', faction: 'Lost Concord', role: 'escort', sectors: [1, 5], hull: 108, screenPips: 2, armourPips: 1, speed: 10, accuracy: 80, dodge: 4, weakSide: 'port', traitPool: ['armoured', 'heavy', 'marksman'],
    about: 'Braces against the gun you used last, and fires two tubes that need loading.', answer: 'Take turns with your guns. Hit it while it loads.',
    attacks: [{ id: 'lance', dmg: 30, kind: 'energy', arcs: 'any' }, { id: 'torp', dmg: 21, kind: 'kinetic', arcs: 'any' }], intents: [{ id: 'conturn', w: 1, atk: 'lance' }], parts: [{ id: 'screen', name: 'Screen array' }, { id: 'engine', name: 'Engine core' }] }
};

/* ==================== WHAT YOU BRING TO THE LAST FIGHT ==================== */
const has = B.has, count = (R, k) => (R.keys || []).filter(x => x === k).length;
/* everything that might make her listen, the strongest first */
const PROOF = [
  ['sorrel', 'Read her the names from Tansy Rise', 'kind', 'You read sixty-two names. Around the fortieth somebody on her bridge starts saying them with you.'],
  ['office', 'Send her the closing notice', 'honest', 'She reads it aloud. The Countersign Office, closed, eleven weeks after her last order. "Then who have I been writing to?" she says.'],
  ['clerk', 'Play her the forger\'s statement', 'honest', 'She listens to an old man say that he was paid forty in cash and did the voice himself. "He sounded so tired," says Ambry. "I was being kind."'],
  ['log', 'Read her own log back to her', 'honest', 'You read her the page about Sorrel Down, in her words. She lets you get to the end of it. Nobody has ever read it to her before.'],
  ['letter', 'Send over ticket nine\'s letter', 'kind', 'It says they were frightened, and she was polite, and they are home now, thank you, and she may stop. It is signed by twenty-six people.'],
  ['applegarth', 'Tell her about Applegarth', 'kind', 'You tell her that there are eight hundred people there now and a school play about her. There is a silence. "Who plays me?" she says.']
];
const proof = R => PROOF.filter(p => p[0] === 'log' ? count(R, 'study') >= 2 : has(R, p[0]));
function before(R) {
  const P = proof(R); if (!P.length) return null; const sure = P.length > 1;
  return { name: 'The word for today', tone: 'tension', text: sure
      ? '"Unknown ship, this is CNS Evensong. What is the word for today?" There isn\'t one, and there hasn\'t been for fourteen years. But we have more than one thing here that she ought to see, and she hasn\'t fired yet.'
      : '"Unknown ship, this is CNS Evensong. What is the word for today?" We don\'t have it. Nobody does. We have one thing that might make her stop and think, and she hasn\'t fired yet.',
    choices: P.slice(0, 3).map(p => C(p[1], { st: p[2], key: sure ? 'stood' : 'listened' }, p[3] + (sure ? ' Then: "All hands, stand down." The crew do. The old guns are on automatic, and nobody aboard remembers how to stop them.' : ' It isn\'t the word. But she tells her crew to keep the tubes shut while she thinks.')))
      .concat([C('Say nothing, and arm', { st: 'practical' }, '"That is what the last one said," says Ambry, and closes the channel. She sounds as if she had been hoping.')]) };
}
function prep(f, R) {
  const E = f.enemy, T = fitsOf(R.seed), n = k => FITS[k].name, out = [], auto = has(R, 'stood'); E.teams = auto ? [T[0]] : T; E.traits = ['con_' + T[0]];
  if (auto) {   /* the crew have stood down: a smaller fight with whatever is still switched on */
    E.auto = 1; E.hullMax = E.hull = Math.round(E.hullMax * 0.8); f.dmgScale *= 0.95; R.flags.kaelPh2 = R.flags.kaelPh3 = 1;
    out.push({ t: 'Her crew have stood down. Only the automatic guns fight on, with ' + n(T[0]) + ' parts. ' + FITS[T[0]].t });
  } else out.push({ t: has(R, 'stores') ? 'It is wearing ' + n(T[0]) + ' parts. ' + FITS[T[0]].t + ' Under covers, by its stores list: ' + n(T[1]) + '.' : 'It is wearing ' + n(T[0]) + ' parts. ' + FITS[T[0]].t + ' Something else is still under covers.' });
  if (has(R, 'listened')) { E.shut = 1; out.push({ t: 'She has kept her tubes shut for now.' }); }
  if (has(R, 'tubes')) { E.jam = 1; out.push({ t: 'One of its tubes is jammed, as we were told.' }); }
  if (has(R, 'voice')) { E.blind = 1; out.push({ t: 'Somebody aboard has unplugged its first scan.' }); }
  kit.special(f, 'conteam', FITS[T[0]].tell); dress(f, E); return out;
}

/* ==================== WHAT SHE LEFT: two in each sector, in order ==================== */
const T = (part, v, name, text, choices) => ({ id: 'con_t' + part + v, kind: 'kael', part, name, sectors: [part, part], tone: 'mystery', text, choices });
const traces = [
  T(1, 'a', 'Paid for', 'A Concord supply store, emptied, swept and locked again. There is a receipt pinned inside the door for everything that was taken, down to the string. It is signed for CNS Evensong. {operations} looks her up. She was posted missing fourteen years ago. The ink is still damp.', [
    C('Copy the receipt', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { data: 14 } }, 'Forty blankets, nine drums of soup, one ball of string. {science} checks the hand against the Navy\'s records. It is Captain Thea Ambry\'s, and she has always crossed her sevens.'),
    C('Leave a receipt of our own', { st: 'bold', key: 'answer', cost: { salvage: 2 }, reward: { xp: { operations: 5 } } }, 'One tin of biscuits, left with thanks, CNS Pathfinder. When we look back from the edge of scanner range there is a small ship at the door, reading it.')]),
  T(1, 'b', 'Please wait here', 'A Concord distress code, a proper one, in a pattern nobody has used in fourteen years. It isn\'t asking for help. "This is CNS Evensong. A ship is coming for you. Please wait where you are. Do not go with anybody who can\'t give the word."', [
    C('Trace where it was sent from', { st: 'practical', key: 'study', cost: { hours: 0.5 }, reward: { xp: { science: 5 } } }, 'From everywhere, says {science}. She has left one of these at every stop, and winds them up again when she passes. This one was wound on Tuesday.'),
    C('Send back our name', { st: 'honest', key: 'answer', cost: { threat: 3 }, reward: { data: 14 } }, '"Pathfinder," you say, "Concord Navy." There is a long crackle. "Our Pathfinder is still on the slip," a woman\'s voice says, quite kindly. "It was a good try."')]),
  T(2, 'a', 'Log, the first page', 'A page of ship\'s log, in a sealed tube, as regulations ask. "Somebody is sending false orders in the Hall\'s voice. Towns are packing up and walking into traps. We are to gather them in, and trust nobody who can\'t give the day\'s word. Quite right too. T. Ambry."', [
    C('Look up that winter', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { data: 16 } }, 'It is all in the archive, under Fraud. Eleven towns were tricked in one winter. The forgers were never caught, and the Evensong was sent because she was nearest.'),
    C('Put it back for her', { st: 'kind', key: 'answer', reward: { xp: { medical: 4 } } }, 'She leaves the pages behind so that somebody will know what happened, {medical} thinks. You add the date underneath, today\'s, and sign it.')]),
  T(2, 'b', 'Three hundred and forty', 'A landing field with chalk lines on it, one square to a family. Three hundred and forty names, and a tick beside each. On the last square somebody has written, in the same neat hand, "And one goat. All aboard. We got here in time."', [
    C('Count the ticks', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { xp: { science: 6 } } }, 'All there, and the goat. The raiders came the next morning, by the burn marks, and found chalk. It was very good work. {security} says so out loud.'),
    C('Take the field lamps', { st: 'practical', key: 'close', reward: { salvage: 6 } }, 'They come up easily. There is a stock number on each one, and under it a note asking for them to be returned to the Evensong when convenient.')]),
  T(3, 'a', 'Log, the page she kept', '"Recalled today. Leave Sorrel Down, come north at once. I asked for the word and the clerk said, oh, please, Captain, it has been such a long shift. He sounded so tired. I let it go. I have written this down because I want to remember what kindness cost."', [
    C('Read it to the bridge', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { xp: { security: 6 } } }, 'Nobody says anything until {operations} does. "I\'d have let it go as well." A few people nod. It is the sort of thing that anybody would do on an ordinary day.'),
    C('Tell her we would have too', { st: 'kind', key: 'answer', cost: { threat: 3 }, reward: { data: 16 } }, 'You say it on the open channel, not expecting much. After a time the small voice comes back. "Yes. That\'s how it works, you see. It has to be something that a decent person would do."')]),
  T(3, 'b', 'The other field', 'Another landing field, more chalk. Squares for two hundred and six people at Sorrel Down, and not one tick. She came back. You can tell, because somebody has gone round and drawn over every line again, so that the rain wouldn\'t have them.', [
    C('Look for what happened after', { st: 'practical', key: 'study', cost: { hours: 0.5 }, reward: { data: 17 } }, 'There is an old ore road behind the ridge, and it has been walked on by a good many people with bags. {science} photographs it twice. She was looking at the field. She may never have looked behind the hill.'),
    C('Don\'t stay long here', { st: 'practical', key: 'close', reward: { threat: -8 } }, 'We go quietly. Two of her pinnaces are sitting high above the field with their lights off, and don\'t turn a head as we pass. They aren\'t there for us.')]),
  T(4, 'a', 'Good morning', 'She has left her outgoing calls in order. "Good morning. Evensong, asking for the word for today." There is one for every day, for fourteen years. Around the second year she starts to add a little about the weather.', [
    C('Listen to a year of them', { st: 'kind', key: 'study', cost: { hours: 1 }, reward: { data: 20, xp: { medical: 3 } } }, 'Some are cheerful. There is one with a cake in it. She never once sounds angry that nobody answers. In the autumn she apologises for bothering them.'),
    C('Say good morning back', { st: 'bold', key: 'answer', cost: { threat: 4 }, reward: { xp: { operations: 7 } } }, 'You do it at the proper hour, on the proper channel. It is quiet for so long that {operations} checks the set. "And the word?" she says at last. You have to tell her that you don\'t have it.')]),
  T(4, 'b', 'Why she went quiet', 'A page folded very small. "The Hall called today, or someone did. They knew my name and my ship and my mother\'s street. Everybody who calls us by name wants us to leave somebody behind. I have told Signals to stop answering."', [
    C('Find out who was calling', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { data: 18 } }, 'It was the Hall. It was really them, in the third week, with a rescue ship and a warm berth ready. They called for a month, wrote MISSING in the book, and went on to the next thing.'),
    C('Use the quiet', { st: 'practical', key: 'close', cost: { lumite: 1 }, reward: { threat: -11 } }, 'If they don\'t answer calls, then they don\'t check who is making them. {operations} sends her Escort a dull message about soup, and they leave us alone for a while.')]),
  T(5, 'a', 'The watch bill', 'This week\'s watch bill, in her hand: seventy-one names, fourteen years on, and not one relieved. Somebody has a birthday on Thursday. Beside the forenoon watch she has written, "Unknown ship may arrive. Be polite. Ask for the word. Load both tubes."', [
    C('Learn the names', { st: 'kind', key: 'study', cost: { hours: 0.5 }, reward: { xp: { medical: 7 } } }, '{medical} copies them onto a card and props it up by the bed count. If this goes badly we will want to know who we are looking for. If it goes well we will want seventy-one cups.'),
    C('Wish them a happy Thursday', { st: 'bold', key: 'answer', cost: { threat: 3 }, reward: { data: 18 } }, 'It goes out in clear. Nothing comes back from the Evensong, officially. One of her pinnaces blinks its cabin light on and off, and on, as if somebody had leaned on the switch.')]),
  T(5, 'b', 'Log, the last page', '"To whoever finds these. If you are false, you will use them against me, and well done. If you are real, then I am sorry, because I am going to ask you for something that you can\'t have, and I won\'t be able to stop asking. T. Ambry."', [
    C('Put the pages in order', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { xp: { science: 7 } } }, 'Laid out on the chart table they make about an evening\'s reading. {science} squares the edges. It is the record of a good officer doing exactly what she was told.'),
    C('Write "we are real" under it', { st: 'kind', key: 'answer', cost: { threat: 3 }, reward: { data: 18 } }, 'You leave it where her Escort will find it. Anybody could have written that, of course. You think about it for some time, and there isn\'t one thing you could add.')])
];

/* ==================== ENCOUNTERS OF HER OWN ==================== */
const E = (kind, id, name, sectors, tone, text, choices, stages, after) => Object.assign({ id: 'con_' + id, kind, name, sectors, tone, text, choices }, stages ? { stages } : {}, after ? { ifKey: after } : {});
const meets = [
  E('colony', 'waiting_room', 'The waiting room', [1, 2], 'warmth',
    'Twenty-six people are living in a ferry terminal, because six years ago a very polite captain told them to wait there. They have taken numbers. They have a choir and two factions. A woman holding ticket nine asks if we are the ship.', [
    C('Tell them yes, and take them home', { st: 'kind', key: 'waited', cost: { hours: 1.5 }, reward: { gate: 1, xp: { operations: 5 } } }, 'They board in the order of their tickets, and nobody pushes. Ticket nine folds hers into her purse. Their town is still there. The neighbours have been watering things.'),
    C('Tell them nobody is coming', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 15 } }, 'There is a silence, and then a sort of general breath out. By evening they have found the ferry\'s keys, which had been hanging on a hook marked KEYS.'),
    C('Leave soup and wish them luck', { st: 'practical', cost: { salvage: 3 }, reward: { lumite: 3 } }, 'They write it down under Deliveries. The terminal\'s fuel is no use to anybody waiting, they say, and roll three cells out to us.')]),
  E('signal', 'auditor', '212 receipts', [1, 3], 'humor',
    'A Guild auditor has parked across our bow with a box. The Evensong has been taking goods in the Concord\'s name for fourteen years and leaving receipts, and here is the Concord. There are two hundred and twelve of them. She has brought a pen.', [
    C('Sign for the lot', { st: 'bold', cost: { salvage: 5 }, reward: { lumite: 3, xp: { operations: 4 } } }, 'You sign two hundred and twelve times. She stamps each one, thanks the Navy for its custom, and pays out a loyalty discount in lumite, which she says is only fair.'),
    C('Go through them with her', { st: 'honest', key: 'stores', cost: { hours: 1 }, reward: { data: 14 } }, 'It takes both of you an hour. Blankets, soup, seed. And near the bottom, a full set of ship\'s parts, listed by type. {security} asks whether we might keep a copy of that one.'),
    C('Refer her to Meridian Hall', { st: 'practical', reward: { xp: { medical: 4 } } }, 'She has written to Meridian Hall. She shows you the replies, which are both the same reply. {medical} gives her a sandwich.')]),
  E('distress', 'lifeboat_club', 'The volunteers', [1, 3], 'warmth',
    'Lifeboat Second Wind is out again, eight volunteers in home-made jackets. The Evensong\'s old code goes off every month, and every month they launch, because the rule is that you go. They have been forty-one times. They ask if we would like to come.', [
    C('Go along with them', { st: 'kind', next: 'buoy' }, ''),
    C('Go for them, and let them rest', { st: 'practical', cost: { hours: 1 }, reward: { salvage: 9 } }, 'There is nobody there, as they said. There is a very good buoy, though, and forty-one little flags planted round it, and some tidy scrap. We plant a forty-second.'),
    C('Give their engine an hour', { st: 'kind', cost: { salvage: 3 }, reward: { gate: 1, xp: { engineering: 4 } } }, '{engineering} finds a tea towel in the intake. It has been there for some time and was, they admit, looked for. They pay us in local knowledge.')], {
    buoy: { text: 'The buoy has a door in it, and the coxswain has never opened it, out of respect. Inside are a clockwork timer, a flask and a card. "Wound by hand. If you came because you heard this, thank you. T. Ambry." Nobody in the boat says anything for a bit.', choices: [
      C('Stop the clock', { st: 'practical', cost: { hours: 0.5 }, reward: { data: 16 } }, 'It ticks twice more and gives up. The coxswain looks at her watch. They will go out next month as well, she says, just to be certain that it isn\'t calling.'),
      C('Give them the card', { st: 'honest', reward: { xp: { medical: 6 } } }, 'It is going up in the boathouse, over the kettle. In forty-one launches it is the first time that anybody has said it.')] } }),
  E('distress', 'cold_pinnace', 'Anybody except you', [1, 2], 'humor',
    'One of the Evensong\'s own pinnaces, dead in space with a frozen fuel line. Three very young officers would be grateful for help from any passing ship. They have a list of ships that they may not accept help from, and at the top of it is us.', [
    C('Thaw it, and say we never came', { st: 'kind', key: 'helped', cost: { hours: 0.5 }, reward: { threat: -10 } }, 'They face the wall while {engineering} works, so as to be able to swear to it. On the way out somebody says, to the wall, "Thank you very much, nobody."'),
    C('Ask them to read the list again', { st: 'honest', reward: { data: 12, xp: { security: 3 } } }, 'They read it. It says "a false Pathfinder". There is a whispered argument about whether that makes a real one all right. They give us their weather log while they think.'),
    C('Tow them off and keep the fuel', { st: 'bold', cost: { threat: 6 }, reward: { lumite: 4 } }, 'It was frozen anyway. We leave them outside a trading post with bus money. They ask for a receipt, and {security}, to their great surprise, writes one.')]),
  E('colony', 'applegarth', 'Evensong Day', [2, 3], 'warmth',
    'Applegarth is having its festival. The town was three hundred and forty people and a goat when the Evensong got them out ahead of the raiders, and there is a play about it every year. The mayor knows whom we are after. She asks us to stay for the play anyway.', [
    C('Stay, and watch it', { st: 'kind', key: 'applegarth', cost: { hours: 1 }, reward: { data: 18 } }, 'The captain is played by a girl of ten in a paper hat. She says, "Has everybody got their coats?" and the whole hall answers. It is, the mayor says, the one line that they know is accurate.'),
    C('Tell them what she does now', { st: 'honest', cost: { hours: 0.5 }, reward: { gate: 1, xp: { security: 4 } } }, 'They hear about the ships she has stopped and the people still waiting. An old man at the back stands up. "Then somebody had better go and fetch her," he says, and tells us the short way.'),
    C('Buy fuel, and slip away', { st: 'practical', cost: { salvage: 3 }, reward: { lumite: 4 } }, 'They won\'t take the full price from a Concord ship. It is the wrong Concord ship, and they know that, and they still won\'t.')]),
  E('signal', 'the_word', 'The Countersign Office', [2, 4], 'mystery',
    'A Concord relay, sealed, humming to itself. It was the Countersign Office\'s post box. The light says that it has five thousand one hundred and thirteen messages. They are all from one ship, and each of them starts with "Good morning".', [
    C('Go in and find the office file', { st: 'honest', next: 'file' }, ''),
    C('Answer this morning\'s', { st: 'bold', reward: { xp: { operations: 7 } }, risk: { chance: 40, penalty: { threat: 9 } } }, '{operations} says that the word for today is "marmalade", with great authority. There is a delay. "Thank you," says a small ship somewhere near, and turns off the road to let us by.', '{operations} says that the word for today is "marmalade". "It has never been a food," somebody answers, sadly, and now they know where we are.'),
    C('Take the relay\'s power cells', { st: 'practical', reward: { lumite: 3 } }, 'The light goes out at five thousand one hundred and thirteen. {engineering} carries the cells out carefully and doesn\'t whistle.')], {
    file: { text: 'It is one thin folder. The office was opened for the forgery winter, and closed eleven weeks later with a small party. Nobody told the ships, since telling them needed that day\'s word, and by then there wasn\'t anybody to issue it.', choices: [
      C('Take the closing notice', { st: 'honest', key: 'office', reward: { data: 10 } }, 'It has a stamp, a date and a ring from somebody\'s glass. It is the most official thing on the frontier. {security} puts it in a flat envelope, so that it won\'t crease.'),
      C('Send the folder to the Hall', { st: 'practical', cost: { threat: 3 }, reward: { gate: 1, xp: { science: 5 } } }, 'A duty officer acknowledges it, and then calls back an hour later, off the record, to ask if this is really true. She gives us every chart that she has.')] } }),
  E('anomaly', 'boat_drill', 'Boat drill', [2, 4], 'humor',
    'Forty empty lifeboats are flying in perfect order round a marker buoy. The Evensong set them to practise clearing a town, and then the buoy stuck. As we come up, the nearest one opens its door and tells us to bring one bag and leave the piano.', [
    C('Do the drill properly', { st: 'kind', cost: { hours: 1 }, reward: { xp: { operations: 4, medical: 4 } } }, 'We send across thirty hands with one bag each. The boats count them, and count again, and thank everybody for staying calm. {medical} says it was the best drill that we have ever done.'),
    C('Send them somewhere useful', { st: 'practical', cost: { lumite: 1 }, reward: { data: 20 } }, 'There is a mining town near here with nine hundred people and two boats. Now it has forty-two. The boats circle the town once, counting, and settle down in rows.'),
    C('Take a few apart', { st: 'practical', cost: { threat: 4 }, reward: { salvage: 9 } }, 'Three of them, for the plate. They remind us to mind our heads. The other thirty-seven close up the gaps and go on round.')]),
  E('signal', 'the_forger', 'A tired voice', [3, 5], 'grief',
    'An old man in a one-room station has asked for any Navy ship. Fourteen years ago he was paid forty in cash to read out an order and sound tired. He didn\'t know what it was for. He read about Sorrel Down in a newspaper, wrapped round some fish.', [
    C('Write down what he says', { st: 'honest', key: 'clerk', cost: { hours: 1 }, reward: { data: 12 } }, 'He goes slowly and leaves nothing out. At the end he does the voice, once, so that there can be no mistake. It is very good. You can see why anybody would have let it go.'),
    C('Take him to Anchorage 74', { st: 'practical', cost: { hours: 1 }, reward: { salvage: 5, xp: { security: 6 } } }, 'He has had a bag packed for years. {security} carries it. He asks whether there will be a form, and seems relieved that there is.'),
    C('Tell him that it can wait', { st: 'kind', reward: { xp: { medical: 6 } } }, 'He says it has waited. {medical} looks at his chest, leaves something for the cough, and stays a little longer than the cough needed.')]),
  E('colony', 'tansy_rise', 'Tansy Rise', [3, 5], 'wonder',
    'A village that isn\'t on any chart: sixty-two people, good roofs, a lot of beans. They came here on foot, up an old ore road, fourteen years ago, from a town called Sorrel Down. They ask if anybody ever heard what became of the Evensong.', [
    C('Tell them she is still looking', { st: 'honest', next: 'names' }, ''),
    C('Say that she was lost', { st: 'practical', reward: { lumite: 3, data: 8 } }, 'It is what the Navy\'s book says. They hold a minute\'s quiet for her in the bean rows, hats off. You stand in it with them and wish that you had said something else.'),
    C('Mend their pump', { st: 'kind', cost: { salvage: 4 }, reward: { hull: 45 } }, '{engineering} has it running by supper. The smith comes back with us to say thank you, with four cousins and a great deal of hull plate.')], {
    names: { text: '"She came back?" says the schoolteacher. "We saw lights over the field. We thought it was them again, so we kept walking." Nobody speaks. Then she goes and gets the parish book, and a clean sheet of paper.', choices: [
      C('Take the list of names', { st: 'kind', key: 'sorrel', cost: { hours: 0.5 }, reward: { xp: { medical: 5 } } }, 'Sixty-two names, and at the bottom, "We are all right. Please tell her we had our coats." You put it in your inside pocket and keep checking that it is there.'),
      C('Leave them a beacon', { st: 'practical', cost: { lumite: 1 }, reward: { gate: 1, data: 14 } }, 'Now they are on the chart. The teacher marks the gate on it for us, and then, after some thought, their old field. "In case she is still there," she says.')] } }),
  E('distress', 'good_thursday', 'Under arrest, with lunch', [3, 5], 'humor',
    'Relief hauler Good Thursday has been arrested by the Evensong for not knowing the word. Her crew are locked in their own galley, with a hot meal, an apology and a sentry drone. The food for Brisk II is still in the hold. Two Wreckers have noticed.', [
    C('Cut them out before company comes', { st: 'bold', reward: { salvage: 11 }, risk: { chance: 40, penalty: {}, fight: 'wrecker' } }, 'We are through the door in ten minutes. The drone asks us to sign the visitors\' book. The Wreckers see two ships where there had been one, and remember that they were going somewhere else.', 'We are halfway through the door when the first of them arrives. The drone asks him to sign the visitors\' book as well.'),
    C('Relieve the sentry', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 12, xp: { security: 4 } } }, '{security} salutes it and says, "I have the watch." The drone has been waiting to hear that for three weeks. It says thank you and switches itself off on the spot.'),
    C('Tow the whole thing to Brisk II', { st: 'kind', cost: { lumite: 1, hours: 0.5 }, reward: { gate: 1, xp: { operations: 5 } } }, 'The crew finish their lunch on the way. Brisk II gets its flour a month late, with a sentry drone on top of it, counting the sacks.')]),
  E('signal', 'third_engineer', 'The third engineer', [4, 5], 'tension',
    'A single boat, and in it a man of thirty-three. He joined the Evensong at nineteen. He left on Monday, he says, and he hasn\'t told anybody yet. He won\'t hear a word against her. He would just like to know what has been going on, generally, since then.', [
    C('Catch him up over dinner', { st: 'kind', cost: { hours: 0.5 }, reward: { xp: { medical: 4, engineering: 4 } } }, 'It takes three courses. He keeps saying "No!" and asking to hear it again. The thing that finally gets to him is that they have changed the ration biscuits.'),
    C('Ask how she is fitted', { st: 'practical', key: 'stores', cost: { threat: 2 }, reward: { data: 9 } }, 'He looks at his hands. Then he draws it for {engineering}, all of it, in pencil, and marks the part that he was never happy with. "You won\'t hurt them," he says. It isn\'t quite a question.'),
    C('Ask him to call a friend aboard', { st: 'honest', key: 'voice', cost: { lumite: 1 }, reward: { xp: { operations: 4 } } }, 'He knows somebody in Signals. They talk for two minutes, mostly about whose turn it was to clean the filters. "She\'ll see what she can do," he says. "She can be very clumsy near a plug."')]),
  /* these two only happen if you were good to them earlier */
  E('colony', 'ticket_nine', 'Ticket nine', [3, 5], 'warmth',
    'A tug swings in alongside, painted by several people who didn\'t agree. It is the waiting room: ticket nine is flying it, and she has the whole choir with her. They heard where we were going. They have written the captain a letter, and they would like it delivered.', [
    C('Take the letter to Ambry', { st: 'kind', key: 'letter', reward: { data: 10, xp: { medical: 3 } } }, 'It has twenty-six signatures and a drawing of the ferry terminal. "She was ever so polite about it," says ticket nine. "I don\'t think that anybody\'s been polite back."'),
    C('Ask what they saw on the way', { st: 'practical', reward: { gate: 1, threat: -8 } }, 'Everything. They have spent six years looking out of a window. They argue over the chart for a while, and then hand it over with two routes on it, and both are good.'),
    C('Let them mend our paint', { st: 'kind', cost: { hours: 0.5 }, reward: { hull: 50 } }, 'They do the hull as well, while they are out there, singing in four parts. There is now a small number nine beside the airlock. Nobody will admit to it.')], null, 'waited'),
  E('signal', 'nobody_again', 'Thank you, nobody', [3, 5], 'humor',
    'The same pinnace, the same three young officers, calling in a whisper. They still haven\'t met us. But if they had, they would feel that they owed us something, and one of them happens to be standing beside the Evensong\'s maintenance book.', [
    C('Ask about her torpedo tubes', { st: 'practical', key: 'tubes', reward: { data: 8 } }, '"I couldn\'t possibly tell you that number two sticks," says a voice. "And that it\'s been on the list since spring." There is the sound of a book being closed, and then of somebody being pleased with himself.'),
    C('Ask where the Escort is', { st: 'practical', reward: { threat: -14 } }, 'They read out the patrol plan as a sort of poem, so that it won\'t count. It doesn\'t scan. {operations} has it on the chart before the second verse.'),
    C('Ask if they want to come home', { st: 'kind', cost: { hours: 0.5 }, reward: { xp: { medical: 7 } } }, 'There is a very long pause. "Is there one?" says the youngest. {medical} talks to them for half an hour. They can\'t yet, they say. But they ask us to say it again, later on.')], null, 'helped')
];

/* ==================== HER VOICE ==================== */
const tx = {
  2: [['Unknown ship, this is CNS Evensong. You have a Concord hull and a Concord name.', 'I would so like it to be true. What is the word for today?'],
    ['You got through my picket very neatly. The last false one couldn\'t steer.', 'Please turn round. There is no shame in it. They can\'t be paying you enough.'],
    ['Good morning. Captain Ambry, Evensong. If you see anybody waiting, tell them we are coming.', 'It is only that there are a lot of them, and one of us.']],
  3: [['You are still behind me. You have better manners than the others did.', 'That worries me rather more, if I\'m honest.'],
    ['Somebody has been reading my log. I leave it out to be read, so I can\'t complain.', 'You will know why I have to ask, then. What is the word?'],
    ['There is fog here every spring. We lost our way in it once, coming back.', 'We were two days late. Do mind the rocks on your left.']],
  4: [['I used to have three of these gates on my rounds. People waved.', 'If you were who you say, you\'d know why nobody is waving now. I should like to know, myself.'],
    ['I have put soup in the station ahead. It is for whoever needs it.', 'If that is you, please sign for it.'],
    ['My first officer thinks that you might be real. We had words about it at breakfast.', 'She asked me what a real one would look like. I hadn\'t an answer ready.']],
  5: [['This is as far as I go. Everybody I have left to look after is behind me.', 'I shall ask you once more when you get here, and I will wait for the answer.'],
    ['You have been five sectors, and you never once pretended to have the word.', 'A false one would have made something up. I have been thinking about that all night.'],
    ['Good morning, Pathfinder, if you are. It is very clear out here today.', 'I have both tubes loaded and the kettle on. I don\'t know which of them I will need.']]
};
const last = {
  cas: ['I took a tired man at his word once. There were two hundred and six people in that town.', 'You will say that the war is over, or the office is shut. They always knew just what to say.', 'I was told to hold until I had the word. I would be very glad to have it, Captain.', 'There are seventy-one people aboard who would like to go home. I tell them it is soon.'],
  close: ['No word? No. Then I\'m sorry. I know how this ship fights, and I expect you do too.', 'We are the same ship, you and I. Let us see who has looked after theirs.', 'Stand by your braces, whoever you are. I shall aim where you\'re thin.', 'Then I have to think of the people behind me. You would do the same. That\'s the trouble.']
};
const rec = B.add({
  id: 'concord', foe: 'evensong', name: 'Captain Thea Ambry', short: 'Ambry', title: 'THE SHIP THAT STAYED', he: 'she', him: 'her', his: 'her',
  mine: /Ambry|Evensong|Applegarth|Sorrel Down|Tansy Rise|\b[Tt]he Escort\b|Countersign Office/,
  about: 'Her ship was posted missing fourteen years ago. She is still carrying out its last order, and nobody can tell her to stop.',
  hunter: 'the Escort', hunterTag: 'ESCORT', hunterKind: 'cordon', traceName: 'EVENSONG TRACE', traceLook: 'SEE WHAT SHE LEFT', traceMore: 'SEE WHAT ELSE SHE LEFT', traceWait: 'THE EVENSONG HAS BEEN HERE.',
  face: { kind: 'rear', species: 'human', seed: 9, who: 'CAPTAIN THEA AMBRY', boss: 1, col: '232,194,106' },
  brief: ['CNS Evensong is a sister ship of ours, posted missing fourteen years ago. She has turned up. She is stopping relief ships, telling whole towns to wait where they are, and leaving a receipt for everything she takes.', 'Her captain, Thea Ambry, won\'t stand down for anybody who can\'t give the word for the day. Nobody has issued one since the winter she vanished. Find her, and bring them home.'],
  entrance: 'It flies the way we do: it scans for our thinnest shield, and braces against the gun we fired last.',
  won: 'AMBRY IS BEATEN. THE EVENSONG IS RELIEVED OF THE WATCH.',
  hunters: { 1: ['pinnace', 'pinnace', 'consort'], 2: ['pinnace', 'consort', 'consort'], 3: ['consort', 'consort', 'ironclad'], 4: ['consort', 'ironclad', 'ironclad'], 5: ['consort', 'consort', 'ironclad'] },
  guardians: { 1: 'raider', 2: 'consort', 3: 'ironclad', 4: 'screenship' },
  contacts: { 1: ['pinnace', 'cutter', 'raider', 'picket'], 2: ['consort', 'hook', 'corsair', 'pinnace'], 3: ['consort', 'veil', 'corsair', 'hook'], 4: ['swarm', 'snare', 'screenship', 'corsair'], 5: ['ironclad', 'veil', 'consort', 'swarm'] },
  enemies, intents, specials, fitsOf, FITS,
  tells: {
    conscan: { k: 'unknown', t: 'SCANNING US', s: 'SCAN' }, conshot: { k: 'lance', t: 'AIMING WHERE WE ARE THIN', s: 'READ SHOT' }, constrike: { k: 'lance' }, contubes: { k: 'guns', t: 'BOTH TUBES OPEN', s: 'TUBES' },
    conload: { k: 'hold', t: 'LOADING ITS TUBES', s: 'LOADING' }, conbrace: { k: 'shut', t: 'BRACED AGAINST OUR LAST GUN', s: 'BRACED' }, concharge: { k: 'overload', t: 'OVERCHARGING', s: 'OVERCHARGE' }, conalpha: { k: 'lance', t: 'EVERYTHING AT ONCE', s: 'ALL GUNS', big: 1 }
  },
  art: {
    evensong: { kit: 'hull', params: { arch: 'sister' }, skin: 'evensong', size: 1.22, ship: { nose: [2.8, 0, 0], eng: [[-2.6, 0, 0], [-2.3, 0, -.62], [-2.3, 0, .62]], guns: [1.5, 2.2, .05, -.42, 2], mv: 'stately', lunge: 5, fires: [[-1.2, .3, .1], [.4, .3, -.15], [1.2, .25, .2], [-.4, .3, -.1]] }, phases: { 3: { skin: 'evensong3' } } },
    pinnace: { kit: 'hull', params: { arch: 'dart' }, skin: 'evensong', size: .8, ship: { nose: [2.15, 0, 0], eng: [[-1.75, 0, 0]], mv: 'weave', lunge: 9 } },
    consort: { kit: 'hull', params: { arch: 'ring', len: 2.1, pods: 2 }, skin: 'evensong', size: .98, ship: { nose: [2.35, 0, 0], eng: [[-2.35, 0, 0]], guns: [.9, 1.7, 0, -.35, 2], mv: 'stalk', lunge: 5 } }
  },
  events: traces.concat(meets), tx,
  phaseLines: {
    2: ['Covers off, please. We were saving those, but I think this is what they were for.', 'You switched guns. Yes. I always tell them to do that.', 'Oh, that was well done. Whoever trained you, I should have liked them.'],
    3: ['Everything we have, then, all together. It\'s in the drill book. Page forty.', 'Has everybody got their coats? Good. Boats, please, all who can be spared.', 'If you were false, you would have run by now. Wouldn\'t you? Load both tubes.']
  },
  hail: {
    /* she has already stood down: the last words belong to a different fight */
    when: R => has(R, 'stood') ? {
      open: { none: ['We have stood down, Captain. I\'d like that in both our logs, with the time.', 'All right. All right. I believe you. It feels very odd to say it.'] },
      cas: ['It is only the old guns now. I set them to look after us if I ever lost my nerve.', 'I can\'t turn the guns off. The switch wants the word for today. I did think that was clever.'],
      close: ['Please break them. Gently, if you can. There are seventy-one of us below.', 'You will know how to do it. It is your ship as well.'] } : null,
    open: {
      answer: ['You kept on talking to me. Nobody false has ever had the patience.', 'You said good morning, and you told my people that they weren\'t alone. I did hear it.', 'I have had all your messages. I couldn\'t answer. You see that I couldn\'t.'],
      study: ['You have read my log. All of it, I think. Then you know I have to ask.', 'My pickets say you went through every page and put them back in order. Thank you.', 'So you know about the clerk. Then you know how good they are.'],
      close: ['You haven\'t had much to say, have you? The tired one never stopped talking.', 'You took my lamps. I don\'t mind. I would have liked a receipt.', 'You have come all this way without a word. It\'s the one thing that I asked you for.'],
      listened: ['I am still thinking about what you showed me. I haven\'t finished thinking.', 'It might be true. It would have to be a very kind sort of lie, and I have met those.'],
      sorrel: ['You have been up the hill, haven\'t you? Somebody told me there was nothing up there.', 'You say you have names. I can\'t hear names. Please don\'t.'],
      office: ['You have been in the office. I hope that it was tidy. I pictured it tidy.', 'A closing notice. It has a very good stamp. So did the other one.'],
      clerk: ['You found the clerk. Is he well? I did wonder, sometimes, if he got any sleep.', 'I know the voice that you have on that tape. I hear it most nights.'],
      stores: ['You\'ve seen my stores list. Then you know that I paid for all of it.', 'Somebody has told you what I\'m carrying. I\'d have asked, too.'],
      applegarth: ['You\'ve come by way of Applegarth. Are they warm enough? It\'s a cold spot.', 'They have a play, you say. I would like to have seen that.'],
      waited: ['You took my people out of the terminal. I went back for them, and there was a note.', 'Twenty-six of them, gone, and the place swept. Tell me that was you. Please.'],
      letter: ['A letter from ticket nine. I remember her. She wanted to know if there\'d be tea.', 'You carried their letter all this way. I will read it afterwards, if there is one.'],
      helped: ['Three of my officers swear that they have never met you. They swear it a great deal.', 'My pinnace came home with a clean fuel line. Nobody can tell me how. I did ask.'],
      voice: ['My third engineer took a boat on Monday. If you have him, he doesn\'t like the dark.', 'You have one of mine aboard. I hope that you gave him dinner.'],
      tubes: ['Somebody has been at my maintenance book. It fell open at the tubes.', 'You know my ship rather well, for a stranger.'],
      none: ['You didn\'t stop for anything I left. I suppose that you knew what it would say.', 'Unknown ship. This is CNS Evensong. What is the word for today?', 'You came straight here. The false ones do that. So would I, if I\'m fair.'] },
    cas: last.cas, close: last.close },
  epilogue: {
    win: [
      'The Evensong\'s lights go up, all of them, as if for guests. Ambry meets you at the airlock with the log under her arm. "I stand relieved?" she asks. You say that she does. She has to be told twice, and then she sits down on a crate.',
      'Seventy-one people come across, one bag each. Somebody has kept a birthday cake back since Thursday. Ambry counts them through the door with a piece of chalk, ticking the wall, and doesn\'t come aboard until the last tick is on.',
      'You go home by way of a village that isn\'t on the charts. Ambry stands at the edge of the bean rows for some time. Then the schoolteacher walks out to meet her and says, "We had our coats." After that they both talk at once.',
      '{operations} winds the last of her buoys back to a new message. "This is CNS Evensong. The ship came. You can go home now." It will run for about fourteen years. Ambry asks to press the switch.',
      'Meridian Hall sends a commodore, a band and an apology in three copies. Ambry reads it through and hands it back, because it isn\'t countersigned. Everybody laughs a moment late. She lets them wait for it, and then she smiles.'],
    byStance: {
      kind: 'There is a ferry terminal on the frontier with a new sign in it. It says IF YOU ARE WAITING, CALL US, and gives your channel.',
      honest: 'You write it up exactly, clerk and all. It is now the first case in the officers\' course, and nobody in the class ever says that they would have asked for the word.',
      practical: 'Two hundred and twelve receipts are paid in full, less a discount. {engineering} keeps the one for the string.',
      bold: 'The Hall opens a new Countersign Office with your name on the door. You have been in it once. The word that day was marmalade.' },
    loss: ['The Evensong stops firing the moment that we do. Her boats come across with blankets. Ambry takes our names down herself, with great care, and tells everybody that a ship is coming.', '"I am so sorry," says Ambry, on the open channel. "You were very nearly right." She leaves a buoy beside us with soup in it, and a receipt for the ship.', 'She signs for us. One Concord cruiser, false, very well made. That evening in her log she crosses out "false", and looks at it, and writes it in again.', 'Every one of our people gets off, because she waits for them. She asks each of them for the word for today. The youngest of them says "please", and it is some time before she can go on.'] },
  prep, before,
  lines: {
    log: {
      start: ['{boss} is five sectors ahead, in a ship just like this one. I keep looking at our own bridge and thinking of hers.', 'We have a photograph of the Evensong at her launch. She was next to us on the slip. Everybody in it is waving.', 'Our orders are to bring in a ship that never got its orders to come in. I read them twice to be sure.'],
      trace: ['The Evensong has been here. Everything was left clean, and there was a receipt.', 'Found another of Ambry\'s stops. She labels things exactly the way that I do. It was drilled into both of us.', 'Crossed her wake. Same drive as ours, so for a minute Science thought that we were following ourselves.', 'One of Ambry\'s buoys, freshly wound. She hasn\'t missed one in fourteen years.'],
      kael: ['We found the Evensong at the end of the Sill, with every light on. She asked us for the word. I had been hoping that one would come to me.', 'It was like fighting a mirror that had been at it for longer than we had.', 'Ambry was waiting. She was courteous throughout, and it was very hard work.', 'We met our sister ship today. She knew where we were thin before I did.'],
      late: ['Somebody aboard has started asking for the word at mealtimes. It was funny for a day.', 'I wonder what I would have done in her place. I keep coming out at the same answer.'],
      endWon: ['Ambry is in the guest cabin. She has made the bed so tightly that nobody can get into it.', 'The Evensong is coming home beside us, both rings turning. From a distance you can\'t tell which of us is which.'] },
    voice: {
      arrive_trace: ['The Evensong stopped here. It\'s our own drive signature, only older.', 'She has been through. It\'s spotless. There will be a receipt somewhere.', 'Concord codes, all of them fourteen years out of date. It\'s her.', 'That\'s one of Ambry\'s markers. The clockwork is still going.'],
      ev_kael: ['security|I\'d have asked for the word as well. I\'d have gone on asking.', 'operations|Fourteen years, and her filing is still better than ours.', 'medical|Nobody aboard that ship has had a day off since they were posted. I would like to see all of them.', 'science|Every date in it checks out. I rather wish that one of them hadn\'t.', 'engineering|She\'s kept that ship running on soup and string. I mean that as praise.', 'security|I don\'t want to fight her. I would like that known, and then I\'ll do it.', 'operations|Somebody should have gone and knocked on the door. That\'s all it wanted.'] },
    offers: { trace: ['She has left stores for whoever comes next, sorted by size. There is time to take one thing, and a book to sign.', 'A shelf, a lamp and a card that says TAKE WHAT YOU NEED. We need one thing.', 'Everything here is spare, labelled and dusted. One item will fit through the lock before her Escort looks in.'] },
    arr: { trace: ['A neat little camp, swept and locked. The Evensong was here.', 'A buoy, ticking. Somebody has polished the plate.', 'She stopped here. The lamp has been left on for whoever came next.'] },
    hail: {
      rear0: ['Evensong\'s Escort to the ship marked Pathfinder. That is extremely good paint.', 'You there. The real Pathfinder isn\'t finished yet. We saw her on the slip.', 'Escort to unknown ship. Good morning. What is the word for today?'],
      rear1: ['You again. The captain says to ask you again. What is the word?', 'Second time of asking. I do have to ask. It\'s on the card.', 'Your last answer has been discussed, and we still don\'t know what "please stop" means as a word.'],
      rear2: ['Third time. I had honestly hoped that you would have it by now.', 'The captain has sent the big one. It was a Cordon ship. We left them a receipt.', 'If you are real, this is going to be so embarrassing. What is the word?'],
      rearx: ['No word. Then I\'m to scan you, and brace, and so on. You know how it goes.', 'All right. By the book, everybody. Page one.', 'Please hold still while we find out where you\'re thin.', 'Sorry about this. We are quite good at it.'],
      shop: ['A lady from the Navy cleaned me out last month and left a receipt. Do you know if that is worth anything?', 'You are the second ship of that shape this month. The other one said please.', 'If you see the Evensong, tell her that she forgot her change.'],
      post: ['We were told to wait here for a ship. Are you a ship? You look like a ship.', 'A captain came by and left soup and told us not to go anywhere. That was in the spring.', 'What is the word for today? Never mind. We just like asking people now.'],
      cor: ['The Evensong took one of our ships and left a receipt. A receipt! You will do instead.'],
      wrk: ['Oh, not another of you. The last one arrested us and gave us lunch.'],
      chatter: [['EVENSONG', 'rear', 'Good morning. Evensong, asking for the word for today. It is a little cold.'], ['EVENSONG', 'rear', 'To anybody waiting: we have not forgotten. Please keep your coats by the door.'], ['ESCORT TRAFFIC', 'cordon', 'Has anybody seen my other glove? This is an open channel. Sorry.'], ['ESCORT TRAFFIC', 'cordon', 'Unknown ship marked Pathfinder is still on the road. She waved. Do we wave?'], ['TRADE BAND', 'trader', 'If a Concord ship asks you for a word, do not say a rude one. My cousin is still in his own galley.']],
      wreck: [
        { n: 'Marrowby', k: 'outpost', sp: 'human', who: 'MARROWBY · NOTE ON THE DOOR', l: ['We were told to wait aboard. We did, for a year.', 'Then Joan said, how would we know if it was the wrong ship? So we got on the next one.', 'The Evensong can have what is left. She always leaves a receipt.'], a: ['hull', { arch: 'freight', engines: 1, boxes: [7, 9], tear: .2 }, 'civil'] },
        { n: 'Evensong Boat Six', k: 'cordon', sp: 'human', who: 'EVENSONG BOAT SIX · LOG', l: ['Boat six, off the Evensong. Out of fuel, and everybody has been picked up.', 'We told the hauler that we couldn\'t go without the word. He said, get in. So we got in.', 'Please tell the captain we are sorry, and that it was very nice soup.'], a: ['hull', { arch: 'dart', tear: .4 }, 'evensong'] }] } }
});
/* what is said if one of her smaller ships is the end of us */
Object.assign(EV.EPILOGUE.loss, {
  pinnace: ['It was a very small ship, and it asked us for a word first. Its captain reads out our names over the channel so that somebody will know. He gets two of them wrong and starts again.', 'They scanned us, and then they aimed where we were thin. It is what we would have done. They have left a lamp on for the boats.'],
  consort: ['It fought just as we do, and it had been practising for longer. The boats are away. Behind them somebody is already filling in a receipt.', 'The Consort waits until the last boat is clear, and then sends over blankets and a card. The card says that a ship is coming.'],
  evensong: rec.epilogue.loss
});
return rec;
});
