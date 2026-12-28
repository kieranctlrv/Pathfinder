/* ==== THE LOGS in a Run: one place (Missions) for the ship's log and the captain's log ====
   r2CapSync reads what the engine wrote to R.log since the last look (each entry is marked once read), together with the
   state of the Run, and does three things: files it in the codex (ui-codex.js), checks milestones, and gathers the
   facts of the current passage. When the passage is over, the captain writes one short entry from those facts.
   Everything the captain says comes from the hand-written banks below; nothing here changes a rule or uses the Run's dice.
   Saved with the Run in R.cap: {id, out:[{s,p,m,t}], cur, bag, foes, cnt, sec}. */
const CAP_BANK={
  start:['We left the yard at six this morning with full tanks and five officers I mostly picked myself. Kael is five sectors ahead. I would like to be home before the coffee runs out.',
    'First entry. The orders fit on half a page: find Kael, stop him, come back. Somebody at Meridian Hall underlined the last part.',
    'Under way. Kael has a fleet and a head start. We have a good ship and a crew who laughed at my speech in roughly the right places.',
    'Cast off on time, which I am recording because it may not happen again. Kael is out there and we are going after him.',
    'I served under Kael once. He taught me to read a battle line. Today I took the Pathfinder out to go and find him, and I did not sleep much before it.',
    'Day one. The crew are still being polite to each other. That will wear off and we will be better for it.'],
  sector2:['The Shoals. Old hulls in every direction, most of them from the blockade. We came in slowly.','Into the Shoals this morning. It is mostly wreckage, and the pilots have stopped chatting.','The Shoals look like a yard sale after a storm. Plenty to find here, if nobody finds us first.'],
  sector3:['The Murk. The fog sits right up against the windows and the crew talk quietly in it, as if it could hear.','We are in the Murk. Science has asked me to stop saying "can you see anything".','Crossed into the Murk today. I had forgotten how much I dislike fog.'],
  sector4:['The Dead Lanes. No traffic, no chatter on the bands. I left the open channel on in the mess so it would feel less empty.','The Dead Lanes are as named. We passed a marker buoy that has been saying good morning to nobody for eleven years.','Four sectors in. The Dead Lanes are very quiet, and everyone is sleeping badly.'],
  sector5:['The Sill. Past this there are no charts. Kael is here somewhere, and he knows we are too.','We made it to the Sill. I walked the whole ship tonight and said something to everyone I met.','Last sector. I keep thinking about what I will say to Kael, and it keeps getting shorter.'],
  wreck:['Went aboard a dead ship today.','Found a wreck and sent a team across.','Stopped at a wreck. Nobody left aboard to ask, so we left a note of her position for the families.','Another hull with the lights out. The team were careful with her.','Spent the afternoon picking through a wreck.','There was a wreck on the way and we were not proud.'],
  outpost:['Put in at an outpost.','Stopped with a trader who talked the whole time and gave nothing away.','An outpost took us in for an hour.','Traded at a small station. They have a cat. The crew were impossible to round up.','Docked with a trader. Friendly enough, once they saw we were not Cordon.'],
  shop:['Found a proper shop, out here of all places.','Stopped at the big trader. Half the crew went aboard for things we do not need.','A shop today. Clean floors and honest scales, which I have learned to appreciate.','Shopping. I kept the list and the purse.'],
  trace:['We crossed Kael\'s trail. His drive leaves a mark like a signature.','Found where Kael had been. The residue was still settling.','Picked up his trail again. He is not hiding it, and I have not decided what that means.','Kael passed this way. Science showed me the readings and I nodded as though I could read them.','One of Kael\'s log buoys. He still signs off the way he did when I served with him.'],
  gate:['Reached the gate and gave the engineers the night to work.','We made the gate. Hot food, clean tools, and people who are not us.','At the gate. The refit crew tutted over the hull like a doctor with a smoker.','The gate, finally. I let everyone off for four hours and they were all back in three.','Tied up at the gate. Slept in a chair for a while and called it paperwork.'],
  other:['Stopped to look at something that was not on the chart.','We made a stop today that nobody had planned.','A detour. They are usually worth a line in here.'],
  back:['We had doubled back for it, which Operations has been very gracious about.','That meant turning round and going back the way we came. My idea.'],
  meet:['{A} found us and wanted an argument.','Ran into {a}.','{A} came at us with no warning worth the name.','We met {a} on the way through, and they were not in a mood to talk.','Contact today: {a}.','{A} was sitting on the route we wanted.','I picked the wrong stretch of sky and there was {a} in it.'],
  again:['Another {foe}. That makes {n}.','{A} again. The gunners have stopped looking at the recognition charts.','One more {foe} today, number {n} by my count.','We know the shape of {a} by now.'],
  guard:['{A} was holding the gate. No way round, so we went through.','The gate had {a} parked in front of it.','They had left {a} to keep the gate shut.','Before the gate, the guardian: {a}. I had us at stations an hour early and nobody complained.'],
  hunt1:['Kael\'s Rearguard caught up with us.','The Rearguard came up from behind. I had hoped we were quieter than that.','The Rearguard found us today, first time this sector.','We had company from behind today. Kael\'s people, in a hurry.','The aft camera picked up the Rearguard before Science did, and we have all been very kind about it.','I was told we had an hour before the Rearguard. We had ten minutes.'],
  hunt2:['The Rearguard again.','They caught us a second time. They are good at this, and I should know, we had the same teacher.','Second visit from the Rearguard. Same orders, better aim.','The Rearguard, back again. I am starting to recognise their paintwork.','Kael\'s people caught us up once more. They do not seem to sleep.'],
  hunt3:['The Rearguard sent the heavy one this time.','Third time the Rearguard has caught us here. They must be as tired as we are.','The Rearguard once more. They have stopped bothering to hail.'],
  kael:['Kael was waiting. He looked old on the screen. I suppose I did too.','We found him. No speeches in the end, or only his.','Kael turned to meet us at the end of the Sill, exactly the way he taught me to.'],
  winClean:['We won without a mark on us. I have told the gunners not to get used to it.','Not a scratch. I checked twice.','It never laid a glove on us.','Good shooting, good helm work, and no repairs to write up. A tidy one.'],
  winLight:['We won it, for a few dents.','They are done and we are mostly fine.','It cost us a little plating. I will take that trade any day.','A few new holes, all of them small.','Won, and the damage list fits on one page.'],
  winHard:['We won, but it took a real bite out of the hull.','They went down hard and made sure we felt it.','It was closer than I made it sound to the crew.','We came out ahead. Engineering handed me the damage list without a word.'],
  winBrutal:['We won. I have been round the ship twice since and I am still finding things that are broken.','I thought we had lost that one, for a while. So did the ship.','We are alive and they are not, and there was not much in it.','That fight took more out of the ship than I want to write down.'],
  winPlain:['We won.','They came off worse.','It is behind us now.'],
  winLong:['It went on far too long.','{n} rounds of it. My hands were still going afterwards, so I put them in my pockets.','I counted {n} rounds and then stopped counting.','It dragged. Somewhere past the middle I noticed I was still holding a cold mug.','A long one. The night watch slept through none of it.','{n} rounds, start to finish. Everyone on the bridge has lost their voice.','Neither of us would give up, and it took most of the watch to settle.'],
  fled:['We could not win it, so we left. I would do the same again.','I called the withdrawal. Nobody said anything, which was kind of them.','We ran. The log should say so plainly.','Got us out of there. Pride mends for free.'],
  tollPaid:['A Toll Corsair wanted paying to let us by. We paid. It was cheaper than the paint.','We paid a corsair\'s toll today. He gave me a receipt, and I have filed it.','There was a toll. I argued for a while, and then I looked at his guns and found the money.','Paid off a Toll Corsair. Security thinks I should have haggled. Security was not doing the talking.'],
  tollNo:['A Toll Corsair named a price and I said no.','We were asked for a toll and I declined it, politely, the first time.','A corsair wanted paying. I told him we were a Navy ship. He said that was why it was double.'],
  settled:['It ended without anyone being shot to pieces, which I would like more of.','We came to an arrangement. Not my finest hour, but everyone is still here.'],
  guardWin:['The gate is ours.','The way out of the sector is open.','That was the last thing between us and the gate.'],
  unlock:['The yard crew say they can open up another weapon mount now.','There is room for another gun, and Security is already measuring.'],
  slip:['The Rearguard went right past us. We sat with the lights down until they were gone.','Shook the Rearguard off without a shot. I may have cheered.','The Rearguard lost our trail today. Whoever is in charge over there is having a worse evening than I am.'],
  lost:['We lost {nm}. {Dept} is one chair short, and I do not have a good way to write that.','{nm} died today. I wrote to the family before I wrote this.','{nm} is gone. I keep starting to call down to {dept} for a report.','{nm} did not make it. The crew stood in the corridor for a while and nobody told them to.','I have to put down that {nm}, our {dept} officer, was killed today. The rest of this entry can wait.'],
  miss:['I nearly asked for {nm} by name on the bridge today.','Found a mug with {nm}\'s name on it in the galley. I washed it and put it back.','{nm} would have had something to say about today.','They still leave {nm}\'s seat until last at dinner.'],
  promo:['{nm} made {rank}. Earned, and I said so in front of everyone.','Signed the papers for {nm}: {rank} as of today.','Promoted {nm} to {rank}. There was cake, of a kind.','{nm} is a {rank} now, and is trying hard not to look at the new stripe.','{rank} {nm}. It suits them.','Pinned a new stripe on {nm} today. {rank}. I got the pin through on the third try.'],
  promoX:['Somebody earned a new stripe today, and I got to hand it over.','There was a promotion to sign, which is my favourite form.'],
  takeSafe:['Came away with {item} and no trouble.','We took {item} and left the rest for someone who needs it more.','{Item}, stowed and signed for.','The sensible choice was {item}, so that is what we took.'],
  riskHull:['I went for {item} and the ship paid for it with some plating.','Got {item} out. Part of the wreckage came with it, through our side.'],
  riskThreat:['We took {item}, and made enough noise about it that the Rearguard will have heard.','{Item} came aboard, but it took time, and time is what the Rearguard wants from us.'],
  riskLumite:['{Item} for a bit of our lumite. I think that was fair.','It took lumite to pry it loose, but we have {item}.'],
  riskPart:['We got {item}. Something of ours burned out doing it, and Engineering has not forgiven me.','{Item} is aboard. One of our own systems is not speaking to us as a result.'],
  dropPart:['Pulled {item} out of what was left of them.','There was {item} in the debris, still in one piece.','They had {item} aboard. It is ours now.'],
  dropFine:['Good salvage off it, too: {item}.','The debris was worth the stop. {Item}.'],
  buy:['Bought {item}. I haggled badly.','Paid for {item} and got a decent price.','We spent some salvage on {item}.','Came away with {item} and a lighter purse.'],
  buyNone:['Bought nothing. We looked, we nodded, we left.','Prices were what they were, so I kept our salvage.','I kept my hands in my pockets the whole time.'],
  event:['Science logged something new: {ev}.','{Ev}. I had to have it explained to me.','We came across what the charts call "{ev}".','Something odd today. The log has it down as "{ev}".','"{Ev}", according to Science, who were delighted.','The charts have a small question mark here. It turned out to be "{ev}".','Science asked for ten minutes with something called "{ev}". I gave them an hour.','We slowed down for a closer look at "{ev}".','There is an entry in the manual for "{ev}". It is not a long entry.'],
  person:['We met someone today: {ev}.','{Ev} was on the channel this afternoon.','Spoke with {ev}. I have been turning it over since.'],
  evGood:['My order was "{ch}", and it came off.','I said "{ch}". It worked, and I tried to look as if I had expected it to.','"{Ch}" was the call. I would make it again.','We went with "{ch}". No regrets so far.','"{Ch}", I told them, and they did it better than I had described it.','I asked round the table and we settled on "{ch}". It was the right call.'],
  evBad:['My order was "{ch}". It went wrong and that is on me.','I said "{ch}". The ship took the worst of it.','"{Ch}" seemed like a good idea for about four seconds.'],
  evLeave:['I left it alone. Not everything out here is ours to poke.','We looked, and then we left. I wonder about it a little.','I had us go round. Somebody else can be curious.','Left it where it was. Science sighed at me the whole way out.'],
  scanMany:['It took us {n} scans to find a way forward.','{n} scans before anything useful turned up. Science would like it known that the equipment is fine.','We spent most of the watch listening to nothing.'],
  lowHull:['The hull is down to {hull} percent. I can hear it when the ship turns.','{hull} percent hull. We need a yard, or luck.','I would not take this ship into a fight tonight. Hull is at {hull} percent.','Engineering have run out of polite words for the state of the hull.'],
  lowLumite:['Lumite is low. We are counting folds now.','Not much lumite left. I have asked for slower folds and colder corridors.','The tank is nearly dry and I am doing sums on the back of my hand.'],
  threat:['The Rearguard is close. You can tell by how quiet the bridge is.','They are not far behind us now.','I looked at the aft camera more than I needed to today.'],
  fine:['The ship is in good order tonight.','Everyone ate together this evening. That is worth writing down.','No complaints, which on this ship is suspicious.','A good day, on the whole.'],
  musing:['The tea is holding out. I check.','{nm} has started a chess ladder. I am already losing it.','Slept five hours, a personal best.','{nm} asked me what I plan to do after this. I said "fishing", and I have never fished.','Somebody has put a lucky coin on the helm console. I have pretended not to see it.','I read the crew letters list tonight. Everyone had one but the reactor.','{nm} hums on watch. Nobody has the heart to say so.','Wrote half a letter home. I will finish it when there is an ending.','The recycler makes a noise now. {nm} says it is a good noise.','I walked the lower deck after supper. It is a decent ship, this.','{nm} beat the simulator record and has told everyone twice.','We are out of the good biscuits. I hid the last tin, and then I confessed.'],
  late:['He is close. I have stopped rehearsing.','I keep thinking of Kael as my captain. I should stop doing that before we meet.','Not far now. Everyone can feel it.'],
  endWon:['It is over. Kael is beaten and the lanes are open. I have set a course for home and I do not intend to hurry.','We did it. I thought I would feel more, and then {nm} started laughing and I could not stop either.','Kael is finished. He told me once that a captain\'s job is to bring them back. I am going to go and do that.'],
  endLost:['Hull is open and the lights are going. They were a fine crew. If anyone finds this, tell their families I said so.','This will be the last one. We did not get him, but we got close enough that the next ship will know the way.','I have ordered everyone to the boats. I will send this after them. It has been the best ship I ever had.'],
  endAbandon:['I have given the order to stop here. Nobody argued, and I noticed nobody arguing. We are going home.','We are turning back. I wrote out the reasons, and then I crossed out all but one. The crew come first.','That is as far as this voyage goes. I have signed the log and told them it was my decision, because it was.'],
  endDry:['The tank is empty and there is nothing in reach. We have the beacon on and the heating off. Somebody will be along.','No lumite, no way to fold. I did the sums four times. We are safe enough, but the chase is over for us.']
};
const CAP_ITEM={salvage:'salvage',torpedoes:'torpedoes',lumite:'lumite',repair:'hull plate',data:'data cores',part:'a spare part'};
const capUp=s=>String(s).charAt(0).toUpperCase()+String(s).slice(1);
const capAn=s=>(/^[aeiou]/i.test(s)?'an ':'a ')+s;

