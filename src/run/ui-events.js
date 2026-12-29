/* ==== THE EVENT WINDOW (Run): encounters, the six people, Kael's traces ====
   Content and picking live in run-events.js, prices and results in run-map.js (eventPreview, eventChoice, eventNext).
   One window, two beats: what is happening with the choices under it, then what came of it. The picture on the left is the
   caller's silhouette (ui-comms.js) or the place itself. Text types out once; a click or any choice finishes it.
   Keys: 1 to 4 choose, Enter or Space goes on. */
const REV=window.RunEvents,EVW={key:'',t0:0,ch:0,done:true,raf:0,buf:null};
const EV_COL=Object.assign({kael:'salmon'},SP_KCOL);   /* the colours of the map icons */
const evName=d=>{const o=r2Officer(d);return o&&o.alive?o.nm:null;};
const evFill=t=>bt(REV.fill(t,evName));
/* a card's type in words: encounters are one card type in the engine, with a kind */
function r2TypeName(c){const k=c&&(c.kind||(c.card&&c.card.kind));return k&&c.type==='anomaly'?REV.KINDS[k]:R2_TYPE[c&&c.type];}

const EV_VERB={anomaly:'TAKE A CLOSER LOOK',distress:'GO AND HELP',colony:'GO AND MEET THEM',signal:'INVESTIGATE',person:'GO AND SEE THEM',kael:'SEE WHAT HE LEFT'};
const EV_WAITS={anomaly:'SOMETHING STRANGE IS OFF THE BOW.',distress:'SOMEBODY HERE NEEDS HELP.',colony:'THE SETTLEMENT IS WAITING FOR YOU.',signal:'THE SIGNAL IS STILL REPEATING.',person:'SOMEBODY WE KNOW IS HERE.',kael:'KAEL LEFT SOMETHING HERE.'};
const evVerb=R=>R.event&&R.event.kind==='kael'?(R.event.before?'HEAR THE MESSAGE':bossNow().traceLook):EV_VERB[R.event&&R.event.kind]||'TAKE A LOOK',evWaits=R=>R.event&&R.event.kind==='kael'?(R.event.before?'A MESSAGE FROM '+bossU()+'.':bossNow().traceWait||bossU()+' HAS BEEN HERE.'):EV_WAITS[R.event&&R.event.kind]||'A DECISION IS WAITING.';

/* ---- carried between Runs, in the profile: who knows you, and which encounters you have seen lately ---- */
function evCarry(){const c=PROFILE.ev&&typeof PROFILE.ev==='object'?PROFILE.ev:{};return {people:c.people||{},recent:Array.isArray(c.recent)?c.recent:[]};}
function evKeep(R){PROFILE.ev={people:JSON.parse(JSON.stringify(R.people||{})),recent:(R.evRecent||[]).concat(R.evSeen||[]).slice(-60)};saveProfile();}

