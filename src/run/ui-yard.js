/* ==== ENGINEERING IN A RUN: the yard ====
   The ship side-on with her 12 bays, the parts in them, the spares beside her, and the power that feeds it all.
   Fitting a part is an event: clamps open, the old part lifts out, the new one drops in, sparks, power runs to it, links arc across.
   No rules here. RunMap fits, repairs and upgrades; RunParts says what everything is called; ui-particons.js draws the parts.
   State lives in YD, not in the page, so the screen can be rebuilt at any moment without losing a swap in progress.
   Pieces: engine calls (yx), the stage (ydDraw), the panels (ydPaint), the power blocks (PW), and the loot window's swap (ydTheatre). */
const YD={sel:'shields',pick:null,tgt:null,anim:null,parts:[],shake:0,links:null,linkT:{},clock:0,last:0,raf:0,hint:null,ban:null,up:null,th:null,drag:null,dragged:0,pop:null,fresh:-9,flow:0,crop:{}};
const YP=window.RunParts;
/* where each bay sits on the hull, 0..1 of the ship's picture. The first six have their label above her, the rest below */
const YD_SL=[['drive',.05,.5],['thrusters',.25,.13],['shields',.43,.5],['w1',.555,.14],['w3',.705,.15],['sensors',.93,.5],['reactor',.165,.5],['bay',.295,.5],['w2',.555,.86],['plating',.625,.5],['w4',.705,.85],['sickbay',.815,.5]]
  .map((a,i)=>Object.assign({x:a[1],y:a[2],i,top:i<6,wpn:a[0][0]==='w'},YP.slotById(a[0])));
const YD_CH={propulsion:'#ffcd75',shields:'#94b0c2',sensors:'#73eff7',weapons:'#f0506e',none:'#ffcd75'};
const YD_LOCK={guardian1:'SECTOR 1 GUARDIAN',guardian2:'SECTOR 2 GUARDIAN'};
const ydP=f=>f&&YP.byId[f.part],ydSlot=id=>YD_SL.find(s=>s.id===id),ydCol=f=>r2PartCol(f&&f.part),ydTeam=k=>YP.TEAMS[k];
const ydEl=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};

/* ---- engine calls, all in one place. Each returns {ok, why} ---- */
const yx={
  R:()=>R2.R,
  locked:s=>!!(s&&s.unlock&&s.unlock!=='start'&&(R2.R.ship.unlocked||[]).indexOf(s.id)<0),
  fits:(f,s)=>!!(f&&s&&!yx.locked(s)&&YP.fits(f.part,s.id)),
  slotsFor:f=>YD_SL.filter(s=>yx.fits(f,s)),
  ready:f=>!!(f&&(RM.partReady?RM.partReady(f):f.xp>=1&&f.up==null)),
  fit:(ix,sl)=>RM.fitFromHold(R2.R,ix,sl),
  off:sl=>RM.takeOff?RM.takeOff(R2.R,sl):{ok:false,why:'not possible'},
  up:(sl,n)=>RM.upgradePart?RM.upgradePart(R2.R,sl,n):{ok:false,why:'not possible'},
  repair:sl=>RM.repairPart(R2.R,sl),
  cost:()=>RM.freeRepairs(R2.R)>0?0:RM.repairCost(R2.R),
  sell:(R,ix)=>(RM.sellHold||RM.sellFromHold)(R,ix),
  /* what a spare would fetch: sell it on a copy of the Run, so the screen can never disagree with the rules */
  worth:ix=>{try{const r=yx.sell(JSON.parse(JSON.stringify(R2.R)),ix);return r&&r.ok?r.value:null;}catch(e){return null;}},
  cap:()=>Math.max(0,Math.round(r2Stat('holdSlots',0))),
  fight:()=>R2.R.phase==='fight'
};
/* links before and after putting a part in a slot: what it completes, what it breaks */
function ydLinkDiff(part,slotId){
  const sh=R2.R.ship,a=YP.teams(sh.fitted,sh.offline),fit=Object.assign({},sh.fitted),off=Object.assign({},sh.offline);
  if(slotId){fit[slotId]={part};delete off[slotId];}
  const b=YP.teams(fit,off),n=(o,k)=>Math.min(3,(o[k]||[]).length),out=[];
  Object.keys(YP.TEAMS).forEach(k=>{const x=n(a,k),y=n(b,k);if(y===x)return;out.push({team:k,was:x,now:y,gain:y>x&&y>=2,lose:y<x&&x>=2});});
  return out;
}
/* the best slot for a part: the chosen one if it fits, an empty one, then the one that makes the most of its team */
function ydBest(f){
  const L=yx.slotsFor(f);if(!L.length)return null;const sel=L.find(s=>s.id===(YD.tgt||YD.sel));if(sel)return sel;
  const sh=R2.R.ship,sc=s=>ydLinkDiff(f.part,s.id).reduce((n,d)=>n+(d.gain?d.now*10:d.lose?-d.was*10:0),0)-((ydP(sh.fitted[s.id])||{}).team?1:0);
  return L.find(s=>!sh.fitted[s.id])||L.slice().sort((a,b)=>sc(b)-sc(a))[0];
}
/* keep the rest of the ship in step after a change made here, without rebuilding this screen */
function ydAfter(){r2Save();try{r2CapSync();}catch(e){}r2Bridge();r2Hdr();r2Res();if(curView==='engineering')ydPaint();else if(!YD.th)r2Render();}
function ydSay(t,bad){YD.hint={t,bad:!!bad,at:performance.now()};const h=$('#yd-hint');if(h){h.textContent=t;h.classList.toggle('bad',!!bad);}}
const YD_WHY={'not during a fight':'Not in the middle of a fight. The clamps stay shut until it is over.','the hold would overflow':'The hold is full. Sell something first.','hold full':'The hold is full. Sell something first.','not enough salvage':'Not enough salvage.','does not fit that slot':'It doesn\'t fit there.','not possible':'That can\'t be done yet.'};
function ydNo(r){const w=r&&r.why||'';r2Snd('err');ydSay(YD_WHY[w]||(w?w.charAt(0).toUpperCase()+w.slice(1)+'.':'That can\'t be done.'),true);YD.shake=REDUCED?0:.12;}

/* ---- things the player does ---- */
function ydFit(ix,slotId){
  const R=R2.R,sh=R.ship,f=sh.hold[ix],s=ydSlot(slotId);if(!f||!s)return false;
  if(YD.anim)ydSettle(true);
  const old=sh.fitted[slotId]||null,was=YP.teams(sh.fitted,sh.offline),r=yx.fit(ix,slotId);
  if(!r||r.ok===false){ydNo(r);return false;}
  YD.links=was;YD.sel=slotId;YD.pick=null;YD.tgt=null;YD.hint=null;
  r2Say(YP.byId[f.part].name+' FITTED');
  YD.anim={kind:'swap',s,f:R2.R.ship.fitted[slotId]||f,old,t:0};
  if(REDUCED){ydSettle();return true;}
  ydAfter();return true;
}
function ydTakeOff(slotId){
  if(YD.anim)ydSettle(true);
  const s=ydSlot(slotId),old=R2.R.ship.fitted[slotId],r=yx.off(slotId);if(!r||r.ok===false)return ydNo(r);
  YD.hint=null;r2Say(YP.byId[old.part].name+' TAKEN OFF');YD.anim={kind:'out',s,old,t:0};if(REDUCED)ydSettle();else ydAfter();
}
function ydRepair(slotId){
  if(YD.anim)ydSettle(true);
  const s=ydSlot(slotId),r=yx.repair(slotId);if(!r||r.ok===false)return ydNo(r);
  YD.sel=slotId;YD.hint=null;r2Say(r2U(s.name)+' REPAIRED');YD.anim={kind:'fix',s,f:R2.R.ship.fitted[slotId],t:0};if(REDUCED)ydSettle();else ydAfter();
}
function ydUpOpen(slotId){
  const f=R2.R.ship.fitted[slotId];if(!yx.ready(f))return;if(yx.fight())return ydNo({why:'not during a fight'});
  if(YD.anim)ydSettle(true);YD.ban=null;YD.pick=null;YD.sel=slotId;YD.up={s:ydSlot(slotId),f,t:0,ph:'open'};r2Snd('partReady');ydPaint();
  const b=$('.yd-pl');if(b)b.focus({preventScroll:true});
}
function ydUpPick(n){
  const U=YD.up;if(!U||U.ph!=='open')return;const r=yx.up(U.s.id,n);if(!r||r.ok===false){YD.up=null;ydNo(r);ydPaint();return;}
  const u=YP.byId[U.f.part].up[n];U.ph='slam';U.t=0;U.n=n;r2Say(YP.byId[U.f.part].name+' UPGRADED: '+u.name);r2Snd('partFull');
  YD.shake=REDUCED?0:.35;YD.flow=0;if(REDUCED)ydUpDone();else ydAfter();
}
function ydUpDone(){const U=YD.up;YD.up=null;if(!U)return;const u=YP.byId[U.f.part].up[U.n];ydBanner(u.name,u.does,'#ffcd75');YD.pop={s:U.s.id,at:performance.now()};ydAfter();const b=$('[data-s="'+U.s.id+'"]');if(b)b.focus({preventScroll:true});}
/* a swap is over: count the links again and say what changed */
function ydSettle(quiet){
  const A=YD.anim;YD.anim=null;const old=YD.links||{},sh=R2.R.ship;YD.links=YP.teams(sh.fitted,sh.offline);
  let said=false;
  for(const k in YD.links){const n=YD.links[k].length,o=(old[k]||[]).length;if(n>=2&&n>o&&o<3){YD.linkT[k]=YD.clock;said=true;const full=n>=3;r2Snd(full?'partFull':'partLink');ydBanner(ydTeam(k).name+(full?': full set':' link'),full?ydTeam(k).three:ydTeam(k).two,PI_TEAM[k][0]);}}
  if(A&&!said&&!quiet&&A.kind==='swap')ydBanner(ydP(A.f).name,ydP(A.f).does,ydCol(A.f),true);
  if(A)YD.pop={s:A.s.id,at:performance.now()};
  if(YD.th&&A){YD.th.end=Infinity;YD.th.hold=performance.now();ydTheatreCard(A,said);}   /* it waits for Space or a click (playtest 2026-12-28, 5) */
  if(!quiet)ydAfter();
}
function ydBanner(a,b,c,small){YD.ban={a:r2U(a),b,c,small:!!small,at:performance.now()};ydBanShow();}
function ydBanShow(){
  const B=YD.ban;$$('.yd-ban').forEach(e=>{if(!B){e.className='yd-ban';e.textContent='';e._b=null;return;}
    if(e._b===B)return;e._b=B;e.className='yd-ban';e.replaceChildren(ydEl('b','',B.a),ydEl('span','',B.b));e.style.setProperty('--e',B.c);void e.offsetWidth;e.className='yd-ban go'+(B.small?' sm':'');e.style.animationDelay=(B.at-performance.now())+'ms';});
}

