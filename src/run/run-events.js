/* Pathfinder Watchstation v0.2 - Run events: the encounters, the six recurring people, Kael's story, the epilogues.
   Real module (Node and browser), no DOM. run-map.js picks, opens and resolves them; ui-events.js shows them.
   Entry: { id, kind, name, sectors:[a,b], tone, text, choices:[...], stages:{key:{text,choices}}, who, beat }
   Choice: { label, cost, reward, risk:{chance,penalty,fight}, need, fight, next, out, bad, st, say:[dept,line], rel, key, later }
     cost    salvage lumite data hull hours threat               paid up front and shown on the button
     reward  salvage lumite data hull part threat(-n) gate xp:{dept:n}
     need    {dept,level} a living officer of that rank | {slot} a working part in that slot (ids from run-parts.js)
     fight   'wrecker' | 'cordon' | 'toll' (resolved per sector); risk.fight is the same, only when it goes wrong
     next    a stage key: the choice leads to a second beat
     st      the stance: kind, honest, practical, bold
   {science} {security} {operations} {engineering} {medical} become the living officer's name on screen, the department's name elsewhere.
   Salvage and data grow a little each sector (MUL). Prices live on the buttons, never in the text. */
(function (root) {
'use strict';
const EVENTS = [];
const C = (label, fx, out, bad) => Object.assign({ label, cost: {}, reward: {}, out }, fx || {}, bad ? { bad } : {});
const E = (kind, id, name, sectors, tone, text, choices, stages) => EVENTS.push(Object.assign({ id, kind, name, sectors, tone, text, choices }, stages ? { stages } : {}));

/* ==================== ANOMALIES ==================== */
E('anomaly', 'fold_shear', 'Fold shear', [1, 5], 'tension',
  'The fold lets go of us early and sideways. Ahead, space is creased like a slept-in sheet, and the smooth way round will eat lumite. {engineering} points out that whatever drifts into a crease tends to stay there, including other people\'s cargo.', [
  C('Ride it through', { st: 'bold', cost: { hull: 15 }, reward: { salvage: 9 } }, 'Every cup on the ship breaks except one, which is now famous. We come out the far side with a cargo sled wrapped round the bow, its strapping still tight.'),
  C('Take the smooth way round', { st: 'practical', cost: { lumite: 1 }, reward: { xp: { operations: 4 } } }, 'An hour of careful corners. {operations} flies it by hand and only admits afterwards to having enjoyed it.'),
  C('Wait for it to settle', { st: 'practical', cost: { hours: 1 }, reward: { data: 14 } }, 'It settles the way a cat does, eventually and without explaining itself. We have the whole thing on record.')]);

E('anomaly', 'drifting_cache', 'Drifting cache', [1, 5], 'humor',
  'A sealed crate, Navy grey, turning slowly on its long axis. Someone has stencilled DO NOT OPEN on four of its sides. On the fifth they have added, in smaller letters, WE MEAN IT.', [
  C('Open it', { st: 'bold', reward: { salvage: 10 }, risk: { chance: 35, penalty: { hull: 20 } }, say: ['security', 'For the record, I read all five sides out loud.'] }, 'Nine hundred left boots, and some very good copper wire to stop them rattling. The sixth side says SORRY.', 'It was a mooring charge with a cracked timer. The sixth side, what we can find of it, says SORRY.'),
  C('Open it from two kilometres away', { st: 'practical', cost: { hours: 0.5 }, reward: { salvage: 5 } }, 'It takes a while, with the tractor beam and a borrowed hook. Copper wire, mostly. A great many boots go their own way.'),
  C('Tag it for a disposal crew', { st: 'honest', reward: { data: 7 } }, 'We log the position and add a stencil of our own to the sixth side. It says THEY DO MEAN IT.')]);

E('anomaly', 'ion_swell', 'Ion swell', [2, 5], 'wonder',
  'An ion swell is rolling through, four hundred kilometres from crest to crest, slow as breathing. Lumite dust rides the front of it, and the bridge has gone quiet to watch. {science} says there is time to do one thing properly.', [
  C('Scoop the crest', { st: 'bold', cost: { hull: 12 }, reward: { lumite: 3 } }, 'For six seconds the ship is inside a wave. The scoops come back full, and the paint on the port side comes back a different blue.'),
  C('Listen to it', { st: 'honest', cost: { hours: 1 }, reward: { data: 16 } }, 'Slowed down, it sounds like a large animal turning over in its sleep. Speeded up, it is a bit like applause. {science} files both.'),
  C('Coast along behind it', { st: 'practical', cost: { lumite: 1 }, reward: { threat: -7 } }, 'The swell wipes our wake as it goes. Somewhere behind us {hunter} is following a trail that stops in the middle of nothing.')]);

E('anomaly', 'dead_relay', 'Dead relay', [1, 5], 'mystery',
  'A Concord relay, seven years dark, its dish still pointed at a colony that has since moved. The core is intact. So is a queue of four hundred and six undelivered messages.', [
  C('Cut the core out', { st: 'practical', reward: { part: 1 }, risk: { chance: 40, penalty: { hull: 25 } } }, 'Out it comes, clean. The message queue goes into a drawer, because nobody aboard could bring themselves to wipe it.', 'The capacitor had held its charge for seven years, waiting for somebody\'s hand. We keep the hand. We lose some plating.'),
  C('Deliver the messages', { st: 'kind', cost: { hours: 1.5 }, reward: { data: 18, xp: { operations: 3 } } }, 'Four hundred and six messages, seven years late. By evening there are replies: two proposals accepted, one job declined, and a great many people asking who this is.'),
  C('Mend the relay', { st: 'kind', cost: { salvage: 4 }, reward: { gate: 1, xp: { engineering: 4 } } }, 'The dish swings round and finds the lanes again. The first thing it hears is the gate, and it is good enough to pass that on.')]);

E('anomaly', 'torpedo_rack', 'Torpedo rack', [2, 5], 'tension',
  'A Cordon torpedo rack, torn off in some old fight and still armed. Three live warheads sit in a frame bent like a coat hanger. {security} would like everyone to stop using the word "probably".', [
  C('Pull the launcher off it', { st: 'bold', cost: { hull: 14 }, reward: { part: 1 } }, 'The launcher comes aboard in one piece. A fourth warhead, which nobody had counted, goes off against the empty frame. We do the rest of the counting from further away.'),
  C('Strip the loose one', { st: 'practical', reward: { lumite: 2 } }, 'It comes away with one turn of a spanner, and there is fuel in it yet. We leave the other two exactly as bent as we found them.'),
  C('Defuse the lot for scrap', { st: 'honest', cost: { hours: 1 }, reward: { salvage: 8 } }, '{security} does them alone, humming. Three warheads make a good crate of wire. There turns out to be a fourth, behind the third, and for that one the humming stops.')]);

E('anomaly', 'echo_ship', 'The second Pathfinder', [3, 5], 'mystery',
  'There is a ship on the scope with our registry, our heading and our dent in the ring. {science} says it is our own light, bent round something heavy and arriving late. In the picture our shields are up. We have not had them up all day.', [
  C('Raise shields and hold still', { st: 'practical', cost: { lumite: 1 }, reward: { threat: -9 }, say: ['science', 'I\'d like it noted that I have no explanation. I\'d also like it kept quiet.'] }, 'Four minutes later a Cordon picket goes by without slowing down. We are lit exactly like the ship in the picture.'),
  C('Map whatever bends the light', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 17 } }, 'It is about the size of a loaf and weighs as much as a moon. {science} asks to name it, and is told no, and the name is already in the log.'),
  C('Hail it', { st: 'bold', next: 'reply' }, '')], {
  reply: { text: 'It answers in your voice, half a second before you finish speaking. "Pathfinder to Pathfinder. We took the detour and it cost us. Or we didn\'t, and that cost us." A pause. "You always ask me which."', choices: [
    C('Ask which', { st: 'honest', cost: { hours: 0.5 }, reward: { gate: 1, data: 8 } }, '"The detour," it says, and gives a bearing. It is a good bearing. {operations} closes the channel and asks that we never do that again.'),
    C('Wish it fair lanes', { st: 'kind', reward: { threat: -4 } }, '"And a quiet watch," you both say, and the scope is empty. So, for the rest of the day, is the road behind us.')] } });

E('anomaly', 'glass_weather', 'Glass weather', [2, 4], 'wonder',
  'A moon broke up here and some of it melted. For sixty kilometres there is nothing but glass beads, each with a small sun in it, ringing against the hull. It is quite a nice note. It is also sandpaper.', [
  C('Go through slowly', { st: 'practical', cost: { hours: 1 }, reward: { data: 16 } }, 'An hour at walking pace. {science} works out that the note is a little flat of A, and that nobody will ever be able to use this.'),
  C('Go through at speed', { st: 'bold', cost: { hull: 14 }, reward: { threat: -9 } }, 'It sounds like a dropped piano that never lands. Behind us the beads close up again, and {hunter} will have to go round.'),
  C('Take some aboard', { st: 'practical', reward: { salvage: 9 }, risk: { chance: 30, penalty: { part: 1 } } }, 'Lens-grade, and a broker will pay for it. {medical} keeps one on a shelf and denies it.', 'Glass in the intake. It finds its way into something that matters, still ringing.')]);

E('anomaly', 'slow_stone', 'The slow stone', [4, 5], 'mystery',
  'A black stone the size of a house. Clocks run slow beside it: our probe has been out for an hour and believes it has been nine minutes. We are not the first to notice, because someone has bolted a chair to it.', [
  C('Send Science to sit in it', { st: 'bold', cost: { hours: 1 }, reward: { xp: { science: 8 } } }, '{science} sits down for ten minutes, and comes back an hour later with a finished paper, very hungry, and cross about the time.'),
  C('Take the chair', { st: 'practical', reward: { salvage: 4 } }, 'It is an excellent chair. The bolts were only finger-tight, as if the owner expected to be asked for it back.'),
  C('Measure it and move on', { st: 'honest', cost: { lumite: 1 }, reward: { data: 17 } }, 'The nearer the instrument, the later the reading. We leave with a good set of numbers and a probe that thinks it is still this morning.')]);

E('anomaly', 'your_turn', 'The last marker', [5, 5], 'wonder',
  'Past this point the Concord\'s charts are blank paper with a scale bar. The last survey crew left a marker: a tin mug, glued to a beacon, its handle pointing outward. Inside is a rolled note that says YOUR TURN.', [
  C('Chart the next stretch', { st: 'bold', cost: { hours: 0.5 }, reward: { data: 18 } }, 'It is mostly dark, with a few stars nobody has been rude about yet. {science} draws them in, one by one, by hand.'),
  C('Leave something in the mug', { st: 'kind', cost: { salvage: 3 }, reward: { gate: 1, xp: { operations: 4 } } }, 'A pencil and a new note. On the back of the old one is a bearing, because survey crews are practical people.'),
  C('Take the beacon\'s power cell', { st: 'practical', cost: { threat: 5 }, reward: { lumite: 4 } }, 'The cell is good for years yet. The beacon shouts once as it dies, on every channel. We leave the mug.')]);

E('anomaly', 'fog_memory', 'Fog with a memory', [3, 4], 'mystery',
  'The fog here holds radio the way wool holds smoke. We are picking up every conversation that ever passed through it: docking chatter, a birthday, a long row about a parking berth. Under it all, faintly, are Cordon orders.', [
  C('Listen for the Cordon', { st: 'practical', cost: { hours: 1 }, reward: { threat: -15 } }, 'Patrol times, two days old and kept to the minute. The Warden runs a punctual fleet. That is a very easy thing to walk between.'),
  C('Record all of it', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 16 } }, 'Forty years of voices. The parking berth, it turns out, was settled by a coin toss, and both of them claimed to have won it.'),
  C('Add an order of our own', { st: 'bold', need: { dept: 'science', level: 1 }, cost: { lumite: 1 }, reward: { threat: -11 } }, '{science} does an excellent bored dispatcher. Two patrols acknowledge, sigh, and set off to guard a cloud.')]);

E('anomaly', 'gate_ghost', 'The gate with a light on', [4, 4], 'humor',
  'One of the dead gates still has a light on. For six years it has been asking every passing ship, politely, for a docking number. {operations} has already made one up.', [
  C('Give it the number', { st: 'bold', next: 'declare' }, ''),
  C('Tell it the lanes are closed', { st: 'honest', cost: { hours: 0.5 }, reward: { gate: 1, data: 12 } }, 'There is a long pause. Then it sends us its logs and its bearing table, wishes us a safe onward journey, and turns off the light.'),
  C('Strip it while it talks', { st: 'practical', cost: { threat: 5 }, reward: { salvage: 8 } }, 'It asks for the docking number fourteen more times. Nobody looks at anybody.')], {
  declare: { text: 'ACCEPTED, says the gate, and opens a berth with real warmth. It would like to know the length of our stay, and whether we have anything to declare. A turret on the ring has woken up to hear the answer.', choices: [
    C('Declare everything', { st: 'honest', cost: { hours: 0.5 }, reward: { lumite: 4 } }, '{operations} reads out the entire manifest, down to the spoons. The gate thanks us and releases a fuel allowance it has been saving since the last ship.'),
    C('Nothing to declare', { st: 'bold', reward: { lumite: 4, salvage: 5 }, risk: { chance: 40, penalty: { hull: 22 } } }, 'WELCOME BACK, it says, to whoever it thinks we are. They had a very generous fuel account.', 'The gate has a list of ships that say that. The turret has the same list.')] } });

E('anomaly', 'small_passengers', 'Small passengers', [1, 3], 'warmth',
  'Something has settled on the hull: a few thousand soft creatures, thumb-sized and faintly warm, drinking starlight off the paint. They are no trouble. They are, however, all over the sensor array, and they purr.', [
  C('Carry them to a brighter star', { st: 'kind', cost: { hours: 1 }, reward: { data: 10, xp: { medical: 5 } } }, 'They lift off all together, like a shaken cloth. One stays behind in a vent. {medical} has started a chart for it.'),
  C('Warm the hull until they go', { st: 'practical', cost: { lumite: 1 }, reward: { xp: { science: 5 } } }, 'They leave in good order, a little offended. {science} times how long the purring takes to fade and gets a different answer from each ear.'),
  C('Fold with them aboard', { st: 'bold', cost: { threat: 6 }, reward: { lumite: 4 } }, 'It turns out that they drink starlight and sweat lumite. Nobody had ever needed to know that. We sweep up four cells\' worth, and they purr the entire way.')]);

/* ==================== DISTRESS CALLS ==================== */
E('distress', 'patient_kettle', 'Hauler Patient Kettle', [1, 3], 'warmth',
  'Hauler Patient Kettle: eleven aboard, drive dead, lumite gone. Her captain reports it like weather. Four hours of heat left, everybody in the galley, and the singing has started. Nobody else is within twelve light years.', [
  C('Give them lumite', { st: 'kind', cost: { lumite: 2 }, reward: { gate: 1, xp: { engineering: 4 } } }, 'Her drive coughs and catches. They pay with what they have: the gate\'s bearing, and a tin of biscuits with one missing.'),
  C('Take them all aboard', { st: 'kind', cost: { hours: 1.5 }, reward: { salvage: 10 } }, 'Eleven people, and a cat who was not on the manifest. Their captain locks the Kettle\'s door behind her out of habit, then tells us to take what we can use.'),
  C('Call a tug for them', { st: 'practical', cost: { threat: 3 } }, 'We broadcast at full power, which tells everyone where we are. A tug answers. The singing is still going when we fold, and it has got no better.')]);