/* ---- the place, when nobody is on the line: the same lit models as the viewer, one per encounter ---- */
const EV_ART={distress:['hull',{arch:'freight',beacon:1,engines:1,boxes:[7,9,8]},'civil',1],colony:['rock',{gantry:0,drill:0,dish:0,domes:3,lights:1},'agri'],signal:['rock',{seed:5,gantry:0,drill:0,dish:1,domes:2},'slag'],anomaly:['array',{},'jammer'],
  dead_relay:['array',{tiers:3,crown:5},'civil'],gate_ghost:['station',{core:0,ringR:2.3,spokes:0,segs:12,mods:'tank',arms:2},'concord'],slow_stone:['rock',{seed:9,gantry:0,drill:0,lights:0},'shroud'],your_turn:['array',{tiers:3,crown:6},'concord'],
  drifting_cache:['hull',{arch:'freight',boxes:[8],engines:1,len:1.1},'slag',1],torpedo_rack:['hull',{arch:'freight',tear:.6},'cordon',1],echo_ship:['array',{tiers:5,crown:8},'shroud'],station_six:['station',{rings:1,spokes:4,mods:'dome',arms:2},'civil'],cordon_lifeboat:['hull',{arch:'dart'},'cordon',1],
  toll_point:['hull',{arch:'patch',len:2.1,seed:6},'wrecker',1],same_cough:['hull',{arch:'freight',tear:.6},'slag',1],nineteen_mines:['hull',{arch:'freight',beacon:1,engines:2,boxes:[8,8,8]},'guild',1],old_call:['station',{rings:1,spokes:4,mods:'hab',arms:0},'slag'],
  night_shift:['rock',{seed:3,gantry:1,drill:1,domes:1,lights:1},'industrial'],cordon_town:['rock',{gantry:1,drill:0,domes:3,lights:1},'cordon'],caretaker:['station',{rings:1,spokes:6,mods:'dome',arms:0},'civil'],last_house:['rock',{seed:2,gantry:0,drill:0,domes:1,lights:1},'rock'],
  free_coffee:['station',{rings:1,spokes:4,mods:'hab',arms:2},'resort'],kiosk:['station',{rings:1,spokes:4,mods:'tank',arms:0},'industrial'],choir:['hull',{arch:'freight',engines:1,boxes:[9,9]},'thessine',1],worried_light:['array',{tiers:4,crown:8},'resort'],
  halloran:['hull',{arch:'freight',engines:2,boxes:[7,8,9,10]},'guild',1],brava:['station',{rings:1,spokes:6,mods:'hab',arms:4},'guild'],marit:['rock',{seed:7,gantry:0,drill:0,domes:3,lights:1},'agri'],vael:['station',{rings:2,spokes:6,mods:'dome',arms:2},'concord'],sorel:['array',{tiers:4,crown:7},'thessine'],torg:['hull',{arch:'wing'},'ashkar',1]};
Object.assign(EV_ART,{patient_kettle:['hull',{arch:'freight',engines:1,boxes:[7,8,7]},'guild',1],two_calls:['hull',{arch:'patch',len:2.1,seed:12},'industrial',1],fever_ship:['hull',{arch:'ring',len:1.8,pods:2},'resort',1],who_won:['hull',{arch:'dart',len:1.2},'concord',1],livestock:['hull',{arch:'freight',engines:2,boxes:[9,9,9,9]},'agri',1]});
/* what a trace can turn out to be */
const FOUND_ART={buoy:['array',{tiers:2,crown:3},'civil'],crate:['hull',{arch:'freight',boxes:[8],engines:1,len:1.1},'slag',1],ship:['hull',{arch:'freight',tear:.6,engines:1,boxes:[7,8]},'guild',1],tug:['hull',{arch:'patch',len:2,seed:9},'civil',1],station:['station',{rings:1,spokes:4,mods:'hab',arms:2},'cordon'],office:['station',{rings:1,spokes:6,mods:'hab',arms:0},'concord'],gate:['station',{core:0,ringR:2.3,spokes:0,segs:12,mods:'tank',arms:2},'concord'],rock:['rock',{seed:11,gantry:1,drill:0,domes:1,lights:1},'industrial'],field:['rock',{seed:21,gantry:0,drill:0,domes:0,lights:1},'agri'],fleet:['hull',{arch:'slab'},'cordon',1]};
const EV_WART={};
/* worldAsset for an encounter's card (hooked from r2WorldArt), so the viewer and this window show one picture */
function evArt(id){
  if(EV_WART[id])return EV_WART[id];const e=REV.byId(id);if(!e)return null;
  const a=EV_ART[id]||EV_ART[e.who]||(window.RunPlaces&&RunPlaces.found(id)&&FOUND_ART[RunPlaces.found(id).art])||EV_ART[e.kind];if(!a)return null;const P=Object.assign({},a[1]);if(P.seed==null&&a[0]==='rock')P.seed=hashStr(id)%60;
  return EV_WART[id]={id:'EV-'+id,art:{id:'EV-'+id,model:MD(a[0],P,a[2],a[3]?SHV:{frames:12}),scene:{kind:'model'}}};
}
function evHail(E){
  if(E.toll)return {kind:'wrecker',species:'human',seed:6,who:'TOLL CORSAIR',lb:' '};
  if(E.kind==='kael')return E.before&&!E.quiet?Object.assign({},bossNow().face):null;   /* a trace is something left behind: show that, never a face (playtest 2026-12-28, 4) */
  if(E.kind==='person'&&REV.PEOPLE[E.who]){const P=REV.PEOPLE[E.who];return Object.assign({who:r2U(P.name),lb:' '},P.face);}
  return null;
}
function evDrawPlace(c,E,now){
  fit(c);const W=c.width,H=c.height,LH=108,LW=Math.max(64,Math.round(LH*W/Math.max(1,H)));
  if(!EVW.buf)EVW.buf=document.createElement('canvas');if(EVW.buf.width!==LW||EVW.buf.height!==LH){EVW.buf.width=LW;EVW.buf.height=LH;}
  const x=EVW.buf.getContext('2d');x.imageSmoothingEnabled=false;
  evSky(x,LW,LH,R2.R.sector,E.id);
  let cv=null;try{mdPump(6);const w=evArt(E.id);cv=w&&mdCanvas(Object.assign({},entryDef(w.art,E.id),{res:[128,96]}),REDUCED?0:now);}catch(_){}
  if(cv){const h=Math.min(LH*.86,LW*.92*cv.height/cv.width),w=h*cv.width/cv.height,bob=REDUCED?0:Math.round(Math.sin(now/1300)*1.5);x.drawImage(cv,Math.round(LW/2-w/2),Math.round((LH-h)/2)+bob,Math.round(w),Math.round(h));}
  const X=c.getContext('2d');X.imageSmoothingEnabled=false;X.drawImage(EVW.buf,0,0,W,H);
  const d=c.dpr||1;X.fillStyle='rgba(0,0,0,.14)';for(let yy=0;yy<H;yy+=3*d)X.fillRect(0,yy,W,1*d);
}