/* ---- the stage: one low-resolution canvas, whole pixels only ---- */
const YDV={cv:null,box:null,tiles:true,W:0,H:0,k:2,SX:0,SY:0,SW:430,SH:128,th:44};
function ydLayout(){
  const V=YDV,cv=YD.th?YD.th.cv:$('#yd-cv'),box=cv&&cv.parentElement;if(!cv||!box.clientWidth||!box.clientHeight)return null;
  const W=box.clientWidth,H=box.clientHeight,rows=!YD.th&&$('#yd-top'),tiles=!!rows&&getComputedStyle(rows).position==='absolute',th=tiles?rows.offsetHeight:0,key=[W,H,tiles,th].join();
  if(V.cv===cv&&V.key===key)return V;
  V.cv=cv;V.key=key;V.tiles=tiles;
  const k=V.k=Math.max(1,Math.floor(Math.min(W/340,H/(tiles?196:136))));
  V.W=Math.ceil(W/k);V.H=Math.ceil(H/k);V.th=tiles?Math.ceil(th/k)+1:3;cv.width=V.W;cv.height=V.H;cv.style.width=V.W*k+'px';cv.style.height=V.H*k+'px';
  const room=V.H/2-V.th;V.SW=clamp(Math.floor(Math.min(V.W-38,(room-16)/.36*430/128,(room-2)*2*430/128)/10)*10,220,430);V.SH=Math.round(V.SW*128/430);
  V.SX=Math.round((V.W-V.SW)/2)+5;V.SY=Math.round((V.H-V.SH)/2);
  V.stars=[...Array(Math.round(V.W*V.H/1300))].map((_,i)=>[(i*137.5)%V.W,(i*71.3)%V.H,i%3]);
  return V;
}
/* the real ship: the same model the fights and the map use, seen from the side, in whatever skin she wears */
function ydShipArt(now){
  const V=YDV,f=V.SW/430,def=Object.assign({},r2ArtDef('pf'),{pitch:-.35,sweep:0,frames:1,res:[Math.round(484*f),Math.round(300*f)]}),c=mdGet(def),i=MQ.indexOf(c);if(i>0){MQ.splice(i,1);MQ.unshift(c);}
  if(!c.frames.length){mdPump(14);V.load=c.job?c.job.row/c.job.H:0;}
  const cv=mdCanvas(def,REDUCED?0:now);if(!cv)return null;
  if(!YD.crop[c.sig]){const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let a=1e9,b=1e9,e=0,g=0;for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++)if(d[(y*cv.width+x)*4+3]){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);g=Math.max(g,y);}YD.crop[c.sig]=[a,b,e-a+1,g-b+1];}
  return {cv,b:YD.crop[c.sig]};
}
const ydPos=s=>[Math.round(YDV.SX+s.x*YDV.SW),Math.round(YDV.SY+s.y*YDV.SH)];
/* the line from a bay up (or down) to its label */
function ydLead(s){const V=YDV,b=ydPos(s),tx=V.tiles?Math.round((s.i%6+.5)*V.W/6):b[0],y0=s.top?V.th:V.H-V.th-1,m=s.top?V.th+3+(s.i%3)*2:V.H-V.th-4-(s.i%3)*2;return [[tx,y0],[tx,m],[b[0],m],[b[0],b[1]]];}
const ydAlong=(L,q)=>{let n=0;const D=[];for(let i=1;i<L.length;i++){const d=Math.abs(L[i][0]-L[i-1][0])+Math.abs(L[i][1]-L[i-1][1]);D.push(d);n+=d;}let r=clamp(q,0,1)*n;for(let i=0;i<D.length;i++){if(r<=D[i]||i===D.length-1){const k=D[i]?Math.min(1,r/D[i]):1;return [L[i][0]+(L[i+1][0]-L[i][0])*k,L[i][1]+(L[i+1][1]-L[i][1])*k];}r-=D[i];}return L[0];};
/* a power line runs from the reactor along the keel, each channel on its own track */
const ydRoute=s=>{const r=ydPos(ydSlot('reactor')),b=ydPos(s),o=s.channel==='none'?0:[-9,-4,4,9][R2_CH.indexOf(s.channel)];return [[r[0],r[1]+o],[b[0],r[1]+o],[b[0],b[1]]];};
function ydSpark(p,n,cs,v){if(REDUCED)return;for(let i=0;i<n;i++){const a=Math.random()*6.28,s=(.3+Math.random())*v;YD.parts.push({x:p[0],y:p[1],vx:Math.cos(a)*s,vy:Math.sin(a)*s-10,g:90,l:.3+Math.random()*.5,t:0,c:cs[i%cs.length],z:i%3?1:2});}}
const ydRing=(p,c,l)=>{if(!REDUCED)YD.parts.push({ring:1,x:p[0],y:p[1],t:0,l:l||.4,c});};

function ydLoop(now){
  const V=R2.live&&R2.R&&ydLayout();
  if(!V){YD.raf=0;YD.last=0;YDV.cv=null;if(curView!=='engineering')ydLeave();else if($('#yd-cv'))ydStart();return;}
  YD.raf=requestAnimationFrame(ydLoop);
  try{ydDraw(V,now);}catch(e){if(!YD.err){YD.err=1;console.error(e);}}
  if(YD.th)ydTheatreTick(now);
}
function ydStart(){if(!YD.raf)YD.raf=requestAnimationFrame(ydLoop);}