function capNew(R){
  const late=!!(R.stats&&R.stats.folds);   /* a Run from before this log: its early entries come from the engine log alone */
  return {id:Date.now().toString(36)+(hashStr(R.seed+'')%46656).toString(36),out:[],cur:null,bag:{},rs:hashStr(R.seed+':cap')||1,foes:{},lc:late?(R.lostCrew||[]).length:0,lv:null,
    hull:R.ship.hull,cnt:{risk:0,buys:0,slips:0,hunts:0,old:0,bad:0},best:[],sec:capSec(late)};
}
const capSec=late=>({late:!!late,fights:0,hunts:0,min:1,kinds:{}});
function capRnd(C){let s=C.rs>>>0||1;s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;C.rs=s>>>0;return C.rs/4294967296;}
/* every line of a bank is used once before any comes round again, and never twice running */
function capLine(C,k,v){
  const L=CAP_BANK[k];if(!L)return '';
  let b=C.bag[k];if(!b||!b.q||!b.q.length||b.q.some(i=>!(i<L.length))){const q=L.map((_,i)=>i);for(let i=q.length-1;i>0;i--){const j=Math.floor(capRnd(C)*(i+1)),t=q[i];q[i]=q[j];q[j]=t;}if(b&&q.length>1&&q[0]===b.l)q.push(q.shift());b=C.bag[k]={q,l:-1};}
  b.l=b.q.shift();
  return L[b.l].replace(/\{(\w+)\}/g,(m,n)=>v&&v[n]!=null?v[n]:'');
}