/* ---- typing: the full text is laid out from the start (hidden), so nothing moves while it types ---- */
function evType(p,key,t){
  if(EVW.key!==key){EVW.key=key;EVW.ch=0;EVW.t0=performance.now();EVW.done=REDUCED||sayQuiet();EVW.end=EVW.done?-1e4:performance.now();}
  const n=EVW.done?t.length:EVW.ch,a=el('span','rv-on'),b=el('span','rv-off');a.textContent=t.slice(0,n);b.textContent=t.slice(n);b.setAttribute('aria-hidden','true');p.textContent='';p.appendChild(a);p.appendChild(b);p._t=t;
}
function evFinish(){if(EVW.done)return false;EVW.done=true;EVW.end=performance.now();const p=$('#enc .rv-text');if(p)evType(p,EVW.key,p._t);return true;}
function evFrame(){
  const win=$('#enc .rv'),R=R2.R;if(!win||!R||!R.event){EVW.raf=0;return;}
  EVW.raf=requestAnimationFrame(evFrame);const now=performance.now(),E=R.event,p=$('.rv-text',win),held=sayOn()||R2.pause;if(held&&!EVW.done)EVW.t0=now-EVW.ch/.055;
  {const w=held||!EVW.done||now-(EVW.end||0)<350;if(win.classList.contains('reading')!==w)win.classList.toggle('reading',w);}
  if(p&&!EVW.done&&!held){const n=Math.min(p._t.length,Math.floor((now-EVW.t0)*.055*SAY_CPS[SAY_SPD]/46));
    if(n>EVW.ch){const h=evHail(E);if(h&&!E.done&&Math.floor(n/4)>Math.floor(EVW.ch/4))hbBlip(h,p._t[n-1],n,p._t.length,true);EVW.ch=n;p.firstChild.textContent=p._t.slice(0,n);p.lastChild.textContent=p._t.slice(n);}
    if(n>=p._t.length){EVW.done=true;EVW.end=now;}}
  const c=$('.rv-cv',win);if(c&&c.offsetParent!==null){const h=evHail(E);try{if(h)hsDraw(c,h,now,!EVW.done&&!E.done);else evDrawPlace(c,E,now);}catch(_){}}
}