function ydDraw(V,now){
  const R=R2.R,sh=R.ship,fit=sh.fitted,off=sh.offline||{},pw=R.power,x=V.cv.getContext('2d'),W=V.W,H=V.H,SX=V.SX,SY=V.SY,SW=V.SW,SH=V.SH,RM_=REDUCED;
  const dt=Math.min(.05,YD.last?(now-YD.last)/1000:0);YD.last=now;YD.clock+=dt;const t=YD.clock;
  const px=(a,b,w,h,c)=>{x.fillStyle=c;x.fillRect(Math.round(a),Math.round(b),w,h);},poly=(L,c,w)=>{w=w||1;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i];px(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0])+w,Math.abs(a[1]-b[1])+w,c);}};
  x.imageSmoothingEnabled=false;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.fillStyle='#070a16';x.fillRect(0,0,W,H);
  V.stars.forEach(s=>{if(!RM_)s[0]=(s[0]-dt*(2+s[2]*3)+W)%W;px(s[0],s[1],1,1,['#29366f','#566c86','#94b0c2'][s[2]]);});
  if(YD.shake>0){YD.shake-=dt;if(!RM_)x.translate(Math.round((Math.random()*2-1)*YD.shake*14),Math.round((Math.random()*2-1)*YD.shake*14));}
  /* the engine fire takes the drive's colour and grows with propulsion */
  const fd=fit.drive,A=YD.anim,sw=A&&A.kind==='swap'&&A.t<1.05,dc=!fd||off.drive||(sw&&A.s.id==='drive')?null:(ydP(fd)||{}).team?ydCol(fd):'#41a6f6',pp=pw.propulsion/100,quiet=fd&&fd.part==='drive.ghost';
  if(dc)[[0,.055,1],[0,.945,1],[0,.5,1.4]].forEach(e=>{const n=Math.round((5+pp*24)*e[2]*(quiet?.7:1)*(RM_?1:.85+Math.random()*.3));for(let k=0;k<n;k++){const w=Math.max(1,Math.round((1-k/n)*4*e[2]));if(quiet&&k%3===2)continue;px(SX+e[0]*SW-k,SY+e[1]*SH-w/2,1,w,k<n*.3?'#fff':fd.part==='drive.ember'&&k<n*.6?'#ffcd75':dc);}});
  const art=ydShipArt(now);
  if(art)x.drawImage(art.cv,art.b[0],art.b[1],art.b[2],art.b[3],SX,SY,SW,SH);
  else{const y=SY+SH*(V.load||0);px(SX,y,SW,1,'#41a6f6');px(SX,y-3,SW,1,'#29366f');}
  /* plating shows on the hull itself */
  const pl=!off.plating&&!(sw&&A.s.id==='plating')&&fit.plating&&fit.plating.part;
  if(art&&(pl==='pl.wall'||pl==='pl.ember'))for(let i=0;i<9;i++){const a=SX+SW*(.09+i*.075);if(a>SX+SW*.5&&a<SX+SW*.57)continue;
    if(pl==='pl.wall'){px(a,SY+SH*.33,SW*.06,2,'#a7f070');px(a,SY+SH*.33+2,1,3,'#38b764');px(a+SW*.06-1,SY+SH*.33+2,1,3,'#38b764');px(a,SY+SH*.65,SW*.06,2,'#38b764');}
    else{const q=.5+.5*Math.sin((RM_?0:t*2)+i*1.3);for(let j=0;j<4;j++)px(a+j*4,SY+SH*(.34+((i+j)%3)*.02),3,1,q>.6?'#ffcd75':'#ef7d57');for(let j=0;j<4;j++)px(a+j*4,SY+SH*(.62+((i*2+j)%3)*.02),3,1,q>.4?'#ef7d57':'#b13e53');}}
  /* a decoy array flies a ghost of the ship beside her */
  if(art&&!off.sensors&&fit.sensors&&fit.sensors.part==='sen.ghost'&&!(sw&&A.s.id==='sensors')){x.globalAlpha=.5+.2*Math.sin(RM_?0:t*1.7);const gx=SX+SW-8+Math.round(Math.sin(RM_?0:t*.7)*3),gy=SY+SH*.86;[[0,3,14,3],[4,1,12,7],[16,3,6,3]].forEach((q,i)=>px(gx-26+q[0],gy+q[1],q[2],q[3],i%2?'#a99bff':'#5d275d'));x.globalAlpha=1;}
  /* power lines */
  YD_SL.forEach(s=>{const f=fit[s.id];if(!f||s.id==='reactor'||(sw&&A.s===s))return;const L=ydRoute(s),v=s.channel==='none'?20:pw[s.channel],c=YD_CH[s.channel],on=!off[s.id]&&v>0;poly(L,'#0a0c1a',3);poly(L.map(q=>[q[0]+1,q[1]+1]),on?c+'70':'#333c57',1);
    if(on){const n=1+Math.floor(v/12),kick=YD.flow&&YD.flow.ch===s.channel&&now-YD.flow.at<500?2.5:1;for(let i=0;i<n;i++){const q=ydAlong(L,((RM_?.4:t*(.15+v/90)*kick)+i/n)%1);px(q[0],q[1],3,3,c);px(q[0]+1,q[1]+1,1,1,'#fff');}}});
  /* the shield field: its shape says which shields, its strength says how much power they get */
  const sf=fit.shields;if(sf&&!off.shields&&!(sw&&A.s.id==='shields')){const c=(ydP(sf)||{}).team?ydCol(sf):'#41a6f6',p=pw.shields/100,wall=sf.part==='sh.wall',st=sf.part==='sh.storm',ry=Math.min(SH/2+13,H/2-V.th-1);
    for(let a=0;a<6.28;a+=.045){const seg=(Math.floor(a*9)+Math.floor(RM_?0:t*4))%5;if(seg>=1+p*5)continue;const jit=st&&!RM_&&Math.random()<.04?3:0;x.globalAlpha=.25+p*.7;px(SX+SW/2+Math.cos(a)*(SW/2+14+jit),SY+SH/2+Math.sin(a)*(ry+jit),wall?3:2,wall?3:2,jit?'#fff':c);}x.globalAlpha=1;}
  /* bays */
  const pick=YD.pick!=null?sh.hold[YD.pick]:null;
  YD_SL.forEach(s=>{const f=fit[s.id],b=ydPos(s),me=YD.sel===s.id&&!pick,lock=yx.locked(s),can=pick&&yx.fits(pick,s),tgt=can&&YD.tgt===s.id;
    if(V.tiles)poly(ydLead(s),lock?'#1c2340':me?'#fff':can?'#a7f070':'#41557a');
    if(lock){px(b[0]-6,b[1]-4,13,9,'#0a0c1a');px(b[0]-5,b[1]-1,11,5,'#333c57');px(b[0]-3,b[1]-3,1,3,'#333c57');px(b[0]+3,b[1]-3,1,3,'#333c57');px(b[0]-3,b[1]-4,7,1,'#333c57');return;}
    const Q=A&&A.s===s?A:null,open=Q&&Q.kind!=='fix'?Math.min(1,Q.t/.2)*(Q.t>1?Math.max(0,1-(Q.t-1)/.2):1):0,team=f?ydCol(f):'#566c86',bad=off[s.id],edge=tgt||me?'#fff':can?'#a7f070':bad?'#f0506e':f&&f.up!=null?'#ffcd75':team;
    px(b[0]-15,b[1]-14,31,29,'#0a0c1a');px(b[0]-14,b[1]-13,29,27,bad?'#4a1626':tgt||can&&Math.floor(t*3)%2?'#1f3a35':me?'#29366f':'#141a33');
    [[-14,-13,29,1],[-14,13,29,1],[-14,-13,1,27],[14,-13,1,27]].forEach(q=>px(b[0]+q[0],b[1]+q[1],q[2],q[3],edge));
    if(!f&&!Q){px(b[0]-4,b[1],9,1,'#566c86');px(b[0],b[1]-4,1,9,'#566c86');}
    if(open){const o=Math.round(open*5);px(b[0]-13,b[1]-12,27,25,'#0a0c1a');[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(q=>{px(b[0]+q[0]*(14+o)-3,b[1]+q[1]*(13+o)-3,7,7,'#0a0c1a');px(b[0]+q[0]*(14+o)-2,b[1]+q[1]*(13+o)-2,5,5,'#ffcd75');px(b[0]+q[0]*(14+o)-1,b[1]+q[1]*(13+o)-1,2,2,'#f4f4f4');});}
    if(f&&(!Q||Q.kind==='fix')&&!(YD.up&&YD.up.s===s)){x.globalAlpha=bad?.4:1;x.drawImage(r2PartIcon(f.part),b[0]-12,b[1]-12);x.globalAlpha=1;
      if(bad){if(Math.random()<.1)ydSpark(b,3,['#ffcd75','#fff','#f0506e'],50);if(!RM_&&Math.random()<.2)YD.parts.push({x:b[0]+Math.random()*8-4,y:b[1]-6,vx:-6,vy:-14,g:0,l:1.1,t:0,c:'#566c86',z:2});if(Math.floor((RM_?0:t*2))%2===0){px(b[0]-1,b[1]-6,3,7,'#f0506e');px(b[0]-1,b[1]+3,3,3,'#f0506e');}}
      else if(yx.ready(f)){const g=RM_?1:Math.floor(t*4)%4;x.globalAlpha=.9-g*.2;[[-15-g,-14-g,31+2*g,1],[-15-g,14+g,31+2*g,1],[-15-g,-14-g,1,29+2*g],[15+g,-14-g,1,29+2*g]].forEach(q=>px(b[0]+q[0],b[1]+q[1],q[2],q[3],'#ffcd75'));x.globalAlpha=1;}
      else if(f.up!=null&&!RM_&&Math.floor(t*3+s.i)%5===0){const gx=b[0]-10+((s.i*7+Math.floor(t*3)*5)%20),gy=b[1]-9+((s.i*5+Math.floor(t*3)*7)%18);px(gx-1,gy,3,1,'#ffe08a');px(gx,gy-1,1,3,'#fff');}}});
  /* links: an arc from part to part */
  const LK=YD.links||(YD.links=YP.teams(fit,off));
  for(const k in LK){const I=LK[k];if(I.length<2)continue;const age=t-(YD.linkT[k]==null?-9:YD.linkT[k]),c=PI_TEAM[k][0],hot=age<1.1;
    for(let i=1;i<I.length;i++){const a=ydPos(ydSlot(I[i-1])),b=ydPos(ydSlot(I[i])),n=Math.max(16,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/3)),m=RM_?1:clamp(age/.5-(i-1)*.4,0,1);
      for(let j=0;j<n*m;j++){const q=j/n,h=Math.sin(q*3.14)*-(18+i*4),z=RM_?0:hot?(((j*7919+Math.floor(t*18)*104729+i*31)%13)-6)*Math.sin(q*3.14)*.9:Math.sin(q*19+Math.floor(t*14)*2.1)*1.5,X=a[0]+(b[0]-a[0])*q,Y=a[1]+(b[1]-a[1])*q+h+z;if(!hot&&j%2)continue;px(X,Y,hot?4:2,2,(j+Math.floor(RM_?0:t*16))%6?c:'#fff');}}}
  if(A)ydStep(dt,x,px);
  if(YD.up)ydUpDraw(dt,x,px,V);
  YD.parts=YD.parts.filter(p=>(p.t+=dt)<p.l);YD.parts.forEach(p=>{if(p.ring){const r=p.t/p.l*(p.r||34);for(let a=0;a<6.28;a+=.16)px(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,2,2,p.c);return;}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;px(p.x,p.y,p.z,p.z,p.c);});
}
/* a part on the move rides in a little yellow cradle */
function ydCarry(x,px,q,id){const a=Math.round(q[0]),b=Math.round(q[1]);px(a-15,b-13,3,9,'#ffcd75');px(a+13,b-13,3,9,'#ffcd75');px(a-15,b-15,31,2,'#ffcd75');px(a-13,b-15,2,2,'#ef7d57');px(a+12,b-15,2,2,'#ef7d57');x.drawImage(r2PartIcon(id),a-12,b-12);}
/* the swap: clamps open, the old part goes up its line, the new one comes down, clunk, power arrives. A second and a half */
function ydStep(dt,x,px){
  const A=YD.anim,b=ydPos(A.s),L=ydLead(A.s),was=A.t;A.t+=dt;const t=A.t,hit=q=>was<q&&t>=q,col=A.f?ydCol(A.f):'#94b0c2';
  if(A.kind==='fix'){
    if(!REDUCED&&Math.random()<.6)ydSpark([b[0]-8+Math.random()*16,b[1]-7+Math.random()*14],2,['#fff','#ffcd75','#73eff7'],60);
    const y=Math.round(b[1]-12+24*Math.min(1,t/.8));px(b[0]-13,y,27,2,'#a7f070');
    if(hit(.02))r2Snd('partIn');if(hit(.8)){ydRing(b,'#a7f070',.45);ydSpark(b,24,['#a7f070','#fff'],80);r2Snd('partPower');ydBanner(A.s.name+' repaired',ydP(A.f).does,'#a7f070',true);ydSettle();}return;
  }
  if(hit(.02))r2Snd(A.old?'partOut':'partIn');if(hit(.2))ydSpark(b,8,['#94b0c2','#f4f4f4'],45);
  if(A.old){if(t<=.15)x.drawImage(r2PartIcon(A.old.part),b[0]-12,b[1]-12);else if(t<.55)ydCarry(x,px,ydAlong(L,1-(t-.15)/.4),A.old.part);}
  if(A.kind==='out'){if(t>.7){YD.links=YP.teams(R2.R.ship.fitted,R2.R.ship.offline);ydSettle();}return;}
  if(t>.5&&t<.95)ydCarry(x,px,ydAlong(L,((t-.5)/.45)**2),A.f.part);
  if(t>=.95){x.globalAlpha=t<1.45?.55+.45*(Math.floor(t*20)%2):1;x.drawImage(r2PartIcon(A.f.part),b[0]-12,b[1]-12);x.globalAlpha=1;if(t<1.05)px(b[0]-14,b[1]-13,29,27,'#fff');}
  if(hit(.95)){if(A.old)r2Snd('partIn');YD.shake=.28;ydSpark(b,34,['#fff','#ffcd75','#ef7d57',col],110);ydRing(b,col);}
  if(t>1.05&&t<1.5&&A.s.id!=='reactor'){const P=ydRoute(A.s),k=(t-1.05)/.4;for(let i=0;i<9;i++){const q=ydAlong(P,k-i*.03);px(q[0]-2,q[1]-2,6,6,i>1?col:'#fff');}}
  if(hit(1.1))r2Snd('partPower');
  if(t>=1.5){ydSpark(b,14,[col,'#fff'],60);ydSettle();}
}
/* the upgrade: the part comes out of the ship to the middle of the screen, the two choices stand either side, and the chosen one goes in */
function ydUpDraw(dt,x,px,V){
  const U=YD.up;U.t+=dt;const b=ydPos(U.s),cx=Math.round(V.W/2),cy=Math.round(V.H/2)-(V.tiles?4:0),z=V.H>205?4:3,e=v=>1-Math.pow(1-clamp(v,0,1),3),t=U.t;
  let k=U.ph==='open'?e(t/.45):t<.95?1:1-e((t-.95)/.35);if(REDUCED&&U.ph==='open')k=1;
  x.setTransform(1,0,0,1,0,0);x.fillStyle='rgba(7,10,22,'+(.84*Math.min(1,k*1.5)).toFixed(2)+')';x.fillRect(0,0,V.W,V.H);
  const X=b[0]+(cx-b[0])*k,Y=b[1]+(cy-b[1])*k,Z=1+(z-1)*k,hot=U.ph==='slam',T=REDUCED?0:YD.clock;
  /* rays */
  if(k>.6)for(let i=0;i<12;i++){const a=i/12*6.283+T*.35,r0=13*Z,r1=r0+(hot?60:26+6*Math.sin(T*3+i*2));for(let r=r0;r<r1;r+=4){x.globalAlpha=(hot?.8:.45)*(1-(r-r0)/(r1-r0));px(X+Math.cos(a)*r,Y+Math.sin(a)*r,hot?3:2,hot?3:2,i%2?'#ffcd75':'#ef7d57');}}x.globalAlpha=1;
  const bob=U.ph==='open'&&!REDUCED?Math.round(Math.sin(T*2.4)*2):0,s=Math.round(24*Z);
  px(X-s/2-3,Y-s/2-3+bob,s+6,s+6,'#ffcd75');px(X-s/2-2,Y-s/2-2+bob,s+4,s+4,'#141a33');x.drawImage(r2PartIcon(U.f.part),Math.round(X-s/2),Math.round(Y-s/2)+bob,s,s);
  if(hot){if(t<.12||(t>.2&&t<.28)){px(X-s/2-2,Y-s/2-2,s+4,s+4,'#fff');}
    if(!U.rung){U.rung=1;for(let i=0;i<3;i++)YD.parts.push({ring:1,x:X,y:Y,t:-i*.12,l:.7,r:110,c:i%2?'#fff':'#ffcd75'});ydSpark([X,Y],70,['#ffe08a','#ffcd75','#fff','#ef7d57'],190);}
    if(!U.land&&t>1.3){U.land=1;YD.shake=.25;ydRing(b,'#ffcd75',.5);ydSpark(b,40,['#ffe08a','#ffcd75','#fff'],110);r2Snd('partIn');ydUpDone();}}
}

