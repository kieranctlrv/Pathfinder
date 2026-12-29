/* Pathfinder Watchstation - Run Mode data. The words for parts, slots and teams are in run-parts.js; this file holds the numbers.
   Effect form: S(key, op, val), op 'a' add | 'm' multiply. Keys starting 'w.' belong to the weapon they sit on; every other key is a ship stat
   read by RunCore.stat. A key that nothing reads is a lie on a part: tests/audit.js finds them. */
(function (root) {
'use strict';
const RP = (typeof require !== 'undefined') ? require('./run-parts.js') : root.RunParts;
const S = (key, op, v) => ({ k: 's', key, op, v });
const a = (key, v) => S(key, 'a', v), m = (key, v) => S(key, 'm', v);

const DEPT = { engineering:'ENG', operations:'OPS', science:'SCI', security:'SEC', medical:'MED' };
const CHANNELS = ['propulsion','shields','sensors','weapons'];
const SLOTS = RP.SLOTS;

/* ---- what the ship does before any part is counted ---- */
const SHIP = [a('repairCost', 3), a('lumiteCap', 10), a('holdSlots', 6), a('satShields', 80)];   /* repairs cost 1 more in a fight. Everyone asks for lumiteCap on a base of 10, so a tank holds 20 */
/* the ordinary job of a slot: every part made for it does this while it works... */
const SLOT_BASE = {
  drive: [a('speed', 6)],
  thrusters: [a('dodge', 10)],
  bay: [],
  reactor: [a('reroute.boost', 20), a('reroute.turns', 2), a('reroute.cd', 3)],
  shields: [],
  plating: [a('armour', 20), a('kinRes', 0.10)],
  sensors: [a('accuracy', 90), a('scanTurns', 2), a('enemyAcc', -5), a('huntIntelType', 1), a('role.faintId', 1)],
  sickbay: [a('casualty', -2)]
};
/* ...and this is what the ship is left with while it is knocked out. SLOT_LOSS says it in words */
const SLOT_OUT = {
  drive: [m('role.foldSpeed', 0.75)],
  thrusters: [m('role.turnTime', 2)],
  bay: [m('salvageMul', 0.8)],
  reactor: [],
  shields: [m('screenRegen', 0.5)],
  plating: [a('armour', 8)],
  sensors: [a('accuracy', 68), m('role.reach', 0.6), m('role.scanTime', 1.25)],
  sickbay: []
};
const SLOT_LOSS = {
  drive: 'Slower in a fight, and folds take longer.', thrusters: 'Harder to dodge, and slow to turn.', bay: 'Salvage finds pay a fifth less.', reactor: 'No Overcharge.',
  shields: 'Shields mend at half speed.', plating: 'Hits on the hull go deeper.', sensors: 'Shots miss more, scans read and reach less, and enemies aim better.', sickbay: 'Officers are at more risk.',
  w1: 'It can\'t fire.', w2: 'It can\'t fire.', w3: 'It can\'t fire.', w4: 'It can\'t fire.'
};

/* ---- the rule behind every sentence in run-parts.js: [what the part does, upgrade 1, upgrade 2] ----
   w.tubes and w.reload make a torpedo weapon; a lance has w.recharge instead (turns on top of the usual 2) */
const lance = (dmg, slow) => slow ? [a('w.dmg', dmg), a('w.recharge', slow)] : [a('w.dmg', dmg)];
const tubes = (dmg, reload) => [a('w.dmg', dmg), a('w.kinetic', 1), a('w.tubes', 2), a('w.reload', reload)];
const RULES = {
  'w.lance':     [lance(38), [a('w.held', 50)], [a('w.flat', 1.25)]],
  'w.torp':      [tubes(60, 4), [a('w.salvo', 1)], [a('w.pierce', 1), a('w.dmg', 5)]],
  'drive.std':   [[], [m('foldCost', 0.8)], [a('actFirst', 1)]],
  'thr.std':     [[], [a('freeRangeChange', 1)], [a('sureDodge', 1)]],
  'bay.std':     [[], [a('holdSlots', 2)], [a('offerExtra', 1)]],
  'react.std':   [[], [a('order.uses.reroute', 1)], [a('reroute.turns', 1)]],
  'sh.std':      [[], [m('screenRegen', 1.5)], [a('breakReturn', 0.25)]],
  'pl.std':      [[], [a('hullMax', 40)], [m('offlineChance', 0.5)]],
  'sen.std':     [[], [a('scanTurns', 1)], [a('nameNear', 5)]],
  'sick.std':    [[a('freeRepair', 1)], [a('freeRepair', 1)], [m('officerHurt', 0.5)]],
  /* Storm */
  'w.arc':       [lance(38).concat(a('w.arc', 0.3)), [a('w.missArc', 0.4)], [a('w.holdDown', 3)]],
  'w.ion':       [tubes(54, 4).concat(a('w.screenMul', 2.5), a('w.hullMul', 0.65)), [a('w.spoilRepair', 1)], [a('w.reload', -1)]],
  'react.storm': [[a('breakCharge', 1)], [a('breakShock', 24)], [a('breakEarly', 0.25)]],
  'sh.storm':    [[a('hitCharge', 1)], [a('spareShot', 1)], [a('enRes', 0.25)]],
  'sen.storm':   [[a('scanStrip', 26)], [a('scanStrip', 26)], [a('scanMend', 20)]],
  'drive.storm': [[a('overfill', 0.22)], [a('overfill', 0.22)], [m('role.foldSpeed', 1.2)]],
  /* Ember */
  'w.burn':      [tubes(38, 4).concat(a('w.burn', 3)), [a('w.stack', 2)], [a('w.daze', 1)]],
  'w.scorch':    [lance(34).concat(a('w.vsBurn', 0.5)), [a('w.kindle', 1)], [a('w.fan', 1)]],
  'react.ember': [[a('chargeFire', 1)], [a('order.uses.reroute', 1)], [a('fireHot', 0.5)]],
  'drive.ember': [[a('wake', 1)], [a('wakeIn', 1)], [a('wakeFirst', 1)]],
  'pl.ember':    [[a('slag', 0.45)], [a('slag', 0.45)], [a('fireMend', 3)]],
  'bay.ember':   [[a('burnPay', 4)], [a('partSale', 0.5)], [a('burnLumite', 1)]],
  /* Ghost */
  'w.needle':    [lance(39).concat(a('w.first', 1)), [a('w.thread', 1)], [a('w.moved', 0.4)]],
  'w.seek':      [tubes(56, 4).concat(a('w.noDodge', 1), a('w.noRange', 1)), [a('w.again', 1)], [a('w.vsScan', 0.3)]],
  'drive.ghost': [[m('foldThreat', 2 / 3), a('dodge', 6)], [a('quietStart', 1)], [a('role.grace', 1)]],
  'thr.ghost':   [[a('moveDodge', 1)], [a('moveDodge', 1)], [a('freeRangeChange', 1)]],
  'sen.ghost':   [[a('decoy', 1)], [a('decoy', 1)], [a('decoyDaze', 1)]],
  'bay.ghost':   [[m('offerPrice', 0.8)], [a('shopExtra', 1)], [a('partSale', 1)]],
  /* Bulwark */
  'w.heavy':     [lance(66, 1), [a('w.braceCharge', 1)], [a('w.breaker', 1)]],
  'w.flak':      [tubes(48, 4).concat(a('w.cloud', 1), a('w.blunt', 0.25)), [a('w.blunt', 0.25)], [a('w.shred', 2)]],
  'sh.wall':     [[a('wall', 1)], [a('wall', 1)], [a('braceWide', 1)]],
  'pl.wall':     [[a('hitCap', 0.2)], [a('shrug', 8)], [a('broadsideBack', 0.2)]],
  'thr.wall':    [[a('anchor', 1)], [a('anchorBrace', 0.25)], [a('planted', 0.4)]],
  'sick.wall':   [[a('recover', 2)], [a('recover', -1)], [a('patchHull', 0.05)]],
  'sick.train':  [[a('learn', 0.5)], [a('replaceLevel', 1)], [a('unhurtXp', 3)]]
};
RP.PARTS.forEach(p => { const r = RULES[p.id]; p.fx = { base: r[0], up: [r[1], r[2]] }; });
const PARTS = RP.PARTS, partById = id => RP.byId[id];

/* ---- the three ships a Run can start with. about: what it is good at, cost: what you pay for it ---- */
const SHIPS = [
  { id:'standard', name:'Standard fit', about:'Nothing clever and nothing wrong. A clean start for any team.', cost:'No downside, and no head start.', team:null, hull:200, fitted:{}, fx:[] },
  { id:'torch', name:'Torch fit', about:'Opens with the Ember link: a Scorch Lance, and a Torch Drive that sets them alight when you pull away.', cost:'A lighter hull: 175 instead of 200.', team:'ember', hull:175, fitted:{ w1:'w.scorch', drive:'drive.ember' }, fx:[] },
  { id:'wall', name:'Wall fit', about:'Opens with the Bulwark link: a Heavy Lance, and Layered Plating that no single hit gets through.', cost:'Heavy: folds burn a fifth more lumite, and it dodges less.', team:'bulwark', hull:200, fitted:{ w1:'w.heavy', plating:'pl.wall' }, fx:[m('foldCost', 1.2), a('dodge', -6)] }
];
SHIPS.forEach(s => { s.fitted = Object.assign({}, RP.START, s.fitted); });

/* ---- enemy catalogue (placeholder stats; no ordnance yet: lances and broadsides only) ---- */
const ENEMIES = {
  cutter: { id:'cutter', name:'Wrecker Cutter', faction:'Wreckers', role:'raider', sectors:[1,1], hull:70, screenPips:0, armourPips:0, speed:14, accuracy:75, dodge:15, weakSide:'aft',
    attacks:[{id:'lance', dmg:24, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:6,atk:'lance'},{id:'close',w:2},{id:'open',w:1}], parts:[{id:'engine',name:'Engine core'}] },
  raider: { id:'raider', name:'Wrecker Raider', faction:'Wreckers', role:'raider', sectors:[1,2], hull:110, screenPips:1, armourPips:1, speed:11, accuracy:78, dodge:8, weakSide:'port',
    attacks:[{id:'lance', dmg:28, kind:'energy', arcs:'any'},{id:'broadside', dmg:40, kind:'kinetic', arcs:'side'}], intents:[{id:'strike',w:4,atk:'lance'},{id:'broadside',w:4,atk:'broadside'},{id:'close',w:1},{id:'open',w:1}], parts:[{id:'screen',name:'Screen array'},{id:'engine',name:'Engine core'}] },
  ironclad: { id:'ironclad', name:'Ironclad', faction:'Ninth Cordon', role:'line', sectors:[3,5], hull:130, screenPips:4, armourPips:4, speed:8, accuracy:80, dodge:0, weakSide:'stbd',
    attacks:[{id:'broadside', dmg:62, kind:'kinetic', arcs:'side'},{id:'lance', dmg:32, kind:'energy', arcs:'any'}], intents:[{id:'broadside',w:5,atk:'broadside'},{id:'strike',w:3,atk:'lance'},{id:'hold',w:2},{id:'repair',w:1}], parts:[{id:'screen',name:'Screen array'},{id:'belt',name:'Armour belt'},{id:'engine',name:'Engine core'}] },
  picket: { id:'picket', name:'Cordon Picket', faction:'Ninth Cordon', role:'scout', sectors:[1,5], hull:60, screenPips:0, armourPips:0, speed:14, accuracy:75, dodge:20, weakSide:'aft',
    attacks:[{id:'lance', dmg:27, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:6,atk:'lance'},{id:'close',w:2},{id:'open',w:2}], parts:[{id:'engine',name:'Engine core'}] },
  lancer: { id:'lancer', name:'Cordon Lancer', faction:'Ninth Cordon', role:'hunter', sectors:[1,5], hull:100, screenPips:2, armourPips:1, speed:11, accuracy:82, dodge:5, weakSide:'port',
    attacks:[{id:'lance', dmg:34, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:7,atk:'lance'},{id:'close',w:1},{id:'hold',w:1}], parts:[{id:'screen',name:'Screen array'},{id:'engine',name:'Engine core'}] },
  screenship: { id:'screenship', name:'Cordon Screenship', faction:'Ninth Cordon', role:'escort', sectors:[3,5], hull:110, screenPips:5, armourPips:1, speed:9, accuracy:78, dodge:0, weakSide:'aft',
    attacks:[{id:'lance', dmg:22, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:4,atk:'lance'},{id:'repair',w:4},{id:'hold',w:1}], parts:[{id:'screen',name:'Screen array'},{id:'engine',name:'Engine core'}] },
  /* ---- the wider cast: each asks a different question, answered with the tools the player already has ---- */
  hook: { id:'hook', name:'Hook Ship', faction:'Wreckers', role:'boarder', sectors:[2,3], hull:100, screenPips:0, armourPips:2, speed:12, accuracy:78, dodge:5, weakSide:'aft', about:'Reels you in, then boards.', answer:'Brace the side it is coming for, or open the range to snap the line.',
    attacks:[{id:'lance', dmg:26, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:6,atk:'lance'},{id:'close',w:1}], rhythm:{ first:1, every:3, seq:['grapple','board'] }, parts:[{id:'belt',name:'Armour belt'},{id:'engine',name:'Engine core'}] },
  corsair: { id:'corsair', name:'Toll Corsair', faction:'Fringe', role:'toll', sectors:[2,4], hull:125, screenPips:2, armourPips:1, speed:12, accuracy:80, dodge:8, weakSide:'port', toll:1, about:'Names a price before it opens fire.', answer:'Pay it if the hull is thin. Refuse it if you are fit.',
    attacks:[{id:'broadside', dmg:33, kind:'kinetic', arcs:'side'},{id:'lance', dmg:27, kind:'energy', arcs:'any'}], intents:[{id:'broadside',w:4,atk:'broadside'},{id:'strike',w:4,atk:'lance'},{id:'open',w:1}], parts:[{id:'screen',name:'Screen array'},{id:'engine',name:'Engine core'}] },
  veil: { id:'veil', name:'Veil Cruiser', faction:'Quiet Houses', role:'ambusher', sectors:[3,5], hull:115, screenPips:3, armourPips:0, speed:11, accuracy:84, dodge:5, weakSide:'aft', about:'Cloaks on a steady rhythm, then strikes from the dark.', answer:'Scan while it is cloaked, or brace. Keep a shot back for when it drops the veil.',
    attacks:[{id:'lance', dmg:27, kind:'energy', arcs:'any'},{id:'ambush', dmg:62, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:6,atk:'lance'},{id:'hold',w:1}], rhythm:{ first:1, every:2, seq:['cloak','ambush'] }, parts:[{id:'screen',name:'Screen array'},{id:'engine',name:'Engine core'}] },
  snare: { id:'snare', name:'Snare Ship', faction:'Quiet Houses', role:'controller', sectors:[4,5], hull:120, screenPips:3, armourPips:1, speed:10, accuracy:84, dodge:0, weakSide:'stbd', about:'Pins one of your shield arcs, then works on it.', answer:'Open the range to break the lock, or finish it before the arc gives.',
    attacks:[{id:'lance', dmg:32, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:7,atk:'lance'},{id:'close',w:1},{id:'repair',w:1}], rhythm:{ first:1, every:3, seq:['lock'] }, parts:[{id:'screen',name:'Screen array'},{id:'engine',name:'Engine core'}] },
  swarm: { id:'swarm', name:'Lathe Swarm', faction:'Lathe', role:'swarm', sectors:[4,5], hull:150, screenPips:0, armourPips:0, speed:15, accuracy:88, dodge:0, weakSide:'fore', drones:12, about:'A cloud of cutters. It hits as hard as it has drones left.', answer:'Torpedoes thin it fastest, and flak faster still. A lance only picks off a few.',
    attacks:[{id:'cut', dmg:48, kind:'kinetic', arcs:'any'}], intents:[{id:'swarm',w:6,atk:'cut'},{id:'rebuild',w:2}], parts:[{id:'engine',name:'Lathe node'}] },
  /* Kael in three phases, one hull bar. A phase never ends early: a hit that would carry past a mark stops on it, and he loses his move while he re-forms */
  kael: { id:'kael', name:'Warden Idris Kael', faction:'Ninth Cordon', role:'warden', sectors:[5,5], hull:275, screenPips:5, armourPips:2, speed:9, accuracy:85, dodge:0, weakSide:'aft', about:'Three fights on one hull.', answer:'Lances for the screens, torpedoes for the armour, then everything you have left.',
    attacks:[{id:'broadside', dmg:50, kind:'kinetic', arcs:'side'},{id:'lance', dmg:34, kind:'energy', arcs:'any'}], intents:[{id:'strike',w:5,atk:'lance'},{id:'repair',w:2},{id:'hold',w:1}],
    phases:[
      { at:1, name:'Screens up', text:'Kael keeps his screens high and picks his shots. Lances strip screens.', screen:5, armour:2, speed:9, dodge:0, take:1, intents:[{id:'strike',w:5,atk:'lance'},{id:'repair',w:2},{id:'hold',w:1}], rhythm:{ first:3, every:4, seq:['longshot'] } },
      { at:0.66, name:'Armour and broadsides', text:'His screens are gone. He turns his armour to you and runs out the guns. Torpedoes break armour, and his guns only bear on your sides.', screen:0, armour:5, speed:8, dodge:0, take:1, intents:[{id:'broadside',w:5,atk:'broadside'},{id:'strike',w:2,atk:'lance'},{id:'close',w:1}], rhythm:{ first:2, every:3, seq:['fullside'] } },
      { at:0.33, name:'Drive exposed', text:'The armour is off and his drive is burning in the open. Every hit lands harder, his and yours.', screen:0, armour:0, speed:13, dodge:10, take:1.25, intents:[{id:'strike',w:6,atk:'lance'},{id:'broadside',w:2,atk:'broadside'},{id:'open',w:1}], rhythm:{ first:1, every:3, seq:['charge','lastlight'] } }],
    parts:[{id:'screen',name:'Screen array'},{id:'belt',name:'Armour belt'},{id:'engine',name:'Engine core'}] },
};

/* enemy traits (step 7b): each reshapes an archetype the same way everywhere. Fights pick them by progress, never by luck of the roll alone */
const TRAITS = {
  armoured:  { id:'armoured',  name:'Armoured',  t:'+2 armour. Torpedoes are the answer.', mod:{ armour:2, hullMul:0.85 } },
  fast:      { id:'fast',      name:'Fast',      t:'+4 speed and +10 dodge, a little less hull.', mod:{ speed:4, dodge:10, hullMul:0.9 } },
  heavy:     { id:'heavy',     name:'Heavy-gunned', t:'Hits 25% harder, aims 8 worse. Brace for it.', mod:{ dmgMul:1.25, acc:-8 } },
  marksman:  { id:'marksman',  name:'Sharpshooting', t:'Aims 10 better, hits 10% softer.', mod:{ acc:10, dmgMul:0.9 } },
  menders:   { id:'menders',   name:'Mending',   t:'+1 screen and repairs it more often. Break it and keep it broken.', mod:{ screen:1, repairW:3 } },
  ghost:     { id:'ghost',     name:'Ghosted',   t:'Its next move stays read one turn less.', mod:{ scanCut:1, dodge:5 } },
  boarders:  { id:'boarders',  name:'Boarding',  t:'Hits on your hull put your crew at risk.', mod:{ boarders:6 } }
};

/* what an enemy can pick, beyond the plain moves. open: shown without a scan. heavy: worth a brace. slow: resolves after your action, so an answer
   picked this turn always counts. atk/mul: which attack it uses and how much harder it lands. tell: what the player reads before choosing ({arc} fills in) */
const INTENTS = {
  strike:{ name:'Strike' }, broadside:{ name:'Broadside' }, close:{ name:'Close the range' }, open:{ name:'Open the range' }, hold:{ name:'Hold' }, repair:{ name:'Repair screens' }, swarm:{ name:'Swarm', line:'The swarm cuts at your {arc} side' },
  grapple:{ name:'Grapple', line:'It fires a line and hauls itself closer' },
  board:{ name:'Boarding run', open:1, heavy:1, slow:1, line:'The boarding party goes for your {arc} side', tell:'Boarding run on your {arc} side. Brace {arc}, or open the range to snap the line.' },
  cloak:{ name:'Cloak', open:1, slow:1, line:'It cloaks', tell:'It cloaks at the end of this turn. Fire while you can see it.' },
  ambush:{ name:'Ambush', heavy:1, slow:1, atk:'ambush', line:'It strikes at your {arc} side', tell:'Cloaked. Most shots will miss, and it strikes this turn. Scan to find it, or brace.' },
  lock:{ name:'Arc lock', open:1, slow:1, line:'It reaches for your {arc} arc', tell:'It is about to pin your {arc} arc for two turns. Out at long range it cannot reach.' },
  rebuild:{ name:'Rebuild', line:'The swarm cuts itself new drones' },
  fullside:{ name:'Full broadside', open:1, heavy:1, slow:1, atk:'broadside', mul:1.4, line:'Every gun fires at your {arc} side', tell:'Every gun is running out on your {arc} side. Brace {arc}.' },
  longshot:{ name:'Aimed shot', open:1, heavy:1, slow:1, atk:'lance', mul:1.5, line:'The aimed shot goes for your {arc} arc', tell:'He is lining up a careful shot at your {arc} arc. Brace {arc}.' },
  shutters:{ name:'Shutters', open:1, line:'It sits behind its shutters', tell:'Its shutters are closed: your hits do half damage this turn. A good turn to scan, repair or move.' },
  relay:{ name:'Relay screens', beat:1, open:1, slow:1, line:'The relay spins up', tell:'It is charging its relay to raise its screen again. Do 30 damage this turn and the relay fails.' },
  charge:{ name:'Drive light', open:1, slow:1, line:'His drive light builds', tell:'His drive is overloading. Next turn it all comes out through one lance.' },
  lastlight:{ name:'Last light', open:1, heavy:1, slow:1, atk:'lance', mul:1.65, line:'The overload fires at your {arc} arc', tell:'The overload is aimed at your {arc} arc. Brace {arc}.' },
  reform:{ name:'Re-forming', open:1, line:'It spends the turn re-forming', tell:'It is changing its footing and will not fire this turn.' }
};
/* one signature per sector guardian (1 to 4): stated on arrival, and on a rhythm you can count */
const SIGNATURES = {
  1: { id:'fullside', name:'Full broadside', text:'Every fourth turn it runs out every gun on one side, and shows you which.', rhythm:{ first:2, every:3, seq:['fullside'] } },
  2: { id:'longlance', name:'Long lance', text:'Its lance hits 40% harder at long range, and it keeps opening the gap. Get in close.', rhythm:{ first:1, every:3, seq:['open'] }, longMul:1.4 },
  3: { id:'shutters', name:'Shutters', text:'Every fourth turn it closes its shutters and takes half damage. Save your best shot.', rhythm:{ first:2, every:3, seq:['shutters'] } },
  4: { id:'relay', name:'Relay screens', text:'Once, at half hull, it spins up a relay to raise its screen again. Hit it hard that turn to stop it.', at:0.5, seq:['relay'], stop:30 }
};
/* sector hazards, keyed by sector number (sector 1 has none). They bind both sides and follow a rule you can plan around.
   fx.stats: ordinary stat effects, read by fights and the map alike. closeEnergy, turret, shear: rules in run-core */
const HAZARDS = {
  2: { id:'debris', name:'Debris field', text:'Wreckage soaks up energy fire at close range: lances do 40% less there, yours and theirs. Torpedoes and broadsides punch through. Salvage finds run 25% richer.',
    fx:{ closeEnergy:0.6, stats:[S('salvageMul','m',1.25)] } },
  3: { id:'ionfog', name:'Ion fog', text:'Shields and screens hold only 60% of their charge, for everyone. Scans reach a little less far, and an enemy read lasts one turn less.',
    fx:{ stats:[S('screenCap','m',0.6), S('enemyScreenCap','m',0.6), S('scanTurns','a',-1), S('role.reach','m',0.88)] } },
  4: { id:'deadlanes', name:'Gate turrets', text:'The old gate turrets still work. In each fight they fire twice, at both ships, and you can see which of your arcs they have picked. Folds cost 20% more lumite.',
    fx:{ turret:{ turns:[2,4], dmg:30 }, stats:[S('foldCost','m',1.2)] } },
  5: { id:'shear', name:'Gravity shear', text:'Every third turn of a fight the shear drags both ships one range band in or out. The turn before, you can see which way.',
    fx:{ shear:3 } }
};
const api = { S, DEPT, CHANNELS, SLOTS, SHIP, SLOT_BASE, SLOT_OUT, SLOT_LOSS, RULES, PARTS, partById, SHIPS, ENEMIES, TRAITS, INTENTS, SIGNATURES, HAZARDS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RunData = api;
})(typeof window !== 'undefined' ? window : globalThis);