/* ---- the window ---- */
function evTag(t,k){const s=el('span','rv-tag '+k);s.textContent=t;return s;}
function evWindow(pn,tr,ch,h3){
  const R=R2.R;let E=R.event;
  if(E&&!E.text&&REV.byId(E.id)){RM.openEvent(R,E.id);E=R.event;}   /* a Run saved before encounters had words */
  const h=evHail(E),col=EV_COL[E.kind]||'yellow';pn.style.setProperty('--pc','var(--'+col+')');pn.classList.add('rv');
  h3.textContent=r2U(E.name);h3.parentElement.appendChild(evTag(REV.KINDS[E.kind]||'EVENT','kind'));
  const top=el('div','rv-top'),pic=el('div','rv-pic'),cv=el('canvas','rv-cv');pic.appendChild(cv);pic.setAttribute('aria-hidden','true');
  const say=el('div','rv-say');top.appendChild(pic);top.appendChild(say);tr.appendChild(top);
  const p=el('p','rv-text'),D=E.done;
  if(D){
    const y=el('p','rv-you');y.textContent=(D.bad?'IT GOES WRONG · ':'YOU CHOSE · ')+r2U(evFill(D.label));if(D.bad)y.classList.add('bad');say.appendChild(y);
    say.appendChild(p);evType(p,E.id+'|'+E.stage+'|done',evFill(D.text));
    if(D.got.length){const g=el('div','rv-tags');D.got.forEach(t=>g.appendChild(evTag(t,/^-|^OFFLINE|THREAT \+/.test(t)?'cost':'gain')));say.appendChild(g);}
    if(D.rel&&D.rel.now!==D.rel.was){const r=el('p','rv-rel');r.textContent=r2U(REV.PEOPLE[E.who].name)+(D.rel.now>D.rel.was?(D.rel.now===2?' COUNTS YOU AS A FRIEND.':' WILL KNOW YOU NEXT TIME.'):' HAS COOLED A LITTLE.');say.appendChild(r);}
    if(D.off)say.appendChild(r2VoxOff(D.off));
    const b=r2Choice(D.fight?'BATTLE STATIONS':E.before?'BATTLE STATIONS':E.kind==='kael'?bossNow().traceMore:'CONTINUE',[],()=>evNext(),false,D.fight?'salmon':'orange');b.classList.add('rv-go');ch.appendChild(b);
  }else{
    if(E.hello){const q=el('p','rv-hello');q.textContent=evFill(E.hello);say.appendChild(q);}
    {const F=E.kind==='kael'&&!E.before&&window.RunPlaces&&RunPlaces.found(E.id);if(F){const q=el('p','rv-found');q.textContent=F.what;say.appendChild(q);pic.dataset.t='SCAN · '+r2U(F.name);}}
    say.appendChild(p);evType(p,E.id+'|'+E.stage,evFill(E.text));
    E.choices.forEach((c,ix)=>{
      const v=RM.eventPreview(R,c),b=el('button','btn ch rv-ch'+(v.lock?' lock':'')),n=el('b','rv-n'),l=el('span','chl'),g=el('span','rv-tags');
      n.textContent=ix+1;l.textContent=evFill(c.label);b.appendChild(n);b.appendChild(l);
      if(v.lock)g.appendChild(evTag(v.lock,'lock'));
      v.cost.forEach(t=>g.appendChild(evTag(t,'cost')));v.gain.forEach(t=>g.appendChild(evTag(t,'gain')));if(v.risk)g.appendChild(evTag(v.risk,'risk'));if(v.fight)g.appendChild(evTag(v.fight,'risk'));if(v.more)g.appendChild(evTag('THERE IS MORE TO DECIDE','more'));
      if(!g.children.length)g.appendChild(evTag('NO COST, NO GAIN','more'));
      b.appendChild(g);if(v.lock)b.setAttribute('aria-disabled','true');b.addEventListener('click',()=>v.lock?r2Snd('err'):evPick(ix));ch.appendChild(b);
    });
    if(E.choices.every(c=>RM.eventLock(R,c)))ch.appendChild(r2Choice('MOVE ON',[],()=>r2Do(RM.leave(R)),false,'orange'));   /* never a dead end */
  }
  tr.style.flex='1 1 auto';ch.style.flex='0 0 auto';
  say.addEventListener('click',()=>evFinish());
  if(!EVW.raf)EVW.raf=requestAnimationFrame(evFrame);
}
const evReading=()=>!EVW.done||performance.now()-(EVW.end||0)<350;
function evPick(ix){
  const R=R2.R,E=R.event;if(!E||E.done||sayOn())return;if(evReading()){evFinish();return;}const was=R.fight,r=RM.eventChoice(R,ix);
  if(!r.ok){r2Do(r);return;}
  if(E.toll){r2Snd(E.choices[ix].fight?'err':'tap');evKeep(R);R2.encHide=false;r2Do(r);return;}   /* a corsair's toll settles at once: paid and past, or a fight */
  r2Snd('tap');
  if(!r.next){
    const D=R.event.done;D.off=evReact(E,D);
    r2Snd(D.fight||D.bad?'err':'gain');
    r2Vox({k:'card',t:r2U(E.name),rows:[evFill(D.text)].concat(D.got.length?[D.got.join(' · ')]:[]),tone:D.bad||D.fight?'red':'good'});
    if(D.off)r2Vox(Object.assign({k:'off'},D.off));
    D.ups.forEach(d=>r2Voice('promotion',{},{dept:d,urgent:true}));
  }
  evKeep(R);r2Save();r2Render();
}
function evNext(){if(sayOn())return;if(evReading()){evFinish();return;}const R=R2.R,r=RM.eventNext(R);R2.encHide=false;r2Do(r);}
/* an officer's word on what you chose: the line written for it, or one from the bank for that kind of choice; not every time */
function evReact(E,D){
  const mk=(d,t)=>{const o=r2Officer(d);return o&&o.alive&&t?{d,nm:o.tag,t:evFill(t)}:null;};
  if(D.say)return mk(D.say[0],D.say[1]);
  if(E.kind==='kael'&&!D.bad){const l=r2VLine('ev_kael');return l?mk(l.d,l.t):null;}
  if(!D.bad&&hashStr(E.id+R2.R.seed)%100<35)return null;
  const banks=D.bad?['ev_bad_a','ev_bad_b']:D.st?['ev_'+D.st+'_a','ev_'+D.st+'_b']:[];if(!banks.length)return null;
  const l=r2VLine(banks[Math.floor(Math.random()*banks.length)]);return l?mk(l.d,l.t):null;
}
/* keys: before anything else on the page, only while the window is up */
window.addEventListener('keydown',e=>{
  const R=R2.R,enc=$('#enc');if(!R||!R2.live||R2.pause||HP.h||R.phase!=='event'||!R.event||!enc||enc.hidden||!$('.rv',enc)||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(/^[1-4]$/.test(e.key)&&!R.event.done){const b=$$('.rv-ch',enc)[+e.key-1];if(b){e.preventDefault();e.stopPropagation();b.click();}}
  else if((e.key==='Enter'||e.key===' ')&&!(e.target&&e.target.classList&&e.target.classList.contains('btn'))){e.preventDefault();e.stopPropagation();if(evFinish()||evReading())return;const g=$('.rv-go',enc);if(g)g.click();}
},true);

/* ---- the boss on the open channel: once as you enter a sector, and at each phase of the last fight ---- */
function evBossHail(R,lines,key){
  const h=Object.assign({},bossNow().face,{lines:lines.map(bt),ask:false,id:(R.hailN=(R.hailN||0)+1),key,sector:R.sector,passage:R.passage,m:R.shipMin||0,ans:!sayQuiet(),tx:true});
  R.hails=(R.hails||[]).concat([h]).slice(-40);r2Vox({k:'hail',hid:h.id,t:'MESSAGE',who:h.who});hbChirp();sayPages(h.lines.map(t=>({who:h.who,text:t,h})));
}
function evBossEnter(R){const L=(bossNow().tx||{})[R.sector];if(!L||!L.length||R.flags['kaelTx'+R.sector])return;R.flags['kaelTx'+R.sector]=1;evBossHail(R,L[hashStr(R.seed+':tx'+R.sector)%L.length],'tx'+R.sector);}
function evBossPhase(R){const f=R.fight,p=f&&bossFoe(f.enemyId)&&f.enemy&&f.enemy.phase,P=bossNow().phaseLines||{};if(!(p>1)||R.flags['kaelPh'+p]||!P[p])return;R.flags['kaelPh'+p]=1;const L=P[p];evBossHail(R,[L[hashStr(R.seed+':ph'+p)%L.length]],'ph'+p);}
