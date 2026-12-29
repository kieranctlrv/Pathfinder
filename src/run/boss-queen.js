/* Augusta Brack, the Wrecker queen, and her ship the Finders Keepers. She hooks a named part off our ship and uses it: enemy.held is the list
   of what she has, [{slot, name, need, left, at, undo}]. Hurt her hull by `need` (or mend the part) and it is ours again. Her Skiffs and Barges do it smaller. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = B => make(B, require('./run-core.js').kit, require('./run-data.js'), require('./run-parts.js')); else make(root.RunBosses, root.RunCore.kit, root.RunData, root.RunParts); })(typeof self !== 'undefined' ? self : this, function (B, K, D, RP) {
const LEAVES = ['bay', 'sickbay'];                   /* she has a bay, and she has rules about sickbays */
const def = f => D.ENEMIES[f.enemyId], grabOf = f => { const d = def(f), p = d.phases && d.phases[(f.enemy.phase || 1) - 1]; return p && p.grab || d.grab || { need: 25, max: 1, cut: 40 }; };
const nameOf = (f, sl) => K.partById(f.ship.fitted[sl].part).name, heldOf = f => f.enemy.held || (f.enemy.held = []), gunHeld = f => heldOf(f).find(h => K.isGun(h.slot));
const HAS = { shields: 'Her screen is stronger for it', plating: 'She has bolted it on', reactor: 'She hits harder with it', sensors: 'She aims better with it', drive: 'She is faster with it', thrusters: 'She is harder to hit with it' };
/* what one stolen part does for her: numbers added to her ship, and taken off again */
function field(f, h) {
  const E = f.enemy, s = h.slot, cap = K.stat(f, 'enemyScreenCap', 1), u = s === 'shields' ? { screenMax: K.PIP * 2 * cap } : s === 'plating' ? { armour: 2 } : s === 'sensors' ? { acc: 10 } : s === 'drive' ? { speed: 4 } : s === 'thrusters' ? { dodge: 10 } : {};
  Object.keys(u).forEach(k => { E[k] += u[k]; }); if (u.screenMax) E.screen += u.screenMax; if (s === 'plating') E.armourMax = Math.max(E.armourMax || 0, E.armour);
  if (s === 'reactor') f.dmgScale *= 1.15; h.undo = u;
}
function unfield(f, h) {
  const E = f.enemy; Object.keys(h.undo || {}).forEach(k => { E[k] = Math.max(0, E[k] - h.undo[k]); }); E.screen = Math.min(E.screen, E.screenMax); if (h.slot === 'reactor' && h.undo) f.dmgScale /= 1.15;
}
function letGo(f, h, text) {
  const E = f.enemy; E.held = heldOf(f).filter(x => x !== h); unfield(f, h);
  if (E.intent && E.intent.held === h.slot && !E.acted) E.intent = K.makeIntent(f, E.intent.id === 'qthrow' ? 'qthrow' : 'strike', 'lance', E.intent.arc);   /* she was about to use it */
  K.special(f, 'relayFailed', text); if (f.ship.offline[h.slot]) K.restorePart(f, h.slot, 'hook');
}
function take(f, sl) {
  const E = f.enemy, G = grabOf(f), t = K.partById(f.ship.fitted[sl].part).team, was = t ? K.teamCount(f.ship, t) : 0, h = { slot: sl, name: nameOf(f, sl), need: G.need, left: G.need, at: E.hull };
  f.ship.offline[sl] = { t: 0 }; if (f.weapons[sl]) { f.weapons[sl].charge = 0; f.weapons[sl].again = null; }
  K.special(f, 'board', 'The hook bites. She has our ' + h.name + (G.field && HAS[sl] ? '. ' + HAS[sl] : G.field ? ', and she is loading it' : '')); K.log(f, 'offline', { slot: sl, by: 'hook' });
  if (was === 2 || was === 3) K.log(f, 'linkLost', { team: t, n: was, left: was - 1, text: RP.TEAMS[t].name + ' link broken' });
  if (G.field) field(f, h); heldOf(f).push(h);
}
const arcOf = (f, o) => o.arc || K.pick(f, K.ARCS);
const specials = {
  qgrab(f, E, it) {
    const say = (id, t) => K.special(f, id, t, { arc: it.arc }), nm = it.part && f.ship.fitted[it.part] ? nameOf(f, it.part) : '';
    if (!it.part) return say('boardHeld', 'The hook comes back empty');
    if (K.anchored(f)) return say('boardHeld', 'We are dug in, and the hook cannot shift a thing');
    if (K.rangeIdx(f.range) < it.at) return say('boardSnapped', 'We open the range and the line snaps');
    if (K.bracedAt(f, it.arc)) return say('boardHeld', 'Braced. The hook skids off the ' + K.ARC_NAME[it.arc] + ' side');
    if (f.flags.dodgeOrder) { f.flags.dodgeOrder = false; return say('boardSnapped', 'We roll, and the hook goes by'); }
    if ((E.took || 0) >= grabOf(f).cut) return say('boardSnapped', 'That hit parts the line. The hook drifts off');
    if (E.slips) { E.slips = 0; return say('boardHeld', 'The clamp closes, and falls open again. We know that clamp'); }
    if (K.canLose(f.ship).indexOf(it.part) < 0) return say('boardHeld', 'The hook finds nothing worth having');
    if (E.bait) { E.bait = 0; say('boardSnapped', 'The line pulls tight on our ' + nm + ', and the casing we sold her goes off on her deck'); K.hurtFoe(f, 60); return K.settleFoe(f); }
    const b = grabOf(f).bite; if (b) { K.takeHit(f, b * f.dmgScale, true, it.arc, 'hook'); if (f.over) return; }   /* the hook does harm going in, though never the last of the hull */
    if (K.canLose(f.ship).indexOf(it.part) < 0) return say('boardHeld', 'The hook tears loose with nothing on it');   /* the blow may just have knocked out our other gun: never both */
    take(f, it.part);
  },
  /* she throws the last thing she took back at us. It hurts, and we get to keep it */
  qthrow(f, E, it) {
    const h = heldOf(f).find(x => x.slot === it.held);
    if (h) { E.held = E.held.filter(x => x !== h); unfield(f, h); K.special(f, 'charge', 'Here comes our ' + h.name); }
    K.enemyAttack(f, h ? 'thrown part' : 'swung hook', it.arc);
    if (h && !f.over && f.ship.offline[h.slot]) { K.restorePart(f, h.slot, 'hook'); K.special(f, 'relayFailed', 'It is stuck in our side, and it still works'); }
  },
  /* called by the core whenever she is hurt or a part of ours starts working again */
  qlet(f, E) {
    heldOf(f).slice().forEach(h => {
      if (heldOf(f).indexOf(h) < 0) return; h.left = Math.max(0, Math.ceil(h.need - (h.at - E.hull)));
      if (!f.ship.offline[h.slot]) letGo(f, h, 'We winch our ' + h.name + ' back across');
      else if (h.left <= 0 || E.hull <= 0 || E.shift) letGo(f, h, 'The line goes slack. Our ' + h.name + ' is ours again');
    });
  }
};
const intents = {
  qgrab: { name: 'Grapple', open: 1, heavy: 1, slow: 1, line: 'The hook goes for your {arc} side',
    can: f => (f.enemy.held || []).length < grabOf(f).max && K.canLose(f.ship).some(s => LEAVES.indexOf(s) < 0),
    make(f, o) {
      const G = grabOf(f); if (heldOf(f).length >= G.max) return K.makeIntent(f, 'qshot', 'lance');
      const L = K.canLose(f.ship).filter(s => LEAVES.indexOf(s) < 0), G1 = L.filter(K.isGun), sl = L.length ? (G1.length && K.rnd(f) < (G.gun || 0.35) ? K.pick(f, G1) : K.pick(f, L)) : null; if (!sl) return K.makeIntent(f, 'qshot', 'lance');
      o.arc = arcOf(f, o); o.part = sl; o.at = K.rangeIdx(f.range); const side = K.ARC_NAME[o.arc];
      o.tell = 'A hook is lined up on your ' + nameOf(f, sl) + ', ' + side + ' side. Brace ' + side + ', give the dodge order' + (o.at > 0 ? ', open the range' : '') + ', or do ' + G.cut + ' damage this turn to part the line.';
    } },
  /* her ordinary shot: with a gun of ours on the hook, it is our gun */
  qshot: { name: 'Strike', make(f, o) {
    const h = gunHeld(f); if (!h || !grabOf(f).field) return K.makeIntent(f, 'strike', 'lance');
    const q = K.makeIntent(f, 'qyours', 'stolen gun', o.arc), side = K.ARC_NAME[q.arc]; q.held = h.slot; q.tell = 'Your own ' + h.name + ' will fire at your ' + side + ' side. Brace ' + side + ', or do ' + h.left + ' hull damage this turn to get your gun back first.'; return q; } },
  qyours: { name: 'Your own gun', open: 1, heavy: 1, slow: 1, line: 'Your own gun fires at your {arc} side' },
  qbroad: { name: 'Broadside', make(f, o) { return f.enemy.bare ? K.makeIntent(f, 'strike', 'lance') : K.makeIntent(f, 'broadside', 'broadside'); } },
  qthrow: { name: 'Throw it back', open: 1, heavy: 1, slow: 1, line: 'It comes across at your {arc} side',
    make(f, o) { const L = heldOf(f), h = L[L.length - 1], side = K.ARC_NAME[o.arc = arcOf(f, o)]; o.held = h ? h.slot : null; o.atk = h ? 'thrown part' : 'swung hook';
      o.tell = h ? 'She is swinging your ' + h.name + ' round to throw it at your ' + side + ' side. Brace ' + side + '. You do get it back.' : 'Nothing left on the hook, so she is swinging the hook. Brace ' + side + '.'; } }
};
const enemies = {
  repo: { id: 'repo', name: 'Repo Skiff', faction: 'Wreckers', role: 'boarder', sectors: [1, 3], hull: 88, screenPips: 0, armourPips: 1, speed: 13, accuracy: 78, dodge: 12, weakSide: 'aft', grab: { need: 20, max: 1, cut: 35 }, about: 'Hooks one part off your ship and hangs on to it.', answer: 'Brace the side the hook is on, or hurt it and it lets go. Beat it and you get everything back.',
    attacks: [{ id: 'lance', dmg: 27, kind: 'energy', arcs: 'any' }], intents: [{ id: 'strike', w: 6, atk: 'lance' }, { id: 'close', w: 2 }], rhythm: { first: 1, every: 3, seq: ['qgrab'] }, parts: [{ id: 'belt', name: 'Armour belt' }, { id: 'engine', name: 'Engine core' }] },
  breaker: { id: 'breaker', name: 'Breaker Barge', faction: 'Wreckers', role: 'line', sectors: [2, 5], hull: 122, screenPips: 2, armourPips: 3, speed: 9, accuracy: 80, dodge: 0, weakSide: 'port', grab: { need: 30, max: 1, field: 1, cut: 40, bite: 16 }, about: 'Takes a part and puts it to work before your eyes.', answer: 'Brace against the hook. If it lands, 30 damage to the hull gets the part back.',
    attacks: [{ id: 'broadside', dmg: 44, kind: 'kinetic', arcs: 'side' }, { id: 'lance', dmg: 33, kind: 'energy', arcs: 'any' }, { id: 'stolen gun', dmg: 38, kind: 'energy', arcs: 'any' }], intents: [{ id: 'broadside', w: 3, atk: 'broadside' }, { id: 'qshot', w: 5, atk: 'lance' }, { id: 'hold', w: 1 }], rhythm: { first: 1, every: 3, seq: ['qgrab'] }, parts: [{ id: 'screen', name: 'Screen array' }, { id: 'belt', name: 'Armour belt' }, { id: 'engine', name: 'Engine core' }] },
  queen: { id: 'queen', name: 'Augusta Brack', faction: 'Wreckers', role: 'queen', sectors: [5, 5], hull: 275, screenPips: 3, armourPips: 2, speed: 10, accuracy: 85, dodge: 0, weakSide: 'port', about: 'She takes your ship apart and hits you with it.', answer: 'Brace the side her hook is on. If it lands, hurt her hull until she lets go.',
    attacks: [{ id: 'broadside', dmg: 48, kind: 'kinetic', arcs: 'side' }, { id: 'lance', dmg: 34, kind: 'energy', arcs: 'any' }, { id: 'stolen gun', dmg: 46, kind: 'energy', arcs: 'any' }, { id: 'thrown part', dmg: 62, kind: 'kinetic', arcs: 'any' }, { id: 'swung hook', dmg: 44, kind: 'kinetic', arcs: 'any' }], intents: [{ id: 'strike', w: 5, atk: 'lance' }, { id: 'hold', w: 1 }],
    phases: [
      { at: 1, name: 'Open for business', text: 'She hooks one part at a time and uses it against you. Brace the side she is after, or hurt her until she lets go.', screen: 3, armour: 2, speed: 10, dodge: 0, take: 1, grab: { need: 45, max: 1, field: 1, gun: 0.5, cut: 60, bite: 40 }, intents: [{ id: 'qshot', w: 6, atk: 'lance' }, { id: 'close', w: 1 }, { id: 'hold', w: 1 }], rhythm: { first: 1, every: 2, seq: ['qgrab'] } },
      { at: 0.66, name: 'Both hands full', text: 'She can hold two of your parts now, and the guns on her racks are out. Do not let her keep what she takes.', screen: 1, armour: 4, speed: 9, dodge: 0, take: 1, grab: { need: 40, max: 2, field: 1, cut: 60, bite: 40 }, intents: [{ id: 'qbroad', w: 4, atk: 'broadside' }, { id: 'qshot', w: 4, atk: 'lance' }], rhythm: { first: 1, every: 2, seq: ['qgrab'] } },
      { at: 0.33, name: 'Closing down sale', text: 'Everything must go. Whatever she takes, she throws straight back at you. Every hit on her lands harder.', screen: 0, armour: 1, speed: 12, dodge: 5, take: 1.25, grab: { need: 40, max: 1, field: 1, cut: 60, bite: 40 }, intents: [{ id: 'qshot', w: 5, atk: 'lance' }, { id: 'qbroad', w: 2, atk: 'broadside' }], rhythm: { first: 1, every: 3, seq: ['qgrab', 'qthrow'] } }],
    parts: [{ id: 'screen', name: 'Screen array' }, { id: 'belt', name: 'Armour belt' }, { id: 'engine', name: 'Engine core' }] }
};

