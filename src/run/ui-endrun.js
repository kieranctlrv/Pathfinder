/* ==== THE END OF A RUN ====
   A full screen with a scene behind it. In reading order: the outcome and a closing passage, the fight that decided it, the road across five
   sectors, then three things side by side: the ship you built, who flew it, and what it scored. New things earned sit just above one big button.
   Everything is read from the Run (R.over, R.why, R.stats, R.log, R.ship, R.lastFight, R.endNote); nothing here changes a rule.
   RunEvents.EPILOGUE, when there is one, supplies the closing passage. */
const ER={el:null,R:null,raf:0,pic:null};

/* ---- the last fight, noted before the engine lets go of it (called from r2Finish). A turn is everything that landed in it, not one shot ---- */
function erNote(R,f){
  if(!f||!f.log)return;const T={},on=t=>T[t]=T[t]||{t,hull:0,hits:0,arc:null,atk:null,bare:false,parts:[],dealt:0,by:{},shots:0,fire:0,back:0};let atk=null;const links={};
  f.log.forEach(e=>{const x=on(e.turn||1);
    if(e.t==='enemy')atk=e.atk||null;
    else if(e.t==='hitTaken'){const h=e.hull||0;if(h>0&&h>=(x.top||0)){x.top=h;x.arc=e.arc;x.atk=atk;x.src=e.src;x.bare=!e.screen;}x.hull+=h;if(h>0)x.hits++;}
    else if(e.t==='offline')x.parts.push((RC.slotById(e.slot)||{}).name||e.slot);
    else if(e.t==='burn'){x.fire+=e.dmg||0;x.dealt+=e.dmg||0;}
    else if(e.t==='back'){const n=e.hull||e.dmg||0;x.back+=n;x.dealt+=n;}
    else if(e.t==='link')links[e.team]=(links[e.team]||0)+1;
    else if(e.t==='hit'&&(e.hull||0)>0){const nm=(r2Part((f.ship.fitted[e.slot]||{}).part)||{}).name||'';if(nm)x.by[nm]=(x.by[nm]||0)+e.hull;x.shots++;x.dealt+=e.hull;}});
  const did=t=>f.log.filter(e=>e.t===t).length;
  R.endNote={foe:(f.enemy&&f.enemy.name)||((RD.ENEMIES[f.enemyId]||{}).name)||'the enemy',id:f.enemyId,turns:f.turn,result:f.over,sector:R.sector,passage:R.passage,guardian:!!(f.meta&&f.meta.guardian),hunt:f.meta&&f.meta.hunt!=null&&f.meta.hunt>=0?f.meta.hunt:null,
    left:f.enemy&&f.enemy.hullMax?Math.max(0,Math.round(f.enemy.hull/f.enemy.hullMax*100)):null,scans:did('scan'),braces:did('brace'),links,rows:Object.keys(T).map(k=>T[k]).filter(x=>x.hull||x.dealt)};
}
const ER_SIDE={fore:'bow',aft:'stern',port:'port side',stbd:'starboard side'};
function erTurns(R){
  const N=R.endNote;if(!N||!N.rows||!N.rows.length)return [];const won=R.over==='won',k=won?'dealt':'hull';
  const top=N.rows.filter(x=>x[k]>0).sort((a,b)=>b[k]-a[k]).slice(0,3).sort((a,b)=>a.t-b.t);
  return top.map(x=>{
    if(won){const by=Object.keys(x.by||{}).sort((a,b)=>x.by[b]-x.by[a]),how=by.length>1?by.slice(0,2).join(' and ')+' together':by[0]?by[0]+(x.shots>1?', '+x.shots+' hits':''):x.fire?'Fire':'Their own shot, sent back';
      return ['Turn '+x.t,Math.round(x.dealt),how+(by.length&&x.fire>0?', and the fire':'')+'.'+(x.t===N.turns?' That finished it.':'')];}
    const how=x.src==='turret'?'Gate turret fire':x.atk?(/broadside/.test(x.atk)?'A broadside':/lance/.test(x.atk)?'A lance':(/^[aeiou]/.test(x.atk)?'An ':'A ')+String(x.atk).replace(/[_-]/g,' ')):'A hit';
    return ['Turn '+x.t,Math.round(x.hull),(x.hits>1?x.hits+' hits, the worst '+(x.arc?'on the '+(ER_SIDE[x.arc]||x.arc):'on the hull'):how+(x.arc?' on the '+(ER_SIDE[x.arc]||x.arc):''))+(x.bare?', with that shield already down':'')+'.'+(x.parts.length?' It took the '+x.parts[0].toLowerCase()+' with it.':'')];
  });
}
/* one plain thing to try next time, from what really happened. Never about the enemy: only about your own ship and turns */
function erNext(R){
  const N=R.endNote||{},F=R.ship.fitted,P=window.RunParts,ready=Object.keys(F).find(s=>F[s]&&F[s].up==null&&(F[s].xp||0)>=1&&P.byId[F[s].part]),L=msLinks(R),bare=(N.rows||[]).filter(x=>x.bare&&x.hull>0).length;
  if(erKind(R)==='stranded')return 'A gentler fold factor goes nearly twice as far on the same lumite. Traders, wrecks and gates all carry more.';
  if(ready)return 'The '+P.byId[F[ready].part].name+' had earned an upgrade and never got it. It is two clicks in Engineering.';
  if(R.ship.hold.length>=3&&L[0]<2)return 'There were '+R.ship.hold.length+' spares in the hold and no two parts aboard on the same team. Two of a kind link up.';
  if(L[0]<2)return 'No two parts aboard were on the same team. Two link up, and three do it properly.';
  if(N.turns>=3&&!N.scans)return 'Nobody scanned them. A scan says which side the next shot is going for, and a brace there takes a lot of it.';
  if(N.turns>=3&&!N.braces)return 'We never braced once. On a turn when a big one is coming, it is worth more than a shot.';
  if(bare>=2)return 'Most of it came through a side that was already down. Turning power to shields brings them back sooner.';
  if(L[0]===2)return 'One more part on the same team and that link would have paid its second bonus.';
  if(N.left!=null&&N.left<=25)return 'They had '+Math.max(1,N.left)+'% of their hull left. That is one good turn.';
  return 'Same ship, same crew, different road. It is a new sector every time.';
}