E('distress', 'cordon_lifeboat', 'The quiet lifeboat', [2, 5], 'tension',
  'A Cordon lifeboat, six aboard, air for a day. They have seen who we are and stopped calling. After a minute the beacon comes back on, set to the lowest power it has.', [
  C('Bring them aboard', { st: 'kind', cost: { hours: 1 }, reward: { threat: -9, xp: { medical: 5 } }, say: ['medical', 'Six patients. If anyone wants to call them something else, they can do it outside my sickbay.'] }, 'Their ensign tells {medical} the patrol roster without being asked. He says he had thought we would be louder.'),
  C('Send air and a heading home', { st: 'practical', cost: { salvage: 4 }, reward: { data: 14, xp: { operations: 3 } } }, 'They take a while to say thank you. When it comes it is by hand, through the port: an open palm, held flat, the way they were taught.'),
  C('Tell the Cordon where they are', { st: 'honest', cost: { threat: 5 }, reward: { lumite: 3 } }, 'The Cordon acknowledges in one word. An hour later a canister drifts across our bow. Three cells of lumite, no note.')]);

E('distress', 'same_cough', 'The same cough', [1, 3], 'tension',
  'A woman\'s voice, from the wreck ahead: trapped, two children with her, please hurry. {science} plays it beside a call logged last spring. The same words, and the same small cough in the middle.', [
  C('Go in anyway', { st: 'kind', reward: { salvage: 12 }, risk: { chance: 50, penalty: {}, fight: 'wrecker' } }, 'A tape on a loop, and behind it a trap that has rusted solid. We go through every compartment to be certain, and carry out what the last crew never had the chance to.', 'A tape on a loop. We go through every compartment to be certain, and are still doing it when the owners come home.'),
  C('Trip the trap from out here', { st: 'practical', cost: { hours: 0.5 }, reward: { salvage: 5, xp: { security: 3 } } }, 'One torpedo, from a long way back. The whole wreck folds up round it, with hooks. {security} keeps one for the mess wall, as a talking point.'),
  C('Cut the beacon and warn others', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 15 } }, 'We scan for heartbeats first, twice. Then the voice stops, halfway through the cough. No one else will turn off for that one.')]);

E('distress', 'two_calls', 'Two calls', [2, 4], 'grief',
  'Two calls, six minutes apart, in opposite directions. A mining tender with a cracked reactor and three aboard. A ferry with forty and a slow leak. We can reach one of them in time, and {operations} is waiting to hear which.', [
  C('Go to the tender', { st: 'bold', cost: { hull: 16 }, reward: { salvage: 5, xp: { engineering: 4 } } }, 'Three out, one with burns, and the reactor goes thirty seconds later. The ferry\'s leak was slow, as reported. It was not slow enough for two people in cabin nine.'),
  C('Go to the ferry', { st: 'practical', cost: { hours: 1 }, reward: { lumite: 3, xp: { medical: 4 } } }, 'Forty people, in order, holding the rail. The tender stops transmitting while we are tying on. {medical} asks for the three names and writes them in the log, and checks the spelling.'),
  C('Send a shuttle to one', { st: 'bold', need: { dept: 'operations', level: 1 }, cost: { lumite: 2, hours: 1 }, reward: { salvage: 7, xp: { operations: 4 } } }, 'We take the ferry. {operations} takes the shuttle, alone, and comes back with three miners, a toolbox, and no explanation for the dent.')]);

E('distress', 'fever_ship', 'The fever ship', [1, 4], 'warmth',
  'The ferry Sweet Reason is flying a quarantine light. Thirty with fever, no doctor, and a cook doing his best. They are asking for advice only, and have been very clear that we should not come over.', [
  C('Send Medical over', { st: 'kind', next: 'tank' }, ''),
  C('Send medicine by drone', { st: 'practical', cost: { salvage: 4 }, reward: { data: 14, xp: { medical: 3 } } }, 'The cook follows the instructions to the letter and reads them back twice. Thirty fevers, thirty recoveries. He would like it noted that the soup helped.'),
  C('Advise the cook by radio', { st: 'honest', reward: { xp: { medical: 5 } }, risk: { chance: 30, penalty: { threat: 8 } } }, 'He asks good questions and takes notes on the back of a menu. {medical} says he may be wasted on soup.', 'It works, but it takes all evening on an open channel. Half the sector now knows how to treat a fever, and where we are.')], {
  tank: { text: '{medical} calls back from the ferry within the hour. It is in the water tank, it has always been in the water tank, and thirty people are thirsty. "I can boil it, slowly. Or you can send me ours."', choices: [
    C('Send ours', { st: 'kind', cost: { salvage: 4 }, reward: { lumite: 3, xp: { medical: 5 } } }, 'We ration tea for two days, which is discussed. The ferry\'s captain sends over lumite and the cook\'s regards.'),
    C('Boil it, however long it takes', { st: 'practical', cost: { hours: 1.5 }, reward: { gate: 1, xp: { medical: 7 } } }, 'Six hundred litres, a kettle at a time. {medical} comes home smelling of steam, having offered the cook a job, and with the gate\'s bearing from a grateful passenger.')] } });

E('distress', 'toll_point', 'A private matter', [2, 4], 'humor',
  'A corsair has stopped a hauler and is explaining the local toll, which appears to be whatever the hauler has. The hauler has called for help. The corsair has also called, to say it is a private matter.', [
  C('Pay the toll for her', { st: 'kind', cost: { salvage: 5 }, reward: { lumite: 2, gate: 1, xp: { operations: 2 } } }, 'He counts it, writes a receipt and wishes everyone a pleasant watch. The hauler waits until he is gone, then pays us back in fuel and directions.'),
  C('Ask to see his permit', { st: 'honest', reward: { data: 14, xp: { security: 4 } }, risk: { chance: 45, penalty: {}, fight: 'toll' } }, 'There is a silence in which a permit fails to exist. He lets her go. He says he was thinking of moving on anyway.', 'He has one. It is on the front of the ship, and it is loading.'),
  C('Run out the guns', { st: 'bold', fight: 'toll' }, 'The corsair comes about with the air of a man interrupted at dinner.'),
  C('Log it and fold on', { st: 'practical', reward: { data: 5 } }, 'We take down his registry and pass it to Anchorage 74. The hauler\'s captain says she understands. She says it twice.')]);

E('distress', 'who_won', 'The man in the pod', [3, 5], 'grief',
  'One escape pod, asleep in the fog for four years. The man inside was a gunner at the Shoals and would like to know who won. He has not said which side he was on. You can see him notice that.', [
  C('Tell him all of it', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 14, xp: { security: 3 } } }, 'You tell him the Cordon was ordered home, and would not go. He thinks about it. "No," he says. "Idris wouldn\'t." Then he asks whether there is anything to eat.'),
  C('Take him to a ship going home', { st: 'kind', cost: { lumite: 1 }, reward: { threat: -10 } }, 'He watches the stars the whole way, checking them. At the airlock he gives {operations} the Cordon\'s old recall codes. "I don\'t suppose they\'ve changed them. He never liked change."'),
  C('Give him a bunk and time', { st: 'kind', cost: { salvage: 2 }, reward: { xp: { medical: 6 } } }, 'He sleeps ten hours, wakes, and mends the squeak in the Midwatch door without being asked. Nobody had been able to find that squeak.')]);

E('distress', 'station_six', 'Weather Station Six', [1, 2], 'humor',
  'Weather Station Six is falling into its planet and would like to apologise for the trouble. It has a crew of two. They have known for a month, but the form they were sent said that somebody was coming.', [
  C('Push it back up', { st: 'kind', cost: { lumite: 2 }, reward: { data: 14, gate: 1 } }, 'The Pathfinder puts her nose against it and leans. Two people in dressing gowns wave from the window. The forecast for the week, they tell us, is improving.'),
  C('Take the crew, leave the station', { st: 'practical', cost: { hours: 1 }, reward: { salvage: 8 } }, 'They bring one bag each and the barometer. We strip what we can. It goes down over the southern ocean at dusk and they rate it, professionally, as a light shower.'),
  C('Talk them through a burn', { st: 'practical', need: { dept: 'engineering', level: 1 }, cost: { hours: 0.5 }, reward: { salvage: 4, xp: { engineering: 4 } } }, '{engineering} asks what they have in the tanks. They look. They had the fuel all along, filed under T, for Thruster.')]);

E('distress', 'nineteen_mines', 'Nineteen mines', [2, 4], 'tension',
  'The hauler Small Mercy has drifted into a Cordon minefield and more or less stopped breathing. Nineteen mines, all asleep. One of them has just turned to look at us.', [
  C('Fly in and tow her out', { st: 'bold', reward: { salvage: 11, xp: { operations: 3 } }, risk: { chance: 40, penalty: { hull: 28 } } }, '{operations} takes us in on thrusters, backwards, at the pace of a cautious snail. We tow her out the same way. Not one of them blinks.', 'Eighteen of them stay asleep. We get her out. We bring some of the nineteenth home in the plating.'),
  C('Shoot a path', { st: 'practical', cost: { threat: 5 }, reward: { salvage: 5, xp: { security: 4 } } }, 'Two torpedoes, six mines, a flash that they will have seen from the gate, and one lane exactly as wide as a hauler. {security} had said seven, and goes back to look for the other one.'),
  C('Send the stand-down code', { st: 'honest', cost: { threat: 7 }, reward: { salvage: 9 } }, 'You know it by heart. You were the one who sent it, four years ago, and these are the first part of the Cordon ever to obey it. All nineteen switch off. We take three apart for the wiring.')]);

E('distress', 'old_call', 'Every ten minutes', [4, 5], 'grief',
  'The call is real. It is also twelve years old, and has been going round and round the dead gates ever since. A survey crew of five, giving their position, politely, every ten minutes.', [
  C('Go and find them', { st: 'kind', next: 'mess' }, ''),
  C('Answer it', { st: 'honest', reward: { data: 7 } }, 'You give our name and the date and confirm receipt. The beacon was built to stop when somebody answered. It stops.'),
  C('Hide our wake in its echo', { st: 'practical', cost: { lumite: 1 }, reward: { threat: -10 } }, 'We fold inside the signal, and it covers us completely. It works very well. Nobody mentions it at supper.')], {
  mess: { text: 'All five are in the mess, in their coats, with a hand of cards dealt. The air went quickly, {medical} says. Their survey is finished and filed, with a note asking whoever finds it to check the figures.', choices: [
    C('Check the figures', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 20 } }, 'There is one mistake, in a margin. {science} corrects it, initials it, and adds five names to the title page before our own.'),
    C('Take them home', { st: 'kind', cost: { lumite: 1 }, reward: { gate: 1, xp: { medical: 5 } } }, 'We carry them out through the front door. {medical} turns the beacon off by hand, and somebody has thought to bring the cards.')] } });

E('distress', 'livestock', 'Hauler Broad Shoulders', [1, 3], 'humor',
  'Hauler Broad Shoulders: engine fire out, everyone fine, cargo loose. The cargo is two hundred goats in free fall. Her captain is sending pictures, and work on our bridge has stopped.', [
  C('Send a boarding party', { st: 'bold', cost: { hours: 1 }, reward: { xp: { security: 7 } } }, '{security} retakes the hold in fifty minutes. The report lists four bruises, one eaten sleeve, and a commendation for bravery, awarded to a goat.'),
  C('Spin her until there is a floor', { st: 'practical', need: { slot: 'thrusters' }, cost: { lumite: 1 }, reward: { salvage: 7 } }, '{operations} nudges her bow round until down exists again. Two hundred goats arrive on it at the same moment. We are paid in hull plate and cheese.'),
  C('Offer advice and sympathy', { st: 'honest', reward: { data: 6 } }, 'The advice is hay. The captain says that the hay is also loose.')]);

/* ==================== COLONIES ==================== */
E('colony', 'tied_vote', 'Lowmoor votes', [1, 2], 'humor',
  'Lowmoor has two hundred people, one water plant, and a vote tied at a hundred each on selling it to the Guild. They have agreed that the next Navy captain through will break the tie. There is a chair for you, and bunting.', [
  C('Vote to sell', { st: 'practical', reward: { salvage: 5 } }, 'The Guild pays before the bunting is down, and a share is pressed on us. A hundred people shake your hand. The other hundred take away your teacup while there is still tea in it.'),
  C('Vote to keep it', { st: 'kind', reward: { lumite: 3 } }, 'The pump crew cheer and fill our tanks. The Guild broker packs his case, tells you it was a very good offer, and is quite right.'),
  C('Make them talk it out', { st: 'honest', cost: { hours: 1.5 }, reward: { gate: 1, data: 20 } }, 'By midnight they have split the plant into shares. Nobody had thought of it before because nobody had been that tired. You are asked, warmly, not to come back for the next one.')]);

E('colony', 'question_time', 'Question time', [1, 3], 'warmth',
  'Cairn Reach has a school of nineteen and a harvest short by a third. They ask for neither food nor money. They ask whether somebody from the ship could come down and talk to the class.', [
  C('Send Science', { st: 'kind', cost: { hours: 0.5 }, reward: { xp: { science: 6 } } }, 'The first question is how stars work. The second is whether {science} has ever been sick in a helmet. Both get honest answers.'),
  C('Go yourself', { st: 'kind', cost: { hours: 0.5 }, reward: { gate: 1, threat: -6 } }, 'A boy at the back asks why the lane through the Shoals is shut, and then tells you the way round it. His uncle flies it. His uncle is not supposed to.'),
  C('Send seed, and regrets', { st: 'practical', cost: { salvage: 4 }, reward: { lumite: 3, data: 8 } }, 'The seed goes in that same afternoon. We get nineteen letters of thanks, all of them clearly dictated, and one drawing of a helmet.')]);

E('colony', 'wrong_statue', 'The wrong captain', [2, 4], 'humor',
  'Fenwick Deep has put up a statue of you. It is a handsome piece of work, and it is of somebody else entirely. They were going to unveil it without you. Now here you are, and they are so pleased.', [
  C('Give the speech', { st: 'kind', cost: { hours: 0.5 }, reward: { lumite: 4 } }, 'You thank them for the likeness. The foundry fills our tanks. {security} takes a picture of the two of you side by side, and will not say where it has gone.'),
  C('Tell them, gently', { st: 'honest', reward: { salvage: 4 } }, 'There is a silence. The mason says that he had thought the nose was brave. They vote to keep it and change the plaque, and it now reads PATIENCE.'),
  C('Find out who it is', { st: 'honest', cost: { hours: 1 }, reward: { data: 18, xp: { science: 2 } }, say: ['science', 'It\'s a very good nose, whoever\'s it was.'] }, 'Her name was Edda Marsh. She flew medicine in through the blockade seven times and never gave her name, so the mason had to guess. Now he can cut it in.')]);

E('colony', 'night_shift', 'The night shift', [3, 5], 'tension',
  'Nettle II mines lumite, and the night shift has sat down in the tunnel. The day shift gets the good drills. Both sides want the Navy to tell the other one to be reasonable, and meanwhile the ore is just lying there.', [
  C('Back the night shift', { st: 'kind', cost: { threat: 4 }, reward: { lumite: 4 } }, 'They come up at dawn, black to the elbows, and load our tanks themselves before anyone can object. The mine office objects, on an open channel, for some time.'),
  C('Back the mine office', { st: 'practical', reward: { salvage: 5 } }, 'The office pays promptly. The night shift goes back down with the old drills. As we leave they turn their lamps off, one at a time, all along the tunnel.'),
  C('Mend the old drills', { st: 'practical', cost: { salvage: 4 }, reward: { lumite: 3, xp: { engineering: 4 } } }, '{engineering} has six of them running by noon. The day shift asks, a little stiffly, whether theirs could be looked at too.')]);

