/* ---- Run: the officers' voices (core loop step 6). The computer states facts; officers break in, once per moment, in their own words ---- */
const R2_SURN=['Varro','Adeyemi','Brask','Castellane','Ehrlund','Faraji','Galloway','Haddad','Ishikawa','Jovan','Kestrel','Laurent','Madsen','Novak','Oduya','Pell','Quill','Ravel','Soto','Tavish','Ueda','Varga','Whitlock','Yarrow','Zubiri','Ansel','Mireault','Coyle','Orrin','Nakash','Breen','Halvard','Ibarra','Kade','Lusk','Marchetti','Okoro','Rhee','Sallow','Thorne'];
const R2_RSHORT=['ENS.','LT.','LT CMDR.','CMDR.'];
const R2_DCOL={science:'blue',operations:'peach',engineering:'orange',security:'salmon',medical:'lav'};
/* each officer gets a name the first time it is needed; a replacement gets a new one */
function r2Officer(d){
  const R=R2.R,o=R&&R.officers[d];if(!o)return null;
  if(!o.nm){const used=Object.keys(R.officers).map(k=>R.officers[k].nm).concat(R.lostNames||[]);
    const h=hashStr(R.seed+':'+d+':'+((R.offN=(R.offN||0)+1)));let i=h%R2_SURN.length;for(let k=0;k<R2_SURN.length&&used.indexOf(R2_SURN[i])>=0;k++)i=(i+1)%R2_SURN.length;o.nm=R2_SURN[i];}
  return {nm:o.nm,alive:o.alive,lv:clamp(o.level,0,3),tag:R2_RSHORT[clamp(o.level,0,3)]+' '+o.nm.toUpperCase()};
}
/* line banks: [department, lines]. {x} fills from the call. The picker never repeats the last few lines of a bank (r2VLine) */
const R2_VB={
  scanFound:['science',['Contact. {what}, {dist} light years out.','There. {what}. Not much to go on yet, but it\'s real.','Got a return on that one. {what}.','{what}, {dist} out. I\'ll keep refining it.','{what}. It was hiding behind its own echo.','One return. {what}, {dist} light years, and not in any hurry.','I have {what}. I also have a cramp. Both real.','{what}, {dist} out. That\'s the best look I can give you from here.']],
  scanMany:['science',['{n} returns on the board. Take your pick, Captain.','{n} contacts. Somebody\'s been through here.','Busy patch of nothing, this. {n} returns.','{n} of them. I\'d been about to say it was quiet.','{n} contacts, all plotted. I\'ve put the odd one at the end.','{n} returns. One of them is probably the good one.']],
  scanEmpty:['science',['Nothing. Either it\'s empty or it\'s hiding.','Clean sweep. Clean as in empty.','Nothing on that heading. I\'d try another.','Not a whisper. Turn us and I\'ll go again.','Nothing there. I checked twice, out of pride.','Empty. Very well-made emptiness, but empty.','That way is just more way. Try another.','No returns. We\'ve ruled out a direction, which is most of science.']],
  scanHint:['science',['Wait. Faint return, off our bow. I\'ve given helm the bearing.','There\'s something at the edge of the noise. Helm has the heading.','I\'m not sure, Captain, but I\'d look over there. Bearing\'s set.','Something moved where nothing should. Helm has it.','Call it a hunch with a number attached. Helm has the number.','There. No, there. Bearing\'s set, go before it gets shy.']],
  scanHintFar:['science',['It\'s far out. I\'ve set a focus scan for it.','Faint and a long way off. Focus scan is set, bearing\'s with helm.','Right at the end of our reach. A narrow beam should get it.','Too far for a sweep. I\'ve lined up a focus scan on the spot.']],
  scanHostile:['security',['That one\'s armed. {foe}.','{foe}. Weapons warm. I\'d pick our moment.','Hostile on the board. {foe}. Your call, Captain.','{foe}. They haven\'t seen us. That won\'t last.','I know that silhouette. {foe}.','{foe}, guns out. We could go round. I\'m only mentioning it.']],
  gateReading:['operations',['That faint one dead ahead could be the gate. Too far to fold yet.','Long-range reading on that bearing. Smells like the gate.','Steady signal, way out ahead. If I had to bet, that\'s our gate.','Something big and regular out there. Gates are big and regular.']],
  gateBearing:['operations',['I\'ve worked out the gate\'s bearing. It\'s on the map.','Gate bearing\'s plotted. Doesn\'t mean we\'re there yet.','Got the gate\'s bearing. I\'ve drawn it on the map, in the good pencil.','The gate\'s that way. Everything else is up to you.']],
  foldStart:['operations',['Course laid in for {dest}. Fold {f}.','{dest}, fold {f}. Hold onto something.','Plotted. {dest}. We\'ll be there before the tea\'s cold.','Fold {f} to {dest}. Engines answer.','{dest}, fold {f}. She\'s going nicely.','Under way. {dest} at fold {f}, by the scenic route, which is the only route.','{dest}. Fold {f}. Mind your cups.','Fold {f}, and we\'re away. {dest} next.']],
  arrive_wreck:['science',['Hull\'s cold. Whoever crewed her isn\'t here anymore.','Salvage, Captain. Some of it\'s even safe to touch.','Dead ship. Her cargo bay\'s still sealed.','No lights, no heat. The boats are gone, so they had time.','She\'s been here years. Something\'s been keeping her tidy. Dust, mostly.','Wreck off the bow. I\'ve marked which bits are holding up the other bits.']],
  arrive_outpost:['operations',['Trader\'s open. Prices are what you\'d expect out here.','They\'re hailing. Polite enough, for people who want our salvage.','Docked. They\'ve asked us not to lean on the airlock.','Small place. One counter, one cat, no refunds.']],
  arrive_shop:['operations',['The shop\'s open. I\'ve counted our salvage, so you don\'t have to look.','Proper dock, proper stock. Try to look like we\'re only browsing.','They\'ve put the lights on for us. That goes on the bill, I expect.','Docked. The sign says NO CREDIT. It says it four times.']],
  arrive_anomaly:['science',['I don\'t like this one. Which means I want a closer look.','Readings don\'t add up. Give me a minute, Captain.','I have three explanations and they can\'t all be wrong. Can they?','That isn\'t in the manual. I\'ve checked. I wrote some of the manual.','Oh, that\'s lovely. Nobody touch it.']],
  arrive_distress:['medical',['Sickbay\'s ready. Tell me how many.','Somebody\'s calling and we\'re nearest. That\'s the whole rule, isn\'t it?','I\'ve put the kettle on and the lamps up. In that order.','They sound calm. I\'d hurry.']],
  arrive_colony:['operations',['Settlement\'s hailing. They\'ve turned their porch lights on.','We\'re down in one piece. There\'s a committee. There\'s always a committee.','Small place. They\'ve seen the ship and somebody\'s gone to find a clean coat.','Landing field\'s clear. Mostly clear. That\'s a goat.']],
  arrive_signal:['security',['No registry, no name. I\'d like it noted that I said so.','Somebody\'s calling and won\'t say who. Shields are up, politely.','That signal wants us to come closer. I\'d like to know why.','Could be a trap. Could be a birthday. I\'ve planned for both.']],
  arrive_person:['operations',['We know this one, Captain. Putting them through.','There\'s a hail, and it\'s a friendly one. I\'d forgotten the noise they make.','They asked for the ship by name. Line\'s open.','Call for you. They said you\'d know who it was.']],
  arrive_trace:['science',['Kael came through here. Not long ago.','Drive residue. It\'s his. We\'re on the right track.','He\'s left something. He isn\'t careless, so he meant us to find it.','This is his wake. You can tell. It\'s very straight.']],
  arrive_gate:['operations',['Gate\'s live. Refit crews are standing by.','There she is. The way out of this sector.','Gate control has us. They\'ve asked for our papers, and then for our autographs.','Gate ahead, lights on. I never get tired of that.']],
  arrive_contact:['security',['{foe}, and they\'ve seen us. Battle stations.','They\'re turning to meet us. {foe}.','{foe}, dead ahead. So much for quiet.','{foe}. They were waiting. Everyone to stations, please.']],
  arrive_guardian:['security',['That\'s the big one. {foe}. Everything we\'ve got, Captain.','Sector guardian. {foe}. We don\'t get past without going through.','{foe}, right across the gate. They\'ve had time to get comfortable.','There\'s the door, and there\'s {foe} in front of it. Stations, please.']],
  interceptWarn:['security',['Fast mover off our stern. It\'s the Rearguard. They\'ll be on us soon.','Kael\'s dogs have our scent. Aft, closing. Get us ready, Captain.','Contact aft, coming hard. That\'s the Rearguard.','Somebody\'s behind us and they\'re not lost. Rearguard.','Rearguard\'s found us. We\'ve a little time. I\'d spend it well.','Aft watch just said a word I won\'t repeat. Rearguard, closing.']],
  interceptCloser:['security',['They\'re still sniffing about. The jammer\'s buying us time.','They lost us for a moment. Not for long.','They\'ve turned the wrong way. They\'ll notice.','Still back there, still looking. Nobody drop anything.']],
  interceptSlip:['security',['They went right past us. Don\'t make me do that again.','Gone. They\'re chasing a ghost.','They\'re off after our echo. I hope it leads them a dance.','That\'s them gone. You can all breathe. I\'m told it helps.']],
  interceptStart:['security',['Here they come. Shields up.','Rearguard\'s on us. Weapons free when you\'re ready.','That\'s as far as we run. Stations, please.','They\'ve caught us up. Let\'s make them sorry about the effort.']],
  fightWin:['security',['Target\'s down.','That\'s done. Nice shooting, Captain.','Threat\'s gone. I\'ll take it.','She\'s finished. Their boats are away, I counted.','All clear. Gun crews would like it known that they\'re wonderful.','That\'s the last of it. Standing down, one eye open.','Down. I\'ve started the report. It\'s a short one.','And that\'s that. I\'d like a sandwich.']],
  fightWinHurt:['engineering',['We won. The ship\'s not happy about it. Hull\'s at {hull}.','She\'s holding together. Barely. {hull} hull.','{hull} hull. I\'ve seen worse. I\'ve seen worse on this ship, last week.','We\'re in one piece, if you\'re generous about what counts as a piece. {hull} hull.','I\'ve got {hull} of a hull and a list. The list is longer.','Nobody lean on deck six. {hull} hull, and I\'m working on it.']],
  fightFled:['operations',['We\'re clear. Nobody\'s following. Yet.','Out of range. Let\'s not do that twice.','We\'re away. I\'ll log it as a brisk withdrawal.','Clear. That was closer than I\'ll be telling my mother.']],
  casualty:['medical',['We lost {name}. I\'m sorry, Captain. {dept} is short-handed until the new officer settles in.','{name} didn\'t make it. I\'ve moved someone up into {dept}.','{name} is dead, Captain. I was there. There\'s someone at the {dept} station, and I\'d go and say hello when you can.','We couldn\'t save {name}. {dept} is covered. I\'ll write to the family, but they\'ll want it from you.']],
  promotion:['@',['Thank you, Captain. I won\'t let you down.','Didn\'t think I\'d see the stripe this soon.','Noted, Captain. And appreciated.','I\'ll have to sew that on myself, won\'t I. Thank you, Captain.','They told me it came with a better chair. It\'s the same chair. Thank you.','I\'d prepared something to say. It\'s gone. Thank you, Captain.']],
  rerouteDone:['engineering',['Power\'s where you wanted it.','Reroute\'s in. Everything\'s humming.','Done. She took it well.','That\'s in. Something on deck four objected, briefly.','Power\'s moved. If the lights flickered, that was me being gentle.','Done. She likes that one, I think. You can hear it.']],
  rerouteNow:['engineering',['Landed it early. That\'s the one favour this sector.','Forced it through. Don\'t ask me twice before the gate.','It\'s in, and it\'s early, and I\'d rather not say how.','Done ahead of time. I owe a fuse box an apology.']],
  lumiteLow:['engineering',['Lumite\'s getting thin, Captain. Plan the next folds carefully.','We\'re running on fumes. Slower folds stretch it.','The tank\'s making the empty noise. Easy on the fold factor.','I can see the bottom of the tank. It\'s very clean. Slower folds, please.']],
  sectorEnter:['operations',['{sector}. New ground.','{sector}. Charts are thin out here.','Welcome to {sector}. The chart has a coffee ring on it, so somebody\'s been.','That\'s {sector}, then. It looked smaller on paper.','Through the gate. {sector}, and nobody shooting. A good start.']],
  backOnStation:['operations',['We\'re clear. The fold\'s ready when you are.','Back on course whenever you say.','I kept our place. Say the word.','Now, where were we? Course is still laid in.']],
  partOffline:['engineering',['{part}\'s down. I\'ll need salvage to fix it.','Lost the {part}. It can be repaired, not today.','The {part} has stopped. I\'ve asked it nicely. Next is salvage.','{part} is out. Give me parts and an hour and don\'t watch.']],
  ev_kind_a:['medical',['That was the right thing. It was also the expensive thing. It often is.','Good. I\'d have asked you to, and I\'d have been a nuisance about it.','I\'ll remember that one, Captain.','You could have gone past. I noticed that you didn\'t.','That\'s what the ship\'s for, if anybody asks.']],
  ev_kind_b:['operations',['It\'s put us behind. I\'ve moved the schedule. I never liked that schedule.','For the log: we stopped. For my own part: good.','They waved, you know. When we left. I flashed the lights back.','Crew\'s been talking about it at the change of watch. Nicely, for once.']],
  ev_honest_a:['science',['I\'ve written it down exactly as it happened. It reads better that way.','That will be awkward in the report. I\'ll leave it in.','The truth and a clear chart. That\'s a good day\'s work.','Accurate, Captain. I have no higher compliment.']],
  ev_honest_b:['security',['You just told them. Straight out. I\'d have had a hand on something.','Honest. Risky, but it saves remembering which lie we told.','No tricks. They didn\'t know what to do with that. I nearly didn\'t either.','Said it plainly. I like plain. You can aim by it.']],
  ev_practical_a:['engineering',['Sensible. I\'ll take sensible over glorious. Glorious always needs welding.','That\'ll do nicely. Nothing\'s on fire and I\'ve checked.','No fuss, no holes. My sort of afternoon.','I can use that. I\'ve already used some of it.']],
  ev_practical_b:['operations',['In, out, and only a little late.','Tidy. I\'ll log it before it gets untidy.','That\'s sorted. Next problem, please.','Good trade. I checked the sums on the way back.']],
  ev_bold_a:['security',['I\'d like to be warned next time. I\'d also like there to be a next time.','That should not have worked. Well done.','My heart\'s still going. I\'ll put it down as drill.','Bold. I\'ve used another word in my notes.']],
  ev_bold_b:['science',['I had calculated the odds. I\'m glad that I didn\'t mention them.','Fascinating. Please never do it again. Unless there\'s more data in it.','We learned a great deal very quickly. I\'m still sitting down.','For the record, I closed my eyes. The instruments didn\'t.']],
  ev_bad_a:['engineering',['It could\'ve been worse. I say that a lot. I\'d like to stop.','I\'ll fix it. Don\'t tell me how it happened, I was watching.','Well. That\'s going on the list.','I\'ve seen the damage. I\'ve also seen better ideas.']],
  ev_bad_b:['medical',['Everybody\'s in one piece. I counted twice, and I\'ll count again at supper.','It was a fair chance and it went the other way. That happens to good captains.','Nobody\'s hurt badly. Two of them are pretending otherwise.','Sit down for a minute. The ship will still be there.']],
  ev_kael:['@k',['security|He writes well. I keep having to remind myself which side he\'s on.','science|I\'ve filed it under evidence. I nearly filed it under letters.','medical|He sounds tired. I\'m allowed to notice that about anyone.','operations|That\'s him all over, isn\'t it. You never said what he was like.','engineering|He keeps a tidy station, I\'ll give him that. I don\'t have to give him any more.','security|If he wanted us rattled, it would be easier to be rude to us.','medical|I\'d have liked him, I think. That\'s an unpleasant thing to find out this late.','science|Everything he says can be checked. I\'ve been checking. I\'d hoped for a mistake.']]
};
/* one line from a bank, never one of the last few it gave (half the bank, at least two). {d, t}; a line may name its own speaker as "dept|text" */
function r2VLine(ev,vars){
  const R=R2.R,b=R2_VB[ev];if(!R||!b)return null;const L=b[1],seen=(R.vSeen=R.vSeen||{})[ev]||[];
  let pick=[];L.forEach((_,i)=>{if(seen.indexOf(i)<0)pick.push(i);});if(!pick.length)pick=L.map((_,i)=>i);
  const i=pick[Math.floor(Math.random()*pick.length)];R.vSeen[ev]=[i].concat(seen.filter(x=>x!==i)).slice(0,Math.min(Math.max(2,Math.floor(L.length/2)),L.length-1));
  let t=L[i],d=b[0];const m=/^(science|security|operations|engineering|medical)\|/.exec(t);if(m){d=m[1];t=t.slice(m[0].length);}
  return {d,t:t.replace(/\{(\w+)\}/g,(q,k)=>vars&&vars[k]!=null?vars[k]:'')};
}
/* speak: pick a line, name the officer, write it to the feed. One officer line per moment unless urgent */
function r2Voice(ev,vars,o){
  o=o||{};const R=R2.R,b=R2_VB[ev];if(!R||!b)return false;
  const d=b[0]==='@'?o.dept:b[0];if(!d)return false;
  const of=r2Officer(d);if(!of||!of.alive)return false;   /* an empty station stays quiet; the computer has already said the facts */
  const now=performance.now();if(!o.urgent&&R2.vLast&&now-R2.vLast<1800)return false;R2.vLast=now;
  const t=r2VLine(ev,vars).t;
  if(R2.voxGrab)return false;
  r2Vox({k:'off',d:d,nm:of.tag,t:t});return true;
}
function r2VoxOff(e){
  const n=el('div','fd-off');n.style.setProperty('--dc','var(--'+(R2_DCOL[e.d]||'peri')+')');
  const h=el('b');h.textContent=e.nm+' · '+(R2_DEPT[e.d]||'');const p=el('p');p.textContent='“'+e.t+'”';n.appendChild(h);n.appendChild(p);return n;
}
/* what a fitted part does for scanning and time, for Engineering */
function r2RoleLines(sl){try{return RM.roleLines(R2.R,sl);}catch(e){return [];}}
/* officer perks, for the crew panel and Engineering */
function r2PerkList(d){const R=R2.R,o=R.officers[d];return RM.OPERK.filter(p=>p.d===d).map(p=>({t:p.t,l:p.l,on:!!(o&&o.alive&&o.level>=p.l)}));}