/* ==================== WHAT SHE LEFT, AND WHO SHE LEFT IT WITH ==================== */
const events = [];
const C = (label, fx, out, bad) => Object.assign({ label, cost: {}, reward: {}, out }, fx || {}, bad ? { bad } : {});
const T = (part, v, name, text, choices) => events.push({ id: 'queen_t' + part + v, kind: 'kael', who: 'queen', part, name, sectors: [part, part], tone: 'mystery', text, choices });
const E = (kind, id, name, sectors, tone, text, choices, stages, more) => events.push(Object.assign({ id: 'queen_' + id, kind, name, sectors, tone, text, choices }, stages ? { stages } : {}, more || {}));

T(1, 'a', 'Paid in full', 'A Navy tug, taken apart so neatly that the screws are in jars. An invoice is taped to the wheel. "To removal of one drive, one screen array and a very bad smell from the galley. No charge for the smell. A. Brack." The crew went home in the boats, with sandwiches.', [
  C('Log it as she wrote it', { st: 'honest', key: 'fair', cost: { hours: 0.5 }, reward: { data: 15 } }, 'Every item on the invoice is really missing, down to the smell. {science} says it is the most accurate document we have been sent all year.'),
  C('Take the jars', { st: 'practical', key: 'take', reward: { salvage: 6 } }, 'Four hundred screws, sorted by thread. There is a slip at the bottom of the last jar. "I counted these. I expect you have too."')]);