E('colony', 'nine_days', 'Nine days of food', [2, 4], 'tension',
  'Brisk II has sixty people, nine days of food, and a convoy that was due a month ago. They tell us that first, and then they offer us supper. {Hunter} is not far behind.', [
  C('Leave them our stores', { st: 'kind', cost: { salvage: 5 }, reward: { gate: 1, xp: { operations: 6 } } }, 'The galley gives up the frozen fish and the good flour. The colony clerk insists on writing a receipt, and pays with a chart that has the gate marked on it.'),
  C('Go and look for the convoy', { st: 'bold', cost: { hours: 1.5 }, reward: { salvage: 10 } }, 'It is a short way off, broken open, most of the grain still good. We tow it in. Sixty people stand on the landing field in their coats and do not say very much. We keep the scrap.'),
  C('Radio for a relief ship', { st: 'practical', cost: { threat: 5 }, reward: { data: 14 } }, 'Anchorage 74 can have one there in nine days. The clerk does the sum again. She says that will do, if nobody is greedy about breakfast.')]);

E('colony', 'cordon_town', 'Marrow Cay', [3, 5], 'mystery',
  'Marrow Cay still flies the Ninth Cordon\'s flag. The garrison left years ago, but the town kept the flag, the curfew, and the habit of being safe. The harbourmaster has one hand on an alarm he would rather not use.', [
  C('Ask what the Cordon did here', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 16 } }, 'Stopped the raids, he says. He would take a curfew over his brother\'s boat coming home empty. You don\'t have an answer to that, and he is decent enough not to wait for one.'),
  C('Buy fuel and go', { st: 'practical', cost: { salvage: 3 }, reward: { lumite: 4 } }, 'He charges us the fair price, to the gram, and stamps the receipt with an eagle that nobody has used in four years.'),
  C('Ask him to take the flag down', { st: 'bold', reward: { gate: 1, threat: -8 }, risk: { chance: 40, penalty: { threat: 10 } } }, 'He does it himself, folds it properly, and keeps it. Then he tells you when the pickets come by. "They were good lads," he says. "I\'d like that known."', 'His hand comes down before you have finished the sentence. He says he is sorry, and he is, and the siren goes for ten minutes.')]);

E('colony', 'two_captains', 'A wedding on Juniper Gap', [1, 3], 'warmth',
  'Two hauler captains, rivals for twenty years, are getting married on Juniper Gap. Each crew insists that its own captain should perform the ceremony. The solution has just arrived in orbit. It is you. There is cake.', [
  C('Marry them', { st: 'kind', cost: { hours: 1.5 }, reward: { lumite: 3, salvage: 5 } }, 'You read the vows in the order they are written, which turns out to have taken a fortnight to negotiate. Both crews cry, and each accuses the other of it.'),
  C('Marry them by radio', { st: 'practical', cost: { hours: 0.5 }, reward: { xp: { operations: 6 } } }, 'Short, crackly and legal. There is a delay on the line, so they say "I do" before you have asked. {operations} rules that it counts.'),
  C('Send a present instead', { st: 'practical', cost: { salvage: 3 }, reward: { gate: 1, data: 14 } }, 'A good torque wrench, in a ribbon. They argue over it at once, happily, and send back two slices of cake and the gate\'s bearing on a napkin.')]);

E('colony', 'caretaker', 'The caretaker', [3, 5], 'grief',
  'Harrow\'s Light was evacuated eight years ago. Nobody told the caretaker machine. It has kept forty beds made, it is very glad to see us, and it has noticed that we are looking at the machinery.', [
  C('Stay the night', { st: 'kind', cost: { hours: 1 }, reward: { hull: 50 } }, 'Everyone sleeps, in turns, in a made bed. By the end of the watch the caretaker has patched the hull, polished the ring, and left a mint on the helm.'),
  C('Take what we need', { st: 'practical', cost: { hours: 1 }, reward: { part: 1 }, say: ['engineering', 'Good part. I\'d rather not talk about it.'] }, 'It holds the lamp for us while we work.'),
  C('Find it a new post', { st: 'kind', cost: { salvage: 4 }, reward: { data: 14, xp: { engineering: 5 } } }, 'There is a hospital on Lantern that is short of hands. The caretaker asks how many beds. Three hundred, you tell it. It is packed in four minutes.')]);

E('colony', 'small_court', 'A small court', [2, 4], 'tension',
  'A boy of sixteen cut the power line to sell the copper, and the clinic went dark for an hour. Nobody died. Nobody agrees what to do with him either. They have asked the Navy, because the Navy will be gone in the morning.', [
  C('Have him mend it', { st: 'practical', cost: { hours: 0.5 }, reward: { xp: { engineering: 6 } } }, '{engineering} stands over him for the first joint and not for the second. The new line is better than the one he cut. The clinic asks if they can keep him.'),
  C('Buy the clinic a new line', { st: 'kind', cost: { salvage: 5 }, reward: { lumite: 2, xp: { medical: 6 } } }, 'It has a spare wound beside it, for next time. The boy\'s mother walks out to the ship with a can of lumite and will not carry it home again.'),
  C('Offer him a berth', { st: 'bold', reward: { xp: { operations: 7 } }, risk: { chance: 30, penalty: { salvage: 7 } } }, 'Deckhand, third class. His first question is who did our wiring, and his second is whether they were in a hurry.', 'He is polite, quick, and gone by the second watch. So is a crate of fittings. He has left a note of what he took, itemised.')]);

E('colony', 'bees', 'Bees in B flat', [1, 3], 'humor',
  'Ivory Shoal\'s bees have moved into the landing beacon. It now hums in B flat, and no freighter can find the field. The beekeeper is away. The beekeeper, says the mayor, is always away.', [
  C('Move the bees by hand', { st: 'kind', cost: { hours: 0.5 }, reward: { xp: { medical: 6 } } }, '{medical} does it with a sheet and a great deal of confidence. Fourteen stings. We are given a jar, and nobody else may touch the jar.'),
  C('Build them a new beacon', { st: 'practical', cost: { salvage: 4 }, reward: { lumite: 3, xp: { engineering: 3 } } }, 'The bees keep the old one. The first freighter down in a month is carrying lumite and is delighted to see a field.'),
  C('Guide the freighters in', { st: 'practical', cost: { hours: 1 }, reward: { salvage: 8 } }, 'We talk six of them down, one after another. The bees join in on the long vowels. Each skipper leaves something on the pad for us.')]);

E('colony', 'last_house', 'The last house', [5, 5], 'mystery',
  'There is one house on the Sill, and a woman in it called Oda who sells tea to nobody. Kael\'s whole fleet went by last week, she says, very quietly. One of them came in and paid for a pot, and then did not drink it.', [
  C('Ask about the one who paid', { st: 'honest', reward: { gate: 1, data: 6 } }, 'Tall, grey, stood up the entire time. He asked whether the road got better further on. She had to tell him that it isn\'t a road.'),
  C('Stay for the tea', { st: 'kind', cost: { hours: 1 }, reward: { hull: 50 } }, 'It is the best tea in five sectors. While we drink it her nephew, who turns out to be a dockyard, sees to the plating.'),
  C('Offer her a berth home', { st: 'kind', cost: { lumite: 1 }, reward: { data: 24 } }, 'She laughs until she has to sit down. Home is the chair by the window. She gives us her window log instead, thirty years of it, every ship and what they had with their tea.')]);

/* ==================== UNREGISTERED SIGNALS ==================== */
E('signal', 'countdown', 'Counting down', [2, 5], 'mystery',
  'Someone is reading numbers on an open channel, very calmly, backwards. We came in at four hundred and twelve. {security} has asked for the shields, politely, twice.', [
  C('Go in before it reaches zero', { st: 'bold', reward: { part: 1 }, risk: { chance: 45, penalty: { hull: 24 } } }, 'At zero a locker springs open and a child\'s voice, long ago, says, "Coming, ready or not." It is full of somebody\'s extremely good spare parts.', 'At zero it goes off. As signals go, it had been fairly clear.'),
  C('Wait it out from here', { st: 'practical', reward: { salvage: 4 } }, 'At zero there is a small bang, with nobody near it. At minus one a second voice says, "Oh, well." We help ourselves to the scrap.'),
  C('Jam it', { st: 'practical', need: { slot: 'sensors' }, cost: { lumite: 1 }, reward: { threat: -9 } }, 'Silence. Then, some way off in the dark, a set of engines nobody had mentioned starts up and leaves in a hurry.')]);

E('signal', 'free_coffee', 'Free coffee', [1, 5], 'warmth',
  'The beacon says FREE COFFEE, which is how {security} knows that it\'s a trap. The old man who runs it says people always think so. He has had eight visitors in a year, and three of them shot at him.', [
  C('Have the coffee', { st: 'kind', cost: { hours: 0.5 }, reward: { lumite: 4 } }, 'It is coffee. It is only ever coffee. When we get back to the ship our tanks are fuller than we left them, and he is waving from the window.'),
  C('Have it with the shields up', { st: 'practical', cost: { hours: 0.5 }, reward: { xp: { security: 6 } } }, 'He brings a chair for {security}, and a second cup in case the sidearm would like one. {security} drinks both. It is not discussed.'),
  C('Make him a better sign', { st: 'honest', cost: { salvage: 3 }, reward: { gate: 1, data: 12 } }, 'It now says COFFEE. REALLY. He gives us his visitors\' book, with everybody\'s heading written beside their names.')]);

E('signal', 'wrong_buyer', 'The wrong buyer', [1, 3], 'tension',
  'We have been taken for somebody else. A nervous voice wants to know if we have brought the money for "the thing from the convoy", and gives a dock number. It is a bad line, and he has not asked who we are.', [
  C('Go and be the buyer', { st: 'bold', next: 'dock' }, ''),
  C('Tell him who we are', { st: 'honest', reward: { salvage: 10 }, risk: { chance: 45, penalty: {}, fight: 'wrecker' } }, 'The line goes dead, and so do their running lights. They have left the goods on the dock and, by the look of it, one shoe.', 'There is a muffled conversation. Somebody says, "Well, now we have to." They sound as sorry about it as we are.'),
  C('Record it and pass it on', { st: 'practical', reward: { data: 9 } }, 'Anchorage 74 will have it by morning. The voice is still asking whether we are there when we go.')], {
  dock: { text: 'The dock is one lamp and two people in good coats. The thing from the convoy is under a sheet. "You\'re not Dray," says one of them. "Dray\'s taller," agrees the other, though he sounds unsure of it.', choices: [
    C('Stand up straighter', { st: 'bold', reward: { part: 1 }, risk: { chance: 40, penalty: {}, fight: 'wrecker' } }, '"There he is," says the second one, relieved. They help you carry it. One of them asks after Dray\'s mother, and you tell him that she is much the same.', '"Dray," says the first one slowly, "has a beard."'),
    C('Put the money on the table', { st: 'practical', cost: { salvage: 7 }, reward: { part: 1 } }, 'Nobody is anyone\'s idea of Dray after that. They count it twice, and the convoy\'s lost cargo goes back to being Navy property.'),
    C('Remember another appointment', { st: 'practical', reward: { data: 5 } }, 'You back out, politely, with a good look at both coats. "Told you he was taller," somebody says as the hatch shuts.')] } });

E('signal', 'worried_light', 'The worried lighthouse', [1, 3], 'humor',
  'An automatic lighthouse is warning us about rocks. There are no rocks. There were, {science} finds, until a salvage crew took them in the spring, and the lighthouse has been worrying about it ever since.', [
  C('Update its charts', { st: 'kind', reward: { data: 8 } }, 'It checks, and checks again, and says NO HAZARDS for the first time in forty years. It says it several more times. We think it likes the sound.'),
  C('Ask what else it has seen', { st: 'practical', need: { slot: 'sensors' }, cost: { hours: 0.5 }, reward: { gate: 1, threat: -6 } }, 'Everything, in order, with opinions. It does not care for the pickets, who come through on the hour without dipping their lights.'),
  C('Take the lamp', { st: 'practical', cost: { threat: 4 }, reward: { lumite: 3 } }, 'Three good cells. It goes on warning people in the dark. Mostly, now, about us.')]);

E('signal', 'return_trip', 'For the return trip', [2, 4], 'mystery',
  'Three torpedoes in a net, tied to a rock, with a tag on them: FOR THE RETURN TRIP. PLEASE. The tag is two years old. The knots are good.', [
  C('Take all three for parts', { st: 'practical', reward: { salvage: 8 }, risk: { chance: 30, penalty: { salvage: 8 } } }, 'Nobody comes. {security} coils the net and hangs it back on the rock, empty and very tidy.', 'The owners turn up while we are loading, four people in one suit\'s worth of patches. We give it all back, and pay for the fright.'),
  C('Drain one, leave payment', { st: 'honest', cost: { salvage: 2 }, reward: { lumite: 4 } }, 'We are tying the payment in when the net shifts and shows a fourth. So they had a spare. We drain that too, and pay for it.'),
  C('Leave them, add supplies', { st: 'kind', cost: { salvage: 2 }, reward: { gate: 1, xp: { security: 4 } } }, 'Rations, a lamp, dry socks. While {security} is redoing the knots a bearing turns up, scratched into the rock: their way home, and past our gate.')]);

E('signal', 'courteous_buyer', 'A courteous buyer', [3, 5], 'mystery',
  'The signal has no origin, no name, and lovely manners. It would like to buy our last three days of sensor logs and has named a fair price. It mentions, in passing, the dent in our ring.', [
  C('Sell it the logs', { st: 'practical', cost: { data: 12, threat: 6 }, reward: { salvage: 11 } }, 'The payment is in cargo bay two before you have finished nodding. The bay was locked. It still is.'),
  C('Sell it different logs', { st: 'bold', need: { dept: 'science', level: 1 }, reward: { salvage: 9 }, risk: { chance: 35, penalty: { threat: 12 } } }, '{science} invents three very dull days. The buyer thanks us for our candour, and somebody, somewhere, goes to watch an empty patch of sky.', '"Charming," it says. "You have a gift." It pays nothing. An hour later every Cordon channel is discussing our heading.'),
  C('Ask who is calling', { st: 'honest', reward: { data: 5, xp: { security: 3 } } }, '"A friend," it says. And then, after just long enough: "Of somebody\'s."')]);

E('signal', 'choir', 'The choir in the fog', [3, 3], 'wonder',
  'In the fog, a dozen voices are holding a single chord. It is a monastery ship. Her sensors died in the spring and she has been steering by the echo ever since, five months of it, in shifts. The basses have asked for a word about that.', [
  C('Mend their sensors', { st: 'kind', cost: { salvage: 4 }, reward: { data: 14, xp: { science: 4 } } }, 'The array comes up and the chord stops, and nobody quite knows what to do with the quiet. Then they sing one more, this time because they want to.'),
  C('Sing back', { st: 'bold', cost: { hours: 0.5 }, reward: { gate: 1, threat: -6 } }, 'The Pathfinder is not a good choir. She is, however, four hundred and ten people, and the echo comes back with half the sector drawn on it.'),
  C('Follow along behind them', { st: 'practical', cost: { lumite: 1 }, reward: { threat: -10 } }, 'Anything listening for us hears hymns. {operations} is still humming at the end of the watch, and has been asked about it.')]);