/* ---- what kind of ending this was ---- */
function erKind(R){
  if(R.over==='won')return 'won';if((R.flags&&R.flags.abandoned)||/ABANDON/i.test(R.why||''))return 'abandoned';if(/STRAND|LUMITE/i.test(R.why||''))return 'stranded';
  const N=R.endNote,L=R.lastFight;if((N&&N.result==='lost')||(L&&L.result==='lost')){const id=N?N.id:L.foe;return bossFoe(id)?'kael':(N?N.hunt!=null:L.hunt!=null&&L.hunt>=0)?'intercept':(N||L).guardian?'guardian':'contact';}
  return 'other';
}
/* closing passages. {foe} {sector} {turns} {ops} {med} {eng} fill from the Run. Losses always leave survivors: the crew record says who came home */
const ER_TEXT={
  contact:['The {foe} was not supposed to be the one. It was an ordinary fight on an ordinary day, and it went wrong a little at a time. The boats got away clean. Somebody remembered the good kettle.',
    'There is a stretch of {sector} with one less ship in it. The Pathfinder gave the {foe} {turns} turns of argument before the boats went. The crew already have a great many opinions about what to do differently.',
    'Nobody will write a song about losing to the {foe} in {sector}. That suits the crew. They would rather have another go than a song.'],
  guardian:['The gate in {sector} is still shut, and the {foe} is still sitting in front of it with some new holes. You can see both from the boats. Next time the crew would like to see that gate from the other side.',
    'The {foe} was put there to stop one ship, and it stopped one ship. {turns} turns. The gate crew watched the whole thing and, it turns out, were quietly on your side. They sent a tug for the boats.'],
  intercept:['{Hunter} does one thing and does it patiently. It caught the Pathfinder in {sector} with the clock run down. The boats scattered in the dark, and the {foe} had no orders about boats, so it left.',
    'You could hear them coming for most of a day. The {foe} closed the last of the distance in {sector}, and the Pathfinder turned to meet it, because somebody had to. The crew are cold, cross and accounted for.'],
  kael:['Five sectors. The Pathfinder went all the way to the Warden\'s own door and knocked. Idris Kael wrote it up as a victory. His gunners, who had counted the hits, wrote it up as something else. The next ship knows the way.',
    'Kael came out himself, which he had not planned on. It took him {turns} turns. When the boats passed under his guns he let them go by, and held the salute a little longer than the regulations ask.'],
  stranded:['No lumite, no traders, nothing in reach. The Pathfinder is in one piece and going nowhere, with her lights on, in {sector}. A freighter found the crew nine days later. They had invented four card games and were no longer speaking about three of them.',
    'The tanks ran dry in {sector}. There was no fight and no fire, only {eng} tapping the gauge in case it was the gauge. It was not the gauge. A trader gave everyone a lift, and charged for it.'],
  abandoned:['You gave the order and nobody argued, which is how you know it was a reasonable order. The Pathfinder goes dark in {sector} and the crew go home. The charter is still open. It still has your name on it.',
    'Some voyages end because the captain says so. The boats are away from {sector}, the log is signed, and {ops} left the course laid in, just in case.'],
  other:['It was not a fight that finished it, only one bad bargain too many in {sector}. The hull had been patched over patches. The boats are away, and the crew are telling it better already.'],
  won:['The flagship stopped answering, and it took everyone a moment to notice the quiet. Past the Sill there are no charts. There is one lane, and at the far end some stars nobody has got round to naming. {ops} laid in a course and asked what to call the first one.',
    'Idris Kael was beaten in {turns} turns by one ship with a patched hull and a crew that would not turn round. The gates are opening behind you, one after another, all the way back to the Lanes. Ahead there is nothing on the map at all. Nobody on the bridge has stopped smiling at it.']
};
const ER_LOST=['{names} should have been here for it. The cups are still on the rack, and nobody is going to move them.','{names} did not come home. The crew say the {n} out loud at every watch change, and will for a long time.'];
const ER_ALL='All five officers came through. {med} would like it noted that this was not luck, it was nagging.';
function erFill(t,R){
  const N=R.endNote||{},L=R.lastFight||{},nm=(d,alt)=>{const o=r2Officer(d);return o&&o.alive?o.nm:alt;};
  const v={foe:N.foe||L.name||'enemy',sector:RM.SECTORS[clamp(R.sector,1,5)-1].name.replace(/^The /,'the '),turns:N.turns||L.turns||'a few',ops:nm('operations','The helm'),med:nm('medical','The Med Deck'),eng:nm('engineering','the engineer')};
  return bt(t).replace(/\{(\w+)\}/g,(m,k)=>v[k]!=null?v[k]:m);
}
/* the event writers' closing lines: RunEvents.EPILOGUE = {win:[...], byStance:{...}, loss:{default, stranded, <enemy id>}}.
   Used where they fit this ending; anything they do not cover falls back to ER_TEXT */