/* ---- the panels ---- */
R2V.engineering=root=>{
  root.classList.add('yd');
  root.innerHTML='<section class="panel yd-ship" style="--pc:var(--peach)"><div class="ph"><p id="yd-hint" aria-live="polite"></p><div class="yd-al" id="yd-al"></div><h3>THE PATHFINDER</h3></div><div class="pb"><div class="yd-stage" id="yd-stage"><div class="yd-cvb"><canvas id="yd-cv" aria-hidden="true"></canvas><div class="yd-ban"></div></div><div class="yd-row" id="yd-top"></div><div class="yd-row bot" id="yd-bot"></div><div class="yd-up" id="yd-up" hidden></div></div></div></section>'+
    '<section class="panel yd-pow" style="--pc:var(--salmon)"><div class="ph"><h3>POWER</h3><div class="yd-pre" id="yd-pre"></div></div><div class="pb"><div id="yd-pw"></div></div></section>'+
    '<div class="yd-side"><section class="panel yd-hold" style="--pc:var(--peri)"><div class="ph"><h3 id="yd-hn"></h3></div><div class="pb" id="yd-hold"></div></section><section class="panel yd-card" style="--pc:var(--orange)"><div class="pb" id="yd-card"></div></section><section class="panel yd-links" style="--pc:#a99bff"><div class="ph"><h3>PARTS THAT TEAM UP</h3></div><div class="pb" id="yd-links"></div></section></div>';
  pwMount($('#yd-pw',root),{words:true});
  const pr=$('#yd-pre',root);pr.appendChild(ydEl('span','','100 POINTS, FOUR CHANNELS'));
  Object.keys(R2_PRESET).forEach(k=>pr.appendChild(r2Btn(k,R2_PCOL[k]||'peri',()=>{const p={};R2_CH.forEach((c,i)=>p[c]=R2_PRESET[k][i]);const r=RM.setPower(R2.R,p);if(!r.ok)return ydNo(r);r2Snd('powerSlide');pwDone();},false,'sm')));
  const cv=$('#yd-cv',root);
  cv.addEventListener('click',e=>{const s=ydAt(e.clientX,e.clientY);if(s)ydTap(s.id);});
  cv.addEventListener('pointermove',e=>{const s=ydAt(e.clientX,e.clientY);cv.style.cursor=s&&!yx.locked(s)?'pointer':'';if(s&&YD.pick!=null)ydAim(s.id);});
  if(YD.up&&YD.up.ph==='open'&&!yx.ready(R2.R.ship.fitted[YD.up.s.id]))YD.up=null;
  if(!YD.anim)YD.links=null;
  if(YD.auto){const a=YD.auto;YD.auto=null;const f=R2.R.ship.hold[a.ix];if(f&&f.part===a.part){const s=a.slot||(yx.slotsFor(f).length===1?yx.slotsFor(f)[0].id:null);if(s)setTimeout(()=>{if(curView==='engineering')ydFit(a.ix,s);},REDUCED?0:320);YD.pick=a.ix;if(s)YD.sel=s;}}
  ydPaint();ydStart();
};
/* the player walked off to another station: finish what was moving, forget what was picked up */
function ydLeave(){if(YD.anim)ydSettle(true);YD.pick=null;YD.tgt=null;YD.up=null;YD.hint=null;YD.links=null;YD.parts=[];if(YD.drag)ydDrop(null);}
/* which bay is under the pointer */
function ydAt(X,Y,far){const V=YDV,r=V.cv.getBoundingClientRect(),x=(X-r.left)/V.k,y=(Y-r.top)/V.k,m=far||16;return YD_SL.map(s=>{const p=ydPos(s);return [Math.max(Math.abs(p[0]-x),Math.abs(p[1]-y)),s];}).filter(q=>q[0]<m).sort((a,b)=>a[0]-b[0]).map(q=>q[1])[0]||null;}
function ydAim(id){const f=R2.R.ship.hold[YD.pick];if(YD.tgt===id||!yx.fits(f,ydSlot(id)))return;YD.tgt=id;ydCard();$$('.yd-t').forEach(b=>b.classList.toggle('tgt',b.dataset.s===id));}
/* a slot was chosen: fit the picked spare there, open a waiting upgrade, or just look at it */
function ydTap(id,ev){
  const s=ydSlot(id),R=R2.R,n=YD.pick!=null?R.ship.hold[YD.pick]:null;if(YD.up||yx.locked(s))return;
  if(n){if(yx.fits(n,s)){ydFit(YD.pick,id);return;}YD.pick=null;YD.tgt=null;YD.sel=id;r2Snd('tap');ydPaint();return;}
  const f=R.ship.fitted[id],again=YD.sel===id;YD.sel=id;YD.hint=null;
  if(yx.ready(f)&&!R.ship.offline[id]&&again)return ydUpOpen(id);
  r2Snd('tap');ydPaint();
}
function ydPick(ix,ev){
  const h=R2.R.ship.hold[ix];if(!h||YD.up)return;YD.hint=null;
  if(YD.pick===ix){YD.pick=null;YD.tgt=null;}else{YD.pick=ix;YD.tgt=null;const s=ydBest(h);YD.tgt=s?s.id:null;}
  r2Snd('tap');ydPaint();
  if(ev&&ev.detail===0&&YD.pick!=null){const g=$('#yd-go');if(g)g.focus({preventScroll:true});}   /* by keyboard: straight on to FIT IT */
}
function ydPaint(){
  const top=$('#yd-top');if(!top||!R2.R)return;
  const R=R2.R,sh=R.ship,n=YD.pick!=null?sh.hold[YD.pick]:null;if(YD.pick!=null&&!n){YD.pick=null;YD.tgt=null;}
  const ae=document.activeElement,fo=ae&&ae.closest&&ae.closest('#view')&&(ae.dataset.s?'[data-s="'+ae.dataset.s+'"]':ae.dataset.h?'[data-h="'+ae.dataset.h+'"]':ae.id==='yd-go'?'#yd-go':null);
  const bot=$('#yd-bot');top.replaceChildren();bot.replaceChildren();
  YD_SL.forEach(s=>{
    const f=sh.fitted[s.id],p=ydP(f),lock=yx.locked(s),bad=!!(f&&sh.offline[s.id]),rdy=p&&!bad&&yx.ready(f),b=ydEl('button','yd-t'+(lock?' lock':'')+(YD.sel===s.id&&!n?' on':'')+(n&&!lock?(yx.fits(n,s)?' can':' no'):'')+(bad?' bad':'')+(rdy?' rdy':'')+(!f&&!lock?' empty':'')+(YD.tgt===s.id?' tgt':''));
    b.type='button';b.dataset.s=s.id;b.disabled=lock;if(p)b.style.setProperty('--e',bad?'#f0506e':ydCol(f));
    if(p)b.appendChild(r2PartEl(f.part));
    b.append(ydEl('b','',p?r2U(p.name.replace(/^Standard .*/,'Standard')):lock?'LOCKED':'EMPTY'),ydEl('small','',bad?'KNOCKED OUT':lock?(YD_LOCK[s.unlock]||''):r2U(s.name)));
    if(rdy)b.appendChild(ydEl('em','','UPGRADE'));else if(p&&f.up!=null)b.appendChild(ydEl('i','','◆'));
    else if(p&&f.xp>0){const u=ydEl('u');u.style.width=Math.round(clamp(f.xp,0,1)*100)+'%';b.appendChild(u);}
    if(YD.pop&&YD.pop.s===s.id&&performance.now()-YD.pop.at<500)b.classList.add('pop');
    b.setAttribute('aria-label',s.name+': '+(p?p.name+(bad?', knocked out':rdy?', upgrade ready':''):lock?'locked':'empty'));
    b.addEventListener('click',e=>{if(YD.dragged){YD.dragged=0;return;}ydTap(s.id,e);});
    b.addEventListener('pointerenter',()=>{if(YD.pick!=null)ydAim(s.id);});b.addEventListener('focus',()=>{if(YD.pick!=null)ydAim(s.id);});
    (s.top?top:bot).appendChild(b);
  });
  ydHold();ydCard();ydLinks();ydAlerts();ydUpPlates();ydBanShow();pwSync();
  if(YD.hint&&performance.now()-YD.hint.at>6000)YD.hint=null;
  const h=$('#yd-hint'),np=ydP(n);h.classList.toggle('bad',!!(YD.hint&&YD.hint.bad));
  h.textContent=YD.hint?YD.hint.t:yx.fight()?'The clamps are shut while we\'re fighting. Power still moves.':n?(yx.slotsFor(n).length?'Green slots take the '+np.name+'.':'Nowhere to put the '+np.name+' yet.'):sh.hold.length?'Pick a slot, or drag a spare onto the ship.':'Pick a slot to see what\'s in it.';
  if(fo){const e=$(fo,$('#view'));if(e&&e!==document.activeElement)e.focus({preventScroll:true});}
}
function ydAlerts(){
  const h=$('#yd-al');if(!h)return;h.replaceChildren();const R=R2.R,sh=R.ship,bad=YD_SL.filter(s=>sh.fitted[s.id]&&sh.offline[s.id]),up=YD_SL.filter(s=>sh.fitted[s.id]&&!sh.offline[s.id]&&yx.ready(sh.fitted[s.id]));
  const add=(t,c,fn)=>{const b=r2Btn(t,c,fn,false,'sm');h.appendChild(b);};
  if(bad.length){const s=bad.find(q=>q.id===YD.sel)||bad[0],c=yx.cost();add('REPAIR '+r2U(s.name)+(c?': '+c:': FREE'),'salmon',()=>ydRepair(s.id));}
  if(up.length&&!YD.up)add(up.length>1?up.length+' UPGRADES READY':'UPGRADE READY','orange',()=>ydUpOpen((up.find(q=>q.id===YD.sel)||up[0]).id));
  if(R2.encHide&&/^(offers|event|refit)$/.test(R.phase))add(R.phase==='refit'?'BACK TO THE GATE':R.phase==='event'?evVerb(R):'BACK TO THE OFFERS','yellow',()=>{R2.encHide=false;r2Enc();});
}
/* one part, written out */
function ydPart(f,tag,cls){
  const p=ydP(f),d=ydEl('div','yd-pt '+(cls||''));d.style.setProperty('--e',ydCol(f));if(!p){d.append(ydEl('i'),ydEl('div','',f.part));return d;}
  d.appendChild(r2PartEl(f.part));const b=ydEl('div'),h=ydEl('h4','',r2U(p.name));if(tag)b.appendChild(ydEl('small','',tag));b.append(h,ydEl('p','',p.does));
  if(f.up!=null&&p.up[f.up])b.appendChild(ydEl('p','up','◆ '+p.up[f.up].name+': '+p.up[f.up].does));
  if(p.team&&!tag)b.appendChild(ydEl('small','tm',r2U(ydTeam(p.team).name)));d.appendChild(b);return d;
}
function ydLinkLines(host,part,slotId,cls){
  ydLinkDiff(part,slotId).filter(d=>d.gain||d.lose).forEach(d=>{const T=ydTeam(d.team),p=ydEl('p',cls||'yd-lk');p.style.setProperty('--e',PI_TEAM[d.team][0]);
    if(d.gain)p.append(ydEl('b','',(d.now===3?'FULL SET: ':'LINK: ')+r2U(T.name)),' '+(d.now===3?T.three:T.two));else{p.classList.add('lose');p.append(ydEl('b','','BREAKS '+r2U(T.name)),' You lose: '+(d.was===3?T.three:T.two));}host.appendChild(p);});
  const p=YP.byId[part],d=p&&p.team&&ydLinkDiff(part,slotId).find(q=>q.team===p.team);
  if(d&&d.now===1){const q=ydEl('p',(cls||'yd-lk')+' one');q.style.setProperty('--e',PI_TEAM[p.team][0]);q.append(ydEl('b','',r2U(ydTeam(p.team).name)),' First of its team. A second one makes a link.');host.appendChild(q);}
}
function ydCard(){
  const c=$('#yd-card');if(!c)return;const R=R2.R,sh=R.ship,n=YD.pick!=null?sh.hold[YD.pick]:null;const hadGo=document.activeElement&&document.activeElement.id==='yd-go';c.replaceChildren();
  const btn=(t,col,fn,dis,id)=>{const b=r2Btn(t,col,fn,dis);if(id)b.id=id;return b;},row=ydEl('div','yd-btns');
  if(n){
    const s=YD.tgt?ydSlot(YD.tgt):null,cur=s&&sh.fitted[s.id];
    c.appendChild(ydEl('h3','',s?r2U(s.name)+(cur?': SWAP?':': EMPTY SLOT'):'NO SLOT FOR IT YET'));
    if(cur)c.appendChild(ydPart(cur,'NOW'));c.appendChild(ydPart(n,cur?'SWAP TO':'PUT IN','new'));if(s)ydLinkLines(c,n.part,s.id);
    const g=btn('FIT IT','orange',()=>{if(YD.pick!=null&&YD.tgt)ydFit(YD.pick,YD.tgt);},!s||yx.fight(),'yd-go');row.append(g,btn('CANCEL','lav',()=>{YD.pick=null;YD.tgt=null;ydPaint();}));c.appendChild(row);
    if(hadGo&&!g.disabled)g.focus({preventScroll:true});return;
  }
  const s=ydSlot(YD.sel)||YD_SL[0],f=sh.fitted[s.id];c.appendChild(ydEl('h3','',r2U(s.name)));
  if(!f){c.appendChild(ydEl('p','yd-dim',s.wpn?'Empty. Any weapon from the hold will go here.':'Empty.'));}
  else{
    c.appendChild(ydPart(f));const p=ydP(f),bad=sh.offline[s.id];
    if(bad){const k=yx.cost();c.appendChild(ydEl('p','yd-bad','Knocked out. It does nothing until it is repaired.'));row.appendChild(btn(k?'REPAIR: '+k+' SALVAGE':'REPAIR: FREE THIS TIME','salmon',()=>ydRepair(s.id),k>sh.salvage||yx.fight()));}
    else if(yx.ready(f)){c.appendChild(ydEl('p','yd-gold','It has earned an upgrade. '+p.up[0].name+', or '+p.up[1].name.toLowerCase()+'?'));row.appendChild(btn('CHOOSE THE UPGRADE','orange',()=>ydUpOpen(s.id),yx.fight()));}
    else if(f.up==null){const x=clamp(f.xp||0,0,1),b=ydEl('div','yd-xp');for(let i=0;i<10;i++)b.appendChild(ydEl('i',i<Math.round(x*10)?'on':''));c.append(ydEl('p','yd-dim',x<=0?'Earns an upgrade by doing its job in fights.':x<.5?'Learning the ropes. An upgrade is a way off.':x<.8?'Getting good at this. An upgrade is coming.':'One good fight from an upgrade.'),b);}
    if(s.wpn&&!yx.fight())row.appendChild(btn('TAKE IT OFF','lav',()=>ydTakeOff(s.id)));
  }
  if(row.children.length)c.appendChild(row);
  const N=sh.hold.filter(h=>yx.fits(h,s)).length;if(N)c.appendChild(ydEl('p','yd-dim',(N>1?N+' spares fit':'One spare fits')+' here. '+(N>1?'They\'re':'It\'s')+' lit above.'));
}
function ydHold(){
  const g=$('#yd-hold');if(!g)return;const sh=R2.R.ship,cap=yx.cap(),sel=ydSlot(YD.sel);g.replaceChildren();
  $('#yd-hn').textContent='SPARES IN THE HOLD: '+sh.hold.length+(cap?' OF '+cap:'');
  sh.hold.forEach((h,i)=>{const p=ydP(h),b=ydEl('button','yd-sp'+(YD.pick===i?' on':YD.pick==null&&yx.fits(h,sel)?' fit':''));b.type='button';b.dataset.h=i;b.style.setProperty('--e',ydCol(h));
    b.append(r2PartEl(h.part),ydEl('span','',p?p.name:h.part));if(h.up!=null)b.appendChild(ydEl('i','','◆'));b.setAttribute('aria-label','Spare: '+(p?p.name+'. '+p.does:h.part));
    b.addEventListener('click',e=>{if(YD.dragged){YD.dragged=0;return;}ydPick(i,e);});b.addEventListener('pointerdown',e=>{if(e.button||YD.up||yx.fight())return;YD.drag={ix:i,x:e.clientX,y:e.clientY,on:false};});g.appendChild(b);});
  for(let i=sh.hold.length;i<Math.min(cap,sh.hold.length<=4&&cap<=4?4:8);i++)g.appendChild(ydEl('i','yd-sp none'));
}
function ydLinks(){
  const L=$('#yd-links');if(!L)return;const t=YP.teams(R2.R.ship.fitted,R2.R.ship.offline);L.replaceChildren();
  Object.keys(YP.TEAMS).sort((a,b)=>((t[b]||[]).length-(t[a]||[]).length)).forEach(k=>{const T=YP.TEAMS[k],c=Math.min(3,(t[k]||[]).length),d=ydEl('div','yd-tm n'+c);d.style.setProperty('--e',PI_TEAM[k][0]);const pips=ydEl('span','pips');for(let i=0;i<3;i++)pips.appendChild(ydEl('i',i<c?'on':''));
    d.append(ydEl('b','',r2U(T.name)),pips,ydEl('p','t2'+(c>1?' on':''),'2: '+T.two),ydEl('p','t3'+(c>2?' on':''),'3: '+T.three));L.appendChild(d);});
  /* a small window: drop whole lines, least useful first, so nothing is ever cut in half */
  ['.n0 .t3','.n1 .t3','.n0 .t2','.n3 .t2','.n1 .t2','.n2 .t3'].forEach(q=>{for(const e of $$(q,L).reverse()){if(L.scrollHeight<=L.clientHeight+2)return;e.hidden=true;}});
}
/* the two choices, either side of the part */
function ydUpPlates(){
  const h=$('#yd-up');if(!h)return;const U=YD.up;h.hidden=!U;$('#yd-stage').classList.toggle('upped',!!U&&!(U.ph==='slam'&&U.t>.9));if(!U){h.replaceChildren();h._u=null;return;}
  if(h._u===U){h.classList.toggle('slam',U.ph==='slam');$$('.yd-pl',h).forEach((b,i)=>{b.classList.toggle('won',U.ph==='slam'&&U.n===i);b.classList.toggle('lost',U.ph==='slam'&&U.n!==i);});return;}
  h._u=U;h.className='yd-up';h.replaceChildren();const p=ydP(U.f);h.appendChild(ydEl('h3','',r2U(p.name)+' HAS EARNED THIS'));
  p.up.forEach((u,i)=>{const b=ydEl('button','yd-pl p'+i);b.type='button';b.append(ydEl('small','',String(i+1)),ydEl('b','',r2U(u.name)),ydEl('span','',u.does));b.addEventListener('click',()=>ydUpPick(i));h.appendChild(b);});
  const z=r2Btn('LATER','lav',()=>{YD.up=null;ydPaint();},false,'sm');z.classList.add('yd-later');h.appendChild(z);
}