E('signal', 'mailbag', 'Post for the Rearguard', [2, 4], 'warmth',
  'A sealed mailbag on a buoy, addressed to the crews of the Rearguard. Letters from home, by the weight of it. The Cordon has not had a mail ship in two years. Somebody has been doing this on their own.', [
  C('Deliver it to a picket', { st: 'kind', reward: { threat: -16 }, risk: { chance: 35, penalty: {}, fight: 'cordon' } }, 'The picket takes the bag and does not fire. A minute later it is no longer on the scope. Nobody reports seeing us, that day or the next.', 'The picket takes the bag. Then its captain says, not very steadily, that he has standing orders.'),
  C('Read it for patrol dates', { st: 'practical', cost: { hours: 0.5 }, reward: { threat: -11 } }, 'Births, a new roof, a dog. And in four of the letters, the same rendezvous. {security} seals them all up again so carefully that you cannot see the join.'),
  C('Leave it where it is', { st: 'honest', reward: { data: 7 } }, 'We straighten the buoy, which was listing. On the way out we pass a very small ship coming the other way with its lights off, and are careful not to notice it.')]);

E('signal', 'kiosk', 'Still trading', [4, 5], 'humor',
  'Eight years after everybody left, the refreshment kiosk on this lane is still trading. It accepts salvage. It has one item left, and store policy is that it cannot say what it is before purchase.', [
  C('Buy the item', { st: 'bold', cost: { salvage: 5 }, reward: { part: 1 }, risk: { chance: 30, penalty: {} } }, 'It is a ship\'s part, boxed, with its warranty card. The kiosk regrets that the warranty has expired.', 'It is a sandwich. It is eight years old. The kiosk thanks us for our custom.'),
  C('Give it a kick', { st: 'practical', reward: { lumite: 4 }, risk: { chance: 40, penalty: { hull: 14 } } }, 'Something drops in the works, and then four lumite cells roll out, one after another, like change.', 'The kiosk has been kicked before. The kiosk has made arrangements.'),
  C('Leave a good review', { st: 'kind', reward: { data: 7 } }, 'Five stars. The lights dim for a moment, which according to the manual is gratitude.')]);

E('signal', 'three_who_left', 'Three who left', [3, 5], 'tension',
  'Three Cordon crew in a borrowed picket boat, hiding for a week. They won\'t cross the edge with the Warden. They will not say a word against him either, and would like that understood before we start.', [
  C('Fuel them for home', { st: 'kind', cost: { lumite: 2 }, reward: { threat: -14 } }, 'They leave us the picket codes, neatly written out. The youngest asks what she should tell people at home. You say that she could start with hello.'),
  C('Offer them berths', { st: 'bold', cost: { threat: 5 }, reward: { xp: { engineering: 5, security: 3 } } }, 'Two take the offer. They are good. They call you "sir" exactly the way he taught you to, and it takes everyone a few days to stop hearing it.'),
  C('Ask about his flagship', { st: 'honest', cost: { hours: 0.5 }, reward: { data: 18 } }, 'They look at each other. "Her screens are the best he could steal," says the oldest at last. "Her stern\'s the best he could afford. Don\'t tell him we said."')]);

E('signal', 'move_forty', 'Move forty', [1, 4], 'wonder',
  'The signal is a chess move. This beacon has been playing all comers since before the blockade, one move to each passing ship, and the game has reached move forty. White is in trouble. We appear to be White.', [
  C('Give up the queen', { st: 'bold', reward: { data: 22 }, risk: { chance: 50, penalty: {} } }, 'The beacon takes four minutes to reply. Then it sends its whole library of games, two thousand of them, and the word GOOD.', 'It takes the queen. It takes her so quickly that it may have been waiting since move twelve. Somebody else will have to live with that.'),
  C('Move a pawn', { st: 'practical', reward: { data: 10 } }, 'One square, nothing lost, nobody\'s fault. The beacon logs it and wishes us fair lanes. Whoever comes through next will have a worse day than we did.'),
  C('Study the whole game', { st: 'honest', cost: { hours: 1 }, reward: { xp: { science: 7 } } }, '{science} finds the mistake at move eleven, played by a hauler called Halloran, with a note: "Wren says the horse." The horse was wrong. We move the rook.')]);

E('signal', 'lost_property', 'Lost property', [1, 5], 'humor',
  'A buoy marked LOST PROPERTY has been gathering it for thirty years. There are umbrellas. There are forty-one single gloves, a cello, and a box with the Pathfinder\'s name on it, dated next week.', [
  C('Open our box', { st: 'bold', reward: { part: 1 }, risk: { chance: 45, penalty: { threat: 12 } } }, 'It holds a part we do not need yet, and a note in your handwriting: "You\'re welcome. Remember to put it back." We make a note to remember.', 'It holds one glove and a small transmitter, already on. The glove makes forty-two.'),
  C('Borrow the cello', { st: 'kind', cost: { hours: 0.5 }, reward: { xp: { operations: 6 } } }, 'It turns out that {operations} plays. Nobody had ever asked. It is returned the same night, tuned, with a glove for the collection.'),
  C('Hand something in', { st: 'honest', cost: { salvage: 3 }, reward: { lumite: 3, data: 8 } }, 'We have a crate that was never ours. The buoy issues a ticket, consults its shelves, and gives us three lumite cells left by a ship that has not been back since the blockade.')]);

/* ==================== THE SIX PEOPLE ====================
   Four story beats each, played in order across Runs, then a quiet call with a rotating detail. `later` is what they open with next time,
   because of what you chose. Relationship: 0 stranger, 1 known, 2 friend. It changes the words, never the size of a reward. */
const PEOPLE = {
  halloran: { name: 'Halloran', who: 'HALLORAN · HAULER LONG HAUL', face: { kind: 'outpost', species: 'human', seed: 4, col: '255,205,117' }, sectors: [1, 4], node: 'distress',
    first: '"Fair lanes, Pathfinder. Halloran, hauler Long Haul. Thanks for stopping. Not many do."',
    hello: [['"Pathfinder, is it? Halloran, Long Haul. We\'ve met. I was the one talking."', '"Fair lanes, Captain. Halloran. I\'ll be quick. I won\'t, but I\'ll try."'],
      ['"Captain! Kettle\'s on, if you\'ve got a minute. Wren wants to know whether your ship has a cat."', '"There you are. I said to Wren, that\'ll be them, nobody else brakes like that."', '"Captain! Good. I was just telling the kettle about you."'],
      ['"Captain! Sit, sit. I know you can\'t sit, it\'s a radio. Sit anyway."', '"She\'s kept your chair free. It\'s a crate. But nobody else is allowed on it."', '"I had something to tell you and now you\'re here I\'m just pleased."']] },
  brava: { name: 'Brava', who: 'BRAVA · BROKER, BRANDT\'S REST', face: { kind: 'trader', species: 'human', seed: 11 }, sectors: [1, 4], node: 'base',
    first: '"Captain. Everything here has a price, even the weather. What are you buying?"',
    hello: [['"Pathfinder. You have an account here. There is nothing in it."', '"Captain. The chair is free. The conversation is metered."'],
      ['"You again. I\'ve put you down as honest. It\'s bad for business, so don\'t tell anyone."', '"Captain. I had a customer in that chair. He has remembered an appointment."', '"You\'re early. I\'ve marked it as interest."'],
      ['"Take the chair. No, don\'t thank me. It ruins the arithmetic."', '"I\'ve closed the stall for ten minutes. That costs me four marks. I thought you should know the figure."', '"Captain. I have stopped pricing your visits. The column was becoming ridiculous."']] },
  marit: { name: 'Elder Marit', who: 'ELDER MARIT · ORYN', face: { kind: 'outpost', species: 'human', seed: 23, col: '167,240,112' }, sectors: [2, 5], node: 'colony',
    first: '"You\'re the Navy. Please sit. There\'s soup. We\'ll talk after you\'ve eaten."',
    hello: [['"You came back. I\'m sorry, the table\'s not laid. Sit, please."', '"Captain. There\'s bread today. I\'m sorry about the corners."'],
      ['"The beans came up. I know it\'s a small thing to report. I wanted you to know."', '"Captain. Eat first. I\'ve kept some back, in case it was you."', '"I saw your lights and put another bowl out. I hope that wasn\'t forward."'],
      ['"There you are. I\'ve stopped apologising for the soup. The children have asked me to."', '"Your bowl is the blue one. We don\'t let anybody else have it."', '"You look tired, Captain. No, don\'t explain. Eat."']] },
  vael: { name: 'Commodore Vael', who: 'COMMODORE VAEL · ANCHORAGE 74', face: { kind: 'cordon', species: 'human', seed: 5, col: '148,176,194' }, sectors: [1, 3], node: 'base',
    first: '"Captain. Vael, Anchorage 74. For the record, I asked for four ships. You are the response."',
    hello: [['"Captain. Commodore Vael." She is standing. You can hear it.', '"Pathfinder. Anchorage 74. Your last report was brief. For the record, I liked it."'],
      ['"Command wants a report by the bell. I\'ll tell you what\'s in it and what I\'d put instead."', '"Captain. I have eleven memos and you. I am taking you first."', '"Captain." The scrape of a chair as she gets up. "Good. I was reading."'],
      ['"I\'ve sent your request up as urgent. For the record, I wrote \'urgent\' in my own hand."', '"Captain. I\'m told that I smiled when they announced you. The record will not show it."', '"Good. Somebody who finishes sentences. Go ahead, Captain."']] },
  sorel: { name: 'Sorel-Vey', who: 'SOREL-VEY · THESSINE SURVEYOR', face: { kind: 'outpost', species: 'thessine', seed: 8, col: '115,239,247' }, sectors: [2, 5], node: 'mystery',
    first: '"You are late by eleven minutes, which I find reassuring. Please state what you wish to measure."',
    hello: [['"Pathfinder. I have you listed as a source of error. That is not an insult. Error is most of the data."', '"You are the Navy ship. Please hold still."'],
      ['"Captain. You are four minutes early. I have adjusted the expected value."', '"You have changed your fold coil, or your mood. The harmonics are different."', '"I was about to be interrupted. Now I have been. Good."'],
      ['"I thought about your last answer for six days. It was better than my model."', '"Captain. I heard you decelerate, and I made tea. I am told this is the correct order."', '"You are on time. I had allowed for lateness and now I have a spare minute. Please talk."']] },
  torg: { name: 'Captain Torg', who: 'CAPTAIN TORG · AHS LAST WORD', face: { kind: 'outpost', species: 'ashkar', seed: 9, col: '239,125,87' }, sectors: [2, 5], node: 'hostile',
    first: '"Pathfinder. State your business, and state it as if you meant it."',
    hello: [['"You. I remember you. I have not decided how."', '"Pathfinder. You are still flying. Explain."'],
      ['"You are barely adequate. Continue."', '"Ha. They told me you were dead. I said you were not competent enough to die."', '"Pathfinder. Your formation is terrible. You are one ship. It is impressive."'],
      ['"I owe you two debts. I will pay one now. Do not argue, I am in a good mood."', '"My crew stood up when they heard your name. I have told them to stop. They have not."', '"You look awful. Come closer, so I can see it properly."']] }
};
const PV = (who, beat, name, text, choices) => EVENTS.push({ id: who.slice(0, 3) + '_' + beat, kind: 'person', who, beat, name, sectors: PEOPLE[who].sectors, tone: 'person', text, choices });
const PQ = (who, name, texts, choices) => EVENTS.push({ id: who.slice(0, 3) + '_quiet', kind: 'person', who, beat: 0, name, sectors: PEOPLE[who].sectors, tone: 'person', text: texts[0], texts, choices });

/* ---- Halloran: Wren's drawings, and a goose ---- */
PV('halloran', 1, 'Halloran and the coil', '"It\'s the fold coil. It\'s making a noise like the goose at Brandt\'s Rest. That\'s a story, but you\'re busy. My daughter Wren\'s aboard. She\'s drawing your ship out of the window. You\'ve got six engines so far."', [
  C('Mend his coil', { st: 'kind', rel: 2, cost: { salvage: 4 }, reward: { lumite: 4 }, later: '"Captain! That coil\'s purring. And I never did finish about the goose."' }, '{engineering} has it running by supper. He pays in lumite and tells us half of the story about the goose, and then he notices the time.'),
  C('Talk him through the repair', { st: 'practical', rel: 1, cost: { hours: 0.5 }, reward: { xp: { engineering: 6 } }, later: '"I\'ve still got your manual, Captain. There\'s jam on it. That was Wren. Mostly Wren."' }, 'It takes half an hour, twenty minutes of it goose. The coil catches. Through the window somebody small holds up a sheet of paper and points at us, then at it.'),
  C('Wish him luck', { st: 'practical', rel: -1, reward: { data: 7 }, later: '"Fair lanes. Short hail today, I\'m running behind."' }, '"No, no, you get on," he says. "We\'ll manage. We generally do." He stays on the line a moment longer, in case.')]);
PV('halloran', 2, 'Halloran\'s route', '"Somebody sold my route. The whole flight plan, right down to the berth. I found it on a broker\'s board, marked down. I wouldn\'t mind so much, but it had Wren\'s birthday on it, because we were stopping for a cake."', [
  C('Fly alongside for a while', { st: 'kind', rel: 2, cost: { hours: 1 }, reward: { salvage: 6, xp: { security: 4 } }, later: '"I slept, that night you flew alongside. First time in a month. Wren says you snore, but I think that\'s your engines."' }, 'Nothing comes for him. Two sets of engines sit at the edge of the scope for an hour, count us, and think better of it.'),
  C('Write him a false plan to sell', { st: 'bold', rel: 2, cost: { data: 8 }, reward: { threat: -11 }, later: '"They bought it! They bought the fake one! They\'ve been sat behind a moon since Tuesday, waiting for my turnips!"' }, 'It is a beautiful plan, full of tempting moons. He sells it back to the same board. {Hunter}, it seems, reads the board too.'),
  C('Tell him to change lanes', { st: 'practical', rel: 0, reward: { data: 7 }, later: '"I changed lanes, like you said. Cost me a week. Safe, though. I\'ll give you safe."' }, 'He had thought of that. He thanks us anyway, and asks what sort of cake we would have had.')]);
PV('halloran', 3, 'Wren\'s third drawing', '"She\'s done you again. Two engines, she\'s been looking you up. There\'s a row of little people in the windows and she wants to know which one\'s the doctor. And I\'ve got the end of the goose story, if you have ten minutes."', [
  C('Hear about the goose', { st: 'kind', rel: 2, cost: { hours: 0.5 }, reward: { salvage: 6 }, later: '"I\'ve told that goose story four times since, and it\'s never gone so well. You\'re a good listener. Or you\'d muted me."' }, 'The goose, it turns out, was the harbourmaster. It does make sense when he tells it. He sends the drawing over with a crate he says was never his.'),
  C('Name the crew for her', { st: 'honest', rel: 2, cost: { hours: 0.5 }, reward: { lumite: 4 }, later: '"She\'s got all your crew on the wall now, Captain, with their names. She\'s done you with a hat. Do you have a hat?"' }, 'You go along window by window. A pencil scratches at the other end, and twice a small voice corrects your spelling.'),
  C('Explain that you can\'t stop', { st: 'practical', rel: -1, reward: { threat: -4 }, later: '"No goose this time, don\'t worry. I\'ve written it down for you. It\'s only nine pages."' }, '"Course. Course you can\'t," he says. "I\'ll post it on. The picture, I mean. The goose will keep."')]);