function erGiven(R,kind){
  try{
    const X=window.RunEvents,E=X&&X.EPILOGUE;if(!E)return null;const N=R.endNote||{},L=E.loss||E.lost||{},h=hashStr(R.seed+':epi:'+(R.secs||0));
    const B=bossNow().epilogue,b=kind==='won'?B.win:kind==='kael'?B.loss:kind==='stranded'?L.stranded:({contact:1,guardian:1,intercept:1,kael:1})[kind]?(Array.isArray(L)?L:L[N.id||(R.lastFight||{}).foe]||L.default):null;
    if(!b||!b.length)return null;const out=[typeof b==='string'?b:b[h%b.length]];
    if(kind==='won'&&B.byStance){const st=R.stance||{},top=Object.keys(st).sort((p,q)=>st[q]-st[p])[0];if(B.byStance[top])out.push(B.byStance[top]);}
    return typeof X.fill==='function'?out.map(t=>X.fill(t,d=>{const o=r2Officer(d);return o&&o.alive?o.nm:null;})):out;
  }catch(e){return null;}
}
function erPassage(R){
  const kind=erKind(R),L=(R.lostCrew||[]).map(x=>x.nm),out=[],given=erGiven(R,kind);
  if(given)given.forEach(t=>out.push(erFill(t,R)));
  else{
    const bank=ER_TEXT[kind];let i=hashStr(R.seed+':end:'+(R.secs||0))%bank.length,last=null;
    if(R.endPick==null){try{last=localStorage.getItem('pf-end');}catch(e){}if(last===kind+i)i=(i+1)%bank.length;R.endPick=i;try{localStorage.setItem('pf-end',kind+i);}catch(e){}}
    out.push(erFill(bank[R.endPick%bank.length],R));
  }
  if(L.length){const names=L.length>1?L.slice(0,-1).join(', ')+' and '+L[L.length-1]:L[0];out.push(ER_LOST[R.over==='won'?0:1].replace('{names}',names).replace('{n}',L.length>1?'names':'name'));}
  else if(!given&&(R.over==='won'||(R.sector>=3&&kind!=='abandoned')))out.push(erFill(ER_ALL,R));
  return out;
}