/* ---- drag a spare onto the ship ---- */
function ydGhost(){let g=$('#yd-gh');if(!g){g=document.createElement('canvas');g.id='yd-gh';g.width=g.height=24;g.setAttribute('aria-hidden','true');document.body.appendChild(g);}return g;}
function ydDrop(e){
  const d=YD.drag;YD.drag=null;const g=$('#yd-gh');if(g)g.style.display='none';document.body.classList.remove('yd-dragging');if(!d||!d.on||!e)return;
  YD.dragged=1;setTimeout(()=>{YD.dragged=0;},60);const s=ydUnder(e.clientX,e.clientY),h=R2.R.ship.hold[d.ix];
  if(h&&h.part===d.part&&s&&yx.fits(h,s))ydFit(d.ix,s.id);else{YD.pick=null;YD.tgt=null;if(s)ydNo({why:'does not fit that slot'});ydPaint();}
}
function ydUnder(X,Y){const u=document.elementsFromPoint(X,Y).map(q=>q.closest&&q.closest('[data-s]')).find(Boolean);if(u)return ydSlot(u.dataset.s);const r=YDV.cv&&YDV.cv.getBoundingClientRect();if(!r||X<r.left||X>r.right||Y<r.top||Y>r.bottom)return null;
  const h=YD.pick!=null&&R2.R.ship.hold[YD.pick],near=ydAt(X,Y,22);if(near)return near;const L=h?yx.slotsFor(h):[];return L.length===1?L[0]:null;}   /* only one place it can go: anywhere on the ship will do */
