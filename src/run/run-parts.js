/* The ship's parts: 12 slots, four teams, one job per part, one upgrade chosen from two.
   Words live here. The numbers behind them are RunData.RULES (run-data.js), which hangs them on each part as part.fx = {base, up:[a, b]}: change a sentence and its rule together. No DOM, Node and browser.
   A fitted or stored part is {part:id, xp:0..1, up:null|0|1}. Team links count fitted, working parts: bonus at 2 and at 3. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.RunParts = make(); })(typeof self !== 'undefined' ? self : this, function () {
const SLOTS = [
  { id:'drive', name:'Drive', department:'operations', channel:'propulsion' },
  { id:'thrusters', name:'Thrusters', department:'operations', channel:'propulsion' },
  { id:'bay', name:'Cargo bay', department:'operations', channel:'none' },
  { id:'reactor', name:'Reactor', department:'engineering', channel:'none' },
  { id:'shields', name:'Shields', department:'engineering', channel:'shields' },
  { id:'plating', name:'Plating', department:'engineering', channel:'none' },
  { id:'sensors', name:'Sensors', department:'science', channel:'sensors' },
  { id:'sickbay', name:'Sickbay', department:'medical', channel:'none' },
  { id:'w1', name:'Weapon 1', department:'security', channel:'weapons' },
  { id:'w2', name:'Weapon 2', department:'security', channel:'weapons' },
  { id:'w3', name:'Weapon 3', department:'security', channel:'weapons', unlock:'guardian1' },
  { id:'w4', name:'Weapon 4', department:'security', channel:'weapons', unlock:'guardian2' }
];
const TEAMS = {
  storm:{ name:'Storm', about:'Lances and screens. Take a hit, give back more.', two:'Your first lance shot each fight fires twice.', three:'Every lance hit mends your weakest shield.' },
  ember:{ name:'Ember', about:'Set them burning and wait it out.', two:'Fires last 2 turns longer.', three:'A burning ship can\'t repair, or bring its screen back.' },
  ghost:{ name:'Ghost', about:'Be somewhere else, then hit first.', two:'After a dodge or a decoy, your next shot can\'t miss.', three:'A dodge readies your weapons sooner, and a win shakes the Rearguard off a little.' },
  bulwark:{ name:'Bulwark', about:'Stand still and let them break on you.', two:'A hit on a side you braced also mends hull.', three:'A braced hit is thrown back at them.' }
};
const p = (id, slot, team, name, does, up, fx) => ({ id, slot, team, name, does, up: up.map(u => ({ name: u[0], does: u[1] })), fx: fx || {} });
const PARTS = [
  /* what every ship starts with */
  p('w.lance','weapon',null,'Lance Array','A steady beam. Strips screens.',[['Held charge','Skip a turn and the next shot hits 50% harder.'],['True lens','Long range strength at every range.']]),
  p('w.torp','weapon',null,'Torpedo Tubes','Two tubes, slow to reload. Heavy on bare hull.',[['Salvo','Fires every loaded tube at once.'],['Hard nose','Armour can\'t slow it, and it hits a little harder.']]),
  p('drive.std','drive',null,'Standard Drive','Gets you there.',[['Lean burn','Folds cost a fifth less lumite.'],['Hard start','You act first on turn 1.']]),
  p('thr.std','thrusters',null,'Standard Thrusters','A fair chance to dodge.',[['Nimble','Changing range is free once a fight.'],['Sure step','The evasive order always works.']]),
  p('bay.std','bay',null,'Standard Bay','Room for six spares.',[['More racks','Two more spares.'],['Sharp eye','Wrecks and traces show one more choice.']]),
  p('react.std','reactor',null,'Standard Reactor','Overcharge once a fight.',[['Second wind','Overcharge twice a fight.'],['Smooth feed','Overcharge lasts a turn longer.']]),
  p('sh.std','shields',null,'Standard Shields','Mend a little every turn.',[['Quick mend','They mend half again as fast.'],['Last light','A broken side comes back at a quarter.']]),
  p('pl.std','plating',null,'Standard Plating','Honest steel.',[['Thicker','40 more hull.'],['Spall liner','Parts are knocked out half as often.']]),
  p('sen.std','sensors',null,'Standard Array','A scan shows where they will aim.',[['Long look','Each scan reads one more turn.'],['Wide ears','Nearby places arrive already named.']]),
  p('sick.std','sickbay',null,'Standard Sickbay','One part mended free each sector.',[['Second shift','Two parts a sector.'],['Steady hands','Officers are hurt half as often.']]),
  /* Storm */
  p('w.arc','weapon','storm','Arc Lance','Part of every screen hit jumps through to their hull.',[['Long arc','A miss still arcs a little.'],['Live wire','A screen it breaks can\'t be raised for 3 turns.']]),
  p('w.ion','weapon','storm','Ion Tubes','Torpedoes that tear screens, not hull.',[['Overload','A screen it breaks spoils their next repair.'],['Twin cells','Reloads a turn sooner.']]),
  p('react.storm','reactor','storm','Surge Reactor','When one of your shields breaks, every lance is ready at once.',[['Backlash','It also shocks them.'],['Low trigger','Works when a shield falls under a quarter.']]),
  p('sh.storm','shields','storm','Storm Shields','A hit on your shields charges your lances.',[['Capacitor','Your lances start each fight with a spare shot.'],['Grounded','Lance fire at you does a quarter less.']]),
  p('sen.storm','sensors','storm','Static Array','Scanning a ship also strips some of its screen.',[['Crackle','Strips twice as much.'],['Feedback','The scan mends your weakest shield too.']]),
  p('drive.storm','drive','storm','Coil Drive','Folding overfills your shields for the next fight.',[['Full coil','Twice as much over full.'],['Quick coil','Folds are a fifth faster.']]),
  /* Ember */
  p('w.burn','weapon','ember','Burner Tubes','Any hit sets them burning for 3 turns. Fire ignores screens.',[['Sticky fire','Fires stack twice.'],['Flash','The hit spoils their next aim.']]),
  p('w.scorch','weapon','ember','Scorch Lance','Hits half again as hard on a burning ship.',[['Kindle','The first hit each fight starts a fire.'],['Fan it','Each hit makes a fire last a turn longer.']]),
  p('react.ember','reactor','ember','Furnace Reactor','While Overcharge runs, your hits start fires.',[['Stoked','Overcharge twice a fight.'],['White heat','Those fires burn hotter.']]),
  p('drive.ember','drive','ember','Torch Drive','Pull away in a fight and your wake sets them alight.',[['Wide wake','Works when you close in too.'],['Afterburn','You act first the turn after.']]),
  p('pl.ember','plating','ember','Slag Plating','When you lose hull, they take some of the damage back.',[['Molten','Twice as much.'],['Crust','Fires on them mend you a little.']]),
  p('bay.ember','bay','ember','Smelter Bay','Winning while they burn pays extra salvage.',[['Hot metal','Any part you find sells for more.'],['Clean burn','It pays a little lumite too.']]),
  /* Ghost */
  p('w.needle','weapon','ghost','Needle Lance','Always fires first, whoever is faster.',[['Thread','Its first shot each fight ignores screens.'],['Quiet shot','Hits harder the turn after you change range.']]),
  p('w.seek','weapon','ghost','Seeker Tubes','Torpedoes that can\'t be dodged and don\'t mind range.',[['Second pass','A miss comes round again next turn.'],['Blind side','Hits harder on a scanned ship.']]),
  p('drive.ghost','drive','ghost','Quiet Drive','Threat builds a third slower over time, and you dodge a little better.',[['Silent','None builds until your first fold of a sector is done.'],['Cold trail','The Rearguard needs one more action to reach you.']]),
  p('thr.ghost','thrusters','ghost','Vector Thrusters','Changing range also dodges the next lance shot.',[['Spin','It dodges broadsides too.'],['Free turn','Changing range is free once a fight.']]),
  p('sen.ghost','sensors','ghost','Decoy Array','Their first shot each fight goes for a decoy.',[['Second decoy','Another at half hull.'],['Bait','Hitting a decoy costs them their next aim.']]),
  p('bay.ghost','bay','ghost','Smuggler\'s Bay','Shops charge you less.',[['Back room','Shops show one more thing.'],['No questions','Spares sell for full value.']]),
  /* Bulwark */
  p('w.heavy','weapon','bulwark','Heavy Lance','Slow to charge, hits like a wall.',[['Brace and fire','Charges a turn sooner if you braced.'],['Breaker','Once a fight, breaks a screen outright.']]),
  p('w.flak','weapon','bulwark','Flak Tubes','A cloud up close. Also blunts their next attack.',[['Thick cloud','Blunts it twice as much.'],['Shrapnel','Strips armour with every hit.']]),
  p('sh.wall','shields','bulwark','Bulwark Shields','The first hit of every fight lands at half strength.',[['Again','So does the first hit after half hull.'],['Deep brace','A brace also covers the opposite side.']]),
  p('pl.wall','plating','bulwark','Layered Plating','No single hit can take more than a fifth of your hull.',[['Shrug','Small hits do nothing.'],['Give back','Broadsides cost them too.']]),
  p('thr.wall','thrusters','bulwark','Anchor Thrusters','Hold or brace: hits land softer and nothing moves the range.',[['Dig in','Holding also braces every side a little.'],['Planted','You hit harder the turn after holding.']]),
  p('sick.wall','sickbay','bulwark','Field Workshop','A part knocked out in a fight is back 2 turns later.',[['Spare hands','Back in 1 turn.'],['Patch hull','Mends some hull after every fight.']]),
  /* one more for the crew, no team */
  p('sick.train','sickbay',null,'Training Ward','Officers learn faster.',[['Drill hall','New officers arrive a rank up.'],['Reunion','Winning a fight unhurt teaches everyone.']])
];
const byId = {}; PARTS.forEach(x => { byId[x.id] = x; });
const START = { drive:'drive.std', thrusters:'thr.std', bay:'bay.std', reactor:'react.std', shields:'sh.std', plating:'pl.std', sensors:'sen.std', sickbay:'sick.std', w1:'w.lance', w2:'w.torp' };
const slotById = id => SLOTS.find(s => s.id === id) || null;
const fits = (partId, slotId) => { const x = byId[partId]; return !!x && (x.slot === 'weapon' ? /^w[1-4]$/.test(slotId) : x.slot === slotId); };
/* fitted: {slot:{part,...}}, offline: {slot:any}. Returns {storm:['w1','shields'],...} */
const teams = (fitted, offline) => { const o = {}; SLOTS.forEach(s => { const f = (fitted || {})[s.id], x = f && byId[f.part]; if (x && x.team && !(offline || {})[s.id]) (o[x.team] = o[x.team] || []).push(s.id); }); return o; };
const OLD_SLOT = { 'ops.engine':'drive','eng.fold':'drive','ops.thrusters':'thrusters','ops.fuel':'bay','ops.cargo':'bay','eng.reactor':'reactor','eng.capacitor':'reactor','sec.coupling':'reactor','eng.shield':'shields','eng.emitters':'shields','eng.deflector':'shields','eng.hull':'plating','sci.array':'sensors','sci.processor':'sensors','sci.jammer':'sensors','sci.comms':'sensors','med.dc':'sickbay','med.repair':'sickbay','med.deck':'sickbay','sec.w1':'w1','sec.w2':'w2','sec.w3':'w3','sec.w4':'w4' };
return { SLOTS, TEAMS, PARTS, byId, START, slotById, fits, teams, OLD_SLOT };
});