/* ---- reading the engine's log ---- */
function r2CapSync(){
  const R=R2.R;if(!R||!R.ship||!R.officers)return;
  try{capSync(R);}catch(e){if(window.__CAPERR__)throw e;}   /* a log must never stop the game */
}
function capSync(R){
  const C=R.cap&&R.cap.out&&R.cap.cnt&&R.cap.sec?R.cap:(R.cap=capNew(R)),L=R.log||[],fresh=[];
  for(let i=L.length-1;i>=0&&!L[i].lg;i--)fresh.unshift(L[i]);
  const w={won:null,sec:null};   /* what just happened, for the milestones */
  fresh.forEach(e=>{e.lg=1;capTake(R,C,e,w);});
  let ch=capState(R,C)||fresh.length>0;
  if(C.cur&&(R.over||C.cur.s!==R.sector||C.cur.p!==R.passage)){capClose(R,C);ch=true;}
  if(cdxMilestones(R,C,w))ch=true;
  if(R.over&&!C.filed){C.filed=1;cdxFile(R,C);ch=true;}
  if(ch){cdxSave();r2Save();}
}
function capTake(R,C,e,w){
  if(e.t==='start'){C.out.push({s:1,p:0,m:0,t:capLine(C,'start')});cdxPlace('s1',1);return;}
  if(e.t==='crew')return;
  if(e.t==='sector'){if(C.cur)capClose(R,C);w.sec=C.sec;C.sec=capSec();C.cnt.hunts=0;C.newSec=e.s;cdxPlace('s'+e.s,e.s);return;}
  if(!C.cur||C.cur.s!==e.s||C.cur.p!==e.p){if(C.cur)capClose(R,C);C.cur={s:e.s,p:e.p,sc:0,fights:[],buys:[],lost:[],pro:[]};}
  const c=C.cur,lf=c.fights[c.fights.length-1],R0=R.lastFight,D=R0&&lf&&R0.foe===lf.foe&&R0.sector===e.s&&R0.passage===e.p?R0:null,O=R.offers;
  switch(e.t){
    case 'scan':c.sc++;break;
    case 'fold':c.fold=e.type;if(R.cur&&R.cur.card&&R.cur.card.old){c.old=1;C.cnt.old++;}
      if(e.type!=='contact'&&e.type!=='guardian')cdxPlace(e.type,e.s);
      C.sec.kinds[e.type==='shop'?'outpost':e.type]=1;break;
    case 'interceptSlipped':c.slip=1;C.cnt.slips++;break;
    case 'fight':{const h=e.hunt!=null&&e.hunt>=0?e.hunt:null;C.foes[e.foe]=(C.foes[e.foe]||0)+1;c.fights.push({foe:e.foe,g:!!e.guardian,h,n:C.foes[e.foe],nh:h!=null?++C.cnt.hunts:0});
      if(h!=null)C.sec.hunts++;else if(!e.guardian)C.sec.fights++;cdxFoe(e.foe,'n',e.s);break;}
    case 'drop':if(lf&&!lf.res){capWon(R,C,c,lf,D,w);}c.drop={kind:e.kind,grade:e.grade,item:capItem(O&&O.auto&&O.free&&O.free[0],e.kind)};break;
    case 'fled':if(lf&&!lf.res){lf.res='fled';cdxFoe(lf.foe,'f',e.s);}break;
    case 'claim':{const o=O&&O.free&&R2.took&&O.free.find(x=>x.id===R2.took.id);c.claim={item:capItem(o,e.kind),risk:e.risk||null};if(e.risk)C.cnt.risk++;break;}
    case 'buy':{const o=O&&O.paid&&O.paid.filter(x=>x.sold&&x.kind===e.kind).pop();c.buys.push(capItem(o,e.kind));C.cnt.buys++;break;}
    case 'event':{const def=cdxEvent(e.id),q=def&&def.choices&&def.choices[e.choice],lab=e.label||(q&&q.label)||'';
      c.ev={id:e.id,name:def?def.name:e.id,kind:def&&def.kind,ch:lab,bad:!!e.bad};if(e.bad)C.cnt.bad++;C.sec.kinds.anomaly=1;
      cdxEv(C,e.id,e.s,e.p,lab,!!e.bad);break;}
    case 'unlock':c.unlock=1;break;
    case 'tollPaid':c.toll='tollPaid';cdxFoe(e.foe||'corsair','n',e.s);break;
    case 'tollRefused':c.toll='tollNo';break;
    case 'end':c.end=R.flags&&R.flags.abandoned?'abandoned':e.result;if(c.end==='abandoned'){if(lf&&!lf.res)lf.res='left';}else if(lf&&!lf.res){if(e.result==='won')capWon(R,C,c,lf,D,w);else{lf.res='lost';cdxFoe(lf.foe,'l',e.s);}}break;
  }
}
function capWon(R,C,c,lf,D,w){
  lf.res='won';if(D){lf.turns=D.turns;lf.taken=D.taken/Math.max(1,R.ship.hullMax);}
  cdxFoe(lf.foe,'w',c.s);w.won={foe:lf.foe,g:lf.g,h:lf.h,turns:D?D.turns:null,taken:D?D.taken:null};
  const nm=capFoe(lf.foe),at=' in '+capSecName(c.s);
  if(lf.foe==='kael')C.best.push({k:'kael',v:100,t:'Beat Kael at the end of the Sill.'});
  if(D){if(D.taken===0)C.best.push({k:'clean',v:20+(lf.g?20:0)+c.s,t:'Beat '+nm+at+' without losing any hull.'});
    if(lf.taken>=.35)C.best.push({k:'hard',v:Math.round(lf.taken*60),t:'Beat '+nm+at+' after losing '+Math.round(lf.taken*100)+'% of the hull.'});
    if(D.turns>=12)C.best.push({k:'long',v:D.turns,t:'Outlasted '+nm+at+' over '+D.turns+' turns.'});}
}
/* a part in a sentence: "a Pulse Lance", "a set of Vector Thrusters", "Reactive Plating", "Fire Suppression gear" */
const capPart=n=>/(thrusters|emitters)$/i.test(n)?'a set of '+n:/plating$/i.test(n)?n:/(suppression|control|response)$/i.test(n)?n+' gear':capAn(n);
const capItem=(o,k)=>o&&o.part&&r2Part(o.part)?capPart(r2Part(o.part).name):CAP_ITEM[k]||'supplies';
const capSecName=n=>{const s=RM.SECTORS[n-1];return s?s.name.replace(/^The /,'the '):'sector '+n;};
function capFoe(id){const E=RD.ENEMIES[id];if(!E)return 'an unknown ship';return E.role==='warden'||/^(Warden|The) /.test(E.name)?E.name:capAn(E.name);}

