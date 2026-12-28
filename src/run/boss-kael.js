/* Warden Idris Kael: the first boss. His traces, calls and endings still live in run-events.js (KAEL_*, EPILOGUE); his ship in run-data.js. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = B => make(B, require('./run-events.js')); else make(root.RunBosses, root.RunEvents); })(typeof self !== 'undefined' ? self : this, function (B, EV) {
EV.EVENTS.filter(e => e.kind === 'kael' || ['last_house', 'three_who_left', 'fog_memory', 'mailbag'].indexOf(e.id) >= 0).forEach(e => { e.boss = 'kael'; });
const C = (label, fx, out) => Object.assign({ label, cost: {}, reward: {}, out }, fx || {}), E = (kind, id, name, sectors, tone, text, choices, stages) => Object.assign({ id: 'kael_x_' + id, kind, name, sectors, tone, text, choices }, stages ? { stages } : {});
/* people who lived behind his line, or on it. `gunners` and `berth` come up again in the last fight (prep) */
const events = [
  E('colony', 'lamp', 'The lamp at Farrow', [1, 2], 'warmth', 'Farrow Rock keeps a lamp lit for Cordon ships. An old man tends it. "They brought my wife a doctor once, in a storm, against orders. Kael flew it himself. So I would like to know who I am putting it out for."', [
    C('Tell him the truth', { st: 'honest', key: 'study', reward: { data: 12 } }, 'He listens to all of it, the towns included. Then he trims the wick and leaves it burning. "It is a lamp," he says. "It does not have to agree with him."'),
    C('Ask him to leave it lit for us', { st: 'kind', reward: { gate: 1 } }, 'He writes our name in the lamp book, under forty years of theirs. It turns out he can see the whole lane from up there, and he does not mind telling us about it.')]),
  E('distress', 'cook', 'Mutiny over the soup', [2, 4], 'comedy', 'A Cordon supply tender is calling for help. The crew have locked their captain in the pantry. He wanted to follow Kael off the map and they wanted lunch. Now nobody can get at lunch.', [
    C('Open negotiations', { st: 'kind', key: 'answer', cost: { hours: 0.5 }, reward: { lumite: 4, salvage: 4 } }, 'It takes an hour. The captain gets his ship back and the crew get to go home. Everybody gets soup, passed out through the hatch one bowl at a time.'),
    C('Offer to buy the stores', { st: 'practical', cost: { salvage: 4 }, reward: { hull: 30 } }, 'They sell us plate for the price of a decent meal. From inside the pantry a voice asks what we paid, and is quietly impressed.')]),
  E('signal', 'chess', 'White to move', [2, 5], 'mystery', 'A buoy sends one chess position and waits. {science} recognises it from the Academy library: Kael against his own captain, thirty years ago, unfinished. It has been set to send the next move to somebody.', [
    C('Play the honest move', { st: 'honest', key: 'answer', cost: { hours: 0.5 }, reward: { xp: { science: 6 } } }, 'The answer comes back inside a minute. He has been waiting by the set. You play eleven moves. Neither of you mentions anything else, and then the range opens and it stops.'),
    C('Resign for him', { st: 'bold', key: 'close', cost: { threat: 3 }, reward: { data: 16 } }, 'No reply. Then every picket in earshot asks for orders at once, and we get to write down where all of them are.')]),
  E('colony', 'school', 'The class at Tern Bay', [1, 3], 'warmth', 'The school at Tern Bay has thirty children and one lesson today, which is us. They have studied the Ninth Cordon all year. A girl in front has a question. "Are you the good ones or are they?" Her teacher would also like to know.', [
    C('Answer her properly', { st: 'honest', cost: { hours: 0.5 }, reward: { xp: { medical: 4, security: 3 } } }, 'You do your best for twenty minutes. She writes it all down. At the end she reads it back, and it is a good deal clearer than what you said.'),
    C('Show them the engine room', { st: 'kind', cost: { hours: 1 }, reward: { salvage: 7 } }, 'Thirty children go through the reactor space in a line, holding a rope. {engineering} finds eleven loose washers and a harmonica in there afterwards, and a very good drawing of a pump.')]),
  E('distress', 'gunner', 'The best shot in the Cordon', [3, 4], 'tension', 'One pod, one woman, drifting. She was chief gunner on the flagship for six years. She will not tell us anything about her ship, and she says so before her name. She is also very cold.', [
    C('Warm her up and ask nothing', { st: 'kind', key: 'gunners', cost: { hours: 0.5 }, reward: { xp: { medical: 5 } } }, 'She eats, sleeps, and eats. In the evening she tells {security} that the aft turret pulls left and always has. She says it to the soup.'),
    C('Trade her a lift for the gun plan', { st: 'practical', key: 'close', reward: { data: 18 } }, 'She gives us a plan. {security} checks it and says that it is a very fine plan of a different ship. We drop her at the next dock. It seems fair all round.')]),
  E('anomaly', 'parade', 'Nine ships in a line', [3, 5], 'mystery', 'Nine Cordon ships hang in perfect line ahead with their lights on. No crews, no drives. He could not take them with him, so he has left them on parade. Someone has polished the bells.', [
    C('Go aboard the last in line', { st: 'practical', cost: { hours: 1 }, reward: { part: 1 } }, 'Everything is stowed and labelled for whoever comes next. We take one thing. {engineering} signs for it in the book by the door, where there is a pen.'),
    C('Pass down the line in salute', { st: 'kind', key: 'berth', cost: { lumite: 1 }, reward: { threat: -9 } }, 'It takes ten minutes, with our lights dipped. Far off a picket has been watching us. It turns round and does not report anything.')]),
  E('signal', 'ledger', 'What the lane was for', [4, 5], 'tension', 'The Cordon\'s hospital ship has kept a public log running for four years, addressed to the Concord. Today it is read by a tired voice. "Bed nine, discharged. Bed ten, discharged. We have empty beds and nobody we are allowed to put in them."', [
    C('Send them our sick list', { st: 'kind', key: 'answer', cost: { hours: 0.5 }, reward: { hull: 25, xp: { medical: 4 } } }, 'They take four of ours for the night and send them back mended, with notes. {medical} reads the notes twice and asks if we could possibly steal the doctor.'),
    C('Ask what he needs', { st: 'bold', key: 'study', cost: { threat: 3 }, reward: { data: 20 } }, '"Sleep," says the voice. "He walks the decks. You could set a clock by it." We do not write down the clock. {security} does.')]),
  E('distress', 'tow', 'A picket with no fuel', [4, 5], 'tension', 'A Cordon picket has run dry chasing us. They are quite embarrassed about it. The lieutenant asks, very correctly, whether we would consider not shooting until the relief ship comes.', [
    C('Lend them the lumite', { st: 'bold', key: 'berth', cost: { lumite: 2 }, reward: { threat: -12 } }, 'They promise not to chase us with it and they do not. They go the other way, slowly, and flash "thank you" the whole time, which cannot have been in the orders.'),
    C('Take their charts', { st: 'practical', cost: { hours: 0.5 }, reward: { data: 14, gate: 1 } }, 'A fair trade. The lieutenant asks for a receipt, so there is now a Cordon file somewhere with your signature in it.')])
];
return B.add({
  events,
  /* what he left loose: the gunner who talked to her soup, and the ships that did not report us */
  prep(f, R) {
    const out = [];
    if (B.has(R, 'gunners')) { f.enemy.acc -= 6; out.push({ t: 'His best gunner is not aboard, and the aft turret pulls left.' }); }
    if (B.has(R, 'berth')) { f.enemy.screen = Math.round(f.enemy.screen * .75); out.push({ t: 'Some of his line have turned their screens down for us.' }); }
    return out;
  },
  id: 'kael', foe: 'kael', name: 'Warden Idris Kael', short: 'Kael', title: 'THE WARDEN', he: 'he', him: 'him', his: 'his',
  mine: /Kael|Idris|Rearguard|\bthe Warden\b|\bWarden's|Unmoved|same teacher/,
  about: 'He held the Ninth Cordon for nine years and would not stand down. Now he is taking his fleet off the edge of the charts.',
  hunter: 'the Rearguard', hunterTag: 'REARGUARD', traceName: 'KAEL TRACE', traceLook: 'SEE WHAT HE LEFT', traceMore: 'SEE WHAT ELSE HE LEFT',
  face: { kind: 'kael', species: 'human', seed: 3, who: 'WARDEN IDRIS KAEL' },
  brief: ['Warden Idris Kael held the Ninth Cordon for the Concord. When the Hall told him to stand down, he would not, and now he is taking the last of his fleet off the edge of the charts.', 'He taught you to fly. You carried the order he refused.'],
  entrance: 'His screens, then his armour, then him. Three fights on one hull.',
  won: 'KAEL IS BEATEN. THE TRAIL ENDS HERE.',
  hunters: { 1: ['picket', 'picket', 'raider'], 2: ['picket', 'lancer', 'lancer'], 3: ['lancer', 'screenship', 'ironclad'], 4: ['lancer', 'ironclad', 'ironclad'], 5: ['lancer', 'screenship', 'ironclad'] },
  guardians: { 1: 'raider', 2: 'lancer', 3: 'ironclad', 4: 'screenship' },
  tx: EV.KAEL_TX, phaseLines: EV.KAEL_PHASE, hail: { open: EV.KAEL_HAIL.open, cas: EV.KAEL_HAIL.case, close: EV.KAEL_HAIL.close },
  epilogue: { win: EV.EPILOGUE.win, byStance: EV.EPILOGUE.byStance, loss: EV.EPILOGUE.loss.kael },
  lines: {}
});
});
