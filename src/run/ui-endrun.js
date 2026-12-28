/* ==== THE END OF A RUN ====
   A full screen with a scene behind it: what happened, the turns that decided it, a closing passage that fits this ending, the route
   across five sectors, the crew, the score and what was earned. Everything is read from the Run (R.over, R.why, R.stats, R.log,
   R.lastFight, R.endNote); nothing here changes a rule. RunEvents.EPILOGUE, when there is one, supplies the closing passage. */
const ER={el:null,R:null,raf:0,pic:null};

/* ---- the last fight, noted before the engine lets go of it (called from r2Finish) ---- */
function erNote(R,f){
  if(!f||!f.log)return;const T={},on=t=>T[t]=T[t]||{t,hull:0,arc:null,atk:null,bare:false,parts:[],dealt:0,slot:null};let atk=null;
  f.log.forEach(e=>{const x=on(e.turn||1);
    if(e.t==='enemy')atk=e.atk||null;
    else if(e.t==='hitTaken'){if(e.hull>=x.hull){x.arc=e.arc;x.atk=atk;x.src=e.src;x.bare=!e.screen;}x.hull+=e.hull||0;}
    else if(e.t==='offline')x.parts.push((RC.slotById(e.slot)||{}).name||e.slot);
    else if(e.t==='hit'&&(e.hull||0)>0){if((e.hull||0)>=(x.best||0)){x.best=e.hull;x.slot=(r2Part((f.ship.fitted[e.slot]||{}).part)||{}).name||null;}x.dealt+=e.hull;}});
  R.endNote={foe:(f.enemy&&f.enemy.name)||((RD.ENEMIES[f.enemyId]||{}).name)||'the enemy',id:f.enemyId,turns:f.turn,result:f.over,sector:R.sector,passage:R.passage,guardian:!!(f.meta&&f.meta.guardian),hunt:f.meta&&f.meta.hunt!=null&&f.meta.hunt>=0?f.meta.hunt:null,rows:Object.keys(T).map(k=>{const x=T[k];if(x.dealt||f.log.some(e=>e.turn===x.t&&e.t==='burn')){const d=cfDealt(f,f.log.filter(e=>(e.turn||1)===x.t));x.dealt=d.hull;x.say=cfDealtSay(d);}return x;})   /* every weapon with its own shots (ui-cfkit.js) */
    .filter(x=>x.hull||x.dealt)};
}
const ER_SIDE={fore:'bow',aft:'stern',port:'port side',stbd:'starboard side'};
function erTurns(R){
  const N=R.endNote;if(!N||!N.rows||!N.rows.length)return [];const won=R.over==='won',k=won?'dealt':'hull';
  const top=N.rows.filter(x=>x[k]>0).sort((a,b)=>b[k]-a[k]).slice(0,3).sort((a,b)=>a.t-b.t);
  return top.map(x=>{
    if(won)return ['TURN '+x.t,(x.say||'We got through for '+Math.round(x.dealt)+' hull.')+(x.t===N.turns?' That was the last of it.':'')];
    const how=x.src==='turret'?'Gate turret fire':x.atk?(/broadside/.test(x.atk)?'A broadside':/lance/.test(x.atk)?'A lance':(/^[aeiou]/.test(x.atk)?'An ':'A ')+String(x.atk).replace(/_/g,' ')):'A hit';
    return ['TURN '+x.t,how+' into the '+(ER_SIDE[x.arc]||'hull')+', '+Math.round(x.hull)+' hull.'+(x.bare?' That screen was already down.':'')+(x.parts.length?' It took the '+x.parts[0]+' with it.':'')];
  });
}