PV('halloran', 4, 'Seven Pathfinders', '"Now don\'t say anything, Captain. I\'ve got six haulers here, all running dirty, all with their transponders set to say Pathfinder. Give us the word and {hunter} can go and chase somebody\'s turnips. I owe you one. You\'ll say I don\'t."', [
  C('Give the word', { st: 'bold', rel: 1, reward: { threat: -13 }, later: '"They had old Pel for an hour, {hunter} did. He gave them turnips. They paid him!"' }, 'Seven Pathfinders scatter in seven directions. One of them has a cat painted on it.'),
  C('Keep them out of it', { st: 'kind', rel: 2, reward: { lumite: 3 }, later: '"They\'re still a bit sore with you, the lads. They\'d painted the names on and everything."' }, '"Thought you\'d say that," he says, and they each send over what lumite they can spare. He asks if they can keep the name on for the run home. Just the one night.'),
  C('Ask them to carry post instead', { st: 'practical', rel: 1, cost: { hours: 0.5 }, reward: { gate: 1, salvage: 5 }, later: '"All your letters got there, Captain. One lady gave me a pie for you. I should tell you now that the pie didn\'t get there."' }, 'Four hundred and ten letters home, seven ways. In return we get every lane they know, drawn on the back of a turnip invoice.')]);
PQ('halloran', 'Halloran calls', ['"Nothing to report, Captain. I just like knowing someone\'s out here. Wren\'s put a cat in the captain\'s chair. I told her you\'d have words about that."', '"She\'s got as far as deck nine. She wants to know what\'s on deck nine. I said it was secret, and now there\'s a dragon on it."', '"She\'s sold one, Captain. A drawing of you. To Brava, at Brandt\'s Rest, for actual money. I had to sit down."', '"She\'s taller than the hatch lever. I only noticed because she opened it."'], [
  C('Stay for a cup of tea', { st: 'kind', rel: 1, cost: { hours: 0.5 }, reward: { lumite: 4 } }, 'You drink yours and he drinks his, some thousands of kilometres apart. He tops up our tanks on his way out, as if we wouldn\'t notice.'),
  C('Trade him some charts', { st: 'practical', rel: 1, cost: { data: 7 }, reward: { gate: 1, salvage: 4 } }, 'He gives us the haulers\' way to the gate, which has two extra corners in it and a very good pie shop.'),
  C('Fair lanes, Halloran', { st: 'practical', rel: 0, reward: { data: 7 } }, '"And a quiet watch, Captain." He leaves the channel open just long enough for somebody to shout goodbye.')]);

/* ---- Brava: the ledger, and the column she never collects ---- */
PV('brava', 1, 'Brava\'s question', 'Her stall is one desk, one lamp, and a ledger as thick as a door. "Last spring a man bought an ore ledger from me and paid too much for it. I know his name. I have lumite to sell as well. The lumite is cheaper."', [
  C('Pay for the name', { st: 'bold', rel: 1, cost: { salvage: 5 }, reward: { threat: -13, data: 8 }, later: '"That name you bought. He has left the business. I sent flowers. I sent you the bill for the flowers."' }, 'She writes it down, lets you read it, then burns the paper in the lamp. He sells sailing times to the Cordon. By evening he is selling nothing.'),
  C('Buy the lumite', { st: 'practical', rel: 1, cost: { salvage: 3 }, reward: { lumite: 4 }, later: '"Last time you paid the marked price and did not argue. I was upset for days."' }, 'You pay what the card says. She looks at the money, then at the card, then at you, as if one of you had been misprinted.'),
  C('Look at how he paid her', { st: 'honest', rel: 2, cost: { hours: 0.5 }, reward: { xp: { security: 6 } }, later: '"The forged notes. I have framed one. It hangs where I can see it when I\'m feeling clever."' }, '{security} holds one of his notes up to the lamp, and then a second. All forged. Brava reads the number twice. She does not say thank you. She says, "Sit down."')]);
PV('brava', 2, 'Four crates short', 'Her lamp is off, to save the cell. "A creditor is coming at noon to count my stock, and I am four crates short of what I told him. I need four crates until one o\'clock. Name your price. I would take it kindly if you were quick."', [
  C('Lend her the crates', { st: 'kind', rel: 2, cost: { hours: 1 }, reward: { salvage: 8 }, later: '"The four crates. You named no price, so I had nowhere to write it. I have opened a column for debts I don\'t collect."' }, 'The creditor counts, sniffs, and goes. The crates come back at one o\'clock exactly. There is a fifth one with them, which neither of you mentions.'),
  C('Lend them at a fair rate', { st: 'practical', rel: 1, reward: { salvage: 4 }, later: '"You charged me four per cent, at noon, on a bad day. It was the correct rate. I was very nearly moved."' }, 'Four per cent. She checks it, nods, and pays on the stroke of one. "That," says Brava, "is how it should be done," and it is hard to tell if she is angry.'),
  C('Stay out of it', { st: 'honest', rel: -1, reward: { data: 7 }, later: '"Noted, last time. I keep a column for that. It\'s a short column."' }, '"Of course," she says. She has begun taking things down from her own shelf and putting them in a box marked STOCK. One of them is the kettle.')]);
PV('brava', 3, 'The page without figures', 'She turns the ledger round. This page has no figures on it, only thirty-one names in four different inks. "Crews that did not arrive. I sold some of them their last lumite. I can\'t make the page balance. I have tried it three ways."', [
  C('Search our logs for them', { st: 'kind', rel: 2, cost: { hours: 0.5 }, reward: { data: 16 }, later: '"Twenty-seven names now. I looked this morning. I find that I look every morning."' }, 'We find four of them. Alive, all four, and one of them married. She strikes the names out with a ruler, very straight, and has to do the last one again.'),
  C('Give her the ones you know', { st: 'honest', rel: 2, reward: { xp: { medical: 4 } }, later: '"Your nine names are in the book. In ink. I wanted you to know that it was ink."' }, 'You have nine. She takes them down one by one. It is the only time you have seen her write anything without a number beside it.'),
  C('Do some business', { st: 'practical', rel: 0, cost: { salvage: 3 }, reward: { lumite: 4 }, later: '"You let me change the subject, last time. That was either tact or haste. I\'ve filed it under tact."' }, 'She turns the page back and quotes a price in her ordinary voice. It is a good price. Her hand stays on the book.')]);
PV('brava', 4, 'A correction', '"There is a box on the counter with your registry on it. Don\'t open it while I\'m looking. It is not a present. It is a correction to the accounts."', [
  C('Open it while she\'s looking', { st: 'bold', rel: 1, cost: { hours: 1 }, reward: { part: 1 }, later: '"The part fits, I assume. I measured your ship from the window. It is an ordinary thing to do."' }, 'It is precisely what the ship has been missing, and she makes you sign for it in triplicate. Brava is reading the weather report with great attention. It is last month\'s.'),
  C('Ask her to give it to a family', { st: 'kind', rel: 2, reward: { gate: 1, xp: { medical: 3 } }, later: '"Your box went to a widow on Nettle II. She wrote. I have put the letter in the ledger, under assets."' }, '"That is terrible business," she says, and has the address label written before you have finished your sentence. She throws in the gate\'s bearing, for the ship. "At cost."'),
  C('Pay her what it\'s worth', { st: 'honest', rel: 1, cost: { salvage: 8 }, reward: { part: 1, lumite: 2 }, later: '"You paid for a present. I had to rule a new column. It\'s called Captain."' }, 'She counts it out loud. Then she pushes two cells of lumite across the counter, because that is what she calls your change.')]);
PQ('brava', 'Brava, between customers', ['"Nothing on the ledger today. I find I\'m checking it anyway."', '"A child has sent me an invoice for a drawing. It is itemised. I have offered her a position."', '"I have raised the price of that chair. You may still sit in it."', '"The column of uncollected debts has reached the foot of the page. I turned it over. It goes on."'], [
  C('Buy at cost', { st: 'practical', rel: 1, cost: { salvage: 3 }, reward: { lumite: 4 } }, 'She tells you the cost. You tell her it was more than that. She looks at you for a while, over the lamp, and then she corrects it, upwards.'),
  C('Swap rumours', { st: 'bold', rel: 1, cost: { data: 7 }, reward: { gate: 1, threat: -6 } }, 'Yours are better, and she says so, and pays the difference: which gate, which patrol, and what the patrol captain owes at cards.'),
  C('Just sit for a minute', { st: 'kind', rel: 1, cost: { hours: 0.5 }, reward: { salvage: 6 } }, 'She does her sums. You drink something she claims is tea. On the way out you find a crate by the airlock, marked DAMAGED. It isn\'t.')]);

/* ---- Elder Marit: the garden ---- */
PV('marit', 1, 'Soup at Oryn', 'The soup is thin and there is plenty of it. The plates are stamped with the name of a convoy that never arrived. She sees you read yours. "We didn\'t ask where they came from," she says. "I\'m sorry. We knew not to ask."', [
  C('Finish the soup', { st: 'kind', rel: 2, cost: { hours: 0.5 }, reward: { gate: 1, xp: { medical: 3 } }, later: '"You ate all of it, that first time. I\'ve told people. They think I\'m making it up."' }, 'You have a second bowl. After that she talks, and somebody fetches the chart they keep behind the stove, with the gate on it, and the ways round.'),
  C('Leave them clean stores', { st: 'kind', rel: 2, cost: { salvage: 5 }, reward: { lumite: 3, xp: { operations: 4 } }, later: '"We ate your stores slowly, Captain. The children read us the labels first."' }, 'She counts the crates twice, looking for what we want in return. When she can\'t find it she sends a boy running after us with a can of lumite.'),
  C('Take the plates as evidence', { st: 'honest', rel: -1, reward: { data: 18 }, later: '"I understand. You carry so much. Please don\'t carry us, if it\'s too much."' }, 'It is the right thing to do. She washes them first.')]);
PV('marit', 2, 'The first of the month', '"The Wreckers come on the first of the month. They bring us flour, and they\'re kind to the children. I know what they are, Captain. I also know what day it is." It is the last day of the month.', [
  C('Wait for them', { st: 'bold', rel: 1, fight: 'wrecker', later: '"They haven\'t come back, since you waited for them. I\'m grateful. I\'ve had to learn to bake without."' }, 'They come at dawn, with flour. They see us beside the landing field. For a moment you think that they might just put the sacks down and go.'),
  C('Leave enough to refuse them', { st: 'kind', rel: 2, cost: { salvage: 6 }, reward: { threat: -10, xp: { medical: 5 } }, later: '"I told them no, thank you. I said it at the gate, in my good coat. My knees were terrible."' }, 'Flour, oil, a year of salt. She holds the sack against her as if it might be asked for. In return the whole colony swears it has never heard of us.'),
  C('Ask what she has overheard', { st: 'practical', rel: 0, reward: { data: 9 }, later: '"What I told you about them. I hope that it was some use. I salted the soup three times that night."' }, 'She tells you all of it, quietly, with her back to the room, and salts the pot, and then salts it again.')]);
PV('marit', 3, 'Marit\'s question', '"When you have caught them all, what will the Concord do with them? One of them taught our Tam to read. I\'d like to know that before I tell you where they are."', [
  C('Promise them a fair hearing', { st: 'kind', rel: 2, reward: { threat: -9 }, later: '"Tam has written to the one who taught him. I said that you would see it got there. I hope that\'s all right."' }, '"A hearing," she says, trying the word. "With chairs?" With chairs, you tell her. She draws you the map, and you will have to make it true.'),
  C('Tell her you don\'t know', { st: 'honest', rel: 2, cost: { hours: 0.5 }, reward: { data: 18 }, later: '"You said that you didn\'t know. I\'ve thought about it since. I was glad of it."' }, '"Thank you," says Marit. "Everyone else has been certain." Then she tells you the rest, and it takes until the lamps go down.'),
  C('Say they must answer for it', { st: 'practical', rel: -1, reward: { xp: { security: 4 } }, later: '"You were quite right about them, I\'m sure. There\'s soup. I\'ll just fetch it."' }, 'She nods for some time. "Yes," she says. "I expect that\'s right." She asks after your crew, one by one, and does not come back to the subject.')]);
PV('marit', 4, 'The first tomato', '"We kept the first tomato for you. It\'s a bit bruised. It\'s yours anyway." Behind her the garden runs all the way to the airlock. Someone has put up a small fence, and a smaller sign that says NAVY ROW.', [
  C('Eat it there and then', { st: 'kind', rel: 1, reward: { lumite: 3 }, later: '"They still talk about it. You had some on your chin. Nobody liked to say."' }, 'It tastes of iron and sun lamps, and it is very good. The whole of Navy Row watches you do it. Afterwards they fill our tanks and will not hear a word about it.'),
  C('Ask for seeds instead', { st: 'practical', rel: 1, cost: { salvage: 2 }, reward: { xp: { medical: 7 } }, later: '"How are ours doing? The ones on your ship? We\'ve all been wondering if they get enough light."' }, '{medical} has a tray of them under a lamp by evening, and has drawn up a watering roster. It is the only roster aboard that nobody has complained about.'),
  C('Carry some to Brisk II', { st: 'kind', rel: 2, cost: { hours: 1 }, reward: { salvage: 6, gate: 1 }, later: '"Brisk II wrote to us. They have a question about slugs. Imagine that, Captain. Somebody asked us."' }, 'Two crates and a page of careful instructions. Marit has never sent anything to anyone before. She packs it, unpacks it, and packs it again.')]);
PQ('marit', 'A call from Oryn', ['"No news. The garden is doing well. I wanted to say that out loud to someone."', '"We had too many beans. I have never said that before. I\'ve been saying it to everybody."', '"The Halloran girl sent us a picture of a cat. The children have named it. We shall have to find a cat now."', '"We have a scarecrow. There aren\'t any birds, Captain. Tam felt that it ought to be ready."'], [
  C('Come down for supper', { st: 'kind', rel: 1, cost: { hours: 0.5 }, reward: { lumite: 4 } }, 'There is squash. There is a great deal of squash. We leave with full tanks and more squash.'),
  C('Send tools for the garden', { st: 'practical', rel: 2, cost: { salvage: 3 }, reward: { gate: 1, xp: { engineering: 4 } } }, 'A proper pump, and {engineering} to fit it. The first water comes through with a cough, and a line of small people move their buckets back a step.'),
  C('Tell her that you\'re glad', { st: 'honest', rel: 0, reward: { data: 7 } }, '"Good," she says. "So am I." It seems to surprise her.')]);

/* ---- Commodore Vael: the tally on the wall ---- */
PV('vael', 1, 'The second warehouse', 'She reads the order out loud: pursue {boss}, no reinforcements, report weekly. Then you hear her put it down. "What I would do instead is give you what is in my second warehouse. It is very badly guarded. I guard it."', [
  C('Take the spare parts', { st: 'bold', rel: 1, reward: { salvage: 5 }, later: '"The inventory shows two crates lost to damp. For the record, it is extremely damp."' }, 'Two crates, both marked FILING. She signs for them herself, in a hand that nobody could possibly read.'),
  C('Take hull plate', { st: 'practical', rel: 1, reward: { hull: 40 }, later: '"The Hall has queried the plating. I have told them that it is holding something up. For the record, it is."' }, 'Four sheets of it, and a dock crew who happen to be taking their break beside our hull with their tools out.'),
  C('Leave it for her patrols', { st: 'kind', rel: 2, reward: { xp: { operations: 4 } }, later: '"You left me my warehouse. Two patrols went out on it. I thought that you would like the number."' }, 'There is a short silence. "Noted," she says. "I shall lose the paperwork anyway, for practice."')]);
