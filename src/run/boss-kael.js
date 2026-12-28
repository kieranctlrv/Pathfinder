/* Warden Idris Kael: the first boss. His traces, calls and endings still live in run-events.js (KAEL_*, EPILOGUE); his ship in run-data.js. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = B => make(B, require('./run-events.js')); else make(root.RunBosses, root.RunEvents); })(typeof self !== 'undefined' ? self : this, function (B, EV) {
EV.EVENTS.filter(e => e.kind === 'kael' || ['last_house', 'three_who_left', 'fog_memory', 'mailbag'].indexOf(e.id) >= 0).forEach(e => { e.boss = 'kael'; });
return B.add({
  id: 'kael', foe: 'kael', name: 'Warden Idris Kael', short: 'Kael', title: 'THE WARDEN', he: 'he', him: 'him', his: 'his',
  mine: /Kael|Idris|Rearguard|\bthe Warden\b|\bWarden's|Unmoved/,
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
