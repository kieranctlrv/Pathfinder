/* ---------- alert ---------- */
function setAlert(level){
  if(!R2.R||R2.R.phase!=='fight')r2Alert(level);
}

function saveSettings(){try{localStorage.setItem('lcars-settings',JSON.stringify({events:S.set.events,freq:S.set.freq,resp:S.set.resp,mute:S.mute,vol:S.set.vol,amb:S.set.amb,hview:S.homeView,assist:S.set.assist,brace:S.set.brace,shake:S.set.shake,ts:S.set.ts,noflash:S.set.noflash}));}catch(e){}}
function loadSettings(){
  try{
    const j=JSON.parse(localStorage.getItem('lcars-settings')||'null');
    if(j){if(typeof j.events==='boolean')S.set.events=j.events;if(typeof j.mute==='boolean')S.mute=j.mute;if(typeof j.vol==='number')S.set.vol=clamp(j.vol,0,1);if(typeof j.amb==='boolean')S.set.amb=j.amb;if(j.hview==='view'||j.hview==='map')S.homeView=j.hview;if(typeof j.assist==='boolean')S.set.assist=j.assist;if(typeof j.brace==='boolean')S.set.brace=j.brace;if(typeof j.shake==='boolean')S.set.shake=j.shake;if(typeof j.ts==='number')S.set.ts=j.ts;if(typeof j.noflash==='boolean')S.set.noflash=j.noflash;}
  }catch(e){}
}
function setMute(m,silent){
  S.mute=m;const b=$('#p-snd');b.textContent=m?'SOUND OFF':'SOUND ON';b.classList.toggle('on',m);
  if(m)klaxon(false);else{if(!silent)SND.ok();if(S.alert==='red'&&!R2.live)klaxon(true);}
  applyAudio();saveSettings();if(curView==='settings'&&viewUpd)viewUpd();
}
/* ---------- render loop ---------- */
let lastF=performance.now();const acc={planet:0,wf:0,sa:0,vu:0};
function frame(ts){
  const dt=Math.min(.1,(ts-lastF)/1000);lastF=ts;
  S.sweep=(S.sweep+(S.scanning?120:36)*dt*(REDUCED?.5:1))%360;
  acc.planet+=dt;if(acc.planet>.06){drawPlanet(acc.planet);acc.planet=0;}
  acc.wf+=dt;if(acc.wf>.05){drawWF(ts/1000);acc.wf=0;}
  acc.sa+=dt;if(acc.sa>.05){drawSA(ts/1000);acc.sa=0;}
  acc.vu+=dt;if(acc.vu>.14){vuTick(ts);acc.vu=0;}
  if(curView==='helm'){if(S.helmMode==='map')drawMap($('#smap'));else drawStars(dt);}
  else if(curView==='science')r2SciDraw(dt);
  else if(curView==='cargo'&&R2.live)r2HoldDraw(dt);
  else if(curView==='tactical'&&R2.live)r2TacDraw(dt);
  else if(curView==='comms'&&R2.live)r2CommsDraw(dt);
  else if(curView==='library'&&R2.live)r2CodexDraw();
  else if(curView==='home'){if(S.homeView==='view')drawStars(dt,$('#hstars'));else drawMap($('#hmap'));}
  if(R2.live)try{r2HailTick(dt);}catch(e){}
  try{drawHeaderShip(dt);}catch(e){}
  requestAnimationFrame(frame);
}
const shipHM=()=>{const s=Math.floor(S.gt)%86400;return pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60);};
/* ---------- the header's rotating vector Pathfinder ---------- */
const HS={lines:[],dots:[],spin:.7,pitch:.38,acc:0};
(function(){
  const X0=[-1,-.94,-.85,.2,.4,.62,.85,.97,1],R0=[.03,.05,.045,.045,.06,.075,.06,.025,0],A=Math.PI*2;
  const hr=px=>{for(let i=0;i<X0.length-1;i++)if(px<=X0[i+1]){const t=(px-X0[i])/(X0[i+1]-X0[i]);return R0[i]+(R0[i+1]-R0[i])*t;}return 0;};
  for(let k=0;k<10;k++){const a=k/10*A,pl=[];for(let i=0;i<=40;i++){const px=-1+i/20,r=hr(px);pl.push([px,r*Math.cos(a),r*Math.sin(a)]);}HS.lines.push({p:pl,c:'hull'});}
  for(let px=-.9;px<=.95;px+=.1){const r=hr(px),pl=[];for(let j=0;j<=16;j++){const a=j/16*A;pl.push([px,r*Math.cos(a),r*Math.sin(a)]);}HS.lines.push({p:pl,c:'hull'});}
  const RX=.06,RR=.245;
  [-.014,.014].forEach(dx=>{const pl=[];for(let j=0;j<=72;j++){const a=j/72*A;pl.push([RX+dx,RR*Math.cos(a),RR*Math.sin(a)]);}HS.lines.push({p:pl,c:'ring'});});
  for(let j=0;j<20;j++){const a=j/20*A;HS.dots.push({p:[RX,RR*Math.cos(a),RR*Math.sin(a)],c:'node'});}
  [1,-1].forEach(sg=>{
    const oy=sg*.214;
    for(let k=0;k<8;k++){const a=k/8*A,pl=[];for(let i=0;i<=12;i++){const px=-1+i/12*1.06;pl.push([px,oy+.03*Math.cos(a),.03*Math.sin(a)]);}HS.lines.push({p:pl,c:'pod'});}
    [-1,-.8,-.55,-.3,-.05,.06].forEach(px=>{const pl=[];for(let j=0;j<=12;j++){const a=j/12*A;pl.push([px,oy+.03*Math.cos(a),.03*Math.sin(a)]);}HS.lines.push({p:pl,c:'pod'});});
    HS.dots.push({p:[-1.01,oy,0],c:'glow'});
  });
})();
const hexA=(h,a)=>{h=String(h||'#fff').trim();if(h[0]==='#'&&h.length===4)h='#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3];const m=/^#([0-9a-f]{6})$/i.exec(h);if(!m)return 'rgba(255,255,255,'+a+')';const n=parseInt(m[1],16);return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')';};
function drawHeaderShip(dt){
  const c=$('#hship');if(!c||!c.offsetParent)return;
  HS.acc+=dt;if(HS.acc<.033)return;const st=HS.acc;HS.acc=0;
  fit(c);const x=c.getContext('2d'),W=c.width,H=c.height,d=c.dpr;
  HS.spin=REDUCED?.55:HS.spin+st*.42;
  x.clearRect(0,0,W,H);
  x.strokeStyle=hexA(COL.blue,.09);x.lineWidth=d;for(let gx=0;gx<=W;gx+=W/10){x.beginPath();x.moveTo(gx,0);x.lineTo(gx,H);x.stroke();}for(let gy=H*.14;gy<=H;gy+=H*.18){x.beginPath();x.moveTo(0,gy);x.lineTo(W,gy);x.stroke();}
  const cx=W*.5,cy=H*.54,SC=W*.47,cs=Math.cos(HS.spin),sn=Math.sin(HS.spin),cp=Math.cos(HS.pitch),sp=Math.sin(HS.pitch);
  const pr=p=>{const X=p[0]*cs+p[2]*sn,Z=-p[0]*sn+p[2]*cs,Y2=p[1]*cp-Z*sp,Z2=p[1]*sp+Z*cp,s=3.4/(3.4+Z2);return [cx+X*s*SC,cy+Y2*s*SC,Z2];};
  const dr=HS.lines.map(l=>{const pts=l.p.map(pr);let z=0;pts.forEach(q=>z+=q[2]);return {pts:pts,z:z/pts.length,c:l.c};}).sort((a,b)=>b.z-a.z);
  const col={hull:COL.blue,pod:COL.peri,ring:COL.orange};
  dr.forEach(l=>{
    const dp=clamp(1-(l.z+.4)/.8,0,1);
    x.strokeStyle=hexA(col[l.c],.22+.7*dp);x.lineWidth=(l.c==='ring'?1.5:1.1)*d;
    x.beginPath();l.pts.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke();
  });
  const hot=S.engaged&&S.warpEff>=1;
  HS.dots.forEach(o=>{
    const q=pr(o.p),dp=clamp(1-(q[2]+.4)/.8,0,1);
    if(o.c==='node'){x.fillStyle=hexA(COL.orange,.3+.7*dp);x.fillRect(q[0]-1.5*d,q[1]-1.5*d,3*d,3*d);}
    else{x.fillStyle=hot?hexA(COL.orange,.55+.45*dp):hexA(COL.peach,.25+.5*dp);x.beginPath();x.arc(q[0],q[1],(hot?4:2.4)*d,0,Math.PI*2);x.fill();}
  });
}
function openShipView(){SND.tap();S.engTab='structure';if(curView==='engineering')remountView('engineering');else go('engineering');}
function initHeaderShip(){
  const c=$('#hship');if(!c)return;
  c.addEventListener('click',openShipView);
  c.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openShipView();}});
}