PV('vael', 2, 'The wall', 'There is a wall behind her with chalk marks on it, in fives. "Lanes reopened," says Vael. "The Hall has a report with the same figures in it. The report is longer. What may I put up today, Captain?"', [
  C('Give her the honest count', { st: 'honest', rel: 2, cost: { hours: 0.5 }, reward: { data: 18 }, later: '"Your count was low, last time. It was also right. I have quoted you twice, and named you once."' }, 'It is lower than she had hoped. She chalks it up with exactly the same care, and sends us everything her office has on the sector.'),
  C('Round it up for the Hall', { st: 'practical', rel: -1, reward: { lumite: 3 }, later: '"The record will show that you reported six. The wall shows four. I would like you to know that I can count."' }, 'The Hall is delighted and releases fuel. Vael chalks up the true number, then stands aside so that you can see it.'),
  C('Go and open one now', { st: 'bold', rel: 2, cost: { hours: 1.5 }, reward: { gate: 1, salvage: 8 }, later: '"That mark is still the straightest on the wall. I have had visitors shown it."' }, 'An old Cordon chain, half a day\'s work done in ninety minutes. One mark. She holds the chalk up to the camera and says, "Yours."')]);
PV('vael', 3, 'A long lunch', 'She is standing very straight. "Order from the Hall. The pursuit is closed, and all ships are to return. I have read it aloud, as required. It is not logged, because the clerk is at lunch. How long a lunch does he need, Captain?"', [
  C('A long one', { st: 'bold', rel: 1, reward: { threat: -9 }, later: '"The clerk had the soup, the fish, and a pudding. For the record, he has gained weight in the service."' }, '"He\'ll have the pudding, then," says Vael. By the time the order is logged we are three light years beyond being able to hear it.'),
  C('Log it, with my objection', { st: 'honest', rel: 2, reward: { data: 12 }, later: '"Your objection has gone to committee. They have asked you for a shorter one. I told them that it was one line."' }, 'You carried an order like this one before, and did not object. She takes yours down word for word. The Hall\'s answer will take three weeks, which is its own kind of lunch.'),
  C('Say that you never received it', { st: 'kind', rel: 1, cost: { threat: 5 }, reward: { salvage: 8 }, later: '"You offered to take the blame. I\'m obliged to tell you that there is a queue."' }, '"That would put it on you," she says. It would, you agree. The tender that brings the order also happens to bring three crates of parts, and nobody aboard it seems to have a pen.')]);
PV('vael', 4, 'The good coat', '"For the record, I have been asked to explain you. I said that you were the only captain on this frontier going in the right direction. I am invited to repeat that at the Hall, in person, in my good coat."', [
  C('Write to the Hall yourself', { st: 'honest', rel: 2, cost: { hours: 0.5 }, reward: { lumite: 4 }, later: '"They read your letter out. I kept my post. I also kept the letter, which is against regulations."' }, 'Four pages. You cut it down to one. She reads it standing up, and then she sits, which you have never seen her do.'),
  C('Send our logs as proof', { st: 'practical', rel: 2, cost: { data: 10 }, reward: { salvage: 7 }, later: '"Your logs were admitted. All of them. The admiral asked who the goat was."' }, 'Every fight, every detour, every mistake. She asks if you would like to take anything out. You would. You don\'t. She releases the supplies that same hour.'),
  C('Tell her to wear the medals too', { st: 'kind', rel: 1, reward: { xp: { operations: 4 } }, later: '"I wore the medals. One of them fell off during my evidence. It was the loudest thing anyone said all day."' }, 'She laughs once, carefully, as though testing it for leaks. "For the record," says the Commodore, "they pinch."')]);
PQ('vael', 'No orders today', ['"No orders today, Captain. I wanted to hear a voice that wasn\'t a memo."', '"Forty-one marks. I have had to start on the second wall. There was a map there. I have moved the map."', '"The Hall has sent me a plant. There is a form for it. The plant is doing better than the form."', '"A cadet asked me what the chalk marks were for. Then she went and bought me a box of chalk. I had to pretend to be busy."'], [
  C('Report, off the record', { st: 'honest', rel: 1, cost: { hours: 0.5 }, reward: { data: 17 } }, 'You tell her how it really is. She tells you how it really is there. Neither of you writes any of it down, and it is the best briefing you have had all month.'),
  C('Ask what she would send', { st: 'practical', rel: 1, cost: { salvage: 2 }, reward: { lumite: 5 } }, 'She reads you the list of what may be sent. Then she reads you the other list. It is shorter, and it is already on the dock with our name on it.'),
  C('Add a mark to the wall', { st: 'bold', rel: 1, reward: { xp: { security: 4 } } }, '"Which lane?" she asks. {security} tells her, at some length. The chalk squeaks. "Go on," says Vael. "I have a whole box."')]);

/* ---- Sorel-Vey: numbers turning into something else ---- */
PV('sorel', 1, 'Raw data', 'Her survey boat is anchored across the path of something she calls the pattern. "I require your sensor logs. Unsorted, with the mistakes left in. Captains always tidy them first. I would like to see whether you do."', [
  C('Send them as they are', { st: 'honest', rel: 2, cost: { data: 6 }, reward: { gate: 1, xp: { science: 4 } }, later: '"Your raw logs. I have kept them. They are the only honest thing I have been sent by a uniform."' }, 'There are eleven mistakes. She finds twelve. "The twelfth is mine," says Sorel-Vey. "I was testing."'),
  C('Tidy them first', { st: 'practical', rel: -1, cost: { hours: 0.5 }, reward: { data: 18 }, later: '"Last time I noted an error. I do not hold it against you. I hold it in a file."' }, '"These are beautiful," she says, in the voice of someone giving back a present. She pays for them all the same. Fair is fair.'),
  C('Ask what they are for', { st: 'kind', rel: 1, reward: { lumite: 2, data: 5 }, later: '"You asked what the data was for. I have a partial answer. It is longer than the question."' }, '"I do not know," she says. She plainly does not say it often. A small parcel of lumite follows, labelled FOR THE QUESTION.')]);
PV('sorel', 2, 'Nine hundred and forty-one', '"The pattern repeats every nine hundred and forty seconds. It has done so for a year. This week it is nine hundred and forty-one. My instruments are correct. I would like a second opinion from somebody who is wrong more often."', [
  C('Sit and listen with her', { st: 'kind', rel: 2, cost: { hours: 1 }, reward: { data: 14, xp: { science: 5 } }, later: '"The foot-tapping. I have included it in the paper. Your officer is in the acknowledgements, under Equipment."' }, 'Three passes, and nobody hears a thing. On the fourth, {science}, who has brought sandwiches, begins to tap one foot. Sorel-Vey stares at the foot as though it had published.'),
  C('Play it back to itself', { st: 'bold', rel: 1, cost: { lumite: 1 }, reward: { data: 28 }, risk: { chance: 30, penalty: { part: 1 } }, later: '"I have not played it back again. I have wanted to. I am telling you so that somebody knows."' }, 'It misses a beat. Then it comes in again, on ours. Sorel-Vey says a word that we have to look up. It means "oh".', 'It misses a beat, and then it answers, all at once and much too loudly. Something of ours burns out. "Forty-two," says Sorel-Vey faintly. "It has gone to forty-two."'),
  C('Suggest she recalibrate', { st: 'practical', rel: -1, reward: { xp: { engineering: 4 } }, later: '"I recalibrated. It is still nine hundred and forty-one. I mention it without emphasis."' }, 'She does, there and then. It takes nine minutes. She does not say what the answer was. She sends you the figure.')]);
PV('sorel', 3, 'An unscientific question', '"I have a question that is not scientific. When you fold, there is an interval with no duration. I have measured it. There is nothing in it. What do you think about, when you are there?"', [
  C('"Tea, mostly"', { st: 'practical', rel: 1, reward: { lumite: 3 }, later: '"I have now asked nineteen captains. Six of them said tea. I have started keeping some."' }, '"Tea," she repeats, writing it down. "That is the fourth. I shall need a larger sample. And, possibly, tea." She sends lumite, for our trouble.'),
  C('"The people I left behind"', { st: 'honest', rel: 2, reward: { xp: { medical: 4 } }, later: '"What you said about the interval. I went and measured it again. It is still empty. I no longer think that settles it."' }, '"That is not in my list of answers," says Sorel-Vey. "I will think." The channel stays open for a long time, and neither of you talks, and it isn\'t awkward.'),
  C('"What do you think about?"', { st: 'kind', rel: 2, cost: { hours: 0.5 }, reward: { data: 18 }, later: '"You asked me the question back. No one has done that. I have not finished answering. I am up to two."' }, '"I count," she says. "I have never got past one." Then, because it is only fair, she sends you all of it: every fold she has ever timed.')]);
PV('sorel', 4, 'In no known key', '"I have stopped writing it down as numbers. That is not proper. I have borrowed a notation from the hauler\'s daughter, who plays the whistle. Listen, please." It is slow, and in no key, and it is unmistakably a tune.', [
  C('Play it on the open lanes', { st: 'bold', rel: 1, cost: { threat: 5 }, reward: { data: 20 }, later: '"The haulers are whistling it. They have the third bar wrong, all of them, in the same way. I have changed the third bar."' }, 'By evening there are answers from ships we have never heard of. Some have words to it already. Sorel-Vey corrects none of them, and it visibly costs her.'),
  C('Keep it for the night watch', { st: 'kind', rel: 1, reward: { xp: { science: 4 } }, later: '"Is it still played in your Midwatch? I do not require the answer. I would like it."' }, '{science} plays it once in the Midwatch, with the lamps down. Somebody asks for it again, and then nobody says anything until the bell.'),
  C('Ask what it\'s called', { st: 'honest', rel: 2, reward: { lumite: 3 }, later: '"I have been asked to defend the title. I said that it was the name of the instrument."' }, '"I thought about that for six days," she says. "It is called Pathfinder. I understand that this is allowed." There is fuel attached. She believes it to be the custom.')]);
PQ('sorel', 'Sorel-Vey, no readings', ['"Nothing to measure. I called to confirm that you are still there. That is a measurement."', '"The figure is nine hundred and forty-two now. I have decided to be pleased."', '"I have begun keeping tea. I do not drink it. I measure how long it stays warm when somebody is visiting."', '"The child with the whistle has sent me a correction. She is right. I have been walking about."'], [
  C('Compare instruments', { st: 'practical', rel: 1, cost: { hours: 0.5 }, reward: { xp: { science: 6 } } }, 'Ours reads a little high. So does hers. You could each blame the other, and for a pleasant half hour you do.'),
  C('Ask her a real question', { st: 'honest', rel: 2, cost: { data: 7 }, reward: { gate: 1, threat: -6 } }, '"I will think," she says. The answer arrives within the hour, twelve pages, with the gate\'s bearing in a footnote and an apology for the haste.'),
  C('Confirm that you\'re here', { st: 'kind', rel: 1, reward: { data: 9 } }, '"Good," says Sorel-Vey. A pen moves. "Error bars?" You tell her that there aren\'t any. "No," she agrees. "Not today."')]);

/* ---- Captain Torg: the tally of debts ---- */
PV('torg', 1, 'Hierarchy space', 'An Ashkar cruiser is parked square across the lane with her gun ports open, which is either a threat or good ventilation. "This is Hierarchy space," says Torg. "It became so this morning. Convince me that it should not be."', [
  C('Show him the chart', { st: 'honest', rel: 1, reward: { data: 9 }, later: '"The chart you showed me. I have had it framed. I hate it. Everyone admires it."' }, 'He studies it for a long time. "This is a very good chart," he says bitterly, and moves his ship four hundred metres to the left.'),
  C('Open our ports too', { st: 'bold', rel: 2, reward: { salvage: 6, xp: { security: 4 } }, risk: { chance: 35, penalty: { hull: 18 } }, later: '"You opened your ports at me. I have told everyone. In my version you have more ports."' }, '"Good!" says Torg. "I was afraid that you were diplomats." He throws us a crate of salvage across the gap, hard, as a compliment.', '"Good!" says Torg, and fires once, to be polite. "That is hello. You may keep the plate that it knocked off."'),
  C('Ask his leave to pass', { st: 'kind', rel: 0, cost: { hours: 0.5 }, reward: { gate: 1, threat: -6 }, later: '"You once asked my permission. I have been waiting for someone to do it again. No one has the manners."' }, 'It had not occurred to him that anyone might. He grants it with a great deal of ceremony, some of it sung, and escorts us to the edge of his morning\'s conquest.')]);
PV('torg', 2, 'One debt', '"I keep a tally. By my count I owe you one debt, for a courtesy, and it itches. There is a Cordon patrol on your road. I could remove it. Or I could pay you in goods, like a grocer."', [
  C('Let him clear the road', { st: 'practical', rel: 1, reward: { threat: -12 }, later: '"That patrol I moved for you. They were polite about it. I have never been so insulted."' }, 'An hour later the scope is empty in that direction. "They remembered an appointment," Torg reports. One of his gun ports is still smoking. Then he crosses something out, loudly.'),
  C('Take the goods', { st: 'practical', rel: 0, reward: { salvage: 5 }, later: '"I paid you, like a grocer. My crew call me the Grocer now. Only when they think I can\'t hear."' }, 'It arrives in good order, weighed and labelled. You sense that he would like you to complain about it. You do not, and he is disgusted.'),
  C('Go with him', { st: 'bold', rel: 2, fight: 'cordon', later: '"We fought side by side. You were too slow. I was too fast. Between us we were nearly a warship."' }, '"HA!" says the radio. He leaves you the largest one. It is meant as a gift.')]);
PV('torg', 3, 'Someone to hear it', '"One of mine has died. Not in battle. He was old, and he ate too much, and he was the best helm I have known. At the telling there must be an outsider, so that it is not only friends who say so. You are the nearest outsider I can stand."', [
  C('Go and stand witness', { st: 'kind', rel: 2, cost: { hours: 1 }, reward: { lumite: 3, xp: { medical: 5 } }, later: '"You stood with us for Orrag. That is not on the tally. I took it off. Some things are not a debt."' }, 'It lasts an hour, and a good deal of it is about soup. When it comes to you, you say that you never met him and that you wish you had. Those turn out to be the correct words.'),
  C('Send an officer in your place', { st: 'practical', rel: 0, reward: { xp: { operations: 4 } }, later: '"Your officer came, in your place. Sang, even. Badly. It was correct to sing badly."' }, '{operations} comes back very quiet, with a borrowed coat and a song that isn\'t repeatable, and asks who would do ours.'),
  C('Tell him that you can\'t stay', { st: 'honest', rel: -1, reward: { threat: -4 }, later: '"I hold that against you, about the telling. Briefly. Do not make me carry it long."' }, '"No," says Torg. "You are being chased. It is a reason." He does not call it a good one. We hear later that he left the place empty.')]);
PV('torg', 4, 'The tally is level', '"I read the tally to my crew each month. You are on it more often than my brother. It says now that we are level. I dislike level. I propose a contest, so that one of us can be in the other\'s debt again."', [
  C('Race him to the marker', { st: 'bold', rel: 1, cost: { lumite: 1 }, reward: { salvage: 13 }, risk: { chance: 45, penalty: {} }, later: '"The race. I have been over the course again, alone. It is a stupid course."' }, 'By half a length. He demands to see our engines, then demands to see them again. The stake arrives with PAID stamped on it hard enough to dent the lid.', 'He wins by a length and is unbearable about it. You owe him a debt. He writes it down in ink, slowly, with the channel open.'),
  C('Offer him an arm-wrestle', { st: 'practical', rel: 1, reward: { xp: { security: 4 } }, later: '"Ruk asks after your officer\'s arm. She has a cousin who is a doctor. Also he is single."' }, '{security} loses to a woman called Ruk in four seconds. And again, on request. "Barely adequate," says Torg, and there is cheering on both ships.'),
  C('Say friends don\'t keep a tally', { st: 'honest', rel: 2, reward: { lumite: 3 }, later: '"You said the thing about friends. On an open channel. My mother heard. She wants to know when you are coming to dinner."' }, 'A terrible silence. "That," says Captain Torg, "is a disgusting thing to say to a person." The fuel turns up an hour later. There is no entry against it.')]);
