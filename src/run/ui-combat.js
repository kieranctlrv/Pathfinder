/* ---- combat: used by the Home combat layout and the Tactical screen ---- */
function r2Fx(e,f){
  const a=(n,t)=>n>0?'-'+Math.round(n)+' '+t:'',up=(n,t)=>n>0?'+'+Math.round(n)+' '+t:'';
  const cap=typeof RC.arcCap==='function'?RC.arcCap(f):RC.ARC_CAP*RC.stat(f,'screenCap',1),big=f.enemy.hullMax*.14;
  switch(e.t){
    case 'first':return {banner:e.who==='you'?'YOU MOVE FIRST':'THEY MOVE FIRST',who:e.who,ms:650};
    case 'hit':{const L=cfLook(f,e.slot,e.kin);return {beam:'you',slot:e.slot,kin:!!L.kin,look:L.k,hitFoe:1,flashAt:L.land,at:'foe',jump:e.arc>0,big:e.hull>=big?(e.hull>=big*2.2?2:1):0,n:[a(e.screen,'SCREEN'),a(e.hull,'HULL')].filter(Boolean).concat(e.screen||e.hull?[]:['NO EFFECT']),d:{eh:e.hull,es:e.screen},ms:L.ms+(e.hull>=big*2.2?220:0)};}
    case 'miss':{const L=cfLook(f,e.slot,e.kin);return {beam:'you',slot:e.slot,kin:!!L.kin,look:L.k,flashAt:L.land,miss:1,at:'foe',n:['MISS'],ms:L.ms};}
    case 'enemy':return e.atk?{beam:'foe',arc:e.arc,kin:((RD.ENEMIES[f.enemyId]||{}).attacks||[]).some(q=>q.id===e.atk&&q.kind==='kinetic'),heavy:/^(lastlight|fullside|longshot)$/.test(e.intent),ms:620}:null;
    case 'hitTaken':return {arc:e.arc,glow:1,hitYou:1,at:'arc',big:e.hull>=f.ship.hullMax*.2?2:e.hull>=f.ship.hullMax*.1?1:0,n:[a(e.screen,r2U(e.arc)),a(e.hull,'HULL')].filter(Boolean),d:{ph:e.hull,arc:e.arc,ap:e.screen/cap*100},ms:750};
    case 'dodge':return {at:'you',n:[e.by==='slip'?'SLIPPED IT':'EVADED'],dip:1,ms:560};
    case 'enemyMiss':return e.why==='decoy'?{at:'you',decoy:1,n:['THEY SHOT THE DECOY'],ms:900}:{at:'you',n:['THEY MISS'],ms:480};
    case 'arcBreak':return {arc:e.arc,at:'arc',pop:1,n:[(e.arc==='stbd'?'STARBOARD':r2U(e.arc))+' SHIELD DOWN'],ms:620};
    case 'held':return {call:'HELD CHARGE RELEASED',ms:320};
    case 'brace':return {arc:e.arc,braceUp:1,call:'BRACING '+r2U(e.arc)+' · -'+Math.round(RC.view(f).braceCut)+'% ON THAT ARC',ms:560};
    case 'braced':return {arc:e.arc,at:'arc',wall:1,n:['BRACED'],ms:460};
    case 'walled':return {arc:e.arc,at:'arc',wall:2,n:['IT DOES NOTHING'],ms:760};
    case 'weakPoint':return {call:'SCI · WEAK POINT: '+r2U(e.part),ms:420};
    case 'screenBreak':return {foePop:1,at:'foe',n:['SCREEN DOWN'],ms:640};
    case 'negated':return {arc:e.arc,at:'arc',wall:2,n:['BREAK NEGATED'],ms:620};
    case 'volleyCancelled':return {call:'ENEMY VOLLEY CANCELLED',ms:480};
    case 'partSurvived':return {call:'A PART SURVIVED THE HIT',ms:420};
    case 'offline':return {ko:e.slot,ms:940};
    case 'recover':case 'repair':case 'instantRestore':return {fixed:e.slot,at:'you',n:[r2U(cfSlotName(e.slot))+' BACK'],ms:520};
    case 'casualty':return {call:r2U(R2_DEPT[e.dept])+' OFFICER LOST',bad:1,ms:900};
    case 'order':return e.name==='alpha'?{plate:'ALPHA STRIKE',sub:'EVERY WEAPON THAT CAN FIRE',c:'#f0506e',ms:620}:null;
    case 'scan':return {scan:1,call:'SCAN: THEIR AIM IS READ',ms:700};
    case 'fleeFailed':return {call:'WE TRY TO RUN, AND CAN\'T GET CLEAR',bad:1,ms:700};
    /* the new parts: links, fires, blows thrown back, mending */
    case 'link':{const T=CF_TEAM[e.team]||{n:r2U(e.team),c:'#ffcd75'};return {link:e.team,n3:e.n,arc:e.arc,plate:T.n+' LINK',sub:r2U(String(e.text||'').replace(/^[A-Za-z]+:\s*/,'')),pips:e.n,c:T.c,d:e.shield?{arc:e.arc,ap:-e.shield/cap*100}:null,ms:1000};}
    case 'linkLost':return {plate:r2U(e.text||'LINK BROKEN'),sub:'A PART OF IT IS OUT',c:'#94b0c2',ms:820};
    case 'linkBack':return {plate:r2U(e.text||'LINK BACK'),c:(CF_TEAM[e.team]||{}).c||'#ffcd75',ms:620};
    case 'ignite':return {ignite:1,at:'foe',n:[e.fan?'THE FIRE SPREADS':e.stacks>1?'BURNING HARDER':'ON FIRE'],ms:640};
    case 'burn':return e.dmg>0?{burn:1,at:'foe',n:['-'+Math.round(e.dmg)+' FIRE'],d:{eh:e.dmg},ms:620}:null;
    case 'mend':return e.arc?{mend:1,arc:e.arc,at:'arc',n:[up(e.shield,'SHIELD')].filter(Boolean),d:{arc:e.arc,ap:-(e.shield||0)/cap*100},ms:460}:{mend:1,at:'you',n:[up(e.hull,'HULL')].filter(Boolean),d:{ph:-(e.hull||0)},ms:460};
    case 'back':return e.screen||e.hull?{back:e.by||'back',hitFoe:1,flashAt:.2,at:'foe',n:[a(e.screen,'SCREEN'),a(e.hull,'HULL')].filter(Boolean),d:{eh:e.hull,es:e.screen},ms:640}:null;
    case 'charged':return {charged:1,call:e.all?'EVERY LANCE IS READY':'THE HIT CHARGES OUR LANCES',ms:520};
    case 'shred':return {call:'THEIR ARMOUR IS CHIPPED',ms:380};
    case 'dazed':return {call:'THEY CAN\'T AIM STRAIGHT',ms:380};
    case 'blunted':return {call:'THE FLAK TAKES THE STING OUT',ms:380};
    case 'again':return {call:'THE SEEKER COMES ROUND AGAIN',ms:520};
    case 'arc':return null;
    case 'special':return Object.assign(e.id==='phase'?{phase:e.phase,plate:'PHASE '+e.phase+' OF '+((RD.ENEMIES[f.enemyId]||{}).phases||[]).length,sub:r2U(e.name||e.text),text:e.detail||'',c:'#ffcd75',kael:1}:{call:r2U(e.text)},{special:e.id,d:e.d,ms:e.id==='phase'?2300:1050});   /* every new enemy move, phase and hazard: its text as a callout */
  }
  return e.text?{call:r2U(e.text),ms:620}:null;   /* anything the engine learns to say later still gets said */
}
const r2Took=e=>[e.screen?'SCREEN -'+e.screen:'',e.hull?'HULL -'+e.hull:''].filter(Boolean).join(', ')||'NO DAMAGE';
const SIDE_N={fore:'fore',aft:'aft',port:'port',stbd:'starboard'};
function r2Line(e,f){
  const wn=sl=>{const p=cfPid(f,sl);return r2U(p?cfPName(p):cfSlotName(sl));};
  const sn=id=>r2U(cfSlotName(id));
  switch(e.t){
    case 'special':return {t:r2U(e.text)+(e.id==='turret'&&e.d?'. IT TAKES '+blSay(e.d.eh,e.d.es,'SCREEN').replace(/-/g,''):'')+(e.detail?'. '+r2U(e.detail):''),k:/^(board|injured|lock|strain|phase|relay|decloak|turret)$/.test(e.id)?'warn':/^(boardHeld|boardSnapped|lockBroken|lockEnds|lockMissed|relayFailed|dronesLost)$/.test(e.id)?'shield':''};
    case 'hit':return {t:'OUR '+wn(e.slot)+' HITS: '+r2Took(e),k:'player'};
    case 'miss':return {t:'OUR '+wn(e.slot)+' MISSES',k:'miss'};
    case 'held':return {t:'HELD CHARGE RELEASED',k:'player'};
    case 'screenBreak':return {t:'ITS SCREEN IS DOWN',k:'kill'};
    case 'weakPoint':return {t:'WE HIT THE WEAK POINT: '+r2U({screen:'screen array',belt:'armour belt',engine:'engine core'}[e.part]||e.part),k:'kill'};
    case 'hitTaken':return {t:(e.src==='turret'?'A TURRET HITS OUR ':e.src==='hook'?'THE HOOK TEARS INTO OUR ':'IT HITS OUR ')+r2U(SIDE_N[e.arc]||e.arc)+' SIDE: '+r2Took(e).replace('SCREEN','SHIELD'),k:e.hull>0?'hull':'shield'};
    case 'arcBreak':return {t:'OUR '+r2U(SIDE_N[e.arc]||e.arc)+' SHIELD IS DOWN',k:'hull'};
    case 'dodge':return {t:'WE DODGE IT',k:'miss'};
    case 'enemyMiss':return {t:e.why==='decoy'?'THEY FIRE ON THE DECOY':'IT MISSES',k:'miss'};
    case 'negated':return {t:'BREAK NEGATED',k:'shield'};
    case 'walled':return {t:'THE FIRST HIT DOES NOTHING',k:'shield'};
    case 'volleyCancelled':return {t:'ENEMY VOLLEY CANCELLED',k:'shield'};
    case 'offline':return {t:'KNOCKED OUT: OUR '+sn(e.slot),k:'hull'};
    case 'partSurvived':return {t:'A PART SURVIVED THE HIT',k:'shield'};
    case 'instantRestore':return {t:'PART RESTORED AT ONCE',k:'shield'};
    case 'casualty':return {t:r2U(R2_DEPT[e.dept])+' OFFICER LOST',k:'hull'};
    case 'recover':return {t:'WORKING AGAIN: OUR '+sn(e.slot),k:'shield'};
    case 'repair':return {t:sn(e.slot)+' REPAIRED',k:'shield'};
    case 'scan':return {t:'WE SCAN IT. WE CAN SEE WHERE IT WILL AIM',k:'warn'};
    case 'range':return {t:'WE MOVE TO '+r2U(e.range)+' RANGE',k:''};
    case 'order':return {t:'ORDER: '+(e.name==='reroute'?'OVERCHARGE':e.name==='weakpoint'?'WEAK POINT':e.name==='alpha'?'ALPHA STRIKE':r2U(e.name)),k:'warn'};
    case 'pass':return {t:'WE HOLD',k:''};
    case 'fled':return {t:'THE PATHFINDER WITHDRAWS',k:'warn'};
    case 'fleeFailed':return {t:'WE TRY TO RUN, AND CAN\'T GET CLEAR',k:'hull'};
    case 'won':return {t:'ENEMY DESTROYED',k:'kill'};
    case 'lost':return {t:'THE PATHFINDER IS DESTROYED',k:'hull'};
    case 'enemy':{const it=RD.INTENTS[e.intent];if(it&&it.line&&(e.atk||/^(shutters|reform)$/.test(e.intent)))return {t:r2U(it.line.replace('your {arc}','our '+(SIDE_N[e.arc]||e.arc||'')).replace('{arc}',SIDE_N[e.arc]||'')),k:'warn'};if(e.atk)return {t:'IT FIRES ITS '+r2U(e.atk)+' AT OUR '+r2U(SIDE_N[e.arc]||e.arc)+' SIDE',k:'warn'};const m={close:'IT MOVES CLOSER',open:'IT BACKS AWAY',hold:'IT WAITS',repair:'IT REPAIRS ITS SCREEN'}[e.intent];return m?{t:m,k:''}:null;}
    case 'first':return {t:e.who==='you'?'YOU MOVE FIRST':'THE ENEMY MOVES FIRST',k:'warn'};
    case 'brace':return {t:'WE BRACE THE '+r2U(SIDE_N[e.arc]||e.arc)+' SIDE',k:'shield'};
    case 'braced':return {t:'THE BRACE SOFTENS IT',k:'shield'};
    case 'link':return {t:r2U(e.text||e.team+' LINK'),k:'link '+(e.team||'')};
    case 'ignite':return {t:e.fan?'THE FIRE IS FED. '+e.turns+' TURNS LEFT':'THEY ARE ON FIRE FOR '+e.turns+' TURNS',k:'fire'};
    case 'burn':return e.dmg>0?{t:'FIRE TAKES '+Math.round(e.dmg)+' HULL'+(e.turns>0?'':'. IT BURNS OUT'),k:'fire'}:null;
    case 'mend':return {t:e.arc?r2U(e.arc)+' SHIELD MENDS '+Math.round(e.shield||0):'HULL MENDS '+Math.round(e.hull||0),k:'shield'};
    case 'back':return e.screen||e.hull?{t:({arc:'THE ARC JUMPS',surge:'THE SURGE SHOCKS THEM',slag:'THEY CATCH THE HEAT',static:'STATIC CRAWLS OVER THEM'}[e.by]||'IT GOES BACK AT THEM')+'. '+r2Took(e),k:'player'}:null;
    case 'charged':return {t:e.all?'EVERY LANCE IS READY AT ONCE':'THE HIT CHARGES OUR LANCES',k:'player'};
    case 'shred':return {t:'FLAK CHIPS THEIR ARMOUR',k:'player'};
    case 'dazed':return {t:'THEIR AIM IS SPOILED',k:'shield'};
    case 'blunted':return {t:'THE FLAK BLUNTS THEIR ATTACK',k:'shield'};
    case 'again':return {t:'A SEEKER COMES ROUND AGAIN',k:'player'};
  }
  return e.text?{t:r2U(e.text),k:/Lost|Down/.test(e.t)?'warn':''}:null;
}
/* ---- the battle log (playtest 2026-12-28, 13): the whole fight, turn by turn, oldest at the top. It is kept on the fight, so it is still
   there after a reload. Every turn is one block: who went first, what we did, what they did, what happened after, and what it cost ---- */