T(1, 'b', 'The missing key', 'Our orders come with a picture of what she stole: a keystone, the fist of black glass that keeps a frontier gate lit. She has four of them. Four gates have gone dark since spring. At this buoy there is only the crate the first one travelled in, lined with somebody\'s good quilt.', [
  C('Send the quilt back to its owner', { st: 'kind', key: 'mend', cost: { hours: 0.5 }, reward: { xp: { medical: 5 } } }, 'There is a laundry mark in the corner, and the laundry remembers it. The owner writes to say that she lent it. She would like it known that nobody made her.'),
  C('Measure the hole the keystone left', { st: 'practical', key: 'fair', reward: { data: 8 } }, 'The keystone sat in it off centre, on its good side. It was cracked before she touched it. {engineering} finds that the Hall was told so, twice.')]);
T(2, 'a', 'Grade three', 'A Concord assessor\'s office, shut for years, with one desk still dusted. The nameplate says A. BRACK, ASSESSOR, GRADE THREE. For eleven years she was the one who went round the frontier and wrote down what was too old to be worth mending.', [
  C('Read her reports', { st: 'honest', key: 'fair', cost: { hours: 0.5 }, reward: { data: 16 } }, 'They are short and exact and get angrier every year. The last one is about an air plant. It says "Worth mending", underlined, and somebody has stamped it NO.'),
  C('Borrow her good spanner', { st: 'practical', key: 'take', reward: { xp: { engineering: 5 } } }, 'It fits everything. Scratched on the handle is PROPERTY OF THE HALL, and then a line through that, and then PROPERTY OF ME.')]);
T(2, 'b', 'Her first prize', 'An old air plant stands on a rock by itself with lamps round it like a statue. The plaque reads "WRITTEN OFF BY THE CONCORD. Stolen by me the same evening. It took a week to mend and ran for six years. A. B." It has stopped since. The filters want changing.', [
  C('Change the filters', { st: 'kind', key: 'mend', cost: { salvage: 3 }, reward: { xp: { engineering: 7 } } }, 'It coughs, and then it hums. There is nobody here to breathe it. An hour later one line comes in on the open band. "Was that you? That was nice."'),
  C('Take the lamps', { st: 'practical', key: 'take', reward: { lumite: 3 } }, 'Good lamps, with cells in them. The plaque is harder to read in the dark, which {security} says is rather the idea.')]);
T(3, 'a', 'Insufficient traffic', 'A tin box in the fog with nineteen letters in it. Every year a town called Tuppence asked the Hall for a gate of its own. Every year the Hall said "Insufficient traffic". The first refusal has a neat signature at the bottom. A. Brack, for the Assessor General.', [
  C('Put them back in order', { st: 'honest', key: 'fair', cost: { hours: 0.5 }, reward: { gate: 1, data: 8 } }, 'Nineteen years, eleven thousand people, two words. On the back of the first one she has done the sum again, in pencil. It comes out differently. She has initialled it.'),
  C('Send the Hall a copy', { st: 'bold', key: 'mend', cost: { data: 6 }, reward: { xp: { operations: 7 } } }, 'You add a covering note, and then take the adjectives out of it. {operations} sends it to nine desks at once, so that each one knows about the others.')]);
T(3, 'b', 'Family meeting', 'We have her on a stray channel, talking to her family about us. "You may take the paint. You may take the doors. Nobody touches the sickbay, because we are not animals, and nobody eats on their bridge. Dorrie, I am looking at you." Somebody else says sorry, Auntie.', [
  C('Listen to the rest', { st: 'practical', key: 'fair', cost: { hours: 0.5 }, reward: { threat: -9 } }, 'There is a rota. We now know which of them has the early shift, and that he has never once been on time for it. We go through while he is still in bed.'),
  C('Say good evening to them all', { st: 'bold', key: 'take', cost: { threat: 3 }, reward: { data: 17 } }, 'A terrible silence, and then thirty people blaming each other. She lets it run for a bit. "Good evening, Captain," she says. "You have a very noisy pump. I look forward to it."')]);
T(4, 'a', 'Gate, out of order', 'The first dark gate. The socket at its heart is empty, and she has swept it. She has left lamps on the approach, and a notice. "GATE CLOSED. If you are stuck, honk, and somebody will tow you round. It takes nine days. I know. A. Brack."', [
  C('Take the next tow yourself', { st: 'kind', key: 'mend', cost: { hours: 1 }, reward: { salvage: 7, xp: { operations: 4 } } }, 'An ore boat, two days into the queue. Her tug captain, who is about nineteen, is pathetically grateful for the afternoon off. The ore boat pays in ore.'),
  C('Read the queue log', { st: 'honest', key: 'fair', cost: { hours: 0.5 }, reward: { data: 18 } }, 'Two hundred and six ships in seven months. She has put down every one, and what they carried, and how late it was. Next to a cargo of medicine it says "Too late" and nothing else.')]);
T(4, 'b', 'The fifth one', 'Now we know why the Hall is in a hurry. It takes five cracked keystones to light one new gate. She has four. The fifth is in the last gate on the Sill road, and past it there are sixty thousand people and one hospital. Her note is on the turret. "I have done the sum. I don\'t like it either."', [
  C('Do the sum with her', { st: 'honest', key: 'fair', cost: { hours: 0.5 }, reward: { xp: { science: 7 } } }, 'Eleven thousand people with a gate for the first time, against sixty thousand without one. {science} tries it four ways. In one of them the Hall just sends five new keystones.'),
  C('Ask the Hall for a spare', { st: 'bold', key: 'mend', cost: { data: 8 }, reward: { gate: 1, threat: -5 } }, 'The Hall has thirty in a cupboard. The Hall cannot say who has the key to the cupboard. You read the reply out on the open band, slowly, in case anyone was listening.')]);
T(5, 'a', 'A gate made of gates', 'It is on the long scope at last: a ring of welded scrap over a small brown world, with four lights in it and one gap. Nothing in it matches. It is the ugliest gate anybody ever built, and {engineering} has been looking at it for ten minutes and has not found anything wrong.', [
  C('Tell her that it would work', { st: 'honest', key: 'fair', cost: { threat: 3 }, reward: { data: 18 } }, 'A long pause. "I know it would work," says Augusta Brack. And then, in quite another voice, "You\'re the first engineer from the Hall who has ever looked."'),
  C('Mark where it would break', { st: 'practical', key: 'take', reward: { xp: { security: 6 } } }, '{security} finds the place in a minute, puts a cross on the chart and folds it away. It is a perfectly good cross. Nobody asks to see it again.')]);
T(5, 'b', 'Terms', 'A buoy with a tablecloth on it. There is a bottle, two glasses and a card. "I\'ll have your lance, your plating and that lovely reactor. You may have the next hour to think of something better. Nobody has yet. The glass on the left is chipped, so that one is mine."', [
  C('Drink, and leave an offer', { st: 'kind', key: 'mend', cost: { hours: 0.5 }, reward: { xp: { medical: 7 } } }, 'You write: "One new keystone. I shall have to shout at some people." When we look back the card has gone. So has the bottle.'),
  C('Take the bottle and go', { st: 'bold', key: 'take', reward: { lumite: 2, salvage: 3 } }, 'It turns out to be coolant. The label on the back says "Honestly, Captain." The cork is worth something.')]);