PQ('torg', 'Torg is only checking', ['"I called to see whether you would answer. You did."', '"My mother asks if you are eating. I said that I am not your cook. She has asked again."', '"Your reactor sounds better. I mean that it used to sound terrible."', '"I have told my crew that you are my rival. They say that rivals do not send each other cheese. I told them that it is a cruel cheese."'], [
  C('Trade insults', { st: 'bold', rel: 1, cost: { hours: 0.5 }, reward: { xp: { security: 6 } } }, 'You start with his hull. He starts with your hat. {security} contributes something about his navigation that is met with a moment of real respect.'),
  C('Trade stores', { st: 'practical', rel: 1, cost: { salvage: 2 }, reward: { hull: 45 } }, 'We send cheese. He sends hull plate, already cut to fit. "This is not a fair exchange," Torg says darkly. "The cheese was very good."'),
  C('Tell him that you\'re eating', { st: 'kind', rel: 1, reward: { lumite: 3 } }, '"I will inform her," he says with enormous dignity. Three cells of lumite follow, and a covered dish. It is still warm.')]);

/* ==================== KAEL ====================
   A trace in every sector: five parts, three versions of each. He commanded the Ninth Cordon and taught you to read a battle line.
   Nine years the Cordon held the lanes shut. Four years ago Meridian Hall ordered it home, and yours was the voice that passed on the order.
   key: answer (you talk back), study (you read what he left), close (you refuse to). His last hail remembers. */
const K = (part, v, name, text, choices) => EVENTS.push({ id: 'kael_' + part + v, kind: 'kael', who: 'kael', part, name, sectors: [part, part], tone: 'mystery', text, choices });

K(1, 'a', 'The holding circle', 'The drive trace runs in a perfect holding circle, the one he taught you to fly. There is a training log in the buoy, twenty years old. "Don\'t look at the ships, Ensign. Anyone can count ships. Look at the gaps. The gaps are where they\'re worried."', [
  C('Fly his circle, once', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { xp: { operations: 5 } } }, 'It is still a good circle. {operations} asks who taught it to you. An old commander, you say, and leave it at that.'),
  C('Answer on his channel', { st: 'bold', key: 'answer', cost: { threat: 3 }, reward: { data: 14 } }, 'One line: "I looked at the gaps." Nothing comes back. But the trace up ahead has a kink in it, as if somebody had stopped for a moment and turned round.')]);
K(1, 'b', 'Nine cups', 'An old Cordon waystation, swept clean. Nine cups are set out on the chart table in a battle line, with one saucer a little way off. You know this lesson. You were twenty-two. You moved the saucer, and Kael said, "Good. Now tell me why."', [
  C('Move the saucer', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { xp: { science: 5 } } }, 'You put it where you put it then. Under it is a slip of paper with one word on it, in his hand: "Still?"'),
  C('Put the cups away', { st: 'practical', key: 'close', reward: { salvage: 4 } }, 'They are Navy issue, and they go back into Navy stores. Nine cups, one saucer. {security} signs for them and does not ask.')]);
K(1, 'c', 'For one reader', 'A marker buoy, freshly painted: NINTH CORDON, KEEP CLEAR. Below that, in grease pencil, there is a line meant for one reader. "You still turn to port when you\'re thinking. Everyone can see it. K."', [
  C('Turn to starboard, pointedly', { st: 'bold', key: 'answer', cost: { threat: 2 }, reward: { xp: { operations: 5 } } }, 'It feels wrong all the way round. Some distance off, a single picket blinks its lights, twice, and goes. He had somebody waiting to see.'),
  C('Paint over it', { st: 'practical', key: 'close', cost: { hours: 0.5 }, reward: { salvage: 6 } }, 'It takes two coats. The pencil shows through the first one. We keep the buoy\'s spare cell and its paint.')]);

K(2, 'a', 'Thirty-one', 'The buoy starts reading as we come near. Haulers lost in this sector in the year before the Cordon came: thirty-one, name by name, in his voice. Then the nine years after it. He reads those as well. "None. None. None." He says it nine times.', [
  C('Check his figures', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { data: 16 } }, 'They are right. {science} checks them twice, hoping. For nine years the Ninth Cordon stood across these lanes, and not one hauler was lost behind it.'),
  C('Read him the other list', { st: 'bold', key: 'answer', cost: { threat: 4 }, reward: { xp: { medical: 6 } } }, 'You send the colonies that went without, while the lanes were shut. It is a longer list than his. It takes until the end of the watch, and somebody holds the channel open for all of it.')]);
K(2, 'b', 'A door in winter', 'A recording, left running in an empty picket station. "They\'ll have told you that I closed the lanes. I closed them the way you close a door in winter, Captain. Ask the people who live here what came in while it was open."', [
  C('Ask them', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { gate: 1, data: 8 } }, 'An ore tug answers. Wreckers every month, she says, and then the Cordon. After that no Wreckers, and no post, and no doctor. She couldn\'t tell you which was worse. It depended on the month.'),
  C('Turn it off', { st: 'practical', key: 'close', reward: { salvage: 4 } }, 'The station goes quiet, and we take the tapes for scrap. There were forty of them, all the same. He had wanted to be sure.')]);
K(2, 'c', 'The blackboard', 'The Cordon\'s old briefing room, open to space. His writing is still on the board under the frost: CONVOYS LOST THIS YEAR, and then a nought, underlined twice. Below it, in someone else\'s hand: "Sir, the Hall is asking what it cost."', [
  C('Write the cost underneath', { st: 'bold', key: 'answer', cost: { hours: 0.5 }, reward: { xp: { security: 5 } } }, 'You write down three colonies and a year. The chalk works perfectly well in a vacuum. There is room left on the board. He can write back if he wants to.'),
  C('Photograph it and go', { st: 'honest', key: 'study', reward: { data: 7 } }, 'It goes into the log as it is, both hands. {science} notices that the nought has been gone over again, recently, by someone checking that it was still true.')]);

K(3, 'a', 'Your voice', 'A voice comes through the fog that you know, because it is yours, four years younger. "Ninth Cordon, by order of Meridian Hall, you are to stand down and come home." Then his. "Is that the Hall talking, or you?" The tape stops there. You remember the rest.', [
  C('Tell the bridge the rest', { st: 'honest', key: 'answer', cost: { hours: 0.5 }, reward: { xp: { security: 6 } } }, 'You said, "It\'s the order, sir." Nobody speaks for a moment. {security} would have said the same, and says so, and does not sound comforted by it.'),
  C('Wipe the tape', { st: 'practical', key: 'close', cost: { lumite: 1 }, reward: { threat: -9 } }, 'It is one copy of several hundred. He has had it playing on every buoy in the Murk. We wipe the ones on our road, and the pickets who steer by them lose their place.')]);
K(3, 'b', 'In the margin', 'A sealed tube with the order in it, the paper one, your countersignature at the bottom. He has marked it in pencil, the way he used to mark your reports. Beside "stand down" he has written: "And who stands there instead? By name, please."', [
  C('Answer the question', { st: 'honest', key: 'answer', cost: { hours: 0.5 }, reward: { gate: 1, xp: { operations: 3 } } }, 'It isn\'t a long list, and most of it is one tired commodore. You write it in the margin, under his, and put the tube back. The next buoy along is lit for us. He must have sent someone to collect it.'),
  C('Keep the paper', { st: 'practical', key: 'study', reward: { data: 9 } }, 'It goes in your desk. He has corrected your spelling of "cordially". It was wrong at the time, too.')]);
K(3, 'c', 'The other end of the call', 'A Cordon officer\'s private log, adrift. "The Warden asked who would hold the lane after us. The young officer on the line said, I don\'t know, sir. He told us later that it was the only honest thing anyone had said all day. He still wouldn\'t go."', [
  C('Look for the next entry', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { data: 16 } }, 'The next entry is a list of those who asked to go home that night. The writer\'s own name is on it. It has been crossed out, and written in again, and crossed out.'),
  C('Send it back to its owner', { st: 'kind', key: 'answer', cost: { threat: 3 }, reward: { xp: { medical: 6 } } }, 'We leave it on a Cordon buoy, wrapped, with the name showing. {medical} adds nothing to it except a dry cloth. By the next watch it has been picked up.')]);

K(4, 'a', 'Plain Dealing', 'The hauler Plain Dealing, opened down one side by a gate turret. Kael\'s report is pinned up in her wheelhouse. "She did not stop when hailed. Her radio was broken. The standing order was mine. Four dead. I have written this as it happened. K."', [
  C('Log it in his words', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { data: 18 } }, 'You copy it without changing anything. That was one of his, as well: write what happened first, and only then decide how you feel about it.'),
  C('Send it to his whole fleet', { st: 'bold', key: 'answer', cost: { threat: 4 }, reward: { xp: { security: 7 } } }, 'You expect silence. Within the hour a single picket replies. "We know. He reads it out to us, every year, on the day."')]);
K(4, 'b', 'Two hundred and eleven', 'A drawer of forms from the Cordon\'s pay office: two hundred and eleven requests to go home. He has signed every one of them GRANTED. They are all still here. The clerk has left a note. "Nobody would tell him that there was no ship to send them on."', [
  C('Read the names on his channel', { st: 'bold', key: 'answer', cost: { lumite: 1 }, reward: { threat: -10 } }, 'It takes a while, two hundred and eleven names, read by the Navy, one after another. {operations} watches three pickets stop, and drift, and forget for a time which way they were going.'),
  C('Take the drawer with us', { st: 'kind', key: 'study', reward: { xp: { medical: 4 } } }, 'When this is over there will be a ship. You put the drawer under your desk, where you are certain to keep hitting your knee on it.')]);
K(4, 'c', 'Turret nine', 'A gate turret finds us, tracks us, and asks for our papers in Kael\'s recorded voice. He sounds tired. "Stop your engines. Please. I don\'t want to do this, and I will." You served under him for three years. The "please" is new.', [
  C('Stop, and show it our papers', { st: 'honest', key: 'study', cost: { hours: 0.5 }, reward: { lumite: 4 } }, 'It reads them, thanks us and lets us through to the fuel store. It is the old Navy form. He has never changed it. We are, according to this turret, on patrol and in good standing.'),
  C('Shut it down by hand', { st: 'bold', key: 'close', cost: { hull: 12 }, reward: { salvage: 4, xp: { security: 3 } } }, 'Eight decks of ladder, and it gets one shot off. According to the card inside the door he inspected it himself last spring. Everything on it has been oiled.')]);

K(5, 'a', 'Most of them', 'His wake is slow and deep. The fleet is carrying weight: seed, livestock, some nine hundred people. "There is a world two years out," his message says. "No Hall, no lanes, nobody to forget them. The Unmoved will hold the door until they are through it."', [
  C('Ask how many chose to go', { st: 'honest', key: 'answer', cost: { threat: 3 }, reward: { data: 18 } }, '"Most," he says at once, live, as if he had been sitting by the set. And then, a good while later, because he always taught it that way round: "Not all."'),
  C('Say nothing and close in', { st: 'practical', key: 'close', reward: { xp: { operations: 4 } } }, 'We run silent behind nine hundred people. {operations} has the count on the board, and keeps it up to date, and nobody asks for it to be taken down.')]);
K(5, 'b', 'The last lesson', '"Captain. I have left one gap in my line. You\'ll see it, because I taught you to. Behind me are the people who can\'t go back. In front of you there is an order. We have been here before, you and I, in each other\'s chairs."', [
  C('Study the gap', { st: 'practical', key: 'study', cost: { hours: 0.5 }, reward: { xp: { science: 7 } } }, 'It is real. It is also exactly wide enough for one ship, coming in slowly, with her ports closed. {science} checks twice for a trap. There isn\'t one. He is holding a door for you.'),
  C('Tell him to bring them home', { st: 'kind', key: 'answer', cost: { threat: 3 }, reward: { data: 17 } }, '"To what?" says Kael. He gives you time to answer. You name three towns and a hospital, and he knows all of them. "It\'s better than you had last time," he says, and closes the channel.')]);
K(5, 'c', 'The tug that turned back', 'A tug has left his fleet: eleven people, two families. He gave them the fuel himself. "He said that the Pathfinder would be along," the pilot tells you. "He said just wait, and put a light on. He said that you\'d always stop."', [
  C('See them back to the lane', { st: 'kind', key: 'answer', cost: { hours: 0.5 }, reward: { gate: 1, data: 14 } }, 'It costs time that we don\'t have, and he will have known that. He will also have known what you would do. A child waves at the wrong side of the ship until we are out of sight.'),
  C('Give them a berth and go on', { st: 'practical', key: 'study', cost: { salvage: 3 }, reward: { xp: { medical: 7 } } }, '{medical} finds them bunks well away from the guns. The pilot tells us how the Unmoved is laid out, and then asks if we could try not to hurt him.')]);