const BL={top:null,f:null,wait:0};
const BL_OURS=/^(hit|miss|scan|range|repair|brace|pass|fled|fleeFailed|again|held|order|screenBreak|weakPoint|shred|ignite)$/,BL_THEIRS=/^(enemy|hitTaken|dodge|enemyMiss|walled|braced|arcBreak|offline|linkLost|casualty|dazed|blunted|charged|decoy)$/,BL_AFTER=/^(burn|turret|shear|strain|lockEnds)$/;
/* whose line is it: ours, theirs, or something that happened to both at the end of the turn */
function blSides(evs){
  let side='us',seen=false;return evs.map(e=>{const id=e.t==='special'?e.id:e.t;if(e.t==='enemy'){side='foe';seen=true;return side;}if(BL_AFTER.test(id)){side='end';return side;}if(side==='end')return side;
    if(e.t==='special')return seen||side==='foe'?side:'foe';if(BL_OURS.test(e.t)&&/^(hit|miss|scan|range|repair|brace|pass|fled|fleeFailed|again)$/.test(e.t))side='us';else if(BL_THEIRS.test(e.t)&&side==='us'&&/^(hitTaken|dodge|enemyMiss|walled)$/.test(e.t))side='foe';return side;});
}
/* everything a turn cost, whatever did it: shots, fire, what was thrown back, the gate turrets */
function blCost(evs){
  const n={eh:0,es:0,ph:0,ps:0};evs.forEach(e=>{if(e.t==='hit'||e.t==='back'){n.eh+=e.hull||0;n.es+=e.screen||0;}else if(e.t==='burn')n.eh+=e.dmg||0;else if(e.t==='hitTaken'){n.ph+=e.hull||0;n.ps+=e.screen||0;}else if(e.t==='special'&&e.d){n.eh+=Math.max(0,e.d.eh||0);n.es+=Math.max(0,e.d.es||0);n.ph+=e.d.ph||0;}});return n;
}
const blSay=(h,s,w)=>h>0||s>0?[h>0?'-'+Math.round(h)+' HULL':'',s>0?'-'+Math.round(s)+' '+w:''].filter(Boolean).join(', '):'NO DAMAGE';
function blAdd(f,o){const L=f.book=f.book||[];L.push(o);if(L.length>80)L.shift();}
function blLine(l,cls){const p=el('p','bl-l '+'s-'+(l.s||'us')+' '+(l.k||'')+(cls||''));p.appendChild(Object.assign(el('i'),{textContent:l.s==='foe'?'THEM':l.s==='end'?'AFTER':l.s==='order'?'ORDER':'US'}));p.appendChild(Object.assign(el('span'),{textContent:l.t}));return p;}
function blHead(o,live){
  const h=el('h5','bl-h'+(live?' live':''));h.appendChild(Object.assign(el('b'),{textContent:o.free?'FREE MOVE':'TURN '+o.turn}));h.appendChild(Object.assign(el('span'),{textContent:o.free?'IT DID NOT USE THE TURN':o.who==='you'?'WE WENT FIRST':'THEY WENT FIRST'}));
  if(!live&&o.c&&!o.free){const c=o.c,q=el('em');q.append(Object.assign(el('u'),{className:'bl-th'+(c.eh+c.es>0?' on':''),textContent:'THEM '+blSay(c.eh,c.es,'SCREEN')}),Object.assign(el('u'),{className:'bl-us'+(c.ph>0?' on':''),textContent:'US '+blSay(c.ph,c.ps,'SHIELD')}));h.appendChild(q);}
  return h;
}
function r2CombatFeed(host,big){
  const f=R2.R.fight,fd=el('div','cfeed small r2-feed bl'+(R2.busy?' live':'')+(big?' big':''));fd.tabIndex=0;fd.setAttribute('role','log');fd.setAttribute('aria-label','Battle log');
  const book=(f&&f.book||[]).slice(),live=R2.busy&&book.length?book.pop():null;if(BL.f!==f){BL.f=f;BL.top=null;}
  if(!book.length&&!live)fd.appendChild(Object.assign(el('p','bl-0'),{textContent:'THE BATTLE LOG. EVERY TURN IS WRITTEN DOWN HERE.'}));
  book.forEach(o=>{const d=el('div','bl-t');d.appendChild(blHead(o));o.L.forEach(l=>d.appendChild(blLine(l)));fd.appendChild(d);});
  if(live){const d=el('div','bl-t now');d.appendChild(blHead(live,true));const shown=R2.feed.slice(0,R2.feedN).filter(l=>l.ev||l.pre).length;live.L.slice(0,shown).forEach((l,i)=>d.appendChild(blLine(l,i===shown-1?' new':'')));fd.appendChild(d);}
  host.appendChild(fd);
  /* it follows the fight, unless you have scrolled back to read */
  const go1=()=>{fd.scrollTop=BL.top!=null&&!R2.busy?BL.top:fd.scrollHeight;};if(R2.busy)BL.top=null;go1();requestAnimationFrame(()=>{go1();fd.addEventListener('scroll',()=>{if(!R2.busy)BL.top=fd.scrollTop+fd.clientHeight>=fd.scrollHeight-6?null:fd.scrollTop;});});
}
function r2CombatHome(){}   /* the Campaign's Home combat layout: a Run never opens it (layoutMode) */
R2V.tactical=root=>{
  const R=R2.R,f=R.fight;
  if(!f){r2TacReady(root);return;}   /* readiness outside a fight (ui-tactical.js) */
  const v=RC.view(f),kael=bossFoe(f.enemyId);cfPaceCss();
  const title=f.meta&&f.meta.guardian?(kael?'THE LAST FIGHT':'GUARDIAN'):f.meta&&f.meta.hunt!=null&&f.meta.hunt>=0?'INTERCEPT '+['I','II','III'][f.meta.hunt]:'BATTLE STATIONS';
  root.style.gridTemplateColumns='minmax(0,1.55fr) minmax(376px,1fr)';root.classList.remove('tr');root.classList.add('r2-tac');   /* a fight can begin with Tactical already open: drop the readiness layout */

  const lp=r2P(title,kael?'orange':'salmon'),lb=r2Body(lp);lb.style.gap='4px';lb.style.position='relative';if(kael)lp.classList.add('cf-kael');
  r2Stage(lb,f,v);
  root.appendChild(lp);
  const rp=r2P(R2.busy?'TURN '+((R2.pre&&R2.pre.turn)||v.turn):f.over?'FIGHT OVER':'TURN '+v.turn+' · PICK YOUR MOVE','orange'),rb=r2Body(rp);rb.style.gap='3px';rb.style.overflow='auto';
  r2TacPanel(rb,f,v);root.appendChild(rp);
};
/* ---- the tactical stage (R2e): pixel ships, arcs, weapon nodes, a round that plays out step by step ---- */
const R2_SV={pitch:-1.15,sweep:12,frames:6,res:[128,80]};
const R2_ARTDEF={
  pf:{kit:'hull',params:{arch:'ring',len:2.5,pods:2},skin:'concord'},
  cutter:{kit:'hull',params:{arch:'patch',len:1.35,seed:2},skin:'rust'},
  raider:{kit:'hull',params:{arch:'patch',len:2.0,seed:4,scale:1.05},skin:'rust'},
  picket:{kit:'hull',params:{arch:'dart'},skin:'cordon'},
  lancer:{kit:'hull',params:{arch:'spear'},skin:'cordon'},
  screenship:{kit:'hull',params:{arch:'hex'},skin:'cordon'},
  ironclad:{kit:'hull',params:{arch:'slab'},skin:'cordon'},
  kael:{kit:'hull',params:{arch:'flag'},skin:'warden'},
  hook:{kit:'hull',params:{arch:'hook'},skin:'rust'},
  corsair:{kit:'hull',params:{arch:'gull'},skin:'corsair'},
  veil:{kit:'hull',params:{arch:'crescent'},skin:'quiet'},
  snare:{kit:'hull',params:{arch:'fork'},skin:'quiet'},
  swarm:{kit:'hull',params:{arch:'cloud',seed:7},skin:'lathe'}
};
const R2_FOESZ={cutter:.72,picket:.78,raider:.9,lancer:.95,screenship:1,ironclad:1.12,kael:1.25,hook:.98,corsair:.94,veil:1,snare:1,swarm:1.08};
/* one enemy, one picture (playtest #4): the viewer uses the same model as the combat stage, seen from the side */
const R2_WART={};
function r2WorldArt(id){
  const R=R2.R;if(!R||!/^c\d$/.test(id))return null;const c=R.cards[+id.slice(1)];
  if(c&&c.type==='anomaly'&&(!c.p||c.id)&&evArt(c.ev))return evArt(c.ev);   /* encounters: ui-events.js */
  if(!c||!c.foe||!(c.type==='contact'||c.type==='guardian')||(c.p&&!c.id))return null;
  const d=R2_ARTDEF[c.foe]||R2_ARTDEF.raider;
  return R2_WART[c.foe]||(R2_WART[c.foe]={id:id,art:{id:'R2-FOE-'+c.foe,model:MD(d.kit,d.params,d.skin,SHV),scene:{kind:'model'}}});
}
function r2ArtDef(k){const d=(typeof tlArtNow==='function'&&tlArtNow(k))||R2_ARTDEF[k]||R2_ARTDEF.raider;return Object.assign({},d,R2_SV);}   /* tlArtNow: Kael by phase, the swarm by count (ui-tells.js) */
function r2ArtLoop(){
  requestAnimationFrame(r2ArtLoop);
  if(!R2.live)return;
  cfTubeLoop();   /* torpedo tubes on the weapon buttons (ui-cfkit.js) */
  const cvs=document.querySelectorAll('canvas.r2-art');if(!cvs.length)return;
  try{mdPump(8);}catch(e){}
  const tms=performance.now();
  cvs.forEach(c=>{
    let src=null;try{src=mdCanvas(r2ArtDef(c.dataset.art),tms);}catch(e){}
    if(!src)return;
    if(c.width!==src.width||c.height!==src.height){c.width=src.width;c.height=src.height;}
    const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.imageSmoothingEnabled=false;x.drawImage(src,0,0);
  });
}
const R2_ARCANG={fore:0,port:90,aft:180,stbd:270};
const R2_WANG=[122,58,0,180];
const R2_ST={W:960,H:540,cx:392,cy:302,rx:234,ry:138,rings:[[352,226],[426,266],[500,306]]};
function r2Pt(a,x,y){const t=a*Math.PI/180;return [R2_ST.cx+x*Math.cos(t),R2_ST.cy-y*Math.sin(t)];}
/* where the enemy sits: on its range ring, nudged in so a big ship and its screen stay on the stage */
function r2FoePos(range,fsz){const k={close:0,standard:1,long:2}[range],r=R2_ST.rings[k==null?1:k],p=r2Pt(40,r[0],r[1]),w=104*(fsz||1)*CF_U;return [Math.min(p[0],R2_ST.W-w*.58),Math.max(p[1],w*.4)];}
/* what the stage shows while a round plays out: start values plus the steps shown so far */
function r2Disp(f,v){
  const d={eh:v.enemy.hull,es:null,ph:v.hull,arcs:{},range:v.range,burn:cfBurn(f,v)};v.arcs.forEach(a=>d.arcs[a.arc]=a.pct);
  if(!(R2.busy&&R2.pre))return d;
  const P=R2.pre,RG=['long','standard','close'];d.eh=P.eh;d.es=P.es;d.ph=P.ph;d.range=P.range||v.range;d.burn=P.burn||null;Object.keys(P.arcs).forEach(k=>d.arcs[k]=P.arcs[k]);
  R2.feed.slice(0,R2.feedN).forEach(l=>{const e=l.ev;
    if(e&&(e.t==='range'||e.t==='special')&&e.range)d.range=e.range;
    if(e&&e.t==='enemy'&&!e.atk&&(e.intent==='close'||e.intent==='open'))d.range=RG[clamp(RG.indexOf(d.range)+(e.intent==='close'?1:-1),0,2)];
    if(e&&e.t==='ignite')d.burn={turns:e.turns,dmg:e.dmg,n:e.stacks||1};if(e&&e.t==='burn'&&d.burn)d.burn=e.turns>0?Object.assign({},d.burn,{turns:e.turns}):null;
    const x=l.fx;if(!x||!x.d)return;
    if(x.d.eh)d.eh=Math.max(0,d.eh-x.d.eh);if(x.d.es)d.es=Math.max(0,d.es-x.d.es);if(x.d.ph)d.ph=clamp(d.ph-x.d.ph,0,v.hullMax);
    if(x.d.arc)d.arcs[x.d.arc]=clamp(d.arcs[x.d.arc]-x.d.ap,0,Math.max(100,d.arcs[x.d.arc]));});
  return d;
}
function r2WShort(f,sl){const id=cfPid(f,sl);if(!id)return '';const x=f.ship.fitted[sl],L=CF_LOOK[id];return (L?L.s:r2U(cfPName(id)).replace(/ ARRAY| LAUNCHER/,''))+(x.tier&&!CF_NEW?' '+R2_MK[x.tier-1]:'');}
function r2Stage(host,f,v,opt){
  const S0=R2_ST,{cx,cy,rx,ry}=S0;
  const D=r2Disp(f,v),cur=R2.busy&&R2.feedN>0?R2.feed[R2.feedN-1]:null,fx=cur&&cur.fx;
  const wrap=el('div','r2-stage');
  const fsz=R2_FOESZ[f.enemyId]||1,ep=r2FoePos(D.range,fsz);
  tlScene(f,v,D,fx,ep,fsz);const tell=TL.sc.tell;   /* what is drawn this render: ships, arcs, the enemy's wind-up (ui-tells.js) */
  const sel=R2.sel;
  const P=n=>n.toFixed(1);
  let g='<svg class="ship grid r2sv" viewBox="0 0 '+S0.W+' '+S0.H+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="'+(tell&&!R2.busy&&!v.over?'Enemy: '+(tell.t+'. '+tlSub(tell)).toLowerCase():'Combat stage')+'">';
  /* the arcs themselves are pixels (tlArcs); these are the click areas and the words. Click one to brace it */
  SHIELD_ARCS.forEach(q=>{
    const arc=q[0]==='star'?'stbd':q[0],p1=r2Pt(q[1],rx,ry),p2=r2Pt(q[2],rx,ry),d='M'+P(p1[0])+','+P(p1[1])+' A'+rx+','+ry+' 0 0 0 '+P(p2[0])+','+P(p2[1]);
    g+='<path class="r2-ah" data-arc="'+arc+'" d="'+d+'"><title>Brace the '+r2U(arc)+' arc</title></path>';
  });
  g+=tlLabels(D,v);
  // weapons sit on the hull now (playtest #7): small numbered hardpoints, drawn in the effects layer above the ships
  const wn=R2_HP.map(h=>[cx+h[0],cy+h[1]]);
  let fxg='';
  if(!TL.sc.lost)for(let i=0;i<4;i++){
    const sl=cfSl(i),w=v.weapons.find(x=>x.slot===sl);if(!w)continue;
    const on=sel&&((sel.type==='fire'&&sel.slot===sl)||(sel.type==='alpha'&&w.ready)),firing=fx&&fx.slot===sl;
    const col=w.offline?'#c0606e':w.ready?'var(--blue)':'rgba(170,180,215,.85)';
    fxg+='<g class="r2-hp'+(on?' on':'')+(firing?' fire':'')+'" transform="translate('+P(wn[i][0])+' '+P(wn[i][1])+')">'+(on||firing?'<circle r="26" fill="url(#r2glow2)"/>':'')+'<rect x="-12" y="-12" width="24" height="24" fill="#05080f" stroke="'+col+'" stroke-width="'+(on?5:3)+'"/><text y="7" text-anchor="middle" font-size="21" fill="'+(on?'#fff':col)+'">'+(i+1)+'</text></g>';
  }
  // effects for the step being shown
  if(fx){let g='';
    /* shots, beams and impacts are drawn by the pixel effects layer (ui-combatfx.js); numbers land with the shot, and a big hit has a bigger number */
    const nd=(fx.flashAt||0)/cfRate(),sz=fx.big===2?58:fx.big?46:36;
    const base=fx.at==='foe'?[Math.min(ep[0],S0.W-120),Math.max(sz+10+34*((fx.n||[]).length-1),ep[1]-96*fsz)]:fx.at==='arc'&&fx.arc?(()=>{const t=r2Pt(R2_ARCANG[fx.arc],rx+30,ry+30);return [clamp(t[0],150,S0.W-260),fx.arc==='port'?t[1]+72:fx.arc==='stbd'?t[1]-40:t[1]-20];})():[cx,cy-52];
    (fx.n||[]).forEach((t,i)=>{g+='<text class="r2-fl'+(/FIRE|BURN/.test(t)?' fire':/^\+|BACK$|MENDS/.test(t)?' good':/HULL|DOWN/.test(t)?' hull':/MISS|EVADED|SLIPPED|DECOY|NO EFFECT/.test(t)?' miss':/BRACE|NOTHING|NEGATED/.test(t)?' br':'')+'" x="'+P(base[0])+'" y="'+P(base[1]-i*(sz+4))+'" text-anchor="middle" style="animation-delay:'+nd.toFixed(2)+'s;font-size:'+(/HULL|SHIELD DOWN/.test(t)?sz:36)+'px">'+t+'</text>';});
    fxg=g+fxg;
  }
  g+='</svg>';
  wrap.innerHTML=g;
  cfBack(wrap);
  cfFront(wrap,f,v,D,fx,ep,fsz,wn);
  // the effects layer: hardpoints, beams, hits and numbers, above both ships
  {const ov=el('div','r2-fxl');ov.innerHTML='<svg viewBox="0 0 '+S0.W+' '+S0.H+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><radialGradient id="r2glow2"><stop offset="0" stop-color="rgba(79,209,197,.35)"/><stop offset="1" stop-color="rgba(79,209,197,0)"/></radialGradient></defs>'+fxg+'</svg>';wrap.appendChild(ov);}
  tlTag(wrap,ep,f.enemyId);   /* the wind-up in words, under the enemy */
  // what this step says: the turn, a callout, a team link, a part knocked out, a new phase, or how the fight ended
  if(fx&&fx.banner){const b=el('div','r2-ban '+(fx.who||''));b.textContent=fx.banner;wrap.appendChild(b);}
  else if(v.over&&!R2.busy)wrap.appendChild(cfEndPlate(f,v));
  if(fx&&fx.call){const c=el('div','r2-call'+(fx.bad?' bad':''));c.textContent=fx.call;wrap.appendChild(c);}
  if(fx&&fx.plate){const c=el('div',fx.kael?'cf-phase':'cf-plate');c.style.setProperty('--c',fx.c||'var(--yellow)');
    if(fx.pips){const q=el('i','cf-pips');for(let i=0;i<3;i++)q.appendChild(el('u',i<fx.pips?'on':''));c.appendChild(q);}
    c.appendChild(Object.assign(el('b'),{textContent:fx.plate}));if(fx.sub)c.appendChild(Object.assign(el('span'),{textContent:fx.sub}));if(fx.text)c.appendChild(Object.assign(el('small'),{textContent:fx.text}));wrap.appendChild(c);}
  if(fx&&fx.ko){const c=el('div','cf-plate cf-kop');c.style.setProperty('--c','#f0506e');c.append(cfPartIcon(f,fx.ko,54));const t=el('span','cf-kot');t.append(Object.assign(el('b'),{textContent:r2U(cfSlotName(fx.ko))}),Object.assign(el('span'),{textContent:'KNOCKED OUT'}));c.appendChild(t);wrap.appendChild(c);}
  // clicks: weapon nodes pick a weapon, arcs pick a brace. A click on the stage never skips a round: only SKIP and Space do
  if(!R2.busy&&!v.over)wrap.querySelectorAll('.r2-ah').forEach(a=>a.addEventListener('click',e=>{e.stopPropagation();r2Snd('tap');r2Pick({type:'brace',arc:a.dataset.arc});}));
  /* the ships, rings and overlays live in a 16:9 box centred in the stage, so they stay in proportion however wide or short the stage is */
  {const box=el('div','r2-box');[...wrap.childNodes].forEach(n=>{if(!(n.classList&&n.classList.contains('cf-bg')))box.appendChild(n);});wrap.appendChild(box);}
  host.appendChild(wrap);
  const home=!!(opt&&opt.home);
  tlReadout(host,f,v,D,opt);   /* the enemy's numbers sit under the stage, off the action */
  if(home)r2WStrip(host,f,v,sel,fx);
  // under the stage: your hull and what is broken, range and turn, power, the feed
  {const h=r2Qrow('YOUR HULL',D.ph/v.hullMax*100,Math.round(D.ph)+' / '+Math.round(v.hullMax),D.ph/v.hullMax<.35?'salmon':'blue');h.classList.add('cf-hull');const us=el('div','cf-us');us.appendChild(h);host.appendChild(us);}
  const rw=el('div','r2-rt');
  const rl=el('div','r2-rg');rl.innerHTML='<small>RANGE</small>';['long','standard','close'].forEach(b=>{const x=el('span',D.range===b?'on':'');x.textContent=r2U(b);rl.appendChild(x);});rw.appendChild(rl);
  const od=el('div','r2-od');const first=RC.goesFirst(f,R2.sel||null);
  if(R2.busy){const sk=el('button','tl-ff');sk.type='button';sk.textContent='SKIP';sk.addEventListener('click',r2Skip);if(!home)od.append(tlFastBtn());od.append(sk);}
  else if(v.over)od.innerHTML='<span>'+v.turn+' TURN'+(v.turn===1?'':'S')+'</span>';
  else{od.innerHTML='<i class="'+(first?'you':'enemy')+'"></i>';od.lastChild.textContent=(first?'YOU MOVE FIRST':'THEY MOVE FIRST');od.lastChild.title='Your speed '+v.speed.you+', theirs '+v.speed.enemy;}
  od.appendChild(cfSpdBtn());rw.appendChild(od);host.lastChild.appendChild(rw);cfKoRow(host,f,v);
  if(!home){cfPower(host,f,v);r2CombatFeed(host,true);}
}
/* how it ended, over the stage: what the fight came to, before anything is claimed */
function cfEndPlate(f,v){
  const w=v.over==='won',b=el('div','r2-end '+v.over+(bossFoe(f.enemyId)?' kael':'')),h0=f.meta&&f.meta.hull0,lost=h0!=null?Math.max(0,Math.round(h0-v.hull)):null;b.innerHTML='<b></b><span></span><small></small>';
  b.children[0].textContent=w?(bossFoe(f.enemyId)?bossU()+' IS BEATEN':f.meta&&f.meta.guardian?'THE GATE IS CLEAR':'VICTORY'):v.over==='fled'?'AWAY':'HULL BREACHED';
  b.children[1].textContent=w?r2U(v.enemy.name)+' BEATEN IN '+v.turn+' TURN'+(v.turn===1?'':'S'):v.over==='fled'?'NO SALVAGE. EVERYONE ABOARD':'ALL HANDS TO THE BOATS';
  const evs=f.log||[];let top=null;evs.forEach(e=>{if(e.t==='hit'&&e.hull>0&&(!top||e.hull>top.hull))top=e;});
  b.children[2].textContent=w?[lost===0?'THEY NEVER REACHED THE HULL':lost!=null?'IT COST US '+lost+' HULL':'',top?'BEST SHOT: '+r2U(cfPName(cfPid(f,top.slot)))+', '+Math.round(top.hull):''].filter(Boolean).join(' · '):v.over==='lost'?r2U(v.enemy.name)+' HAS '+Math.round(v.enemy.hull)+' HULL LEFT':r2U(v.enemy.name)+' IS STILL OUT THERE';
  return b;
}
/* hardpoints on the Pathfinder sprite (stage units from its centre): 1-2 fore, 3-4 aft */
const R2_HP=[[72,-30],[72,30],[-58,-34],[-58,34]];
/* the weapon strip under the stage: the same four slots as the Armament list */
function r2WStrip(host,f,v,sel,fx){
  const ws=el('div','r2-wstrip');
  for(let i=0;i<4;i++){
    const sl=cfSl(i),w=v.weapons.find(x=>x.slot===sl),unl=cfUnl(R2.R,sl);
    const kin=w&&cfKin(f,sl),on=!!(w&&sel&&((sel.type==='fire'&&sel.slot===sl)||(sel.type==='alpha'&&w.ready))),firing=!!(fx&&fx.slot===sl);
    const st=!w?(unl?'EMPTY':'LOCKED'):w.offline?'OUT':on?'ARMED':w.ready?'READY':kin?'RELOADING':'CHARGING';
    const can=!!(w&&w.ready&&!R2.busy&&!v.over);
    const b=el('button','r2-wc'+(w?'':' none')+(w&&w.offline?' off':'')+(w&&w.ready?' ready':'')+(on?' on':'')+(firing?' fire':''));b.disabled=!can;
    b.innerHTML='<i></i><span><b></b></span>';b.children[0].textContent=i+1;
    b.querySelector('b').textContent=w?r2WShort(f,sl):'SLOT '+(i+1);
    if(w&&kin&&!w.offline)b.children[1].appendChild(cfTubeEl(f,w,'sm'));else if(w&&!w.offline)b.children[1].appendChild(cfCells(w));else b.children[1].appendChild(Object.assign(el('small'),{textContent:st}));
    b.setAttribute('aria-label',(w?r2WShort(f,sl):'Slot '+(i+1))+': '+st);
    if(can)b.addEventListener('click',e=>{e.stopPropagation();r2Snd('tap');r2Pick({type:'fire',slot:sl});});
    ws.appendChild(b);
  }
  host.appendChild(ws);
}
/* the odds of one shot as things stand: chance to hit, and what it does if it lands */
function r2Odds(f,sl,kin){const hc=Math.round(RC.hitChance(f,sl,kin));return {hc,dmg:Math.round(RC.expectedShot(f,sl)/Math.max(.01,RC.hitChance(f,sl,kin)/100))};}
function r2TacPanel(host,f,v){
  const over=!!f.over,dis=R2.busy||over,def=RD.ENEMIES[f.enemyId],E=v.enemy,legal=RC.legal(f),can=(t,k,val)=>legal.some(a=>a.type===t&&(k==null||a[k]===val)),sel=R2.sel;
  const peek=(b,s2)=>{if(dis)return;const on=()=>cfPeek(host,f,s2),off=()=>cfPeek(host,f,R2.sel);b.addEventListener('mouseenter',on);b.addEventListener('focus',on);b.addEventListener('mouseleave',off);b.addEventListener('blur',off);};
  host.appendChild(Object.assign(el('h4'),{textContent:'WEAPONS'}));
  const wl=el('div','r2-wl'),locked=[];
  for(let i=0;i<4;i++){
    const sl=cfSl(i),w=v.weapons.find(x=>x.slot===sl),unl=cfUnl(R2.R,sl);
    if(!w&&!unl){locked.push(i);continue;}
    const b=el('button','r2-w');b.type='button';
    if(!w){b.disabled=true;b.classList.add('lock');b.innerHTML='<i class="r2n">'+(i+1)+'</i><span class="r2nm">EMPTY. FIT A WEAPON IN ENGINEERING</span>';wl.appendChild(b);continue;}
    const kin=cfKin(f,sl),L=cfLook(f,sl),was=R2.busy&&R2.pre&&R2.pre.tubes;
    const on=sel&&((sel.type==='fire'&&sel.slot===sl)||(sel.type==='alpha'&&w.ready));
    if(on)b.classList.add('on');if(w.offline)b.classList.add('off');
    const slow=/^(torp|burn|seek|flak)$/.test(L.k),tag=w.offline?'KNOCKED OUT':on?'ARMED':w.again?'COMING ROUND AGAIN':!w.ready?(kin?'RELOADING':(w.cd<=1?'NEXT TURN':'CHARGING')):(slow&&E.screenPips>0?'SCREEN IN THE WAY':!kin&&E.screenPips<=0&&E.armour>0?'ARMOUR BLUNTS IT':'READY');
    b.innerHTML='<i class="r2n">'+(i+1)+'</i><span class="r2nm"></span><span class="r2pp"></span><span class="r2sb"></span><span class="r2ch"></span>';
    b.querySelector('.r2nm').textContent=cfWName(f,sl);
    b.querySelector('.r2sb').textContent=cfDoes(f,sl);
    b.querySelector('.r2ch').appendChild(kin?cfTubeEl(f,w):cfCells(w));
    {const o=w.offline?null:r2Odds(f,sl,kin),pp=b.querySelector('.r2pp');if(o){pp.innerHTML='<b></b><small></small>';pp.firstChild.textContent=o.hc+'%';pp.lastChild.textContent='HITS FOR '+o.dmg;}else pp.appendChild(cfPartIcon(f,sl,22));b.querySelector('.r2ch').appendChild(Object.assign(el('em'),{textContent:tag}));}
    b.title=cfWName(f,sl)+'. '+cfDoes(f,sl);
    if(dis||!w.ready)b.disabled=true;else{b.addEventListener('click',()=>{r2Snd('tap');r2Pick({type:'fire',slot:sl});});peek(b,{type:'fire',slot:sl});}
    wl.appendChild(b);
  }
  if(locked.length){const b=el('button','r2-w lock');b.type='button';b.disabled=true;b.innerHTML='<i class="r2n">'+locked.map(i=>i+1).join('·')+'</i><span class="r2nm">OPENS AT THE SECTOR '+locked.map(i=>i-1).join(' AND ')+' GATE'+(locked.length>1?'S':'')+'</span>';wl.appendChild(b);}
  host.appendChild(wl);
  host.appendChild(Object.assign(el('h4'),{textContent:'OR SPEND THE TURN ON'}));
  const tr=el('div','r2-tr cf-tr4');
  const key=(k,t,sub,s,ok,col,on)=>{const b=r2Btn('',col||'peri',typeof s==='function'?s:()=>r2Pick(s),dis||!ok,'sm r2-k'+(on?' on':''));b.innerHTML='<i></i><b></b><small></small>';b.children[0].textContent=k;b.children[1].textContent=t;b.children[2].textContent=sub;b.setAttribute('aria-label',t+': '+sub);tr.appendChild(b);return b;};
  const is=(t,k,v2)=>sel&&sel.type===t&&(k==null||sel[k]===v2),aim=E.intent&&E.intent.arc,aimS=aim==='stbd'?'STARBOARD':r2U(aim);
  peek(key('S','SCAN',aim?'AIM READ':'THEIR AIM',{type:'scan'},true,'blue',is('scan')),{type:'scan'});
  peek(key('G','BRACE',is('brace')?r2U(sel.arc):aim?'THE '+r2U(aim):'ONE SIDE',()=>{const order=['fore','port','aft','stbd'];const nx=is('brace')?order[(order.indexOf(sel.arc)+1)%4]:aim||'fore';r2Pick({type:'brace',arc:nx},true);},true,'blue',is('brace')),{type:'brace',arc:is('brace')?sel.arc:aim||'fore'});
  peek(key('R','CLOSER',v.range==='close'?'NO CLOSER':'FOR TUBES',{type:'range',dir:1},v.range!=='close'&&can('range','dir',1),'peri',is('range','dir',1)),{type:'range',dir:1});
  peek(key('T','FURTHER',v.range==='long'?'NO FURTHER':'FOR LANCES',{type:'range',dir:-1},v.range!=='long'&&can('range','dir',-1),'peri',is('range','dir',-1)),{type:'range',dir:-1});
  peek(key('H','HOLD','WAIT',{type:'pass'},true,'lav',is('pass')),{type:'pass'});
  {const n=v.offline.length,nx=v.repair&&v.repair.next;peek(key('Y','REPAIR',n?(nx?r2U(cfSlotName(nx)):'ONE PART'):'ALL FINE',{type:'repair'},can('repair'),'lav',is('repair')),{type:'repair'});}
  {const chance=Math.round(RC.fleeChance(f)),b=key('F','FLEE',chance+'% CHANCE, NO LOOT',{type:'flee'},true,'salmon',is('flee'));b.classList.add('wide');peek(b,{type:'flee'});}
  host.appendChild(tr);
  if(is('brace')){tr.previousElementSibling.style.display='none';const ar=el('div','r2-tr r2-arcs');['fore','port','aft','stbd'].forEach(a=>ar.appendChild(r2Btn(r2U(a)+(E.intent&&E.intent.arc===a?' · TARGET':'')+(v.arcLock&&v.arcLock.arc===a?' · LOCKED':''),'lav',()=>r2Pick({type:'brace',arc:a},true),dis||!can('brace','arc',a),'sm'+(sel.arc===a?' on':''))));host.appendChild(ar);}
  host.appendChild(Object.assign(el('h4'),{textContent:'OFFICER ORDERS: FREE, ONCE EACH A FIGHT'}));
  const keys={reroute:'Z',dodge:'X',weakpoint:'C',alpha:'V',triage:'B'},dn={reroute:'ENG',dodge:'OPS',weakpoint:'SCI',alpha:'SEC',triage:'MED'},orr=el('div','r2-or');
  v.orders.forEach(o=>{
    const nm=o.name==='weakpoint'?'WEAK POINT':o.name==='alpha'?'ALPHA STRIKE':o.name==='reroute'?'OVER-CHARGE':r2U(o.name);
    const b=r2Btn('',R2_CHC[{reroute:'propulsion',dodge:'propulsion',weakpoint:'sensors',alpha:'weapons',triage:'shields'}[o.name]],()=>r2Order(o.name),dis||!o.ready,'r2-o'+((o.name==='alpha'&&sel&&sel.type==='alpha')||(R2.pop&&R2.pop.o===o.name)?' on':''));
    b.innerHTML='<span>'+keys[o.name]+' · '+dn[o.name]+'</span><span>'+nm+'</span>'+(o.alive?over||o.ready?'':'<small>USED</small>':'<small>LOST</small>');
    b.title={reroute:'A surge on one channel for a couple of turns.',dodge:'Much better odds of dodging their next shot.',weakpoint:'Mark one of their parts. The next hit strikes it.',alpha:'Fire every weapon that is ready, all in one turn.',triage:'Nobody is lost this fight, and a broken part limps back.'}[o.name]||'';
    if(o.name==='alpha')peek(b,{type:'alpha'});orr.appendChild(b);
  });
  host.appendChild(orr);
  if(R2.pop&&R2.pop.o&&R2.pop.o!=='brace'){
    tr.hidden=true;tr.style.display='none';tr.previousElementSibling.style.display='none';   /* the order's own choices take the place of the tactics, so nothing runs under the fire button */
    const pp=r2Row();pp.classList.add('cf-pop');
    if(R2.pop.o==='reroute'){pp.appendChild(r2Note('OVERCHARGE WHICH CHANNEL:'));R2_CH.forEach(c=>pp.appendChild(r2Btn(r2U(c),R2_CHC[c],()=>{const r=RC.order(f,'reroute',{channel:c});R2.pop=null;r2Snd(r.ok?'gain':'err');if(r.ok)r2Say('ORDER: OVERCHARGE '+r2U(c));r2Save();r2Render();},false,'sm')));}
    if(R2.pop.o==='weakpoint'){pp.appendChild(r2Note('MARK AN ENEMY PART. THE NEXT HIT STRIKES IT:'));def.parts.forEach(pt=>pp.appendChild(r2Btn(r2U(pt.name),'blue',()=>{const r=RC.order(f,'weakpoint',{part:pt.id});R2.pop=null;r2Snd(r.ok?'scan':'err');r2Save();r2Render();},false,'sm')));}
    host.appendChild(pp);
  }
  const fire=el('div','r2-fire');
  if(over&&!R2.busy){
    fire.innerHTML='<b class="r2-res"></b>';fire.querySelector('b').textContent=f.over==='won'?'THE FIELD IS OURS':f.over==='fled'?'WE GOT AWAY':'THE SHIP IS LOST';
    fire.appendChild(r2Btn(f.over==='lost'?'CONTINUE':'CLAIM THE FIELD','orange',()=>{if(performance.now()-(CFK.end||0)>700)r2Finish();},false,'big'));
  }else if(R2.busy){
    fire.innerHTML='<b class="r2-res">THE ROUND PLAYS OUT</b>';fire.appendChild(r2Btn('SKIP · SPACE','peri',()=>r2Skip(),false,'big'));
  }else{
    const cb=r2Btn(sel?'COMMIT':'PICK A MOVE','orange',()=>r2CommitKey(),dis||!sel,'big cf-commit'+(sel?' ready':''));if(sel){const k=el('small');k.textContent='SPACE';cb.appendChild(k);}fire.appendChild(cb);
    const e=el('div','r2-est');e.innerHTML='<small></small><b></b><em></em>';fire.appendChild(e);
  }
  host.appendChild(fire);if(!dis)cfPeek(host,f,sel);
}
/* the words beside the fire button: the move that is picked, or the one the mouse is over */
function cfPeek(host,f,s2){
  const e=$('.r2-est',host);if(!e)return;const est=s2?r2Estimate(f,s2):null,same=s2&&R2.sel&&JSON.stringify(s2)===JSON.stringify(R2.sel);
  e.children[0].textContent=!s2?'BOTH SIDES PICK. THE FASTER SHIP GOES FIRST':est.head;
  e.children[1].textContent=s2?est.sub:'ONE MOVE EACH A TURN';e.children[2].textContent=s2?est.order:'';e.children[2].className=!s2||est.first?'you':'enemy';
}
function r2Estimate(f,s){
  if(!s)return {head:'',sub:'',order:'',first:true};
  const E=f.enemy,first=RC.goesFirst(f,s),base=RC.goesFirst(f),slow=!!(E.intent&&E.intent.slow),order=first&&slow?'THEY TAKE THEIR TIME: YOU MOVE FIRST':first&&!base?'THIS GOES FIRST, WHOEVER IS FASTER':first?'YOU MOVE FIRST':'THEY ARE FASTER: THEY MOVE FIRST';
  const o=(h,sub)=>({head:h,sub:sub,order:order,first:first});
  if(s.type==='fire'){
    const kin=cfKin(f,s.slot),hc=Math.round(RC.hitChance(f,s.slot,kin)),k=cfLook(f,s.slot).k;
    let hint='';if(!kin)hint=E.screen>0?' · GOOD ON SCREENS':E.armour>0?' · ARMOUR BLUNTS IT':'';else if(k!=='ion')hint=E.screen>0?' · THE SCREEN IS IN THE WAY':E.armour>0?' · GOOD ON ARMOUR':'';else hint=E.screen>0?' · TEARS THE SCREEN':' · NO SCREEN TO TEAR';
    if(typeof RC.expectedFire==='function'){const x=Math.round(RC.expectedFire(f,s.slot)/Math.max(.05,hc/100));if(x>0)hint=' · THEN '+x+' BY FIRE';}
    if(E.cloaked&&!E.scanned)hint=' · IT IS CLOAKED';
    return o('FIRE '+r2WShort(f,s.slot),hc+'% TO HIT · '+r2Odds(f,s.slot,kin).dmg+' DAMAGE'+hint);
  }
  if(s.type==='alpha')return o('ALPHA STRIKE','FIRES EVERY WEAPON THAT IS READY');
  if(s.type==='scan'){const n=RC.scanReads(f);return o('SCAN','SHOWS WHERE THEY AIM FOR '+(n===1?'THEIR NEXT MOVE':'THEIR NEXT '+n+' MOVES'));}
  if(s.type==='range')return o(s.dir>0?'CLOSE THE RANGE':'OPEN THE RANGE','NOW '+r2U(f.range)+'. LANCES LIKE LONG, TORPEDOES LIKE CLOSE');
  if(s.type==='repair')return o('REPAIR A PART','COSTS '+RC.repairCost(f)+' SALVAGE');
  if(s.type==='flee')return o('FLEE','NO LOOT. IF IT FAILS, THEY STILL GET THEIR MOVE');
  if(s.type==='brace')return o('BRACE '+r2U(s.arc),'-'+RC.view(f).braceCut+'% ON HITS THERE'+(E.scanned>0&&E.intent&&E.intent.arc?(E.intent.arc===s.arc?' · THEY ARE AIMING HERE':' · THEY AIM '+r2U(E.intent.arc)):' · THEIR AIM IS HIDDEN'));
  return o('HOLD','DO NOTHING THIS TURN');
}
function r2Order(name){
  const f=R2.R.fight;if(!f||R2.busy||f.over)return;
  if(name==='alpha'){R2.sel={type:'alpha'};R2.pop=null;r2Snd('tap');return r2Render();}
  if(name==='reroute'||name==='weakpoint'){R2.pop=(R2.pop&&R2.pop.o===name)?null:{o:name};r2Snd('tap');return r2Render();}
  const r=RC.order(f,name,{});r2Snd(r.ok?'ok':'err');if(!r.ok)r2Say(r.why,true);R2.pop=null;r2Save();r2Render();
}
/* picking only ever picks. The turn goes when COMMIT is pressed, or Space or Enter (playtest 2026-12-28) */
function r2Pick(sel){R2.sel=sel;r2Render();}
function r2CommitKey(){if(R2.busy||!R2.sel||performance.now()-(CFK.end||0)<450)return;r2Commit();}
function r2Commit(){
  const R=R2.R,f=R.fight,s=R2.sel;if(!f||!s||R2.busy||f.over)return;
  const n0=f.log.length,v0=RC.view(f);
  R2.pre={eh:f.enemy.hull,es:f.enemy.screen,ph:f.ship.hull,arcs:{},range:v0.range,turn:v0.turn,burn:cfBurn(f,v0),off:v0.offline.slice(),tubes:{}};Object.assign(R2.pre,tlPre(f,s,v0));v0.arcs.forEach(x=>R2.pre.arcs[x.arc]=x.pct);
  v0.weapons.forEach(w=>{const t=cfTubes(f,w);if(t)R2.pre.tubes[w.slot]=t;});
  const r=RC.act(f,s);
  if(!r.ok){r2Snd('err');R2.sel=null;r2Say(r.why,true);r2Render();return;}
  if(!f.over&&R.pendPower&&RM.applyPending(R))r2Say('REROUTE COMPLETE');
  /* the engine notes a break before the hit that caused it; people see the hit first */
  const evs=f.log.slice(n0);for(let i=0;i<evs.length-1;i++){const t=evs[i],q=evs[i+1];if(((t.t==='screenBreak'||t.t==='weakPoint')&&q.t==='hit')||(t.t==='arcBreak'&&q.t==='hitTaken')){evs[i]=q;evs[i+1]=t;i++;}}
  const X=evs.map(e=>r2Fx(e,f)),shot=e=>e&&(e.t==='hit'||e.t==='miss');
  evs.forEach((e,i)=>{const fx=X[i];if(!fx)return;
    if(e.t==='range'&&!fx.banner)fx.ms=650;
    if(e.t==='enemy'&&fx.beam){const q=evs.slice(i+1,i+4).find(z=>/^(hitTaken|dodge|enemyMiss|walled)$/.test(z.t));if(q&&(q.t==='dodge'||q.t==='enemyMiss')){fx.miss=1;fx.decoy=q.why==='decoy'?1:0;}}   /* a shot that misses goes wide, instead of landing first and being taken back */
    if(shot(e)&&shot(evs[i+1]))fx.ms=Math.max(fx.flashAt*1000+190,fx.ms*.6);   /* a volley is a volley: the next shot leaves while the last one lands */
    if(e.t==='link'){f.cfLinks=f.cfLinks||{};const k=e.team+e.n;if(f.cfLinks[k])fx.ms=560;f.cfLinks[k]=1;}});   /* a link takes its bow once a fight; after that it is quick */
  /* one banner opens the round: the turn and who moves first */
  const fe=evs.find(e=>e.t==='first'),tb='TURN '+v0.turn+(fe?fe.who==='you'?' · YOU MOVE FIRST':' · THEY MOVE FIRST':''),ob=v0.turn<=2?620:300,lines=r.free?[]:[{t:tb,k:'turn',fx:{banner:tb,who:'turn',ms:ob},ms:ob}];
  evs.forEach((e,i)=>{if(e===fe)return;const l=r2Line(e,f);if(l){l.ev=e;l.fx=X[i];if(e.t==='range'&&!l.fx)l.fx={banner:'RANGE: '+r2U(e.range),ms:650};if(e.t==='enemy'&&!e.atk&&(e.intent==='close'||e.intent==='open'))l.fx={banner:l.t,who:'enemy',ms:700};l.ms=(l.fx&&l.fx.ms)||420;lines.push(l);}});
  /* write the turn in the log: officer orders given since the last one come first */
  {const S1=blSides(evs),L=[],pre=f.log.slice(f.bookAt||0,n0).map(e=>[e,r2Line(e,f)]).filter(q=>q[1]&&(q[0].t==='order'||q[0].t==='recover')).map(q=>({t:q[1].t.replace(/^ORDER: (.*)$/,(m,n)=>({DODGE:'DODGE: WE ARE READY FOR THEIR NEXT SHOT',TRIAGE:'TRIAGE: NOBODY IS LOST THIS FIGHT',OVERCHARGE:'OVER-CHARGE: EXTRA POWER TO ONE CHANNEL','WEAK POINT':'WEAK POINT: MARKED FOR OUR NEXT HIT'}[n]||n)),k:'',s:'order'}));f.bookAt=f.log.length;
    evs.forEach((e,i)=>{if(e===fe)return;const l=r2Line(e,f);if(l)L.push({t:l.t,k:l.k,s:S1[i]});});
    blAdd(f,{turn:v0.turn,who:fe?fe.who:'you',free:r.free?1:0,c:blCost(evs),L:pre.concat(L)});if(pre.length)lines.splice(r.free?0:1,0,...pre.map(()=>({t:'',k:'',pre:1,ms:0})));}
  /* room to breathe: a beat before they answer, longer on a heavy hit or a break, and a pause before the board comes back */
  lines.forEach((l,i)=>{const e=l.ev,nx=lines[i+1];if(!e)return;const h=(e.hull||0)+(e.screen||0)*.5;if(h>=40)l.ms+=260;if(/^(screenBreak|arcBreak|offline|weakPoint|phase)$/.test(e.t))l.ms+=220;if(nx&&nx.ev&&(nx.ev.t==='enemy')!==(e.t==='enemy')&&nx.ev.t==='enemy')l.ms+=340;});
  if(lines.length)lines[lines.length-1].ms+=420;CFK.go=performance.now();
  R2.sel=null;R2.pop=null;R2.feed=lines;R2.feedN=0;R2.busy=lines.length>0;cfPaceCss();
  R2.roundLog={turn:v0.turn,lines:lines.slice(r.free?0:1).map(l=>l.t)};
  r2Save();
  if(R2.busy)r2Feed();else{r2RoundCard();r2Render();}
}
function r2Feed(){
  clearTimeout(R2.feedT);
  R2.feedN++;R2.stepT=performance.now();r2Render();
  const cur=R2.feed[R2.feedN-1];r2StepSnd(cur);
  /* the last step gets its full beat too, so its shot plays before the round closes */
  if(R2.feedN>=R2.feed.length){r2FeedWait((cur&&cur.ms)||480,()=>{if(!R2.busy)return;R2.busy=false;CFK.end=performance.now();r2RoundCard();r2Render();});return;}
  r2FeedWait((cur&&cur.ms)||480,r2Feed);
}
function r2StepSnd(l){
  if(typeof auStep==='function'&&auStep(l))return;   /* ui-audio.js: a sound per weapon and per kind of hit */
  const x=l&&l.fx;if(!x)return;try{if(x.beam==='you')r2Snd(x.kin?'torp':'phaser');else if(x.beam==='foe')r2Snd(x.kin?'torp':'phaser');else if(x.hitYou)r2Snd('hullHit');}catch(e){}}
function r2Skip(e){if(!R2.busy||(e!==true&&performance.now()-(CFK.go||0)<900))return;   /* the press that committed the turn can't also skip it */
  clearTimeout(R2.feedT);R2.feedN=R2.feed.length;R2.busy=false;CFK.end=performance.now();r2RoundCard();r2Render();}
/* one card per round in the ship's feed, written when the round finishes playing */
function r2RoundCard(){
  const L=R2.roundLog;if(!L)return;R2.roundLog=null;
  const f=R2.R.fight,E=f&&RC.view(f).enemy,tone=L.lines.some(t=>/IT HITS OUR/.test(t))?'red':'';
  r2VoxCard('TURN '+L.turn+(E?' · '+E.name:''),L.lines.slice(0,7),tone);
}
function r2Finish(){
  const R=R2.R,f=R.fight;if(!f||!f.over)return;
  const before={ul:R.ship.unlocked.length,thr:R.threat,m:f.meta||{}},names={};
  Object.keys(f.officers||R.officers).forEach(d=>{const o=(f.officers||R.officers)[d];names[d]=o&&o.nm;});
  erNote(R,f);   /* the end screen wants the turns that decided it */
  const res=RM.resolveFight(R);
  const sm0=res.summary||{};if(sm0.casualty){const nm=names[sm0.casualty.dept];if(nm){R.lostNames=(R.lostNames||[]).concat([nm]);R.lostCrew=(R.lostCrew||[]).concat([{nm:nm,d:sm0.casualty.dept}]);}}
  if((sm0.levelUps||[]).length)R.stats.promos=(R.stats.promos||0)+sm0.levelUps.length;
  R2.feed=[];R2.busy=false;R2.sel=null;R2.pop=null;
  r2Alert('green');
  const eName=(f.enemy&&f.enemy.name)||((RC.view(f).enemy||{}).name)||'THE CONTACT';
  const rows=r2VoxGather(()=>{
  if(res.result==='won'){
    const sm=res.summary||{};r2Say('VICTORY. +'+(sm.salvage||0)+' SALVAGE');try{clog('Won a fight. +'+(sm.salvage||0)+' salvage.');}catch(e){}
    if(before.m.hunt!=null&&before.m.hunt>=0)r2Say('INTERCEPT BEATEN. THREAT '+Math.round(before.thr)+'% TO '+Math.round(R.threat)+'%');
    (sm.levelUps||[]).forEach(u=>r2Say(R2_DEPT[u.dept]+' OFFICER PROMOTED TO '+R2_RANK[u.level]));
    if(sm.casualty)r2Say(R2_DEPT[sm.casualty.dept]+' OFFICER LOST. REPLACEMENT: '+R2_RANK[sm.replacement||0],true);
    if(R.ship.unlocked.length>before.ul)r2Say('WEAPON SLOT '+(R.ship.unlocked.length)+' UNLOCKED');
    if(R.offers&&R.offers.auto){const d=R.offers.free[0];r2Say(r2U(d.grade)+' DROP: '+r2OfferText(d)+(d.converted?' (HOLD FULL, SOLD)':''));}
    r2Snd('win');
  }else if(res.result==='fled'){r2Say('YOU WITHDREW. NO SALVAGE');if(before.m.guardian)r2Say('IT STILL HOLDS THE WAY OUT. NOTHING ELSE LEADS ON');}
  });
  if(res.result!=='lost')rows.push('HULL '+Math.round(R.ship.hull)+' OF '+R.ship.hullMax);
  r2VoxCard((res.result==='won'?'VICTORY: ':res.result==='fled'?'WITHDREW FROM ':'LOST TO ')+eName,rows,res.result==='won'?'good':'red');
  if(R.phase==='fight'){const E=RC.view(R.fight).enemy;r2VoxCard('ARRIVED: '+E.name+', '+(R2.last||'HOSTILE CONTACT'),['THE FOLD YOU CHOSE BRINGS YOU STRAIGHT INTO A SECOND FIGHT.'],'red');}
  { /* one officer speaks for the result: a loss first, then a promotion, then the ship or the win */
    const sm=res.summary||{},cas=sm.casualty;
    if(cas){const nm=names[cas.dept];r2Voice('casualty',{name:nm||'an officer',dept:r2U(R2_DEPT[cas.dept]).toLowerCase().replace(/^\w/,m=>m.toUpperCase())},{urgent:true});}
    else if(res.result==='won'&&(sm.levelUps||[]).length)r2Voice('promotion',{},{dept:sm.levelUps[0].dept,urgent:true});
    else if(res.result==='won'&&R.ship.hull<R.ship.hullMax*0.4)r2Voice('fightWinHurt',{hull:Math.round(R.ship.hull/R.ship.hullMax*100)+'%'},{urgent:true});
    else if(res.result==='won')r2Voice('fightWin',{},{urgent:true});
    else if(res.result==='fled')r2Voice('fightFled',{},{urgent:true});
  }
  if(R.phase==='fight'){R2.sel=null;r2Alert('red');if(curView!=='tactical')go('tactical');}else if(curView==='tactical'&&!R.over)go('home');
  r2Save();r2Render();
}
function r2Key(e){
  if(!R2.live||!R2.R||e.ctrlKey||e.metaKey||e.altKey)return;
  const tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;
  if(!$('#launch').hidden)return;
  if(R2.pause){if(e.key==='Escape'||e.key==='p'||e.key==='P'){R2.pause=false;r2Render();}return;}
  if(e.key==='Escape'||e.key==='p'||e.key==='P'){if(!R2.R.over){R2.pause=true;r2Save();r2Render();}return;}
  const R=R2.R;if(R.phase!=='fight'||!R.fight||curView!=='tactical'||sayOn())return;
  const k=e.key.toLowerCase();if(k==='tab'||k==='shift')return;
  if(k==='e'){if(!e.repeat)cfSpdNext();return;}
  if(R2.busy){if(k==='f'||e.repeat)return;e.preventDefault();if(k===' '||k==='enter')r2Skip();return;}   /* only Space and Enter skip. F held plays it faster (ui-tells.js) */
  const f=R.fight;if(f.over){if((k===' '||k==='enter')&&!e.repeat){e.preventDefault();if(performance.now()-(CFK.end||0)>500)r2Finish();}return;}
  if(cfPowerKey(k)){e.preventDefault();return;}
  const v=RC.view(f);
  const pick=s=>{R2.sel=s;r2Snd('tap');r2Render();};
  if(/^[1-4]$/.test(k)){const w=v.weapons.find(x=>x.slot===cfSl(+k-1));if(w&&w.ready)pick({type:'fire',slot:w.slot});}
  else if(k==='s')pick({type:'scan'});else if(k==='r'){if(v.range!=='close')pick({type:'range',dir:1});else r2Snd('err');}else if(k==='t'){if(v.range!=='long')pick({type:'range',dir:-1});else r2Snd('err');}
  else if(k==='g'){const o=['fore','port','aft','stbd'],c=R2.sel&&R2.sel.type==='brace'?o[(o.indexOf(R2.sel.arc)+1)%4]:(v.enemy.intent&&v.enemy.intent.arc)||'fore';pick({type:'brace',arc:c});}
  else if(k==='y')pick({type:'repair'});else if(k==='h')pick({type:'pass'});else if(k==='f'&&!e.repeat)pick({type:'flee'});
  else if(k==='z')r2Order('reroute');else if(k==='x')r2Order('dodge');else if(k==='c')r2Order('weakpoint');else if(k==='b')r2Order('triage');
  else if(k==='v'){const o=v.orders.find(x=>x.name==='alpha');if(o&&o.ready)r2Order('alpha');}
  else if(k===' '||k==='enter'){if(R2.sel){e.preventDefault();if(!e.repeat)r2CommitKey();}else if(k===' ')e.preventDefault();}
}
R2.foldCard=ix=>r2FoldCard(ix);
R2.t=Object.assign(R2.t||{},{step:n=>{clearTimeout(R2.feedT);R2.feedN=n;R2.stepT=performance.now();r2Render();},commit:()=>r2Commit(),scan:()=>r2DoScan(),finish:()=>r2Finish()});   /* test hooks (tests/fights.py) */