/* ---- twelve places she has been ---- */
E('colony', 'fence', 'Both sides of the fence', [1, 2], 'humor',
  'Two farms, one fence. Augusta Brack robbed the left one in March. In April the right one got a water pump for nothing. It is the same pump. Both families are at the fence, both of them have hold of our boarding officer, and lunch is going cold on both sides.', [
  C('Move the fence round the pump', { st: 'practical', cost: { hours: 0.5 }, reward: { salvage: 7 } }, '{engineering} puts the pump in the middle, with a tap on each side. Both families are appalled. They begin at once to complain about the Navy, together, and there is lunch.'),
  C('Give the left farm our spare', { st: 'kind', cost: { salvage: 4 }, reward: { gate: 1, xp: { engineering: 3 } } }, 'Two pumps, two farms. The old man on the left walks us back to the ship. He watched her people leave in March, he says, and he can show us on the chart which way.'),
  C('Ask what she took in exchange', { st: 'honest', reward: { data: 8 } }, 'From the right, nothing. From the left, the pump and an apology. "She stood there with her hat off," says the old man. "I\'d have hit her if she\'d been rude."')]);
E('distress', 'chairs', 'Everything but the kettle', [1, 3], 'humor',
  'A family of five in folding chairs, on the bridge of a ship with no engine, no guns and no doors. The Court left them air, heat, a kettle and a ticket. "Number sixty-one," says the father. "They come back and tow you. It is really quite well run." It has been three days. The numbers are at fifty-four.', [
  C('Tow them home ourselves', { st: 'kind', cost: { hours: 1 }, reward: { salvage: 5, xp: { operations: 5 } } }, 'They bring the chairs. At the dock the youngest gives you ticket sixty-one, for next time. You are fairly sure that it was meant kindly.'),
  C('Leave them food and go', { st: 'practical', cost: { salvage: 2 }, reward: { threat: -8 } }, 'We are hardly out of sight when the tow does arrive. It has to stop and load five people and their chairs, and it is the only ship that was following us.'),
  C('Wait for the tow, lights off', { st: 'bold', reward: { salvage: 12 }, risk: { chance: 45, penalty: {}, fight: 'repo' } }, 'One tug and one astonished young man. He gives up his toolbox without being asked, and then still tows the family home, because he has their number.', 'It is a tow, and it is also a Repo Skiff, and the crew of it can see a cruiser with its lights off as well as anybody can.')]);
E('signal', 'trader', 'One careful owner', [1, 3], 'humor',
  'A trader\'s advert, all lights and trumpets. PARTS! NEARLY NEW! In the window there is a casing that {engineering} would know anywhere, because {engineering} dropped it. It went missing from our own dock last winter. Our number is still on it, under paint that has not dried.', [
  C('Buy it back', { st: 'practical', cost: { salvage: 8 }, reward: { part: 1 } }, 'You pay for something that you own. The trader wraps it beautifully. "One careful owner," he says, and {engineering} makes a small sound.'),
  C('Lean on the wet paint', { st: 'bold', next: 'paint' }, ''),
  C('Ask who sold it to him', { st: 'honest', reward: { data: 9 } }, '"A lady," he says. "She said that it was a present from the Navy, and that the Navy hadn\'t noticed yet." He has a delivery note. It has her next two stops on it.')], {
  paint: { text: 'Your glove comes away blue, and there is the number. The trader looks at it. He looks at you. "That," he says, "is a very common number." Behind him, one by one, his other customers are leaning on things.', choices: [
    C('Take what is ours and go', { st: 'bold', reward: { part: 1 }, risk: { chance: 30, penalty: { threat: 12 } } }, 'Nobody stops us. On the way out we pass a baker who has found his own oven, and a woman with a whole wing.', 'We get as far as the door before he sets off every alarm he has stolen, which is eleven of them. We leave without it, and {hunter} has heard the noise.'),
    C('Make him open the back room', { st: 'honest', cost: { hours: 0.5 }, reward: { salvage: 10 } }, 'It takes the whole street to carry it all out. By evening everything has gone home, and what nobody claims is ours. He asks if he can keep the trumpets.')] } });
E('colony', 'wedding', 'Gifts from the groom\'s side', [1, 2], 'humor',
  'A wedding, and we have been waved down to it. The bride\'s people are farmers. The groom\'s people are in salvage. The table of presents holds a ship\'s bell, a ship\'s wheel and a door marked CNS. An aunt sees you reading the door. "It was open," she says.', [
  C('Dance', { st: 'kind', cost: { hours: 1 }, reward: { lumite: 3, xp: { medical: 4 } } }, '{medical} dances with everybody, and hears about most of their knees. We leave with cake and a full tank. The groom\'s cousin filled it. We decide not to ask from what.'),
  C('Ask for the door back', { st: 'honest', reward: { hull: 40 } }, 'There is some muttering, and then four uncles not only bring the door but hang it. They do two other jobs while they are there. They are extremely good at this.'),
  C('Check the other presents', { st: 'practical', reward: { salvage: 9 }, risk: { chance: 35, penalty: { hull: 16 } } }, 'Two of the presents are ours, one is the harbourmaster\'s and one is alive. The bride says to take ours, and also, if we would, the live one.', 'The big one with the ribbon is a mooring winch, and it is still under tension. It leaves through the side of the tent and then the side of our launch. The bride keeps the ribbon.')]);
E('signal', 'auction', 'Lot forty', [2, 4], 'tension',
  'A hollow moon full of raised paddles. The Court holds its auction here on the first of the month, and anyone may bid who can behave. Lot forty is a sealed crate off a Cordon cruiser. Its seller has marked it "Heavy. Possibly good." The auctioneer has seen you scratch your ear, and has taken it as a bid.', [
  C('Bid properly', { st: 'practical', cost: { salvage: 9 }, reward: { part: 1, xp: { operations: 3 } } }, 'It goes to you, after a fierce contest with a man who turns out to have been waving to his wife. It is heavy. It is, in fact, good.'),
  C('Enter a lot of our own', { st: 'bold', next: 'lot' }, ''),
  C('Watch who buys what', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 17 } }, 'Nearly every pump and filter goes to the same empty chair at the front, and nobody bids against it. "That\'s Tuppence," somebody whispers. "You don\'t bid against Tuppence."')], {
  lot: { text: 'Lot forty-one: "Reactor casing, Navy, one owner, slightly scorched." {engineering} is holding it as if it might wake up. There is room inside it for a mooring charge. In the front row, somebody has just put down a paddle marked A.B. and picked it up again.', choices: [
    C('Pack the charge and sell it', { st: 'bold', key: 'bait', reward: { salvage: 2, xp: { security: 4 } } }, 'She pays without haggling and has it carried straight to her hook deck. {engineering} has set it to go off the first time a line pulls tight beside it, and is now unable to eat lunch.'),
    C('Sell it honestly', { st: 'honest', key: 'fair', reward: { salvage: 7 } }, 'She turns it over and finds the scorch. She finds the second scorch, which we had not mentioned because we had not found it. She pays the full price. "Keep the change, Navy. Buy a mirror."')] } });