/* ---- Library: the ship's log, the full history of the feed ---- */
const R2_LOG={who:'all',pass:'all'};
function r2LibLog(root){
  const R=R2.R,v=R.vox||[];
  const p=r2P('SHIP\'S LOG','blue'),b=r2Body(p);b.style.gap='6px';
  const passes=[];v.forEach(e=>{if(e.k==='div')passes.push(e.t);});
  const fr=el('div','rowbtn lg-f');
  [['all','EVERYTHING'],['off','OFFICERS'],['card','CARDS'],['sys','COMPUTER']].forEach(([k,t])=>{const x=el('button','mini'+(R2_LOG.who===k?' on':''));x.textContent=t;x.addEventListener('click',()=>{R2_LOG.who=k;SND.tap();remountView('library');});fr.appendChild(x);});
  const sel=el('select','lg-sel');sel.setAttribute('aria-label','Passage');[['all','ALL PASSAGES']].concat(passes.map(t=>[t,t])).forEach(([k,t])=>{const op=el('option');op.value=k;op.textContent=t;if(R2_LOG.pass===k)op.selected=true;sel.appendChild(op);});
  sel.addEventListener('change',()=>{R2_LOG.pass=sel.value;remountView('library');});fr.appendChild(sel);
  b.appendChild(fr);
  const st=el('div','lg-stream'),tm=m=>{const t=360+(m||0),x=Math.floor(t%1440),day=Math.floor(t/1440)+1;return 'D'+day+' '+pad(Math.floor(x/60),2)+':'+pad(x%60,2);};
  let cur=null,n=0;
  v.forEach(e=>{
    if(e.k==='div')cur=e.t;
    if(R2_LOG.pass!=='all'&&cur!==R2_LOG.pass)return;
    if(e.k!=='div'&&R2_LOG.who!=='all'&&e.k!==R2_LOG.who)return;
    let x;
    if(e.k==='div'){x=el('div','fd-div');x.textContent=e.t;}
    else if(e.k==='card'){x=el('div','fd-card'+(e.tone?' tone-'+e.tone:''));const h=el('h5');h.textContent=e.t;x.appendChild(h);(e.rows||[]).forEach(r=>{const q=el('p');q.textContent=r;x.appendChild(q);});}
    else if(e.k==='off')x=r2VoxOff(e);
    else if(e.k==='hail')x=r2HailCard(e);
    else{x=el('p','fd-sys'+(e.bad?' bad':''));const t=el('time');t.textContent=tm(e.m);const sp=el('span');sp.textContent=e.t;x.appendChild(t);x.appendChild(sp);}
    st.appendChild(x);n++;
  });
  if(!n)st.appendChild(r2Note('NOTHING LOGGED FOR THIS FILTER YET.'));
  b.appendChild(st);root.appendChild(p);
  setTimeout(()=>{st.scrollTop=st.scrollHeight;},0);
  const q=r2P('THIS RUN','peri'),qb=r2Body(q);
  qb.appendChild(r2KV([['SEED',R.seed],['SHIP TIME','DAY '+(Math.floor((360+(R.shipMin||0))/1440)+1)],['ENTRIES',v.length],['OFFICER LINES',v.filter(e=>e.k==='off').length]]));
  Object.keys(RD.DEPT).forEach(d=>{const of=r2Officer(d);const row=el('p','note');row.textContent=R2_DEPT[d]+': '+(of.alive?of.tag:'STATION UNMANNED');qb.appendChild(row);});
  if((R.lostNames||[]).length){const m=el('p','note bad');m.textContent='LOST: '+R.lostNames.map(x=>x.toUpperCase()).join(', ');qb.appendChild(m);}
  root.appendChild(q);
}
function r2WrapLibrary(){
  const base=VIEWS.library;
  VIEWS.library=root=>{
    if(!R2.live)return base(root);
    if(S.libTab!=='archive'){root.style.gridTemplateColumns='minmax(0,2fr) minmax(0,1fr)';r2LibLog(root);}else base(root);
    const ph=root.querySelector('.ph');if(!ph)return;
    const w=el('div','rowbtn');w.style.gap='4px';
    [['log','SHIP\'S LOG'],['archive','ARCHIVE']].forEach(i=>{const b=el('button','mini'+((S.libTab==='archive')===(i[0]==='archive')?' on':''));b.textContent=i[1];b.addEventListener('click',()=>{S.libTab=i[0];SND.tap();remountView('library');});w.appendChild(b);});
    ph.insertBefore(w,ph.firstChild);
  };
}