window.addEventListener('pointermove',e=>{
  const d=YD.drag;if(!d||curView!=='engineering')return;
  if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return;const h=R2.R.ship.hold[d.ix];if(!h){YD.drag=null;return;}
    d.on=true;d.part=h.part;YD.pick=d.ix;const b=ydBest(h);YD.tgt=b?b.id:null;YD.hint=null;const g=ydGhost(),x=g.getContext('2d');x.clearRect(0,0,24,24);x.drawImage(r2PartIcon(h.part),0,0);g.style.display='block';document.body.classList.add('yd-dragging');r2Snd('tap');ydPaint();}
  const g=ydGhost();g.style.left=e.clientX-36+'px';g.style.top=e.clientY-36+'px';const s=ydUnder(e.clientX,e.clientY);if(s)ydAim(s.id);
});
window.addEventListener('pointerup',e=>{if(YD.drag)ydDrop(e);});
window.addEventListener('pointercancel',()=>{if(YD.drag){YD.drag=null;YD.pick=null;const g=$('#yd-gh');if(g)g.style.display='none';document.body.classList.remove('yd-dragging');ydPaint();}});
/* arrows walk the bays and the spares, 1 and 2 take an upgrade, Esc backs out */
window.addEventListener('keydown',e=>{
  if(YD.th&&(e.key==='Enter'||e.key===' '||e.key==='Escape')){e.preventDefault();e.stopPropagation();if(!e.repeat)ydTheatrePress();return;}
  if(!R2.live||curView!=='engineering'||R2.pause||HP.h||e.ctrlKey||e.metaKey||e.altKey)return;const enc=$('#enc');if(enc&&!enc.hidden)return;const a=document.activeElement;
  if(YD.up&&YD.up.ph==='open'){if(e.key==='1'||e.key==='2'){e.preventDefault();ydUpPick(+e.key-1);}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();YD.up=null;ydPaint();}
    else if(/^Arrow/.test(e.key)){const L=$$('.yd-pl'),i=L.indexOf(a);e.preventDefault();L[i===0?1:0].focus();}return;}
  if(e.key==='Escape'&&YD.pick!=null){e.preventDefault();e.stopPropagation();const i=YD.pick;YD.pick=null;YD.tgt=null;ydPaint();const b=$('[data-h="'+i+'"]');if(b)b.focus();return;}
  if(!/^Arrow/.test(e.key)||!a||!a.dataset)return;
  const go=sel=>{const b=$(sel);if(b&&!b.disabled){e.preventDefault();b.focus();return true;}return false;};
  if(a.dataset.s){const i=ydSlot(a.dataset.s).i,step={ArrowLeft:-1,ArrowRight:1}[e.key];if(step){for(let j=i+step;j>=0&&j<12&&Math.floor(j/6)===Math.floor(i/6);j+=step)if(go('[data-s="'+YD_SL[j].id+'"]'))return;if(step>0)go('[data-h="0"]');return;}go('[data-s="'+(YD_SL[e.key==='ArrowDown'?i+6:i-6]||{id:'none'}).id+'"]');}
  else if(a.dataset.h){const i=+a.dataset.h,j=i+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4})[e.key];if(!go('[data-h="'+j+'"]')&&e.key==='ArrowLeft')go('[data-s="'+(YD.sel)+'"]');}
},true);