E('distress', 'wick', 'The man in lot nine', [2, 3], 'tension',
  'A shipping crate is calling for help, in a whisper. Inside it is Pardoe Wick, who has laid the broadside guns on the Finders Keepers for sixteen years. He would like to stop. "She\'d let me go if I asked," he says. "She\'d be so nice about it. I can\'t face it." There is a tug coming back for the crate.', [
  C('Take him aboard', { st: 'kind', next: 'aboard' }, ''),
  C('Tell him to go and ask her', { st: 'honest', key: 'fair', reward: { data: 9 } }, 'He goes a dreadful colour, and he goes. That evening there is a line on the open band. "I hear you sent my gunner back to give notice like a gentleman. He starts his pension when I have found another. I haven\'t."'),
  C('Buy the crate, as marked', { st: 'practical', cost: { salvage: 4 }, reward: { lumite: 3, threat: -6 } }, 'You sign for one crate of "assorted". The tug crew help us load it. We let him out at the next lane station and he gives us his emergency lumite and a hug.')], {
  aboard: { text: 'He has brought a toothbrush, and a canvas roll that clanks. "Firing pins," says Wick. "Off the port battery. I took them out to clean, and then I thought, well." He holds the roll as if it were asleep. "She won\'t find out until she wants them."', choices: [
    C('Keep the pins, see him home', { st: 'bold', key: 'wick', cost: { hours: 0.5 }, reward: { xp: { security: 5 } } }, 'He has a sister on a lane station, with a spare room. The pins go into your desk drawer. {security} opens it every so often to look at them.'),
    C('Send her the pins, keep him', { st: 'honest', key: 'mend', reward: { salvage: 5, threat: -7 } }, 'You post them with a note saying who has him and that he is well. A box comes back by return: his winter coat, his wages, and something towards our trouble. For a day or so {hunter} is oddly slow.')] } });
E('anomaly', 'field', 'A place for everything', [2, 4], 'wonder',
  'Nine thousand ship\'s parts are circling a dead moon in perfect rows. Drives with drives. Pumps by size. Every one has a paper label on a string, and all the strings are pointing the same way. {engineering} has taken off a hat that nobody knew {engineering} was wearing.', [
  C('Take one, and leave a note', { st: 'honest', key: 'fair', cost: { salvage: 5 }, reward: { part: 1 } }, 'You leave the money where the part was, tied to the string. The whole row drifts along by one to close the gap. Somebody has thought about this a great deal.'),
  C('Fill the hold', { st: 'bold', key: 'sold', cost: { threat: 8 }, reward: { salvage: 9 } }, 'It takes ten minutes to spoil twenty years\' work. Behind us the rows are bumping into each other. On the open band somebody says, very quietly, "Right," and starts buying armour plate.'),
  C('Read the labels', { st: 'kind', cost: { hours: 1 }, reward: { data: 18, xp: { engineering: 4 } } }, 'Each one has the name of the ship it came off, the date, and who was aboard. On most of them there is a second line in another ink. "Seen since. Doing well."')]);
E('colony', 'town', 'Tuppence', [3, 4], 'wonder',
  'Tuppence: eleven thousand people under a patched dome, with a pump from one ship and streetlights from another. The Hall took it off the chart years ago. Nobody has raided it since she put her flag up. The mayor has a chain of office made of hose clips. "You\'ll be here to arrest our Augusta," he says.', [
  C('Look round first', { st: 'honest', next: 'round' }, ''),
  C('Say yes, and pay for dinner', { st: 'practical', cost: { salvage: 3 }, reward: { data: 18 } }, 'Nobody is rude about it. They have been expecting somebody for nineteen years, and had thought that it might be about the gate. Dinner is very good, and it is eaten mostly in silence.')], {
  round: { text: 'There is a school with ship\'s portholes for windows, and a clinic with one bed and no screen on its reactor. The array went to her ship last winter. "She offered to leave it," says the doctor. "We made her take it. We said, you\'re the one who gets shot at." She looks at the bare reactor for a moment.', choices: [
    C('Fit the clinic with one of ours', { st: 'kind', key: 'town', cost: { salvage: 7 }, reward: { gate: 1, xp: { medical: 6 } } }, '{engineering} has it humming by dark. The doctor says that she will write to Augusta, and tell her that the town has its own now, and she can stop wearing two.'),
    C('Put the town back on the chart', { st: 'honest', key: 'fair', cost: { hours: 0.5 }, reward: { data: 20 } }, '{science} draws it in by hand and signs it. The mayor asks how big the dot is. You show him. He goes and fetches his wife to look at it.')] } });
E('signal', 'school', 'Hook practice', [3, 5], 'humor',
  'We pick up a repeating signal: clang, groan, "Again, dear." An old woman in a deck chair is teaching nine young Wreckers to throw a grapple at a dead hulk. They are dreadful. One of them has hooked the deck chair. She has seen us, and she waves. She thinks we are the new class.', [
  C('Join the back row', { st: 'bold', key: 'latch', cost: { hours: 1 }, reward: { xp: { engineering: 4 } } }, 'You learn to throw it. {engineering} learns the other thing, which is that every clamp in the family has the same release, and it is on the left. "So they can\'t hurt themselves, dear," says the old woman.'),
  C('Hook the hulk for them', { st: 'kind', reward: { salvage: 6 } }, 'One clean throw from the tractor crew, first time. Applause. The old woman gives us a prize. It is a very small cup, and inside it, folded up, is a generous amount of money.'),
  C('Send them home', { st: 'practical', cost: { threat: 3 }, reward: { lumite: 4 } }, 'You use the voice. Nine young Wreckers pack up at once and say sorry, and leave all the fuel behind. The old woman looks at you as though you had cancelled a birthday.')]);
E('distress', 'queue', 'Forty beds', [4, 5], 'tension',
  'The hospital ship Good Morning has been sitting in front of a dark gate for six days. She has forty patients. The way round takes nine. Tied up beside her is one of the Court\'s tugs, whose captain has not slept either. "Auntie said to get them round first," he says. "I\'ve only got the one engine."', [
  C('Give them our lumite', { st: 'kind', cost: { lumite: 3 }, reward: { xp: { medical: 8 }, data: 8 } }, 'With two tanks the tug can do it in four. {medical} goes across to help settle the worst of them, and comes back without a coat, and will not say who has it.'),
  C('Add our engines to his', { st: 'bold', cost: { hours: 1.5 }, reward: { gate: 1, salvage: 6 } }, 'A warship and a pirate, pushing the same way. We take them past the worst of it. He says that he will probably be shooting at us on Thursday, and he hopes that we will both miss.'),
  C('Move six of them to our sickbay', { st: 'practical', cost: { salvage: 3 }, reward: { xp: { medical: 6 }, lumite: 2 } }, 'The six who cannot wait. {medical} has them stable by the end of the watch, and hands them over at the next lane station with a page of notes for each one.')]);
E('anomaly', 'halfgate', 'The gate that was nearly on', [4, 5], 'mystery',
  'A gate with no keystone ought to be dark. This one is flickering. Something the size of a fist hangs in the empty socket, and {science} says it is only the shape of the keystone, left in the light, like a warm patch on a chair. For as long as it lasts the gate half works.', [
  C('Go through the half', { st: 'bold', reward: { threat: -16 }, risk: { chance: 40, penalty: { hull: 22 } } }, 'We come out a day further on, all together, and only slightly out of order. {hunter} will not be trying that. Several people\'s tea has gone cold and one person\'s has gone hot.', 'It works for the front of the ship. The back arrives a second later, and has to be fitted on again. Everybody aboard now has an opinion about it.'),
  C('Record the shape', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 19 } }, 'It lasts eleven minutes more. {science} gets every facet. With this, and a decent glassworks, someone could make another. It goes to the Hall marked URGENT, and to Tuppence marked FYI.'),
  C('Drain it before it blows', { st: 'practical', cost: { hull: 8 }, reward: { lumite: 4 } }, 'It gives up what it has with a sort of sigh. The gate goes properly dark, and the tanks go up. It was the sensible thing to do, and nobody enjoys it.')]);