/* what the log does not say: losses, promotions, parts seen, hazards, the lowest the hull has been */
function capState(R,C){
  let ch=false;const c=C.cur,lost=R.lostCrew||[];
  C.sec.min=Math.min(C.sec.min,R.ship.hull/Math.max(1,R.ship.hullMax));
  if(lost.length>C.lc){lost.slice(C.lc).forEach(x=>{if(c)c.lost.push({nm:x.nm,d:x.d});});C.lc=lost.length;ch=true;}
  const lv={};Object.keys(R.officers).forEach(d=>{const o=R.officers[d];lv[d]=[o.nm||'',o.level||0,o.alive?1:0];
    const was=C.lv&&C.lv[d];if(was&&o.nm&&was[0]===o.nm&&o.level>was[1]){if(c)c.pro.push({nm:o.nm,lv:o.level});C.best.push({k:'pro'+o.nm,v:8+o.level*5,t:o.nm+' made '+capRank(o.level)+'.'});ch=true;}});
  C.lv=lv;
  if(R.phase==='event'&&R.event&&R.event.id&&cdxEv(C,R.event.id,R.sector,R.passage))ch=true;
  const hz=cdxHazNow(R);if(hz&&C.sec.haz!==hz.id){C.sec.haz=hz.id;cdxHaz(hz.id,R.sector);ch=true;}
  if(cdxPartsSeen(R,C))ch=true;
  return ch;
}
const capRank=n=>['Ensign','Lieutenant','Lieutenant Commander','Commander'][clamp(n,0,3)];