/* what he sends when you enter a sector (2 to 5): short, on the open channel */
const KAEL_TX = {
  2: [['Pathfinder. The Warden. You came through the first gate faster than I would have liked.', 'You let them fire first and then took the side they\'d opened. I wonder who taught you that.'],
    ['Captain. You\'ll find the Shoals untidy. We never had the ships to clear them.', 'Mind the wrecks. Some of them I knew.'],
    ['They have sent one ship. I asked the Hall for forty, once. I\'d have settled for one.', 'It is good that it\'s you. I wanted you to know I think so.']],
  3: [['You\'re in the Murk now. Slow down. I know you won\'t.', 'You were always quick, Captain. I used to mark you down for it.'],
    ['I keep a berth open on the Unmoved. It\'s a habit. Somebody asked me whose.', 'I told them it was for whoever came after me. I expected you to be angrier.'],
    ['The Hall says that I stole a fleet. I have the pay ledgers. They stopped paying it.', 'You can check that. You always did check.']],
  4: [['These gates were mine to keep lit. I kept them until there was nobody left to pass through.', 'That is on my account and not the Hall\'s. I would like you to hear it from me.'],
    ['You will see things here that I ordered. I shan\'t explain them.', 'If I could explain them, Captain, I wouldn\'t still be reading the reports.'],
    ['My people ask me whether you\'ll stop. I say no. They ask me if I\'m worried.', 'I say that I trained you. They have stopped asking.']],
  5: [['This is the Sill. There are no charts beyond me. I find that restful.', 'Turn round and I\'ll log it as a draw. Nobody at the Hall reads the log.'],
    ['One more sector, and you need never have heard of me. Go home. Tell them that I was lost.', 'No. I didn\'t think so either.'],
    ['I can see your lights. You\'re turning to port. You\'re thinking.', 'So am I. Take your time.']]
};
/* the last hail before the fight. It opens on what you did with the things he left, and ends on his case */
const KAEL_HAIL = {
  open: {
    answer: ['You kept answering me, Captain. In four years nobody at the Hall ever did.', 'I\'ve had every word you sent. I read some of them out to the crew.', 'You talked back the whole way here. Good. I was afraid I\'d taught you not to.'],
    study: ['You stopped at every marker I left. You always did do the reading.', 'So you\'ve seen the noughts, and you\'ve seen the Plain Dealing. I left out nothing.', 'My pickets say that you flew slowly past everything I left. Thank you for that.'],
    close: ['Five sectors, and hardly a word out of you. I taught you that. I\'m sorry I did.', 'You painted over my messages. I\'d have done the same at your age, and been wrong.', 'You don\'t want to hear it. No. I didn\'t want to hear yours.'],
    none: ['You came straight here and stopped for nothing. Then I\'ll only say it once.', 'You\'ve not looked at anything that I left you. You were in a hurry the last time, too.', 'Captain. It\'s been four years. You sound the same. You sound like the order.'] },
  case: ['You told me to stand down and you couldn\'t tell me who would stand there instead. You still can\'t.', 'I had nine years with none lost. Then one signature. I\'d like somebody to tell me which of us broke the oath.', 'An order that gets people killed is only somebody else\'s mistake with a stamp on it. You carried it. I didn\'t.', 'There are nine hundred people behind me and not one of them is waiting for the Hall to remember them.'],
  close: ['The Unmoved stays here until they\'re through. Show me what you learned.', 'I won\'t move, and you won\'t stop. I believe that\'s both our faults. Ports open, Captain.', 'I left you a gap. If you won\'t use it, then guard your port side. You turn that way when you think.', 'Nothing personal in the first volley, Captain. After that I can\'t promise.']
};
/* said once each when the flagship changes phase (the engine sets fight.enemy.phase) */
const KAEL_PHASE = {
  2: ['Better. You watched the gaps.', 'There it is. I wondered when you\'d stop being polite.', 'Damage control, take your time. The Captain will let us. No? Good.'],
  3: ['They\'re nearly through. That\'s all that I need from you, Captain. A little longer.', 'All hands to the boats. That is an order, and you will all obey it. I\'m staying for the argument.', 'Do you know, I believe you\'re going to do it. Well. Do it properly.']
};
/* the end screen: one line from a bank per Run; win may add one byStance line. Officer tokens need fill() */
const EPILOGUE = {
  win: [
    'We find him on his own bridge, standing up, with the log already written. He hands it over before the boarding party can ask. The last line reads: "Lane held until relieved." He has left a space for your signature.',
    'The Unmoved goes dark one deck at a time, in good order. Kael comes across in the last boat. He looks round the Pathfinder\'s bridge and moves a cup two inches to the left. "There," he says. "Now it\'s a line."',
    'Two hundred and eleven people want to go home, and there is a ship. Kael stands at the airlock and salutes each one of them with an open hand. It takes an hour. Nobody hurries him.',
    '"Who holds the lane?" he asks, when they bring him aboard. You tell him: Vael, and Torg when he\'s in the mood, and six haulers with the wrong name painted on. And you. He thinks it over. "By name," he says. "Good."',
    'Those who chose to go on still go. You had the guns on them and an order in your pocket, and you wrote it down exactly as it happened. The Hall will want a word. Kael reads the entry over your shoulder. He corrects one comma.',
    'It is very quiet on the Sill. {operations} lays in a course for home and asks what speed. No hurry, you say. Down in the Midwatch a prisoner is teaching four ensigns something with teacups.'],
  /* one more line that names the captain you were: the stance you chose most (R.stance) */
  byStance: {
    kind: 'For years afterwards there are people on the frontier who put a light on when a ship goes by, in case it is you.',
    honest: 'Your log goes into the archive with nothing taken out of it. Cadets are made to read it. Some of them go on to the end.',
    practical: 'The lanes are open, the books balance, and there is tea left. {engineering} calls it the tidiest miracle on record.',
    bold: 'The stories get larger as they travel. By Brandt\'s Rest you have nine torpedo tubes and a cape.' },
  loss: {
    default: ['The log buoy gets away clean. It says where we were, what we were doing, and that everyone was at their station. First ship to hear it will turn round.', 'The last entry is in {operations}\'s hand. It gives the time and our position, and it ends "more to follow".', 'At Anchorage 74, Commodore Vael does not rub out our marks. She draws a box round them, and stands there a while with the chalk.', 'The beacon starts up by itself, as it was built to. Somewhere out on the lanes, the nearest ship is already changing course.'],
    cutter: ['The Wreckers strip her to the frames. One of them finds the tin of biscuits, and the note on it, and for some reason puts them back.', 'It was a small ship that did it. They generally are.'],
    raider: ['They tow her off in three pieces. In a yard somewhere the middle one is being sold as "one careful owner".', 'The Raider\'s captain lets the lifeboats go. He says it\'s for the publicity. He watches until they\'re out of range.'],
    hook: ['The hooks went in amidships, and then it was corridors. {security} held the last one for ten minutes. It is all in the log.', 'They had come for the ship and they got her. They didn\'t get the crew. The boats were away before the second hook.'],
    corsair: ['The corsair captain writes out a receipt. One cruiser, with thanks. He leaves it floating where the Navy will find it.', 'In the end the toll was everything we had. He did say so at the beginning.'],
    picket: ['It was a scout, and scouts don\'t usually win. Its captain circles back twice to look for boats, against orders, with her lights on.', 'The picket\'s report is one line long. Kael sends it back and asks for the names.'],
    lancer: ['One clean shot, from a long way off, by somebody good. He\'d have trained them, too.', 'The Lancer holds her fire once the boats are out. She dips her lights as she goes. Old Navy manners.'],
    screenship: ['We never did get through that screen. {science} was still working on it when the lamps went out, and had very nearly got it.', 'She outlasted us, that was all. She had come to stand in the way, and she stood in it.'],
    ironclad: ['The Ironclad did not hurry. They\'re built not to. She was still coming on when there was nothing left to come on to.', 'There is a dent in her belt that will never quite come out. Her crew have stopped trying. They\'ve painted a date beside it.'],
    veil: ['It was never where we were shooting. The last thing on the scope is an empty square of sky, and then a very polite signal, regretting the necessity.', 'No one will say who did it. No one ever says. A courteous buyer picks up the wreckage before dawn.'],
    snare: ['It took hold of one side of us and did not let go. The rest was only patience.', 'The Snare Ship folds its arms and goes home. In some quiet house, somebody puts a tick beside our name.'],
    swarm: ['They were never angry with us. Somebody told them to clear the lane once, and never told them to stop.', 'By morning the swarm has taken what it needs from the hull and built four more of itself. One of them has our blue on it.'],
    kael: ['The Unmoved lowers her guns the moment that we stop. Boats come over, theirs, for our people. Kael writes the report himself. It says that you were the best he ever taught, and the last.', 'He holds the door, and the nine hundred go through. He finds our log buoy and does not open it. He sends it back to the Hall with a note: "Read this one."', '"I taught you that turn," says Kael, on the open channel, to nobody. After a while his fleet goes on over the edge, one light at a time.'],
    stranded: ['No lumite, and nobody near. {engineering} turns the heating down and somebody starts to sing. It is, we\'re told, how these things are done.', 'We drift for nine days. The tug that finds us is called the Patient Kettle, and her captain has brought biscuits.']
  }
};

/* ==================== PICKING AND OPENING ==================== */
const KINDS = { anomaly: 'ANOMALY', distress: 'DISTRESS CALL', colony: 'COLONY', signal: 'UNKNOWN SIGNAL', person: 'FAMILIAR VOICE', kael: 'KAEL TRACE' };
const NODES = { anomaly: 'anomaly', distress: 'distress', colony: 'colony', signal: 'mystery', kael: 'mystery' };
/* how likely each kind is, by sector: people and colonies where people live, stranger things further out */
const KIND_W = { 1: { anomaly: 2, distress: 3, colony: 4, signal: 2, person: 4 }, 2: { anomaly: 3, distress: 4, colony: 3, signal: 3, person: 4 }, 3: { anomaly: 4, distress: 3, colony: 3, signal: 4, person: 4 },
  4: { anomaly: 4, distress: 3, colony: 2, signal: 4, person: 4 }, 5: { anomaly: 4, distress: 3, colony: 2, signal: 3, person: 3 } };
const WEIGHT = 1.6;              /* on the sector's 'anomaly' weight, which now stands for every kind of encounter */
const BOSS_SHARE = 0.47;
const PERSON_MAX = 2;            /* conversations in one Run */
const MUL = 0.12;                /* salvage and data, both ways, grow this much per sector after the first */
const FOES = { wrecker: ['cutter', 'raider', 'raider', 'raider', 'raider'], cordon: ['picket', 'lancer', 'lancer', 'ironclad', 'ironclad'], toll: ['corsair', 'corsair', 'corsair', 'corsair', 'corsair'] };
const FOE_FALLBACK = { corsair: 'raider' };
const byId = id => EVENTS.find(e => e.id === id) || null;
const inSector = (e, s) => s >= e.sectors[0] && s <= e.sectors[1];
/* people carry over between Runs: { halloran: { pts, met, beat, last, later, q, h } } */
function person(R, who) { R.people = R.people || {}; const p = R.people[who] = R.people[who] || {}; ['pts', 'met', 'beat', 'q', 'h'].forEach(k => { if (!(p[k] >= 0)) p[k] = 0; }); return p; }
const level = p => p && p.pts >= 5 ? 2 : p && p.pts >= 2 ? 1 : 0;
const LEVELS = ['stranger', 'known', 'friend'];
function personEvent(R, who) { const p = person(R, who); return EVENTS.find(e => e.who === who && e.beat === (p.beat < 4 ? p.beat + 1 : 0)); }
/* choose the next encounter: nothing twice in a Run until the pool is spent, fresh ones before those from recent Runs, no tone three times running */
function pickEvent(R, rnd) {
  const s = R.sector, seen = R.evSeen = R.evSeen || [], recent = R.evRecent || [], off = R.evOffered = R.evOffered || [], met = R.evMet = R.evMet || [], tones = R.evTones || [];
  const here = (R.cards || []).map(c => c.ev).filter(Boolean);
  const wk = (list, w) => { let r = rnd() * list.reduce((a, x) => a + w(x), 0); for (const x of list) if ((r -= w(x)) < 0) return x; return list[list.length - 1]; };
  const boss = R.boss || 'kael', keys = R.keys || R.kael || [], all = k => EVENTS.filter(e => (!e.boss || e.boss === boss) && (!e.ifKey || keys.indexOf(e.ifKey) >= 0) && (!e.notKey || keys.indexOf(e.notKey) < 0) && e.kind === k && inSector(e, s) && here.indexOf(e.id) < 0), pool = {}, plain = ['anomaly', 'distress', 'colony', 'signal'];
  plain.forEach(k => { pool[k] = all(k).filter(e => seen.indexOf(e.id) < 0); });
  pool.person = met.length >= PERSON_MAX ? [] : Object.keys(PEOPLE).filter(w => met.indexOf(w) < 0 && inSector(PEOPLE[w], s)).map(w => personEvent(R, w)).filter(e => e && here.indexOf(e.id) < 0);
  /* about half of what you meet belongs to this hunt, as long as it has something new to say here */
  const own = plain.filter(k => pool[k].some(e => e.boss)); if (own.length && rnd() < BOSS_SHARE) { plain.concat('person').forEach(k => { pool[k] = own.indexOf(k) >= 0 ? pool[k].filter(e => e.boss) : []; }); } else plain.forEach(k => { pool[k] = pool[k].filter(e => !e.boss); });
  let kinds = Object.keys(pool).filter(k => pool[k].length);
  if (!kinds.length) { R.evSeen = []; plain.forEach(k => { pool[k] = all(k); }); kinds = plain.filter(k => pool[k].length); }
  const W = KIND_W[s] || KIND_W[5], late = !met.length && s >= 3 ? 2.5 : 1;   /* nobody met by the Murk: make a familiar voice likelier */
  let L = pool[wk(kinds, x => W[x] * (x === 'person' ? late : 1))];
  const prefer = f => { const m = L.filter(f); if (m.length) L = m; };
  prefer(e => recent.indexOf(e.id) < 0); prefer(e => off.indexOf(e.id) < 0);
  if (tones.length >= 2 && tones[tones.length - 1] === tones[tones.length - 2]) prefer(e => e.tone !== tones[tones.length - 1]);
  const ev = L[Math.floor(rnd() * L.length)];
  if (off.indexOf(ev.id) < 0) off.push(ev.id);
  return { ev: ev.id, kind: ev.kind };
}
/* the boss's trace for this sector (kind 'kael' for every boss), in a version you have not met for the longest time */
function pickKael(R, rnd) {
  const L = EVENTS.filter(e => e.kind === 'kael' && e.boss === (R.boss || 'kael') && e.part === R.sector), rec = R.evRecent || [], fresh = L.filter(e => rec.indexOf(e.id) < 0);
  if (!fresh.length) return L.slice().sort((a, b) => rec.lastIndexOf(a.id) - rec.lastIndexOf(b.id))[0].id;
  return fresh[Math.floor(rnd() * fresh.length)].id;
}
/* the window's working copy: plain JSON, saved with the Run */
function open(R, id, stage) {
  const e = byId(id); if (!e) return null;
  const st = stage ? e.stages[stage] : e, inst = { id: e.id, kind: e.kind, name: e.name, tone: e.tone, who: e.who || null, stage: stage || null, text: st.text, choices: st.choices, hello: null, done: null };
  if (e.kind === 'person' && !stage) {
    const p = person(R, e.who), P = PEOPLE[e.who], lv = level(p);
    if (e.texts) inst.text = e.texts[p.q % e.texts.length];
    const m = /^(.+):(\d)$/.exec(p.later || ''), pe = m && byId(m[1]), later = pe && pe.choices[+m[2]] && pe.choices[+m[2]].later;
    inst.hello = !p.met ? P.first : later || P.hello[lv][p.h % P.hello[lv].length];
    inst.rel = lv;
  }
  return inst;
}
/* called when an event is opened, so it will not come round again this Run */
function mark(R, e) {
  (R.evSeen = R.evSeen || []).push(e.id); R.evTones = (R.evTones || []).concat([e.tone]).slice(-3);
  if (e.kind === 'person') (R.evMet = R.evMet || []).push(e.who);
}
/* after a choice with one of the six */
function relate(R, e, ix, ch) {
  const p = person(R, e.who), was = level(p); p.met++; p.h++;
  const src = byId(e.id); if (src && src.beat) p.beat = Math.max(p.beat, src.beat); else p.q++;
  p.pts = Math.max(0, Math.min(9, p.pts + (ch.rel || 0))); p.last = ch.rel > 0 ? 'helped' : ch.rel < 0 ? 'ignored' : 'met';
  p.later = ch.later ? e.id + ':' + ix : null;
  return { was, now: level(p) };
}
function foe(R, key, ENEMIES) { let id = (FOES[key] || [key, key, key, key, key])[Math.max(0, Math.min(4, R.sector - 1))]; if (!ENEMIES[id]) id = FOE_FALLBACK[id] || 'picket'; return id; }
const scaled = (R, k, n) => (k === 'salvage' || k === 'data') ? Math.round(n * (1 + MUL * ((R.sector || 1) - 1))) : n;
const DEPTS = { science: 'Science', security: 'Security', operations: 'Operations', engineering: 'Engineering', medical: 'Medical' };
/* names: a function dept -> name; without one the department stands in, which reads correctly everywhere */
function fill(t, names) { return String(t == null ? '' : t).replace(/\{(science|security|operations|engineering|medical)\}/g, (m, d) => (names && names(d)) || DEPTS[d]); }
const api = { EVENTS, KINDS, NODES, KIND_W, WEIGHT, PEOPLE, LEVELS, KAEL_TX, KAEL_HAIL, KAEL_PHASE, EPILOGUE, FOES, DEPTS, byId, pickEvent, pickKael, open, mark, relate, person, level, foe, scaled, fill };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RunEvents = api;
})(typeof window !== 'undefined' ? window : globalThis);