E('signal', 'solicitor', 'Without prejudice', [4, 5], 'humor',
  '"Am I addressing the vessel Pathfinder? Splendid. I act for Mrs. Brack." He has a small voice and a large file. Under the Salvage Act a ship that is about to be a wreck may be claimed in advance. She has claimed us. He would be grateful if somebody would sign to say that we have been told.', [
  C('Sign', { st: 'honest', key: 'fair', reward: { lumite: 3 } }, 'You sign. He is so surprised that he sends over a courtesy basket. It is meant for clients. There are cells of lumite in it, under the pears.'),
  C('Contest the claim', { st: 'bold', next: 'court' }, ''),
  C('Claim his ship first', { st: 'practical', need: { dept: 'operations', level: 1 }, reward: { salvage: 5 } }, '{operations} has the form filled in before he has finished the sentence. There is a long rustling of paper. "Oh, that is good," he says faintly, and asks what we would take to withdraw it.')], {
  court: { text: 'He is delighted. Nobody contests. A hearing is held there and then, with the solicitor as both sides and a retired judge joining us from her bath. The question is whether the Pathfinder is "a wreck, or likely to become one". The judge would like to hear from someone who has seen the engine room.', choices: [
    C('Call {engineering}', { st: 'honest', cost: { hours: 0.5 }, reward: { hull: 45 } }, '{engineering} speaks for forty minutes. At the end the judge finds for the ship, and also orders that the port coolant line be seen to by a professional. The solicitor sends one. He pays for it himself.'),
    C('Argue it yourself', { st: 'bold', reward: { data: 22 }, risk: { chance: 40, penalty: { salvage: 6 } } }, '"Not a wreck," says the judge, "though I do see what she means." We are awarded costs, in the form of a copy of the file. The file has everything that Mrs. Brack knows about us in it. It is a lot.', 'You are doing well until the lights on the bridge go out, all by themselves. The judge finds against us for a small sum. We may pay it by post.')] } });

/* ---- people who remember what we did ---- */
E('signal', 'wick2', 'A card from the spare room', [4, 5], 'wonder',
  'A picture postcard of a lane station, forwarded four times. "Dear Captain, my sister says I am to stop apologising. I sleep right through now. I thought you should know that the starboard battery is only held on with my patience, and I have brought that with me. Yours, P. Wick."', [
  C('Write back', { st: 'kind', cost: { hours: 0.5 }, reward: { xp: { security: 8 } } }, 'You tell him to stop apologising. {security} adds two technical questions, and has a reply within the hour, with diagrams. He has drawn a small sun in the corner.'),
  C('Pin it up on the bridge', { st: 'honest', reward: { data: 10 } }, 'It goes above the chart table, picture side out. In the wrong light you can see the pencil marks where he has drawn the Finders Keepers from memory, with her soft spots shaded in.')], null, { ifKey: 'wick' });
E('distress', 'town2', 'The Tuppence ferry', [5, 5], 'tension',
  'A ferry comes up on us with every light on, breaking eleven regulations. It is the mayor of Tuppence, in his hose clips. He has been told that there is going to be a fight. The clinic\'s screen has been running for days without a fault. "We\'d rather like you both to live," he says. "We had a vote."', [
  C('Promise to try', { st: 'kind', reward: { hull: 45 } }, 'He nods for a while. Then he opens the ferry\'s hold, and it is full of people with welding masks. "In that case," says the mayor, "we may as well see to that plating."'),
  C('Ask him to talk to her', { st: 'honest', cost: { hours: 0.5 }, reward: { gate: 1, data: 14 } }, 'He has tried. She told him to mind his own dome. But she did ask him what we were like, he says, and she did not interrupt. He shows us where she is waiting.')], null, { ifKey: 'town' });