/* ---- the score, one plain line for each thing that paid ---- */
function erScore(R){
  const rows=[],n=(k,one,many)=>k+' '+(k===1?one:many),add=(t,v)=>{if(v)rows.push([t,v]);};
  add(n(R.sector-1,'sector','sectors')+' crossed',(R.sector-1)*100);add(n(R.stats.won,'fight','fights')+' won',R.stats.won*10);add('Data brought home',R.stats.dataEarned||0);if(R.over==='won')add(bossNow().short+' beaten',300);
  add(R.ship.hull>=R.ship.hullMax?'Not a scratch on the hull':'Hull, '+Math.round(R.ship.hull)+' left of '+R.ship.hullMax,Math.round(R.ship.hull/4));
  add('Everything else',R.score-rows.reduce((a,x)=>a+x[1],0));return rows;
}
function erMiles(R){let m=[];try{if(typeof r2NewMilestones==='function')m=r2NewMilestones(R)||[];}catch(e){}
  return m.map(x=>typeof x==='string'?{n:x,t:''}:x&&x.n?x:null).filter(Boolean);
}
/* sectors differ in length: ask the engine when it can say */
const erLen=R=>typeof RM.passages==='function'?RM.passages(R):7;
/* ---- choices made, from the log ---- */
function erChoices(R){
  const all=((window.RunEvents&&window.RunEvents.EVENTS)||[]).concat(RM.ANOMALIES||[]);
  return R.log.filter(e=>/^(event|tollPaid|tollRefused)$/.test(e.t)).map(e=>{if(e.t!=='event')return ['A corsair\'s toll',e.t==='tollPaid'?'Paid it.':'Refused, and fought.',e.s];const a=all.find(x=>x.id===e.id);if(!a)return null;const c=a.choices&&a.choices[e.choice];return [a.name,evFill(e.label||c&&c.label||'Moved on').replace(/\.$/,'')+(e.bad?'. It went badly.':'.'),e.s];}).filter(Boolean);
}