function clockTick(){
  r2Hdr();
}
function blinkSquares(){
  const sq=$$('.strip .sq');if(sq.length)vpick(sq).classList.toggle('dim');
  setTimeout(blinkSquares,vrnd(1500,3200));
}

/* ---------- init ---------- */
function init(){
  r2WrapViews();
  S.started=true;
  loadSettings();applyA11y();loadProfile();refreshColors();buildTabs();initOps();initHome();buildStrips();buildOkuda();buildGauges();buildGantt();buildVu();
  renderPData(false);clockTick();setInterval(clockTick,250);initHeaderShip();
  $$('.pill[data-alert]').forEach(p=>p.addEventListener('click',()=>setAlert(p.dataset.alert)));
  $('#p-snd').addEventListener('click',()=>setMute(!S.mute));setMute(S.mute,true);
  $$('.panel[data-go]').forEach(p=>{
    p.addEventListener('click',e=>{if(e.target.closest('button'))return;if(p.dataset.tab)S.missTab=p.dataset.tab;go(p.dataset.go);});
    p.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.target.closest('button')){e.preventDefault();if(p.dataset.tab)S.missTab=p.dataset.tab;go(p.dataset.go);}});
  });
  $('#c-prev').addEventListener('click',()=>{cyclePlanet(-1);SND.tap();});
  $('#c-next').addEventListener('click',()=>{cyclePlanet(1);SND.tap();});
  document.addEventListener('pointerdown',()=>{S.lastAct=Date.now();},true);
  setInterval(homeTick,500);homeTick();
  setInterval(okTick,550);
  setTimeout(function g(){ganttTick();setTimeout(g,rnd(2500,5000));},2500);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(curView==='engineering'&&S.engTab==='structure')remountView('engineering');});
  setTimeout(blinkSquares,2000);
  window.GAME={S:S,RNG:RNG,PROFILE:PROFILE,audio:{FX:FX,mkBus:mkBus}};   /* for tests */
  requestAnimationFrame(frame);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