const has = (R, k) => (R.keys || R.kael || []).indexOf(k) >= 0;
return B.add({
  id: 'queen', foe: 'queen', name: 'Augusta Brack', short: 'Brack', title: 'THE WRECKER QUEEN', he: 'she', him: 'her', his: 'her',
  mine: /Brack|Augusta|Finders Keepers|Tuppence|\bWick\b/,
  about: 'She runs the biggest family of Wreckers on the frontier, and she has never thrown anything away. Four gates have gone dark so that she can build one.',
  hunter: 'the Court', hunterTag: 'THE COURT', hunterKind: 'wrecker', traceName: 'BRACK TRACE', traceLook: 'SEE WHAT SHE LEFT', traceMore: 'SEE WHAT ELSE SHE LEFT', traceWait: 'SHE LEFT THIS WHERE WE WOULD FIND IT.',
  face: { kind: 'wrecker', species: 'human', seed: 41, who: 'AUGUSTA BRACK, FINDERS KEEPERS', boss: 1 },
  brief: ['Augusta Brack is the Wrecker queen. She has cut the keystones out of four frontier gates, and all four have gone dark. She needs five. When she takes the last one, sixty thousand people on the Sill road lose their only way to a hospital.', 'She used to work for the Hall. Her hunters are her family, and they call themselves the Court. They will try to take your ship home with them in pieces.'],
  entrance: 'She will hook a part off your ship and use it on you. Brace the side she is after, or hurt her until she lets go.',
  won: 'BRACK IS BEATEN. THE GATES CAN BE LIT AGAIN.',
  hunters: { 1: ['repo', 'repo', 'raider'], 2: ['repo', 'hook', 'breaker'], 3: ['hook', 'breaker', 'breaker'], 4: ['breaker', 'breaker', 'corsair'], 5: ['breaker', 'corsair', 'breaker'] },
  guardians: { 1: 'raider', 2: 'breaker', 3: 'breaker', 4: 'screenship' },
  contacts: { 1: ['cutter', 'repo', 'raider', 'picket'], 2: ['raider', 'hook', 'repo', 'corsair'], 3: ['breaker', 'hook', 'veil', 'corsair'], 4: ['breaker', 'ironclad', 'snare', 'corsair'], 5: ['breaker', 'swarm', 'snare', 'ironclad'] },
  enemies, intents, specials, events,
  tells: { qgrab: { k: 'grapple', t: 'AFTER ONE OF YOUR PARTS', s: 'HOOK' }, qyours: { k: 'lance', t: 'AIMING YOUR OWN GUN', s: 'YOUR GUN', big: 1 }, qthrow: { k: 'guns', t: 'WINDING UP A THROW', s: 'THROW' } },
  art: {
    repo: { kit: 'hull', params: { arch: 'dart' }, skin: 'rust', size: .84, ship: { nose: [2.15, 0, 0], eng: [[-1.75, 0, 0]], mv: 'swing', lunge: 12 } },
    breaker: { kit: 'hull', params: { arch: 'slab' }, skin: 'rust', size: 1.08, ship: { nose: [2.3, .1, 0], eng: [[-2.3, 0, -.3], [-2.3, 0, .3]], guns: [-1.5, 1.5, 0, -.68, 5], mv: 'heavy', lunge: 5 } },
    queen: { kit: 'hull', params: { arch: 'magpie' }, skin: 'magpie', size: 1.28, ship: { nose: [2.1, 0, 0], eng: [[-2.25, 0, -.36], [-2.25, 0, .38]], guns: [-1.2, 1.3, .1, -.7, 5], mv: 'swing', lunge: 7, fires: [[1.1, .3, -.6], [-.6, .4, .6], [-1.8, .25, -.3], [.3, .5, .1]] } }
  },
  tx: {
    2: [['Pathfinder! Augusta Brack. I\'ve just had your engine noise described to me by three separate nephews.', 'You want to get that looked at. Or I could take it off your hands.'],
      ['Captain. Through one gate already. I do like a ship that looks after itself.', 'It saves me so much work at the other end.']],
    3: [['The Hall will have told you that I\'m a thief. I\'m a second opinion.', 'They said that those things were worth nothing. I disagreed with a crowbar.'],
      ['Mind the fog, Captain. I have four ships lost in there and I know where all of them are.', 'I leave them. They keep the prices up.']],
    4: [['You\'ll have seen the dark gates by now. I shan\'t tell you that they\'re pretty.', 'I counted who it would hurt. I\'d like you to know I counted. Then I did it.'],
      ['Eleven years I wrote "not worth mending" for the Hall, Captain. On towns.', 'I gave it up. I\'ve been mending ever since. I do have to get the bits from somewhere.']],
    5: [['There you are. I can see you from here. Oh, she is lovely. Who did your welding?', 'Don\'t tell me. I\'ll look at it myself when it\'s on the bench.'],
      ['Last chance to go home with all your doors on.', 'No? No. I\'d have been quite disappointed.']]
  },
  phaseLines: {
    2: ['Well, that was my good side. Boys, use both hooks. We\'re not leaving anything on the shelf.', 'You hit like somebody who has paid for things. Racks out, please.', 'I felt that one in the piano. Yes, I have a piano. It was somebody else\'s.'],
    3: ['Right! Closing down sale! Everything must go, and most of it is going at YOU.', 'Get the little ones into the boats. No, leave me the big hook. I\'m fond of the big hook.', 'Thirty years I\'ve been picking things up, Captain. Let me show you how I put them down.']
  },
  hail: {
    open: {
      fair: ['You\'ve been very straight with me the whole way here. It\'s extremely annoying.', 'I hear that you read my letters. All nineteen? Then you know what I\'m going to say.', 'You could have cheated me and you never did. I\'ve told the family to use the good hooks.'],
      mend: ['You keep putting things back, Captain. I go round after you to see. It\'s like having a very polite ghost.', 'You mended what I broke. Nobody does that. I\'ve half a mind to offer you a job.', 'You left things better than you found them. I used to put that on my forms.'],
      take: ['You\'ve got sticky fingers for a Navy captain. I noticed. I notice everything that\'s mine.', 'I keep going back for things and finding you\'ve had them. I\'d adopt you if you weren\'t so well armed.', 'You help yourself, don\'t you? Good. So do I. Let\'s see who does it better.'],
      wick: ['How is Pardoe? Is he eating? You might have told me. I\'d have packed him a bag.', 'I went to my port battery this morning and there wasn\'t a pin in it. Give him my love. I\'m livid.'],
      latch: ['My aunt says that you came to her class. She says you were the only one who wrote anything down.', 'You\'ve been on my own course, Captain. I ought to charge you for it.'],
      bait: ['I bought a casing at the sale last week. I haven\'t opened it. It ticks. We\'ll talk about that afterwards.', 'I bought a casing off a Navy ship at the sale. Lovely thing. The dog won\'t go near it.'],
      town: ['The doctor wrote to me. You gave them a screen. So now I have to fight you, and I shall feel awful the entire time.', 'You\'ve been to Tuppence. You fixed the clinic. I wish you hadn\'t. It was so much simpler on Tuesday.'],
      sold: ['Nine thousand parts, Captain. I had them all facing the same way.', 'You\'ve been in my field. You didn\'t even look at the labels. I bought some extra plate, thinking about it.'],
      none: ['Captain! At last. You came straight here. I\'d have shown you round.', 'So you\'re the Pathfinder. I had pictured more chimneys.', 'We\'ve not talked much, you and I. I\'ve been busy. I\'ve been measuring you.'] },
    cas: ['Eleven thousand people asked nicely for nineteen years. I got tired of nicely.', 'There are thirty keystones in a cupboard at the Hall. I asked for one. They sent you.', 'I know what the last gate costs. Sixty thousand people. I\'ve met some of them. I just can\'t find anyone else who\'ll even do the sum.', 'I wrote the first letter that turned them down. Me. I\'ve a very good memory for my own handwriting.'],
    close: ['Now, hold still. This goes so much better if you hold still.', 'I\'ll leave your sickbay on. I always do. As for the rest of it, hooks away!', 'Nothing personal, Captain. It\'s your reactor I\'m after.', 'You shoot, I\'ll shop. Shall we?']
  },
  epilogue: {
    win: [
      'She comes aboard with her hat on and a list. It is an inventory of the Finders Keepers, forty pages, with everybody\'s name against what was theirs. "You\'ll want to give it back," she says. "I always meant to get round to it." Then she asks who did our welding.',
      'Four keystones go home in four quilts. The gates come on one after another, down the length of the road, and at the last of them a hospital ship called the Good Morning goes through without having to slow down.',
      'The Hall sends an admiral to take charge of the prisoner. By the time he arrives she has mended his shuttle. He did not know that anything was wrong with it. He sits down with her file, and nineteen letters, and does not come out until supper.',
      'There were thirty keystones in the cupboard. There are twenty-nine. You signed for it yourself, in full, and the clerk said that he hoped you knew what you were doing. Over a small brown world the ugliest gate ever built comes on, first time.',
      '"What will you do with her?" says Brack, looking back at her ship. Tow her in, you say, and strip her. She thinks about it. "Do the drives first," she says. "And label everything." She holds your sleeve all the way down the ramp.',
      'Her family are waiting on the dock, all of them, in their good coats. Nobody has run. An old lady in a deck chair asks whether there will be visiting hours. You say yes. It is not strictly in your power, and you write it down so that it will be.'],
    byStance: {
      kind: 'At Tuppence they name a street after the ship. It is a short street, with a pump at each end.',
      honest: 'Your report has her sums in it, and yours beside them. The Hall asks for a version without the sums. You send them the same one again.',
      practical: '{engineering} goes over the ship with a checklist and finds that we have come home with two more doors than we left with.',
      bold: 'In the salvage yards they tell it that you threw her own hook back at her. You have never said so. You have never quite said that you didn\'t.' },
    loss: [
      'She does it properly. The boats go first, with blankets and sandwiches. Then she walks through the Pathfinder on her own with a pot of labels. On the bridge she stops. She writes "One careful owner", and she sits down for a while.',
      'We go home by tug, holding ticket number eighty. It takes nine days, by way of a gate with nothing in it. Somewhere behind us the fifth light comes on over Tuppence, and all along the Sill road the lamps go out.',
      'The Hall gets an invoice. One cruiser, in parts. Labour, no charge. At the foot of it there is a line in ink. "They were very good. Send something to their mothers. I have."',
      'Somewhere in a field of nine thousand parts there is now a row of ours, all facing the same way. Every label has a name on it. She comes by in the spring and adds the second line. "Seen since. Doing well."']
  },
  /* the last fight, changed by what we did on the way */
  prep(f, R) {
    const E = f.enemy, out = [], say = t => out.push({ t });
    if (has(R, 'wick')) { E.bare = 1; say('Wick has her firing pins, so she has no broadside.'); }
    if (has(R, 'latch')) { E.slips = 1; say('The clamp on her first hook will not hold.'); }
    if (has(R, 'bait')) { E.bait = 1; say('The first hook that lands will set off the casing we sold her.'); }
    if (has(R, 'town')) { E.screenMax = Math.max(0, E.screenMax - K.PIP); E.screen = Math.min(E.screen, E.screenMax); say('Tuppence has its own screen now, and she has one less.'); }
    if (has(R, 'sold')) { E.armour += 1; E.armourMax = Math.max(E.armourMax || 0, E.armour); say('She has bought extra plate since you emptied her field.'); }
    return out;
  },
  before(R) {
    if (!has(R, 'town') && !has(R, 'mend')) return null;
    return { name: 'Tea first', text: 'She comes over alone in a rowing boat of a tender, with a flask. "I don\'t usually," says Augusta Brack. "But you\'ve been decent, and I like to see a thing before I take it apart." She walks round the bridge. She does not touch anything. It is plainly costing her a great deal.', choices: [
      C('Offer her a keystone', { st: 'kind', reward: { hull: 40 } }, '"From the cupboard," she says. "And they\'d let you?" You tell her the truth, which is that you don\'t know. "No," she says. "But you\'d ask." She tightens something under your chair on her way out. The whole ship runs quieter.'),
      C('Show her the engine room', { st: 'honest', reward: { xp: { engineering: 10 } } }, 'She and {engineering} are down there for an hour. There is shouting, and then laughing. She leaves by the cargo lock, wiping her eyes. "I\'ll try not to hurt it," she says.'),
      C('Count the spoons', { st: 'practical', reward: { salvage: 6 } }, 'All there. There is one more than there was before, in fact, and it is silver. {security} finds the note under the flask. "For your trouble. See you in ten minutes."')] };
  },
  lines: {
    log: {
      trace: ['We found where Brack had been. She had tidied up after herself.', 'Another of her stops. Every bolt was sorted by size, and I am afraid that Engineering was impressed.', 'Picked up her trail again. She leaves receipts.', 'Brack passed this way. Somebody had swept the floor and taken the door.'],
      kael: ['Brack was waiting, in a ship made of other people\'s ships. She said ours was lovely. I believe she meant it.', 'We found her. She asked who did our welding, and then she threw a hook at us.', 'The Finders Keepers came round to meet us with every crane out, like a woman opening her arms.'],
      late: ['She is close. I have had everything loose on the bridge tied down.', 'Not far now. I have read all nineteen of those letters twice.'],
      endWon: ['Brack is beaten. She gave me a list of what to give back, and to whom. It will take a year. I find I am looking forward to it.', 'It is over, and the gates are coming on again. I counted our doors this evening. They are all here.']
    },
    voice: {
      arrive_trace: ['Brack\'s been here. You can tell. It\'s cleaner than it was.', 'She has left something for us. She has also taken the bin.', 'This was hers. There\'s a label on it.', 'One of her stops, Captain. I\'d count the lifeboats before we go.'],
      ev_kael: ['engineering|I don\'t approve of her. I\'d like to see her workshop, that\'s all. For an hour. Or two.', 'security|I\'ve counted the spoons. I\'ll be counting them again tomorrow.', 'science|Her sums are right. I had hoped to find that they weren\'t.', 'medical|She leaves the sickbays alone. I can\'t decide if that makes it better.', 'operations|She knows how late every ship was. The Hall doesn\'t. I\'ve just checked.', 'engineering|She was told to write that off, and she went back and mended it. I\'ve wanted to do that.']
    },
    offers: { trace: ['The Court have packed up and gone, and left the leftovers in rows. We can take one thing. It already has a label on it.', 'A crate with a slip that says FREE TO A GOOD HOME. {security} has been round it twice. There is time to lift one thing.', 'Her people stacked this for collection and nobody has collected it. One thing, and we ought to be quick.'] },
    arr: { trace: ['A patch of space, very tidy. Everything worth having has been unscrewed.', 'Lamps in a neat row, and a notice in good handwriting.', 'Somebody has been here with a broom and a crowbar.', 'Empty mountings, all of them labelled. This is Brack\'s work.'] },
    sec: { 2: ['Half the frontier\'s scrap is out here, and the Court has first pick of it. They will have seen us already. They will have priced us.'], 3: ['Fog like wet wool. {boss} grew rich in here, on ships that other people had stopped looking for.'], 4: ['The gates on this road went dark in the spring. She left lamps out, and a notice to say sorry.'], 5: ['One lit gate left on the road, and {boss} between us and it. Behind her is something round, and home made.'] },
    hail: {
      rear0: ['Pathfinder? The Court would like a word. It\'s "hands up". That\'s two words. Sorry.', 'Hello, Navy. Auntie sent us to collect. We\'ve brought our own bags.', 'We\'ve been behind you since breakfast. You dropped a panel. We picked it up. It\'s ours now.', 'Good day! We are here about your engine. No, there\'s nothing wrong with it. That\'s the point.'],
      rear1: ['Us again. Auntie says we came home with nothing last time, and that it was embarrassing for everyone.', 'Second visit, Pathfinder. We\'ve got a bigger hook. Look at it. LOOK at it.', 'You hurt our Dorrie\'s feelings last time. And his ship.', 'I\'ve got a list from Auntie. You\'re on it twice.'],
      rear2: ['Third time. She\'s promised the reactor to somebody now, so you see how we\'re placed.', 'We can\'t go home without something, Pathfinder. A door. One door.', 'I\'ll be honest, we\'ve got quite fond of you. Mum\'s knitted something. Hooks out, everyone.', 'After this one Auntie does it herself. You won\'t like that. We never do.'],
      rearx: ['Hold still and it\'ll be over by lunch.', 'Mind the paint, everybody. Paint is money.', 'You can keep the sickbay. Auntie\'s very firm about the sickbay.', 'Labels ready? Right. In we go.', 'Hook on the left, hook on the right, and nobody hook me.'],
      shop: ['Brack buys from me and Brack sells to me. Quite often it is the same thing.', 'No, I can\'t tell you where I got it. Yes, it does have a Navy number on it. Isn\'t that funny.', 'If that lady\'s nephews come in while you\'re here, you are a coat stand.', { t: 'You have got parts missing, captain. Give it a week. They will turn up on my shelf.', if: x => x.off > 0 }],
      post: ['She robbed us two years ago. Came back in the spring and fixed the roof. We do not know what to put on the card.', 'You are after Augusta? Wipe your feet. That mat was hers.', 'The gate has been dark since April. We get our post by tug now, and it has been read.', 'We had a doctor every month, when there was a gate. Come in. Is yours any good?'],
      wrk: ['Finders keepers, Pathfinder. It is more or less the whole of the law.', 'Auntie gets first pick, and I get second. I am having your chairs.', 'I am new. Could you point to the expensive parts?', 'We are not with the Court. We are trying to get in. You would look so good on the application.'],
      wrkx: ['Hooks out. The good hooks.', 'Try to break it along the dotted lines.'],
      wreck: [
        { n: 'Prompt Payment', k: 'trader', sp: 'human', who: 'PROMPT PAYMENT · THE PURSER', l: ['The Court had the engine, the cargo and my good chair.', 'They gave me a receipt. I have framed it. I do not know why I framed it.', 'There is one crate they said was beneath them. I was quite hurt.'], a: ['hull', { arch: 'freight', engines: 1, boxes: [7, 9], tear: .4 }, 'guild'] },
        { n: 'Lot Twelve', k: 'wrecker', sp: 'human', who: 'LOT TWELVE · A LABEL, READ ALOUD', l: ['"Hauler, medium. Drive removed. Pumps removed. Cat removed, by request."', '"Remainder left for whoever is next. Be sensible. A. Brack."', 'The remainder is really quite good.'], a: ['hull', { arch: 'patch', len: 2.1, seed: 23 }, 'wrecker'] },
        { n: 'Nine Days', k: 'beacon', sp: 'human', who: 'NINE DAYS · AUTOMATIC MESSAGE', l: ['Gate dark. Going the long way round. Fuel for eight days.', 'Day eight. A tug has come. They say they are pirates. They have soup.', 'Leaving the ship. Help yourselves, there is no more room in the tug.'], a: ['hull', { arch: 'freight', engines: 2, boxes: [8, 7], tear: .2 }, 'civil'] }],
      chatter: [['THE COURT', 'wrecker', 'Whoever has Auntie\'s good crowbar, she knows. That is all. She knows.'], ['THE COURT', 'wrecker', 'Pathfinder\'s got a lovely set of plates on her. I saw them first. I did.'], ['GATE QUEUE', 'trader', 'Number seventy-two? Seventy-two for the tow? He\'s asleep. Seventy-three, then.'], ['LANE POST', 'outpost', 'Still no light on the spring gates. If you have medicine for Long Acre, start now.'], ['TUPPENCE RADIO', 'outpost', 'And the pump is on again, so that is baths for the east side. Good evening to Augusta, if she is listening.']]
    }
  }
});
});