/* ---- the screen ---- */
function erSync(R){
  if(!R.over||R2.encHide){erHide();return false;}
  const box=$('#enc');if(box&&!box.hidden){box.hidden=true;box.innerHTML='';box.dataset.r2='';}
  if(ER.el&&ER.R===R&&ER.ms===erMiles(R).length)return true;const again=ER.R===R&&!!ER.el;
  erHide();ER.R=R;ER.ms=erMiles(R).length;erBuild(R);if(again)ER.el.classList.add('still');return true;
}
function erHide(){if(ER.el){ER.el.remove();ER.el=null;}cancelAnimationFrame(ER.raf);ER.R=null;}
function erBuild(R){
  const won=R.over==='won',kind=erKind(R),sec=RM.SECTORS[clamp(R.sector,1,5)-1],N=R.endNote,LF=R.lastFight||{},foe=N&&N.foe||LF.name,the=t=>t.replace(/^The /,'the ');
  const o=ER.el=el('div','er'+(won?' won':''));o.id='endrun';o.setAttribute('role','dialog');o.setAttribute('aria-label','End of the Run');
  o.innerHTML='<canvas class="er-cv" aria-hidden="true"></canvas><div class="er-in"><header class="er-top"><h1></h1><h2></h2><div class="er-say"></div></header><aside class="er-how"></aside><div class="er-route"></div><div class="er-cols"></div><div class="er-new"></div><div class="er-btn"></div></div>';
  const T=(b,tag,t,c)=>{const p=el(tag,c||'');p.textContent=t;b.appendChild(p);return p;},fought=!!({contact:1,guardian:1,intercept:1,kael:1})[kind]&&!!foe;
  $('h1',o).textContent=won?bossU()+' IS BEATEN':kind==='abandoned'?'THE VOYAGE IS ABANDONED':kind==='stranded'?'THE PATHFINDER IS STRANDED':'THE PATHFINDER IS LOST';
  const at=(won?'Past the Sill, at the edge of known space':capUp(the(sec.name))+', passage '+Math.min(R.passage,erLen(R))+' of '+erLen(R))+'. Day '+r2ShipTime(R).day+'.';
  $('h2',o).textContent=(!won&&fought?(kind==='kael'?'By '+bossNow().name:kind==='intercept'?'Caught by '+bossNow().hunter+': '+foe:kind==='guardian'?'At the gate, by the '+foe:'By a '+foe)+'. ':'')+at;
  erPassage(R).forEach(t=>T($('.er-say',o),'p',t));
  /* the fight that decided it */
  const H=$('.er-how',o),tr=({stranded:1,abandoned:1,other:1})[kind]?[]:erTurns(R);
  T(H,'h4',won?'HOW IT WAS WON':'WHAT BEAT YOU');
  if(tr.length){const w=el('div','er-foe'),c=el('canvas','r2-art');c.dataset.art=N.id;c.setAttribute('aria-hidden','true');w.appendChild(c);const q=el('div');T(q,'b',foe);T(q,'span',won?'Down in '+N.turns+' turns.':N.turns+' turns'+(N.left!=null?', and it had '+(N.left>66?'most of its hull':N.left>33?'half its hull':N.left>12?'a quarter of its hull':'almost nothing')+' left':'')+'.');w.appendChild(q);H.appendChild(w);
    tr.forEach(x=>{const r=el('div','er-t');T(r,'b',x[0]);T(r,'i',x[1]);T(r,'span',x[2]);H.appendChild(r);});}
  else T(H,'p',kind==='stranded'?'Nobody. The last of the lumite went with '+Math.round(R.ship.hull)+' hull still to spare.':kind==='abandoned'?'Nobody. You called it, with '+Math.round(R.ship.hull)+' of '+R.ship.hullMax+' hull left.':R.why?R.why.toLowerCase().replace(/(^|[.!?] )([a-z])/g,(m,a,b)=>a+b.toUpperCase()):'The log stops here.','er-p');
  if(!won&&kind!=='abandoned'){const p=T(H,'p','','er-tip');p.innerHTML='<b>NEXT TIME</b> ';p.appendChild(document.createTextNode(erNext(R)));}
  erRoute(R,$('.er-route',o),foe);
  const cols=$('.er-cols',o),panel=(t,c)=>{const p=r2P(t,c);cols.appendChild(p);return r2Body(p);};
  erShip(R,panel('THE SHIP YOU BUILT','blue'));
  /* the crew */
  let b=panel('WHO FLEW HER','orange');
  Object.keys(RD.DEPT).forEach(d=>{const f=r2Officer(d);if(!f.alive)return;const r=el('div','er-o');r.style.setProperty('--dc','var(--'+(R2_DCOL[d]||'peri')+')');T(r,'b',f.nm);T(r,'span',capRank(f.lv));T(r,'small',capUp(R2_DEPT[d].toLowerCase())+(R.officers[d].vet?', veteran':''));b.appendChild(r);});
  (R.lostCrew||[]).forEach(x=>{const r=el('div','er-o lost');T(r,'b',x.nm);T(r,'span','Lost');T(r,'small',capUp((R2_DEPT[x.d]||'').toLowerCase()));b.appendChild(r);});
  /* the score */
  b=panel('WHAT IT CAME TO','yellow');const best=R.prevBest,sc=el('div','er-sc');T(sc,'b',R.score);T(sc,'span',best==null?'points':R.score>best?(best?'Your best yet, by '+(R.score-best)+'.':'The first one on the board.'):R.score===best?'Level with your best.':(best-R.score)+' short of your best, '+best+'.',R.score>best?'good':'');b.appendChild(sc);
  erScore(R).forEach(x=>{const r=el('div','er-r');T(r,'span',x[0]);T(r,'b','+'+x[1]);b.appendChild(r);});
  {const r=el('div','er-seed');T(r,'span',r2Time(R.secs)+' played, '+R.stats.folds+' folds. Seed '+R.seed);const t=el('input');t.readOnly=true;t.value=R.seed;t.tabIndex=-1;t.setAttribute('aria-label','Seed');const c=el('button','mini');c.type='button';c.textContent='COPY';c.addEventListener('click',()=>{t.select();c.textContent=copyText(R.seed,t)?'COPIED':'CTRL C';r2Snd('tap');});r.appendChild(t);r.appendChild(c);b.appendChild(r);}
  /* what you take away from it */
  const nw=$('.er-new',o),co=R.crewOut,chip=(ic,t,s,k)=>{const c=el('div','er-c'+(k?' '+k:''));if(ic)c.appendChild(cdxIconCv(ic,'#ffcd75'));const q=el('span');T(q,'b',t);if(s)T(q,'small',s);c.appendChild(q);nw.appendChild(c);};
  if(co&&co.cm)chip(CDX_ICON.up,'+'+co.cm+' commendations',crewP().cm+' to spend on the crew');
  if(co&&co.news.length)chip(CDX_ICON.face,co.news.length===1?co.news[0]+' is a veteran':co.news.length+' new veterans',(co.news.length===1?'':co.news.slice(0,-1).join(', ')+' and '+co.news[co.news.length-1]+'. ')+'Ready to serve again.');
  const ms=erMiles(R),k=ms.length>2?1:2;ms.slice(0,k).forEach(m=>chip(CDX_ICON.medal,m.n,m.t));if(ms.length>k)chip(CDX_ICON.medal,(ms.length-k)+' more milestones',ms.slice(k,k+2).map(m=>m.n).join(', ')+(ms.length>k+2?', and so on.':'.'));
  if(!nw.childElementCount)nw.remove();
  /* where next: one big answer, and the rest small */
  const bt=$('.er-btn',o),go1=(t,c,fn,cl)=>{const x=r2Btn(t,c,fn,false,cl);x.type='button';bt.appendChild(x);return x;},ship=lcShip(R.shipId);
  const first=go1(won?'FLY AGAIN':'GO AGAIN','orange',()=>r2NewRun(),'big er-go');if(lcShips().length>1)go1('CHANGE SHIP','peri',()=>r2Exit('new'));
  go1(crewP().cm?'THE CREW: '+crewP().cm+' TO SPEND':'THE CREW','peri',()=>r2Exit('crew'));go1('SAME VOYAGE AGAIN','lav',()=>r2NewRun(R.seed,R.boss));go1('LOOK ROUND THE SHIP','lav',()=>{R2.encHide=true;r2Render();});go1('MAIN MENU','lav',()=>r2Exit('main'));
  document.body.appendChild(o);erFit(o);setTimeout(()=>{if(ER.el===o)first.focus({preventScroll:true});},60);
  const loop=n=>{if(ER.el!==o)return;try{erDraw($('.er-cv',o),n,R,kind);}catch(e){}if(!document.hidden)ER.last=n;ER.raf=requestAnimationFrame(loop);};ER.raf=requestAnimationFrame(loop);
}
/* everything on one page, whatever the window: step the text down until nothing has to scroll */
function erFit(o){
  const inn=$('.er-in',o);if(!inn||innerWidth<=900)return;const over=()=>$('.er-how',o).getBoundingClientRect().top<4||inn.scrollHeight>inn.clientHeight+1||$$('.er-cols .pb,.er-how,.er-top',o).some(p=>p.scrollHeight>p.clientHeight+2);
  let k=Math.min(1.5,Math.max(.8,Math.min(innerWidth/1280,innerHeight/740)));do{o.style.setProperty('--ek',k.toFixed(2));k-=.04;}while(k>.66&&over());
}
window.addEventListener('resize',()=>{if(ER.el)erFit(ER.el);});
/* the build: twelve slots with what ended up in them, then the links they made */
function erShip(R,b){
  const P=window.RunParts,F=R.ship.fitted,off=R.ship.offline||{},g=el('div','er-parts'),sh=lcShip(R.shipId);if(sh&&lcShips().length>1)b.appendChild(Object.assign(el('p','er-p dim'),{textContent:'Left the yard as the '+sh.name+'.'+(Object.keys(F).some(k=>F[k]&&F[k].up!=null)?' A gold mark is an upgrade.':'')}));
  P.SLOTS.forEach(s=>{const f=F[s.id],p=f&&P.byId[f.part],open=!s.unlock||(R.ship.unlocked||[]).indexOf(s.id)>=0;if(!open)return;const c=el('div','er-pt'+(p?'':' none')+(off[s.id]?' off':'')+(f&&f.up!=null?' up':''));c.style.setProperty('--tc',p?TEAM_COL[p.team]||'var(--frame)':'var(--panel2)');
    const u=p&&f.up!=null&&p.up[f.up];c.title=s.name+': '+(p?p.name+(u?', '+u.name+'. '+u.does:'. '+p.does)+(off[s.id]?' Knocked out.':''):'nothing fitted');if(p)c.appendChild(partPic(p.id,40));c.appendChild(Object.assign(el('small'),{textContent:p?p.name:s.name}));g.appendChild(c);});
  b.appendChild(g);
  const T=P.teams(F,{}),L=Object.keys(T).filter(t=>T[t].length>1).sort((x,y)=>T[y].length-T[x].length);
  L.slice(0,3).forEach(t=>{const n=Math.min(3,T[t].length),d=el('div','er-lk');d.style.setProperty('--tc',TEAM_COL[t]);const pp=el('i');for(let i=0;i<3;i++)pp.appendChild(el('u',i<n?'on':''));d.appendChild(pp);d.appendChild(Object.assign(el('b'),{textContent:P.TEAMS[t].name}));d.appendChild(Object.assign(el('span'),{textContent:n>2?P.TEAMS[t].three:P.TEAMS[t].two}));b.appendChild(d);});
  if(!L.length)b.appendChild(Object.assign(el('p','er-p dim'),{textContent:'No links. Two parts from one team would have made one.'}));
}
/* the voyage: five sectors, and the map's own mark for every place you folded to */
const ER_PIP={contact:'salmon',guardian:'orange',gate:'yellow',shop:'blue',outpost:'blue',wreck:'lav',anomaly:'violet',trace:'peri'};
const ER_FIGHT=['#.......#','.#.....#.','..#...#..','...#.#...','....#....','...#.#...','.+#...#+.','.++...++.','#.......#'];
function erRoute(R,host,foe){
  const ch=erChoices(R);
  RM.SECTORS.forEach((sc,i)=>{
    const n=i+1,st=R.sector>n||(R.over==='won'&&n===5)?'done':R.sector===n?'here':'not',d=el('div','er-s '+st),folds=R.log.filter(e=>e.t==='fold'&&e.s===n),F=R.log.filter(e=>e.t==='fight'&&e.s===n),g=R.log.find(e=>e.t==='guardian'&&e.s===n);
    d.innerHTML='<b></b><div class="er-p2"></div><small></small>';$('b',d).textContent=n+' '+r2U(sc.name);const p=$('.er-p2',d);
    folds.slice(-8).forEach(f=>{const hot=f.type==='contact'||f.type==='guardian',x=cdxIconCv(hot?ER_FIGHT:SCA_ICON[f.type]||SCA_ICON.anomaly,COL[ER_PIP[f.type]]||'#94b0c2');x.title=R2_TYPE[f.type]||'';p.appendChild(x);});
    if(st==='here'&&R.over!=='won')p.appendChild(Object.assign(el('i','x'),{textContent:'×'}));
    const mine=ch.filter(c=>c[2]===n);if(mine.length)d.title=mine.map(c=>c[0]+': '+c[1]).join('\n');
    $('small',d).textContent=st==='not'?'Not reached':(F.length?F.length+' fight'+(F.length===1?'':'s'):'No fights')+(mine.length?', '+mine.length+' choice'+(mine.length===1?'':'s'):'')+(st==='here'&&R.over!=='won'?'. The end':'');
    host.appendChild(d);
  });
}
/* the end screen owns the keyboard too, so map keys behind it do nothing */
window.addEventListener('keydown',e=>{
  if(!ER.el||!$('#launch').hidden)return;const l=$$('.er-btn button',ER.el),i=l.indexOf(document.activeElement),d={ArrowRight:1,ArrowLeft:-1}[e.key];
  if(d&&document.activeElement.tagName!=='INPUT'){l[i<0?0:(i+d+l.length)%l.length].focus();e.preventDefault();}
  if(!e.ctrlKey&&!e.metaKey)e.stopPropagation();
},true);