/* ---- what kind of ending this was ---- */
function erKind(R){
  if(R.over==='won')return 'won';if((R.flags&&R.flags.abandoned)||/ABANDON/i.test(R.why||''))return 'abandoned';if(/STRAND|LUMITE/i.test(R.why||''))return 'stranded';
  const N=R.endNote,L=R.lastFight;if((N&&N.result==='lost')||(L&&L.result==='lost')){const id=N?N.id:L.foe;return id==='kael'?'kael':(N?N.hunt!=null:L.hunt!=null&&L.hunt>=0)?'intercept':(N||L).guardian?'guardian':'contact';}
  return 'other';
}
/* closing passages. {foe} {sector} {turns} {ops} {med} {eng} fill from the Run. Losses always leave survivors: the crew record says who came home */
const ER_TEXT={
  contact:['The {foe} was not supposed to be the one. It was an ordinary fight on an ordinary day, and it went wrong a little at a time. The boats got away clean. Somebody remembered the good kettle.',
    'There is a stretch of {sector} with one less ship in it. The Pathfinder gave the {foe} {turns} turns of argument before the boats went. The crew already have a great many opinions about what to do differently.',
    'Nobody will write a song about losing to the {foe} in {sector}. That suits the crew. They would rather have another go than a song.'],
  guardian:['The gate in {sector} is still shut, and the {foe} is still sitting in front of it with some new holes. You can see both from the boats. Next time the crew would like to see that gate from the other side.',
    'The {foe} was put there to stop one ship, and it stopped one ship. {turns} turns. The gate crew watched the whole thing and, it turns out, were quietly on your side. They sent a tug for the boats.'],
  intercept:['The Rearguard does one thing and does it patiently. It caught the Pathfinder in {sector} with the clock run down. The boats scattered in the dark, and the {foe} had no orders about boats, so it left.',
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
  return t.replace(/\{(\w+)\}/g,(m,k)=>v[k]!=null?v[k]:m);
}
/* the event writers' closing lines: RunEvents.EPILOGUE = {win:[...], byStance:{...}, loss:{default, stranded, <enemy id>}}.
   Used where they fit this ending; anything they do not cover falls back to ER_TEXT */
function erGiven(R,kind){
  try{
    const X=window.RunEvents,E=X&&X.EPILOGUE;if(!E)return null;const N=R.endNote||{},L=E.loss||E.lost||{},h=hashStr(R.seed+':epi:'+(R.secs||0));
    const b=kind==='won'?E.win||E.won:kind==='stranded'?L.stranded:({contact:1,guardian:1,intercept:1,kael:1})[kind]?(Array.isArray(L)?L:L[N.id||(R.lastFight||{}).foe]||L.default):null;
    if(!b||!b.length)return null;const out=[typeof b==='string'?b:b[h%b.length]];
    if(kind==='won'&&E.byStance){const st=R.stance||{},top=Object.keys(st).sort((p,q)=>st[q]-st[p])[0];if(E.byStance[top])out.push(E.byStance[top]);}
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

/* ---- score ---- */
function erScore(R){
  const rows=[];const add=(t,n)=>{if(n)rows.push([t,n]);};
  add('SECTORS CLEARED: '+(R.sector-1),(R.sector-1)*100);add('FIGHTS WON: '+R.stats.won,R.stats.won*10);add('DATA EARNED',R.stats.dataEarned||0);if(R.over==='won')add('KAEL BEATEN',300);add('HULL LEFT',Math.round(R.ship.hull/4));
  add('OTHER',R.score-rows.reduce((a,x)=>a+x[1],0));return rows;
}
function erMiles(R){let m=[];try{if(typeof r2NewMilestones==='function')m=r2NewMilestones(R)||[];}catch(e){}
  return m.map(x=>typeof x==='string'?x:x&&x.n?x.n+(x.t?': '+x.t:''):'').filter(Boolean);
}
/* sectors differ in length: ask the engine when it can say */
const erLen=R=>typeof RM.passages==='function'?RM.passages(R):7;
/* ---- choices made, from the log ---- */
function erChoices(R){
  const all=((window.RunEvents&&window.RunEvents.EVENTS)||[]).concat(RM.ANOMALIES||[]);
  return R.log.filter(e=>/^(event|tollPaid|tollRefused)$/.test(e.t)).map(e=>{if(e.t!=='event')return ['A corsair\'s toll',e.t==='tollPaid'?'Paid it.':'Refused, and fought.',e.s];const a=all.find(x=>x.id===e.id);if(!a)return null;const c=a.choices&&a.choices[e.choice];return [a.name,(e.label||c&&c.label||'Moved on').replace(/\.$/,'')+(e.bad?'. It went badly.':'.'),e.s];}).filter(Boolean);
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
  const won=R.over==='won',kind=erKind(R),sec=RM.SECTORS[clamp(R.sector,1,5)-1],N=R.endNote,LF=R.lastFight||{},foe=N&&N.foe||LF.name;
  const o=ER.el=el('div','er'+(won?' won':''));o.id='endrun';o.setAttribute('role','dialog');o.setAttribute('aria-label','End of the Run');
  o.innerHTML='<canvas class="er-cv" aria-hidden="true"></canvas><div class="er-in"><header class="er-top"><h1></h1><h2></h2><div class="er-say"></div></header><div class="er-route"></div><div class="er-cols"></div><div class="er-btn"></div></div>';
  $('h1',o).textContent=won?'KAEL IS BEATEN':kind==='abandoned'?'THE VOYAGE IS ABANDONED':kind==='stranded'?'THE PATHFINDER IS STRANDED':'THE PATHFINDER IS LOST';
  $('h2',o).textContent=(won?'PAST THE SILL, AT THE EDGE OF KNOWN SPACE':(({contact:1,guardian:1,intercept:1,kael:1})[kind]&&foe?(kind==='kael'?'BY WARDEN IDRIS KAEL':(kind==='intercept'?'CAUGHT BY THE REARGUARD: ':kind==='guardian'?'AT THE GATE, BY THE GUARDIAN: ':'BY A ')+r2U(foe))+' · ':'')+r2U(sec.name)+', PASSAGE '+Math.min(R.passage,erLen(R))+' OF '+erLen(R))+' · DAY '+r2ShipTime(R).day;
  erPassage(R).forEach(t=>$('.er-say',o).appendChild(Object.assign(el('p'),{textContent:t})));
  erRoute(R,$('.er-route',o));
  const cols=$('.er-cols',o),panel=(t,c)=>{const p=r2P(t,c);cols.appendChild(p);return r2Body(p);},line=(b,t,k)=>{const p=el('p','er-l'+(k?' '+k:''));p.textContent=t;b.appendChild(p);return p;},pair=(b,a,t,k)=>{const p=el('div','er-r'+(k?' '+k:''));p.appendChild(Object.assign(el('b'),{textContent:a}));p.appendChild(Object.assign(el('span'),{textContent:t}));b.appendChild(p);};
  const h4=(b,t)=>b.appendChild(Object.assign(el('h4'),{textContent:t}));
  /* what decided it, and what you chose */
  let b=panel(won?'HOW IT WAS WON':'HOW IT ENDED',won?'blue':'salmon');const tr=({stranded:1,abandoned:1,other:1})[kind]?[]:erTurns(R);
  if(tr.length){h4(b,r2U(foe)+', '+N.turns+' TURNS');tr.forEach(x=>pair(b,x[0],x[1],'tn'));}
  else line(b,kind==='stranded'?'The last of the lumite went in '+sec.name.replace(/^The /,'the ')+' with '+Math.round(R.ship.hull)+' hull still to spare.':kind==='abandoned'?'Ended on your order, with '+Math.round(R.ship.hull)+' of '+R.ship.hullMax+' hull left and threat at '+Math.round(R.threat)+'%.':R.why?R.why.charAt(0)+R.why.slice(1).toLowerCase():'The log stops here.');
  const ch=erChoices(R);h4(b,'CHOICES ON THE WAY');if(!ch.length)line(b,'None worth a log entry. A quiet voyage, apart from the noise.');ch.slice(-6).forEach(c=>pair(b,r2U(c[0]),c[1]));if(ch.length>6)line(b,'And '+(ch.length-6)+' more before that.','dim');
  /* the crew */
  b=panel('THE CREW','orange');
  Object.keys(RD.DEPT).forEach(d=>{const f=r2Officer(d);if(!f.alive)return;const vt=R.officers[d].vet;pair(b,f.nm.toUpperCase(),R2_RANK[f.lv]+', '+R2_DEPT[d]+(vt?' · VETERAN':''),'dp-'+d);});
  (R.lostCrew||[]).forEach(x=>pair(b,String(x.nm).toUpperCase(),'LOST · '+(R2_DEPT[x.d]||''),'lost'));
  const co=R.crewOut;
  h4(b,'COMMENDATIONS');line(b,co&&co.cm?'+'+co.cm+' EARNED. '+crewP().cm+' TO SPEND ON TRAINING IN THE CREW.':'NONE THIS TIME. CLEAR A SECTOR OR BRING HOME A RANKED OFFICER TO EARN SOME.',co&&co.cm?'good':'');
  if(co&&co.rows.length)line(b,co.rows.map(t=>r2U(t).replace(/: \+/,' +')).join(' · '),'dim');
  if(co&&co.news.length)line(b,'NEW VETERAN'+(co.news.length>1?'S':'')+': '+co.news.map(r2U).join(', ')+'. READY TO SERVE AGAIN.','good');
  const ms=erMiles(R);if(ms.length){h4(b,'MILESTONES');if(ms.length>2)line(b,ms.map(t=>'◆ '+t.split(':')[0]).join('  '),'good');else ms.forEach(t=>line(b,'◆ '+t,'good'));}
  /* the score */
  b=panel('SCORE','yellow');const best=R.prevBest;
  b.appendChild(Object.assign(el('div','er-sc'),{textContent:R.score}));
  line(b,best==null?'':R.score>best?(best?'YOUR BEST YET, BY '+(R.score-best)+'.':'THE FIRST ONE ON THE BOARD.'):R.score===best?'LEVEL WITH YOUR BEST.':'YOUR BEST IS '+best+'. '+(best-R.score)+' SHORT.',R.score>best?'good':'');
  const dl=el('dl','kv');erScore(R).concat([['RUN TIME',r2Time(R.secs)],['FOLDS',R.stats.folds],['INTERCEPTS BEATEN',(R.stats.interceptsWon||0)+' OF '+R.stats.hunts]]).forEach(x=>{dl.appendChild(Object.assign(el('dt'),{textContent:x[0]}));dl.appendChild(Object.assign(el('dd'),{textContent:x[1]}));});b.appendChild(dl);
  {const r=el('div','er-seed'),t=el('input');t.readOnly=true;t.value=R.seed;t.setAttribute('aria-label','Seed');const c=el('button','btn sm');c.type='button';c.style.setProperty('--bc','var(--lav)');c.textContent='COPY SEED';c.addEventListener('click',()=>{t.select();c.textContent=copyText(R.seed,t)?'COPIED':'PRESS CTRL C';r2Snd('tap');});r.appendChild(Object.assign(el('span'),{textContent:'SEED'}));r.appendChild(t);r.appendChild(c);b.appendChild(r);}
  /* where next */
  const bt=$('.er-btn',o),go1=(t,c,fn,cl)=>{const x=r2Btn(t,c,fn,false,cl);x.type='button';bt.appendChild(x);return x;};
  const first=go1('NEW RUN','orange',()=>r2NewRun(),'big');go1('SAME SEED','peri',()=>r2NewRun(R.seed),'big');go1(crewP().cm?'THE CREW: '+crewP().cm+' TO SPEND':'THE CREW','blue',()=>r2Exit('crew'),'big');go1('LOOK ROUND THE SHIP','lav',()=>{R2.encHide=true;r2Render();},'big');go1('MENU','lav',()=>r2Exit('main'),'big');
  document.body.appendChild(o);setTimeout(()=>{if(ER.el===o)first.focus({preventScroll:true});},60);
  const loop=n=>{if(ER.el!==o)return;try{erDraw($('.er-cv',o),n,R,kind);}catch(e){}if(!document.hidden)ER.last=n;ER.raf=requestAnimationFrame(loop);};ER.raf=requestAnimationFrame(loop);
}
/* the voyage: five sectors, a mark for every place you folded to */
const ER_PIP={contact:'salmon',guardian:'orange',gate:'yellow',shop:'blue',outpost:'blue',wreck:'lav',anomaly:'violet',trace:'peri'};
function erRoute(R,host){
  RM.SECTORS.forEach((sc,i)=>{
    const n=i+1,st=R.sector>n||(R.over==='won'&&n===5)?'done':R.sector===n?'here':'not',d=el('div','er-s '+st),folds=R.log.filter(e=>e.t==='fold'&&e.s===n),fights=R.log.filter(e=>e.t==='fight'&&e.s===n).length;
    d.innerHTML='<b></b><div class="er-p"></div><small></small>';$('b',d).textContent=n+' · '+r2U(sc.name);const p=$('.er-p',d);
    folds.slice(-8).forEach(f=>{const x=el('i');x.style.background='var(--'+(ER_PIP[f.type]||'lav')+')';x.title=R2_TYPE[f.type]||'';p.appendChild(x);});
    const have=Math.min(8,folds.length);if(st==='here'&&R.over!=='won'){const x=el('i','x');x.textContent='×';p.appendChild(x);}
    if(st!=='done')for(let k=have+(st==='here'?1:0);k<(st==='here'?erLen(R):7);k++)p.appendChild(el('i','no'));
    $('small',d).textContent=st==='not'?'NOT REACHED':(st==='done'?'CROSSED':'TO PASSAGE '+Math.min(R.passage,erLen(R)))+' · '+fights+' FIGHT'+(fights===1?'':'S');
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
  const BW=320,BH=Math.round(BW*H/W),won=kind==='won',whole=kind==='stranded'||kind==='abandoned',t=REDUCED?4:now/1000;
  let P=ER.pic;if(!P||P.R!==R||P.bh!==BH){
    P=ER.pic={R,bh:BH,buf:document.createElement('canvas'),bg:document.createElement('canvas')};P.buf.width=P.bg.width=BW;P.buf.height=P.bg.height=BH;
    let s=hashStr(R.seed)%2147483646+1;const rn=()=>(s=(s*16807)%2147483647)/2147483647,x=P.bg.getContext('2d'),sky=won?['#0b0d1a','#1b2348','#29366f','#3b5dc9','#41a6f6','#ffcd75']:CF_SKY[clamp(R.sector,1,5)];
    for(let y=0;y<BH;y++)for(let i=0;i<BW;i++){const th=(TT_BAYER[y&3][i&3]+.5)/16;let lv;
      if(won){const q=Math.hypot((i-BW*.86)/BW,(y-BH*.26)/BH*.8);lv=clamp(4.6-q*8.4,0,4.99);}                 /* light coming up beyond the last charted star */
      else lv=clamp((Math.exp(-(((i/BW-.7)**2)/.05+((y/BH-.2)**2)/.03))*1.9+Math.exp(-(((i/BW-.2)**2)/.05+((y/BH-.5)**2)/.05))*.9),0,1.99);
      const k=Math.floor(lv)+(lv%1>th?1:0);x.fillStyle=sky[Math.min(sky.length-1,k)];x.fillRect(i,y,1,1);}
    for(let i=0;i<130;i++){const sx=Math.floor(rn()*BW),sy=Math.floor(rn()*BH);if(won&&sx>BW*.55&&rn()<.85)continue;x.fillStyle=['#333c57','#566c86','#94b0c2','#f4f4f4'][Math.floor(rn()*rn()*4)];x.fillRect(sx,sy,1,1);}
    P.bits=[];for(let i=0;i<70;i++)P.bits.push({x:rn()*BW,y:rn()*BH*.42,v:(rn()-.5)*1.6,w:1+Math.floor(rn()*3),h:1+Math.floor(rn()*2),c:['#333c57','#566c86','#1a1c2c','#94b0c2'][Math.floor(rn()*4)]});
    P.boats=[];for(let i=0;i<Object.keys(R.officers).length;i++)P.boats.push({y:BH*(.09+rn()*.2),v:3+rn()*3,o:rn()*60});
  }
  const x=P.buf.getContext('2d');x.drawImage(P.bg,0,0);
  try{mdPump(6);}catch(_){}let art=null;try{art=mdCanvas(r2ArtDef('pf'),REDUCED?0:now*(won?1:.25));}catch(_){}
  const cx=won?BW*.79+Math.sin(t*.12)*4:BW*.79,cy=BH*(won?.2:.18)+Math.sin(t*.5)*1.2;
  if(art){
    x.imageSmoothingEnabled=false;const aw=art.width,ah=art.height;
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
  }
  if(!won){
    if(!whole)P.bits.forEach(b=>{let px=(b.x+t*b.v)%BW;if(px<0)px+=BW;if(px<BW*.56)return;x.fillStyle=b.c;x.fillRect(Math.round(px),Math.round(b.y),b.w,b.h);});
    if(kind==='stranded'&&(now/900|0)%2){x.fillStyle='#f0506e';x.fillRect(Math.round(cx+8),Math.round(cy-9),1,1);}
    if(kind!=='stranded')P.boats.forEach((b,i)=>{const px=cx-(t*b.v+b.o)%(cx-BW*.57);x.fillStyle='#94b0c2';x.fillRect(Math.round(px),Math.round(b.y),2,1);x.fillStyle=(now/400+i|0)%2?'#a7f070':'#38b764';x.fillRect(Math.round(px)+2,Math.round(b.y),1,1);});   /* the boats, away */
  }
  const X=cv.getContext('2d');X.imageSmoothingEnabled=false;X.drawImage(P.buf,0,0,W,H);
}