/* ---- the entry: what happened first, then what it cost, then a thought if there is room ---- */
function capClose(R,C){
  const c=C.cur;C.cur=null;if(!c)return;
  const T=[],put=(k,v)=>{const s=capLine(C,k,v);if(s)T.push(s);},hullP=Math.round(R.ship.hull/Math.max(1,R.ship.hullMax)*100),live=(R.sector>c.s?RM.passages(R,c.s):0)+R.passage-c.p<=1&&R.sector-c.s<=1;   /* an old save is caught up in one go: its past has no state to describe */
  const heavy=c.lost.length>0||!!c.end;
  if(C.newSec===c.s){put('sector'+c.s);C.newSec=0;}
  if(c.sc>=4&&!heavy&&!T.length)put('scanMany',{n:capNum(c.sc,1)});
  if(c.slip)put('slip');
  if(c.toll)put(c.toll);
  c.fights.forEach(f=>{
    const E=RD.ENEMIES[f.foe]||{name:'unknown ship'},a=capFoe(f.foe),v={a,A:capUp(a),foe:E.name,n:capNum(f.n)};
    if(f.foe==='kael')put('kael');else if(f.h!=null)put('hunt'+clamp(f.nh||1,1,3),v);else if(f.g)put('guard',v);else put(f.n>1?'again':'meet',v);
    if(f.res==='won'){if(c.end!=='won'){if(f.turns>=12&&!c.lost.length&&T.length<4)put('winLong',{n:capNum(f.turns,1)});put(f.taken==null?'winPlain':f.taken<=0?'winClean':f.taken<.12?'winLight':f.taken<.35?'winHard':'winBrutal',v);}}
    else if(f.res==='fled')put('fled');else if(!f.res)put('settled');
    if(f.g&&f.res==='won'&&c.end!=='won'&&T.length<4)put(c.unlock&&!c.lost.length?'unlock':'guardWin');
  });
  if(c.fold&&c.fold!=='contact'&&c.fold!=='guardian'&&!c.ev&&!c.end)put(CAP_BANK[c.fold]&&['wreck','outpost','shop','trace','gate'].indexOf(c.fold)>=0?c.fold:'other');
  if(c.ev){const nm=String(c.ev.name||'something'),pr=c.ev.kind==='person'||c.ev.kind==='kael',v={ev:pr&&!/^(a|an|the) /i.test(nm)?nm:nm.charAt(0).toLowerCase()+nm.slice(1),Ev:capUp(nm),ch:c.ev.ch,Ch:c.ev.ch};put(pr?'person':'event',v);
    if(!c.ev.ch||/^(leave|move on|go round|ignore)/i.test(c.ev.ch))put('evLeave');else put(c.ev.bad?'evBad':'evGood',v);}
  if(c.old&&!c.lost.length)put('back');
  if(c.claim){const v={item:c.claim.item,Item:capUp(c.claim.item)},r=c.claim.risk;put(r==='hull'?'riskHull':r==='threat'?'riskThreat':r==='lumite'&&v.item!=='lumite'?'riskLumite':r==='part'?'riskPart':'takeSafe',v);}
  else if(c.drop&&!c.lost.length&&T.length<5){const it=c.drop.kind==='salvage'?'more scrap than we could stack':c.drop.item,v={item:it,Item:capUp(it)};if(c.drop.kind==='part')put('dropPart',v);else if(c.drop.grade==='rare'||c.drop.grade==='prize')put('dropFine',v);}
  if(c.fold==='shop'||c.fold==='outpost'){if(c.buys.length)put('buy',{item:capList(c.buys)});else if(!c.end)put('buyNone');}
  if(c.pro.length&&!c.lost.length){const x=c.pro[0];put('promo',{nm:x.nm,rank:capRank(x.lv)});}
  /* a death goes last, and the lighter lines (the promotion, the new gun, the long count) stay out of that entry */
  c.lost.forEach(x=>{const d=r2U(R2_DEPT[x.d]||x.d||'').toLowerCase();put('lost',{nm:x.nm,dept:capUp(d),Dept:capUp(d)});C.gone=(C.gone||[]).concat([x.nm]).slice(-5);C.goneP=c.s*10+c.p;});
  if(c.end){put(c.end==='won'?'endWon':c.end==='abandoned'?'endAbandon':c.fights.some(f=>f.res==='lost')?'endLost':'endDry',{nm:capAnyone(R,C)});}
  else if(!c.lost.length&&live){
    /* one closing thought at most: the state of the ship if it matters, else someone aboard */
    const r=capRnd(C),room=T.length<4,k=c.s*10+c.p;
    if(hullP<30&&C.saidHull!==k-1){put('lowHull',{hull:hullP});C.saidHull=k;}
    else if(R.ship.lumite<2&&C.saidLum!==k-1){put('lowLumite');C.saidLum=k;}
    else if(room&&R.threat>=60&&r<.5)put('threat');
    else if(room&&(C.gone||[]).length&&k-(C.goneP||0)>=2&&r<.22)put('miss',{nm:C.gone[Math.floor(capRnd(C)*C.gone.length)]});
    else if(room&&c.s===5&&r<.5)put('late');
    else if(room&&hullP>85&&r<.3)put('fine');
    else if(room&&r<.75)put('musing',{nm:capAnyone(R,C)});
  }
  if(!T.length)put('musing',{nm:capAnyone(R,C)});
  C.hull=R.ship.hull;
  C.out.push({s:c.s,p:c.p,m:live?Math.round(R.shipMin||0):null,t:T.map(capUp).join(' ')});if(C.out.length>60)C.out.splice(1,C.out.length-60);
}
function capAnyone(R,C){const a=Object.keys(R.officers).filter(d=>R.officers[d].alive&&R.officers[d].nm).map(d=>R.officers[d].nm);return a.length?a[Math.floor(capRnd(C)*a.length)]:'The cook';}
function capNum(n,cap){const w=['none','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||String(n);return cap?capUp(w):w;}
function capList(a){const u=a.filter((x,i)=>a.indexOf(x)===i);return u.length<2?u[0]||'nothing':u.slice(0,-1).join(', ')+' and '+u[u.length-1];}

/* a captain's log as elements: used on Missions and in the service record */
function capWhen(e){
  if(e.p===0)return 'DAY 1 · DEPARTURE';
  const d=e.m!=null?r2ShipTime({shipMin:e.m}):null;
  return (d?'DAY '+d.day+', '+d.hm+' · ':'')+r2U(capSecName(e.s))+' · PASSAGE '+e.p;
}
function capEntries(out,newest){
  const w=el('div','cap-log'),L=(out||[]).filter(e=>e&&typeof e.t==='string');
  (newest?L.slice().reverse():L).forEach(e=>{const a=el('article','cap-e'),h=el('h5'),p=el('p');h.textContent=capWhen(e);p.textContent=e.t;a.appendChild(h);a.appendChild(p);w.appendChild(a);});
  return w;
}

/* ---- MISSIONS in a Run: the log on the left (captain's or ship's), orders and crew on the right ---- */
const R2_LOG={who:'all',pass:'all',tab:'cap'};
function r2LogTabs(host,items,cur,fn){
  const w=el('div','rowbtn lg-f');w.setAttribute('role','tablist');
  items.forEach(([k,t])=>{const b=el('button','mini'+(k===cur?' on':''));b.type='button';b.dataset.tk=k;b.setAttribute('role','tab');b.setAttribute('aria-selected',k===cur?'true':'false');b.textContent=t;b.addEventListener('click',()=>{SND.tap();fn(k);});w.appendChild(b);});
  host.appendChild(w);return w;
}
/* rebuild a screen and give the focus back to the tab that was pressed, so the keyboard keeps its place */
function r2LogAgain(view,k){remountView(view);const b=k&&$('#view [data-tk="'+k+'"]');if(b)b.focus();}
function r2ShipLog(b){
  const R=R2.R,v=R.vox||[],passes=[];v.forEach(e=>{if(e.k==='div'&&passes.indexOf(e.t)<0)passes.push(e.t);});
  if(R2_LOG.pass!=='all'&&passes.indexOf(R2_LOG.pass)<0)R2_LOG.pass='all';   /* a filter left over from another Run */
  const fr=r2LogTabs(b,[['all','EVERYTHING'],['off','OFFICERS'],['card','CARDS'],['sys','COMPUTER']],R2_LOG.who,k=>{R2_LOG.who=k;r2LogAgain('missions',k);});
  const sel=el('select','lg-sel');sel.setAttribute('aria-label','Passage');[['all','ALL PASSAGES']].concat(passes.map(t=>[t,t])).forEach(([k,t])=>{const op=el('option');op.value=k;op.textContent=t;if(R2_LOG.pass===k)op.selected=true;sel.appendChild(op);});
  sel.addEventListener('change',()=>{R2_LOG.pass=sel.value;remountView('missions');const s=$('#view .lg-sel');if(s)s.focus();});fr.appendChild(sel);
  const st=el('div','lg-stream'),tm=m=>{const t=r2ShipTime({shipMin:m||0});return 'D'+t.day+' '+t.hm;};st.tabIndex=0;
  let cur=null,n=0;const G=[[]];   /* newest passage first, each passage in the order it happened */
  v.forEach(e=>{
    if(e.k==='div'){cur=e.t;G.push([]);}
    if(R2_LOG.pass!=='all'&&cur!==R2_LOG.pass)return;
    if(e.k!=='div'&&R2_LOG.who!=='all'&&e.k!==R2_LOG.who)return;
    let x;
    if(e.k==='div'){x=el('div','fd-div');x.textContent=e.t;}
    else if(e.k==='card'){x=el('div','fd-card'+(e.tone?' tone-'+e.tone:''));const h=el('h5');h.textContent=e.t;x.appendChild(h);(e.rows||[]).forEach(r=>{const q=el('p');q.textContent=r;x.appendChild(q);});n++;}
    else if(e.k==='off'){x=r2VoxOff(e);n++;}
    else if(e.k==='hail'){x=r2HailCard(e);n++;}
    else{x=el('p','fd-sys'+(e.bad?' bad':''));const t=el('time');t.textContent=tm(e.m);const sp=el('span');sp.textContent=e.t;x.appendChild(t);x.appendChild(sp);n++;}
    G[G.length-1].push(x);
  });
  if(!n)st.appendChild(r2Note('NOTHING LOGGED FOR THIS FILTER YET.'));
  else G.reverse().forEach(g=>{if(g.length>1||(g[0]&&!g[0].classList.contains('fd-div')))g.forEach(x=>st.appendChild(x));});
  b.appendChild(st);
}
function r2LogView(root){
  const R=R2.R,C=R.cap||{out:[]};root.classList.add('ml');
  const lp=r2P('THE LOG','peach');lp.classList.add('ml-log');const lb=r2Body(lp);
  const tabs=el('div');lp.querySelector('.ph').insertBefore(tabs,lp.querySelector('.ph').firstChild);
  r2LogTabs(tabs,[['cap','CAPTAIN\'S LOG'],['ship','SHIP\'S LOG']],R2_LOG.tab,k=>{R2_LOG.tab=k;r2LogAgain('missions',k);});
  if(R2_LOG.tab==='cap'){
    if(!(C.out||[]).length)lb.appendChild(r2Note('NO ENTRIES YET. THE CAPTAIN WRITES ONE AT THE END OF EACH PASSAGE.'));
    else{const w=capEntries(C.out,true);w.tabIndex=0;lb.appendChild(w);}
  }else r2ShipLog(lb);
  root.appendChild(lp);
}
R2V.missions=root=>{
  const R=R2.R;r2LogView(root);
  const p=r2P('NAVY','lav'),b=r2Body(p),tabs=el('div');p.classList.add('ml-side');p.querySelector('.ph').insertBefore(tabs,p.querySelector('.ph').firstChild);
  if(S.missTab!=='crew')S.missTab='orders';
  r2LogTabs(tabs,[['orders','ORDERS'],['crew','CREW']],S.missTab,k=>{S.missTab=k;r2LogAgain('missions',k);});
  const card=(title,lines,cls)=>{const c=el('div','mcard '+cls),h=el('h5');h.textContent=title;c.appendChild(h);lines.filter(Boolean).forEach(l=>{const q=el('p');q.textContent=l;c.appendChild(q);});b.appendChild(c);};
  if(S.missTab==='orders'){
    RM.SECTORS.forEach((sc,i)=>{
      const n=i+1,won=R.over==='won'&&n===5,done=R.sector>n||won,cur=R.sector===n&&!R.over,g=RD.ENEMIES[RM.GUARDIANS[n]],box=x=>x?'[X] ':'[ ] ';
      card('SECTOR '+n+': '+r2U(sc.name)+(done?'  (COMPLETE)':cur?'  (CURRENT)':''),n===5?['REACH THE END OF THE SILL.',box(won)+'BREAK KAEL']:
        ['CROSS '+RM.passages(R,n)+' PASSAGES AND REFIT AT THE GATE.'+(RD.HAZARDS[n]&&R.sector>=n?' HAZARD: '+r2U(RD.HAZARDS[n].name)+'.':''),box(done||(cur&&R.passage>RM.guardianAt(R)))+'BEAT THE GUARDIAN: '+r2U(g?g.name:'UNKNOWN'),box(done)+'REFIT AT THE GATE'],done?'done':cur?'on':'locked');
    });
    b.appendChild(r2KV([['SEED',R.seed],['SHIP TIME','DAY '+r2ShipTime(R).day+', '+r2ShipTime(R).hm],['RUN TIME',r2Time(R.secs)]]));
  }else{
    Object.keys(RD.DEPT).forEach(d=>{
      const o=R.officers[d],of=r2Officer(d),lv=clamp(o.level,0,3);
      card(R2_DEPT[d]+' · '+(o.alive&&of?of.nm.toUpperCase()+(o.vet?' ★':''):'UNMANNED'),[o.alive?R2_RANK[lv]+' · '+(lv<3?'XP '+o.xp+' OF '+RC.XP_LEVELS[lv]:'TOP RANK'):'REPLACED AFTER THE FIGHT.'].concat(r2PerkList(d).filter(k=>k.on).map(k=>'◆ '+k.t)),o.alive?'on':'locked');
    });
    const lost=(R.lostCrew||[]);
    if(lost.length){b.appendChild(Object.assign(el('h4'),{textContent:'LOST THIS RUN'}));lost.forEach(x=>b.appendChild(r2Note(x.nm+', '+(R2_DEPT[x.d]||''),'bad')));}
    b.appendChild(r2Note('OFFICERS RISE IN RANK BY FIGHTING. A HIGHER RANK ADDS PERKS AND TEACHES THEIR DEPARTMENT\'S PARTS FASTER.'));
  }
  root.appendChild(p);
};