/* ==== POWER: four slotted tracks, four heavy blocks ====
   The same control everywhere power is set outside a fight: Engineering, the Bridge (standing up) and Science (sensors only).
   A block sits in a notch, five points to a notch. Drag it, click a notch, or use the arrow keys. The rules are the engine's:
   100 points, a ceiling per channel. What one block gains the fullest of the others give up, a notch at a time. */
const PW={touch:{propulsion:0,shields:0,sensors:0,weapons:0},n:0,drag:null},PW_STEP=5;
const PW_ICON={
  propulsion:['#...#....','##..##...','###.###..','.###.###.','..###.###','.###.###.','###.###..','##..##...','#...#....'],
  shields:['.#######.','#.......#','#.#####.#','#.#####.#','#.#####.#','#.#####.#','.#.###.#.','..#.#.#..','...###...'],
  sensors:['..#####..','.#.....#.','#..###..#','..#...#..','....#....','...###...','....#....','....#....','..#####..'],
  weapons:['....#....','..#####..','.#..#..#.','.#.....#.','###.#.###','.#.....#.','.#..#..#.','..#####..','....#....']};
/* what each level does, in words. at: the level a line starts from */
const PW_SAY={
  propulsion:[[0,'Drifting. Easy to hit.'],[5,'Slow. Easy to catch.'],[20,'Steady. A fair dodge.'],[35,'Quick. Harder to hit.'],[50,'Flat out. Hard to hit.']],
  shields:[[0,'Bare. They hardly mend.'],[5,'Thin. They mend slowly.'],[20,'Steady. A fair mend.'],[35,'Strong. They mend fast.'],[45,'Full. More does nothing.']],
  sensors:[[0,'Nearly blind.'],[5,'Squinting. Short scans.'],[20,'Clear. A fair reach.'],[30,'Sharp. Scans tell more.'],[50,'Wide awake. Long reach.']],
  weapons:[[0,'Starved. Slow to fire.'],[10,'Low. Shots land soft.'],[20,'Steady. Full weight.'],[35,'Hot. Shots hit harder.'],[50,'White hot. Full force.']]};
const pwSay=(c,v)=>PW_SAY[c].filter(q=>v>=q[0]).pop()[1];
const pwCap=c=>{try{return Math.max(PW_STEP,Math.floor(RC.ceiling(r2Pseudo(),c)/PW_STEP)*PW_STEP);}catch(e){return 60;}};
function pwRead(c){const f=r2Pseudo();try{
  if(c==='propulsion')return 'DODGE '+Math.round(RC.dodgeChance(f))+'%';
  if(c==='shields'){const n=RC.arcRegen(f);return n>=0?'+'+Math.round(n)+' A TURN':'';}
  if(c==='sensors')return 'REACH '+fmt(RM.scanReach(R2.R,'sweep'))+' LY';
  const m=Math.round((RC.weaponPowerMul(f)-1)*100);return m?'DAMAGE '+(m>0?'+':'')+m+'%':'FULL DAMAGE';}catch(e){return '';}}