/* ---- the picture: 320 pixels wide, scaled up with hard edges. A win looks out past the last star; a loss drifts in the wreck ---- */
function erDraw(cv,now,R,kind){
  const d=window.devicePixelRatio||1,W=Math.round(cv.clientWidth*d),H=Math.round(cv.clientHeight*d);if(!W||!H)return;
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  if(ER.t&&now-ER.t<48)return;ER.t=now;                                   /* 20 frames a second is plenty for drifting */
  const BW=480,BH=Math.round(BW*H/W),won=kind==='won',whole=kind==='stranded'||kind==='abandoned',t=REDUCED?4:now/1000;
  const bx=q=>{const e=$(q,ER.el);return e?e.getBoundingClientRect():null;},gl=bx('.er-say'),gr=bx('.er-how'),rt=bx('.er-route'),wide=gl&&gr&&gr.left>gl.right,GL=wide?gl.right/cv.clientWidth*BW:BW*.57,GR=wide?gr.left/cv.clientWidth*BW:BW;   /* the clear sky between the words and the card is where the ship goes */
  let P=ER.pic;if(!P||P.R!==R||P.bh!==BH){
    P=ER.pic={R,bh:BH,buf:document.createElement('canvas'),bg:document.createElement('canvas')};P.buf.width=P.bg.width=BW;P.buf.height=P.bg.height=BH;
    let s=hashStr(R.seed)%2147483646+1;const rn=()=>(s=(s*16807)%2147483647)/2147483647,x=P.bg.getContext('2d'),sky=won?['#0b0d1a','#1b2348','#29366f','#3b5dc9','#41a6f6','#ffcd75']:CF_SKY[clamp(R.sector,1,5)];
    for(let y=0;y<BH;y++)for(let i=0;i<BW;i++){const th=(TT_BAYER[y&3][i&3]+.5)/16;let lv;
      if(won){const q=Math.hypot((i-BW*.62)/BW,(y-BH*.2)/BH*.8);lv=clamp(4.6-q*8.4,0,4.99);}                 /* light coming up beyond the last charted star */
      else lv=clamp((Math.exp(-(((i/BW-.7)**2)/.05+((y/BH-.2)**2)/.03))*1.9+Math.exp(-(((i/BW-.2)**2)/.05+((y/BH-.5)**2)/.05))*.9),0,1.99);
      const k=Math.floor(lv)+(lv%1>th?1:0);x.fillStyle=sky[Math.min(sky.length-1,k)];x.fillRect(i,y,1,1);}
    for(let i=0;i<260;i++){const sx=Math.floor(rn()*BW),sy=Math.floor(rn()*BH);if(won&&Math.abs(sx-BW*.62)<BW*.2&&rn()<.85)continue;x.fillStyle=['#333c57','#566c86','#94b0c2','#f4f4f4'][Math.floor(rn()*rn()*4)];x.fillRect(sx,sy,1,1);}
    P.bits=[];for(let i=0;i<120;i++)P.bits.push({x:rn()*BW,y:rn()*BH*.42,v:(rn()-.5)*1.6,w:1+Math.floor(rn()*3),h:1+Math.floor(rn()*2),c:['#333c57','#566c86','#1a1c2c','#94b0c2'][Math.floor(rn()*4)]});
    P.boats=[];for(let i=0;i<Object.keys(R.officers).length;i++)P.boats.push({y:BH*(.09+rn()*.2),v:3+rn()*3,o:rn()*60});
  }
  const x=P.buf.getContext('2d');x.drawImage(P.bg,0,0);
  try{mdPump(6);}catch(_){}let art=null;try{art=mdCanvas(r2ArtDef('pf'),REDUCED?0:now*(won?1:.25));}catch(_){}
  const cx=(GL+GR)/2+(won?Math.sin(t*.12)*4:0),cy=(rt?clamp(rt.top/cv.clientHeight*.5,.1,.3):.18)*BH+Math.sin(t*.5)*1.2;
  if(art){
    x.imageSmoothingEnabled=false;const aw=art.width,ah=art.height;
    const fitK=wide?Math.min(1,(GR-GL)/(aw*(won?1.1:1.28))):1;x.save();x.translate(cx,cy);x.scale(fitK,fitK);x.translate(-cx,-cy);
    if(won){for(let i=0;i<12;i++){x.fillStyle=i<3?'#fff1c2':i<7?'#ffcd75':'#ef7d57';if(((now/60+i)|0)%5)x.fillRect(Math.round(cx-aw*.42)-i,Math.round(cy),1,1);}x.drawImage(art,Math.round(cx-aw/2),Math.round(cy-ah/2));}
    else{
      if(!P.dark){P.dark=document.createElement('canvas');P.dark.width=aw;P.dark.height=ah;}
      const q=P.dark.getContext('2d');q.globalCompositeOperation='source-over';q.clearRect(0,0,aw,ah);q.drawImage(art,0,0);q.globalCompositeOperation='source-atop';q.fillStyle=whole?'rgba(11,13,26,.45)':'rgba(11,13,26,.58)';q.fillRect(0,0,aw,ah);
      if(whole)x.drawImage(P.dark,Math.round(cx-aw/2),Math.round(cy-ah/2));
      else{ /* broken in three, the pieces easing apart and turning */
        const g=Math.min(1,t%1e4/1e4+.6),cut=[0,.36,.63,1],off=[[-13,5,-.16],[0,-5,.07],[12,6,.22]];
        for(let k=0;k<3;k++){const a=Math.round(aw*cut[k]),b=Math.round(aw*cut[k+1]),o=off[k],mx=cx-aw/2+(a+b)/2+o[0]*g,my=cy+o[1]*g+Math.sin(t*.4+k*2)*1.2;
          x.save();x.translate(Math.round(mx),Math.round(my));x.rotate(o[2]+Math.sin(t*.13+k)*.05);x.drawImage(P.dark,a,0,b-a,ah,-Math.round((b-a)/2),-Math.round(ah/2),b-a,ah);x.restore();
          if(k<2&&Math.sin(t*3.1+k*4)>.72){x.fillStyle=['#ffcd75','#ef7d57','#f4f4f4'][(now/50|0)%3];for(let i=0;i<4;i++)x.fillRect(Math.round(mx+(b-a)/2+(Math.random()*10-5)),Math.round(my+(Math.random()*8-4)),1,1);}}
      }
    }
    x.restore();
  }
  if(!won){
    if(!whole)P.bits.forEach(b=>{let px=(b.x+t*b.v)%BW;if(px<0)px+=BW;if(px<GL)return;x.fillStyle=b.c;x.fillRect(Math.round(px),Math.round(b.y),b.w,b.h);});
    if(kind==='stranded'&&(now/900|0)%2){x.fillStyle='#f0506e';x.fillRect(Math.round(cx+8),Math.round(cy-9),1,1);}
    if(kind!=='stranded')P.boats.forEach((b,i)=>{const px=cx-(t*b.v+b.o)%(Math.max(20,cx-GL));x.fillStyle='#94b0c2';x.fillRect(Math.round(px),Math.round(b.y),2,1);x.fillStyle=(now/400+i|0)%2?'#a7f070':'#38b764';x.fillRect(Math.round(px)+2,Math.round(b.y),1,1);});   /* the boats, away */
  }
  const X=cv.getContext('2d');X.imageSmoothingEnabled=false;X.drawImage(P.buf,0,0,W,H);
}
R2.t.erNote=erNote;   /* for tests */