/* where everything lands if one channel is moved to v. base: the split when the hand went down, so sliding back undoes itself */
function pwPlan(ch,v,base){
  const g=n=>Math.round(n/PW_STEP)*PW_STEP,cap={},p={},rest=R2_CH.filter(c=>c!==ch);R2_CH.forEach(c=>{cap[c]=pwCap(c);p[c]=clamp(g(base[c]||0),0,cap[c]);});
  p[ch]=clamp(g(v),0,cap[ch]);let d=100-R2_CH.reduce((a,c)=>a+p[c],0);
  for(let i=0;d&&i<80;i++){const L=rest.filter(c=>d>0?p[c]<cap[c]:p[c]>0).sort((a,b)=>(d>0?p[a]-p[b]:p[b]-p[a])||PW.touch[a]-PW.touch[b]);if(!L.length)return null;p[L[0]]+=d>0?PW_STEP:-PW_STEP;d+=d>0?-PW_STEP:PW_STEP;}
  return d?null:p;
}
function pwMove(ch,v,base){
  const R=R2.R,p=pwPlan(ch,v,base||R.power);if(!p||R2_CH.every(c=>p[c]===R.power[c]))return false;
  const r=RM.setPower(R,p);if(!r||r.ok===false){r2Snd('err');return false;}
  PW.touch[ch]=++PW.n;YD.flow={ch,at:performance.now()};r2Snd('powerSlide');pwSync();return true;
}
/* the hand is off the block: save, and let every screen that shows power catch up */
function pwDone(){r2Save();r2Bridge();r2Hdr();pwSync();if(curView!=='engineering'&&R2.R.phase!=='fight')r2Render();}
function pwMount(host,o){
  o=o||{};host.className='pw'+(o.tall?' tall':'')+(o.only?' one':'');host.replaceChildren();
  (o.only||R2_CH).forEach(c=>{
    const w=ydEl('div','pw-ch');w.dataset.c=c;w.style.setProperty('--k',YD_CH[c]);
    if(o.words){const t=ydEl('div','pw-t');t.append(ydEl('b','',r2U(c)),ydEl('span','pw-say'));if(!o.quiet)t.appendChild(ydEl('em','pw-rd'));w.appendChild(t);}
    const tr=ydEl('div','pw-tr'),cells=ydEl('div','pw-cells'),b=ydEl('div','pw-b'),ic=document.createElement('canvas');ic.width=ic.height=9;saIcon(ic.getContext('2d'),PW_ICON[c],4,4,'#1a1c2c','#1a1c2c');
    tr.tabIndex=0;tr.setAttribute('role','slider');tr.setAttribute('aria-label',c+' power');tr.setAttribute('aria-valuemin','0');if(o.tall)tr.setAttribute('aria-orientation','vertical');
    b.append(ic,ydEl('b'));tr.append(cells,b);w.appendChild(tr);host.appendChild(w);
    const at=e=>{const r=tr.getBoundingClientRect(),q=b.getBoundingClientRect();return o.tall?{p:r.bottom-3-e.clientY,len:r.height-6,bs:q.height,mid:r.bottom-3-(q.top+q.height/2)}:{p:e.clientX-r.left-3,len:r.width-6,bs:q.width,mid:q.left+q.width/2-r.left-3};};
    const lv=m=>(m.p-m.bs/2)/Math.max(1,m.len-m.bs)*pwCap(c);
    tr.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();tr.focus({preventScroll:true});const m=at(e),on=Math.abs(m.p-m.mid)<=m.bs/2+2;PW.drag={c,off:on?m.p-m.mid:0,base:Object.assign({},R2.R.power),tr};try{tr.setPointerCapture(e.pointerId);}catch(_){}tr.classList.add('held');if(!on)pwMove(c,lv(m),PW.drag.base);});
    tr.addEventListener('pointermove',e=>{const d=PW.drag;if(!d||d.tr!==tr)return;const m=at(e);m.p-=d.off;const v=lv(m),n=clamp(Math.round(v/PW_STEP)*PW_STEP,0,pwCap(c));if(n!==R2.R.power[c])pwMove(c,n,d.base);
      const lean=clamp((v-R2.R.power[c])/PW_STEP,-.5,.5);b.style.setProperty('--lean',(REDUCED?0:lean*8).toFixed(1)+'px');});   /* it strains toward the next notch, then lets go all at once */
    const up=()=>{if(!PW.drag||PW.drag.tr!==tr)return;PW.drag=null;tr.classList.remove('held');b.style.setProperty('--lean','0px');pwDone();};tr.addEventListener('pointerup',up);tr.addEventListener('pointercancel',up);tr.addEventListener('lostpointercapture',up);
    tr.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:3,PageDown:-3,Home:-99,End:99}[e.key];if(!k||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();e.stopPropagation();if(pwMove(c,R2.R.power[c]+k*PW_STEP))pwDone();});
  });
  pwSync();
}
/* put every block on the page where the engine says it is */
function pwSync(){
  const R=R2.R;if(!R)return;
  $$('.pw-ch').forEach(w=>{const c=w.dataset.c,v=R.power[c],cap=pwCap(c),tr=$('.pw-tr',w),b=$('.pw-b',w),n=cap/PW_STEP,cells=$('.pw-cells',w);
    if(cells.children.length!==n){cells.replaceChildren();for(let i=0;i<n;i++)cells.appendChild(ydEl('i'));}
    [...cells.children].forEach((q,i)=>q.classList.toggle('on',(i+.5)*PW_STEP<v));
    if(b._v!==v){if(b._v!=null){tr.classList.remove('clk');void tr.offsetWidth;tr.classList.add('clk');}b._v=v;b.style.setProperty('--at',(v/cap).toFixed(4));$('b',b).textContent=Math.round(v);tr.setAttribute('aria-valuemax',cap);tr.setAttribute('aria-valuenow',v);tr.setAttribute('aria-valuetext',v+' points. '+pwSay(c,v));}
    const s=$('.pw-say',w);if(s){s.textContent=pwSay(c,v);const q=$('.pw-rd',w);if(q)q.textContent=pwRead(c);}else tr.title=r2U(c)+' '+v+': '+pwSay(c,v);});
}
/* the Bridge: the four power gauges become the same blocks, standing up */
function ydHomePower(){const g=$('#gauges');if(!g||g._yd)return;const L=[...g.children].slice(0,4);if(L.length<4)return;g._yd=1;L.forEach((d,i)=>{d.classList.add('pwg');const l=$('.gl',d),h=ydEl('div');d.replaceChildren(h);pwMount(h,{tall:true,only:[R2_CH[i]]});if(l)d.appendChild(l);});}

/* ==== THE SWAP, OUTSIDE ENGINEERING: a part fitted straight from a wreck or a shop plays here, over the window ==== */
function ydTheatre(ix,slotId){
  if(YD.th)ydTheatreEnd();const R=R2.R,f=R.ship.hold[ix],s=ydSlot(slotId);if(!f||!s)return false;
  const box=$('#enc'),pn=box&&$('.panel',box),r=(pn||document.body).getBoundingClientRect(),d=ydEl('div','yd-th');
  Object.assign(d.style,{left:r.left+'px',top:Math.max(0,r.top)+'px',width:r.width+'px',height:Math.min(r.height,innerHeight-Math.max(0,r.top))+'px'});
  d.innerHTML='<div class="yd-cvb"><canvas aria-hidden="true"></canvas><div class="yd-ban"></div></div><h3></h3>';$('h3',d).textContent='FITTING: '+r2U(ydP(f).name);
  d.setAttribute('role','status');d.addEventListener('click',()=>ydTheatrePress());document.body.appendChild(d);
  YD.th={el:d,cv:$('canvas',d),end:performance.now()+9000};YDV.cv=null;YD.ban=null;YD.links=YP.teams(R.ship.fitted,R.ship.offline);
  if(!ydFit(ix,slotId)){YD.th=null;d.remove();r2Render();return false;}
  if(YD.anim)YD.anim.t=-.25;ydStart();return true;
}
/* what went in, what it does, and any link it made: held until you say so */
function ydTheatreCard(A,said){
  const d=YD.th.el,p=ydP(A.f),c=ydEl('div','yd-got'),L=said?Object.keys(YD.links).filter(k=>YD.links[k].length>=2&&p.team===k):[];if($('.yd-got',d))return;$('h3',d).textContent='FITTED';YD.ban=null;$$('.yd-ban',d).forEach(e=>{e.className='yd-ban';});
  c.style.setProperty('--e',ydCol(A.f));const cv=document.createElement('canvas');cv.width=cv.height=24;cv.getContext('2d').drawImage(r2PartIcon(A.f.part),0,0,24,24);const w=ydEl('div');w.append(ydEl('b','',r2U(p.name)),ydEl('span','',p.does));
  if(A.old&&ydP(A.old))w.appendChild(ydEl('small','','Replaces '+ydP(A.old).name+', now in the hold.'));L.forEach(k=>{const n=YD.links[k].length,t=ydEl('em','',ydTeam(k).name+(n>=3?' full set: ':' link: ')+(n>=3?ydTeam(k).three:ydTeam(k).two));t.style.color=PI_TEAM[k][0];w.appendChild(t);});
  const b=ydEl('button','yd-ok','CONTINUE · SPACE');b.type='button';c.append(cv,w,b);d.appendChild(c);
}
/* a press while it is still going in shows the end of it; only the next one closes it */
function ydTheatrePress(){const t=YD.th;if(!t)return;if(!t.hold){if(YD.anim)ydSettle();else ydTheatreEnd();return;}if(performance.now()-t.hold>350)ydTheatreEnd();}
function ydTheatreTick(now){if(YD.th&&now>YD.th.end)ydTheatreEnd();}
function ydTheatreEnd(){const t=YD.th;if(!t)return;if(YD.anim)ydSettle(true);YD.th=null;t.el.remove();YDV.cv=null;YD.ban=null;YD.parts=[];r2Render();}

/* what the loot window, the shop and Cargo say about a part: a row of facts, each one short */
function ydFacts(part){
  const f={part},p=YP.byId[part];if(!p)return null;const L=yx.slotsFor(f),s=L.length?ydBestOf(f,L):null,sh=R2.R.ship,cur=s&&sh.fitted[s.id];
  return {p,team:p.team?ydTeam(p.team).name:null,col:r2PartCol(part),slot:s,cur:cur?ydP(cur):null,curUp:cur&&cur.up!=null?ydP(cur).up[cur.up].name:null,links:s?ydLinkDiff(part,s.id):[],have:Object.keys(sh.fitted).some(k=>sh.fitted[k].part===part)||sh.hold.some(h=>h.part===part)};
}
function ydBestOf(f,L){const a=YD.sel,b=YD.tgt;YD.sel=YD.tgt=null;const r=ydBest(f);YD.sel=a;YD.tgt=b;return r;}
/* a newly earned upgrade is worth saying out loud, once */
function ydReadyWatch(){
  const R=R2.R;if(!R||R.phase==='fight'||R2.voxGrab||!R.ship)return;const N=[];
  Object.keys(R.ship.fitted).forEach(k=>{const f=R.ship.fitted[k];if(ydP(f)&&yx.ready(f)&&!f.told){f.told=1;N.push(ydP(f).name);}});
  if(N.length){r2VoxCard('Upgrade earned',N.map(n=>n+' has learned something. Engineering has two ideas.'),'good');r2Snd('partReady');}
}
window.__YD=YD;YD.t={yx,PW,pwPlan,ydFit,ydFacts,ydTheatre,V:YDV,pos:ydPos,slots:YD_SL};   /* test hook */

/* in Engineering the banner for a new part, a link or an upgrade stays until the next click or key */
['pointerdown','keydown'].forEach(t=>document.addEventListener(t,()=>{if(YD.ban&&!YD.th&&performance.now()-YD.ban.at>500){YD.ban=null;ydBanShow();}},true));
