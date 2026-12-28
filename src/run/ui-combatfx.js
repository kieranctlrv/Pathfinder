/* ==== COMBAT GRAPHICS, part 1: the pixel stage and weapon effects ====
   Two canvases on the combat stage, both a 320 x 180 pixel buffer (3 stage units a pixel) scaled up with hard edges and
   laid out like the stage SVG (viewBox 960 x 540, "meet"): a backdrop under the ships, and an effects layer above them.
   Each played step (r2Fx) becomes an effect: our weapons each fire in their own way (CF_LOOK in ui-cfkit.js: beams, lightning, a needle, a charged lance, torpedoes, ion, fire, seekers, flak), enemy lances are continuous beams (ragged red for the Wreckers, clean violet for the Cordon), broadsides
   are a ripple of shells. Shields shimmer when they take a hit; hull hits throw sparks and debris; big hits shake. */
const CF={live:[],stop:0,flare:-9,blink:-9,decoy:null,bg:null,cv:null,ev:null,raf:0,parts:[],stars:null,sec:1,shake:null,wrap:null,clk:0,real:0};   /* clk: the stage's own clock, in seconds; it runs faster while a round plays quickly, and stops for a moment when something heavy lands */
const CF_HOT=['#fff1c2','#ffcd75','#ef7d57','#b13e53'];
const CF_U=3,CF_W=320,CF_H=180;
const CF_SKY={K:['#0d0610','#3a1320','#6b2a22'],1:['#0b1024','#1a2a55','#253a78'],2:['#06171b','#123c3e','#1c5a58'],3:['#110a1a','#2e1a3e','#47285c'],4:['#0c0d12','#262a33','#3a3f4c'],5:['#170709','#3e1416','#5c2020']};

/* called by r2Stage: a backdrop first, the effects layer once the ships are in */
function cfBack(wrap){
  const c=el('canvas','cf-bg');c.setAttribute('aria-hidden','true');wrap.insertBefore(c,wrap.firstChild);CF.bg=c;CF.wrap=wrap;
  const f=R2.R&&R2.R.fight;CF.sec=f&&bossFoe(f.enemyId)?'K':(R2.R&&R2.R.sector)||1;cfLoop();
}
function cfFront(wrap,f,v,D,fx,ep,fsz,wn){
  const c=el('canvas','cf-fx');c.setAttribute('aria-hidden','true');wrap.appendChild(c);CF.cv=c;
  const key=fx&&R2.busy?R2.feedN+'|'+(f.seed||'')+'|'+(v.turn||0):null;
  if(fx&&key&&(!CF.ev||CF.ev.key!==key))cfStart(key,f,v,D,fx,ep,fsz,wn);
  else if(!fx&&!R2.busy&&!(CF.ev&&CF.clk-CF.ev.t0<1.2))CF.ev=null;   /* never cut a shot still in flight */
}
/* stage units → buffer pixels */
const cfB=p=>[p[0]/CF_U,p[1]/CF_U];

/* where each kind of part sits on the Pathfinder, for sparks and smoke (stage units from her centre) */
const CF_AT={drive:[-138,-4],thrusters:[-96,-34],bay:[-92,26],reactor:[-30,0],shields:[8,-44],plating:[40,8],sensors:[136,2],sickbay:[96,16],w1:[72,-30],w2:[72,30],w3:[-58,-34],w4:[-58,34]};
const cfAt=sl=>{const q=CF_AT[cfNSlot(sl)]||[0,0];return [R2_ST.cx+q[0],R2_ST.cy+q[1]];};
/* one step of the round becomes things in flight. Older shots keep flying: a volley overlaps */
function cfStart(key,f,v,D,fx,ep,fsz,wn){
  const def=RD.ENEMIES[f.enemyId]||{},S0=R2_ST,E=TL.foe&&!TL.broke?[TL.foe.x*CF_U,TL.foe.y*CF_U]:[ep[0],ep[1]],t0=CF.clk,us=[S0.cx,S0.cy];
  const ev={key,t0,items:[],fsz,ep:E};CF.ev=ev;
  const killing=v.over==='won'&&D.eh<=0,big=fx.big||0,add=o=>{ev.items.push(o);return o;};
  const arcPt=a=>r2Pt(R2_ARCANG[a]||0,S0.rx,S0.ry);
  if(fx.beam==='you'&&fx.slot){
    const a=wn[Math.max(0,cfIx(fx.slot))],shield=!!(fx.d&&fx.d.es),hull=!!(fx.d&&fx.d.eh),k=fx.look||(fx.kin?'torp':'pulse'),L=fx.flashAt||.26;
    const aim=[E[0]-30*fsz+(Math.random()*24-12)*fsz,E[1]+(Math.random()*20-10)*fsz],b={from:a,to:aim,miss:!!fx.miss,shield,hull,big};
    if(k==='pulse')for(let i=0;i<3;i++)add(Object.assign({},b,{k:'bolt',to:[aim[0]+(i-1)*9,aim[1]+(i-1)*7],t:i*.08,dur:.26,hull:hull&&i===2,kill:killing&&i===2}));
    else if(k==='flak')for(let i=0;i<9;i++)add(Object.assign({},b,{k:'frag',i,to:[aim[0]+(Math.random()*120-60)*fsz,aim[1]+(Math.random()*90-45)*fsz],t:.02+i*.022,dur:L-.02,hull:hull&&i===8,kill:killing&&i===8}));
    else if(/^(torp|ion|burn|seek)$/.test(k))add(Object.assign(b,{k:'torp',look:k,t:0,dur:L,kill:killing}));
    else add(Object.assign(b,{k:'ray',look:k,t:0,land:L,dur:k==='heavy'?L+.42:k==='needle'?.22:k==='arc'?.42:.46,jump:fx.jump||k==='arc'&&shield,kill:killing}));
  }
  if(fx.beam==='foe'&&fx.arc){
    let tp=arcPt(fx.arc);const G=TL.guns,src=G?G.nose:[E[0]-70*fsz,E[1]+4*fsz];
    if(fx.miss){const d=fx.decoy?cfDecoyAt():null;if(d)tp=d;else{const vx=tp[0]-src[0],vy=tp[1]-src[1],l=Math.hypot(vx,vy)||1,o=us[1]>tp[1]?-1:1;tp=[src[0]+vx/l*900-vy/l*170*o,src[1]+vy/l*900+vx/l*170*o];}}
    if(fx.decoy)CF.decoy={t:t0,hit:0};
    if(fx.kin)for(let i=0;i<(fx.heavy?10:6);i++){const o=(i%6-2.5)*22*fsz;add({k:'shell',i,wide:fx.miss&&!fx.decoy,from:G?G.g[i%6]:[E[0]+o,E[1]+(i%2?8:-8)*fsz],to:[tp[0]+(Math.random()*30-15),tp[1]+(Math.random()*24-12)],t:i*(fx.heavy?.045:.06),dur:.28});}
    else add({k:'beam',from:src,to:tp,t:0,dur:.45,wide:fx.miss&&!fx.decoy,heavy:fx.heavy,ragged:def.faction==='Wreckers',warden:bossFoe(def.id)});
  }
  if(fx.decoy&&!fx.beam&&CF.decoy){CF.decoy.hit=t0;const p=cfDecoyAt();cfBoom(p,.9);cfSparks(p,22,['#b3a7ff','#73eff7','#f4f4f4'],1.3,.6);}
  if(fx.hitYou&&fx.arc)add({k:'impact',at:arcPt(fx.arc),t:0,shield:!!(fx.d&&fx.d.ap),hull:!!(fx.d&&fx.d.ph),you:1,big});
  if(fx.pop&&fx.arc)cfPopArc(fx.arc);
  if(fx.foePop)cfPopFoe(E,fsz);
  if(fx.wall&&fx.arc)add({k:'wall',arc:fx.arc,t:0,dur:.5,c:fx.wall>1?'#a7f070':'#ffcd75'});
  if(fx.ko){const p=cfAt(fx.ko);cfBoom(p,1);cfSparks(p,26,['#fff1c2','#ffcd75','#f0506e'],1.5,.7);cfDebris(p,10);cfShake(7,320);cfStop(.06);}
  if(fx.fixed)cfSparks(cfAt(fx.fixed),14,['#a7f070','#f4f4f4'],.8,.6);
  if(fx.mend){if(fx.arc){const q=TL_ARC[fx.arc];for(let i=0;i<10;i++){const g=(q[0]+(q[1]-q[0])*i/9)*Math.PI/180;cfRise([S0.cx+Math.cos(g)*S0.rx,S0.cy-Math.sin(g)*S0.ry],'#73eff7');}}else for(let i=0;i<14;i++)cfRise([S0.cx+Math.random()*260-130,S0.cy+Math.random()*40-10],'#a7f070');}
  if(fx.ignite){for(let i=0;i<4;i++)cfBoom([E[0]+(Math.random()*110-55)*fsz,E[1]+(Math.random()*44-22)*fsz],.8,i*.07);cfSparks(E,30,['#fff1c2','#ffcd75','#ef7d57','#b13e53'],1.5,.7);CF.flare=t0;}
  if(fx.burn){cfSparks(E,16,['#ffcd75','#ef7d57','#b13e53'],1.1,.6);cfBoom([E[0]+(Math.random()*60-30)*fsz,E[1]],.7);CF.flare=t0;}
  if(fx.scan)add({k:'sweep',at:E,t:0,dur:.6,fsz});
  if(fx.charged){for(let i=0;i<4;i++){const w=v.weapons.find(q=>q.slot===cfSl(i));if(w&&!cfKin(f,w.slot))add({k:'zap',from:[S0.cx+(Math.random()*200-100),S0.cy-S0.ry],to:wn[i],t:i*.05,dur:.34,c:'#73eff7'});}}
  if(fx.back){const by=fx.back;if(by==='arc')add({k:'zap',from:[E[0]-40*fsz,E[1]-30],to:[E[0]+50*fsz,E[1]+20],t:0,dur:.35,c:'#73eff7'});
    else if(by==='surge'||by==='static')for(let i=0;i<3;i++)add({k:'zap',from:by==='surge'?arcPt('fore'):[S0.cx+136,S0.cy],to:[E[0]+(i-1)*40*fsz,E[1]+(i-1)*16],t:i*.05,dur:.32,c:'#73eff7'});
    else if(by==='slag')cfSparks(E,22,['#ffcd75','#ef7d57'],1.3,.5);
    else add({k:'bolt',from:arcPt('fore'),to:E,t:0,dur:.2,c:'#a7f070',hull:1});cfShake(3,160);}
  if(fx.link)cfLink(fx,ev,E,fsz,wn,add);
  if(fx.dip)CF.blink=0;
  ev.items.forEach(it=>{it.done=false;it.t0=t0;it.fsz=fsz;it.ep=E;});CF.live=(CF.live||[]).filter(it=>t0-it.t0<2.5).concat(ev.items);
  cfLoop();
}
/* ---- a team link going off: each team does it in its own way ---- */
function cfLink(fx,ev,E,fsz,wn,add){
  const S0=R2_ST;
  if(fx.link==='storm'){for(let i=0;i<7;i++){const g=(i/7*2-.5)*Math.PI;add({k:'zap',from:[S0.cx+Math.cos(g)*S0.rx,S0.cy-Math.sin(g)*S0.ry],to:fx.n3>=3&&fx.arc?r2Pt(R2_ARCANG[fx.arc],S0.rx,S0.ry):wn[i%2],t:i*.06,dur:.4,c:i%2?'#73eff7':'#c2fbff'});}add({k:'flash',c:'115,239,247',t:0,dur:.25});}
  else if(fx.link==='ember'){for(let i=0;i<9;i++)cfBoom([E[0]+(Math.random()*170-85)*fsz,E[1]+(Math.random()*60-30)*fsz],1+Math.random(),i*.06);cfSparks(E,40,['#fff1c2','#ffcd75','#ef7d57'],1.8,.9);add({k:'flash',c:'239,125,87',t:0,dur:.3});CF.flare=ev.t0;}
  else if(fx.link==='ghost'){CF.blink=ev.t0;add({k:'flash',c:'179,167,255',t:0,dur:.25});for(let i=0;i<20;i++)cfRise([S0.cx+Math.random()*300-150,S0.cy+Math.random()*60-30],'#b3a7ff');}
  else if(fx.link==='bulwark'){Object.keys(TL_ARC).forEach((a,i)=>add({k:'wall',arc:a,t:i*.07,dur:.75,c:'#a7f070'}));add({k:'flash',c:'167,240,112',t:0,dur:.2});cfShake(4,200);}
  else add({k:'flash',c:'255,205,117',t:0,dur:.25});
}
const cfDecoyAt=()=>[R2_ST.cx-40,R2_ST.cy+R2_ST.ry+74];
/* a held breath when something heavy lands: the whole stage stops for a few frames */
function cfStop(sec){if(!REDUCED)CF.stop=Math.max(CF.stop||0,sec/cfRate());}

/* ---- particles and impacts ---- */
function cfSparks(at,n,cols,spd,life){if(REDUCED)n=Math.ceil(n/3);const b=cfB(at);for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=(.3+Math.random())*spd;CF.parts.push({x:b[0],y:b[1],vx:Math.cos(a)*s*1.5,vy:Math.sin(a)*s*1.5,life:life*(.6+Math.random()*.8),age:0,c:cols[i%cols.length],sz:i%3?1:2});}}
function cfDebris(at,n){const b=cfB(at);for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=.15+Math.random()*.5;CF.parts.push({x:b[0],y:b[1],vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1.2+Math.random(),age:0,c:i%2?'#566c86':'#94b0c2',sz:i%3?1:2});}}
function cfSmoke(p){const b=cfB(p);CF.parts.push({x:b[0]+Math.random()-.5,y:b[1]+Math.random()-.5,vx:(Math.random()-.5)*.1,vy:(Math.random()-.5)*.1,life:.7,age:0,c:Math.random()<.5?'#566c86':'#94b0c2',sz:2,smoke:1});}
function cfRise(at,c){const b=cfB(at);CF.parts.push({x:b[0],y:b[1],vx:0,vy:-.35-Math.random()*.3,life:.6+Math.random()*.4,age:-Math.random()*.2,c,sz:2,rise:1});}
/* shields going: the arc bursts outward in shards */
function cfPopArc(a){const A=TL_ARC[a];if(!A)return;for(let i=0;i<34;i++){const g=(A[0]+(A[1]-A[0])*i/33)*Math.PI/180,x=Math.cos(g),y=-Math.sin(g),v=.7+Math.random()*1.3;CF.parts.push({x:(R2_ST.cx+x*R2_ST.rx)/CF_U,y:(R2_ST.cy+y*R2_ST.ry)/CF_U,vx:x*v,vy:y*v,life:.5+Math.random()*.5,age:0,c:i%3?'#41c8dc':'#c2fbff',sz:i%2?3:2});}cfShake(7,280);cfStop(.05);}
function cfPopFoe(E,fsz){const id=TL.sc.id,rx=tlW(id)*.55,ry=tlW(id)*.37;for(let i=0;i<60;i++){const g=i/60*Math.PI*2,x=Math.cos(g),y=Math.sin(g),v=.6+Math.random()*1.4;CF.parts.push({x:E[0]/CF_U+x*rx,y:E[1]/CF_U+y*ry,vx:x*v,vy:y*v,life:.5+Math.random()*.5,age:0,c:i%3?'#41c8dc':'#f4f4f4',sz:i%2?3:2});}CF.parts.push({ring:1,x:E[0]/CF_U,y:E[1]/CF_U,age:0,life:.45,r:rx*1.5});cfShake(5,240);cfStop(.05);}
function cfBoom(at,size,t){CF.parts.push({boom:1,x:cfB(at)[0],y:cfB(at)[1],age:-(t||0),life:.3+.18*size,r:8*size});CF.parts.push({ring:1,x:cfB(at)[0],y:cfB(at)[1],age:-(t||0),life:.5,r:20*size});}
function cfShake(px,ms){if(REDUCED||!CF.wrap||!CF.wrap.animate)return;const k=[];for(let i=0;i<6;i++)k.push({transform:'translate('+((Math.random()*2-1)*px).toFixed(1)+'px,'+((Math.random()*2-1)*px).toFixed(1)+'px)'});k.push({transform:'translate(0,0)'});try{CF.wrap.animate(k,{duration:ms,easing:'linear'});}catch(_){}}
function cfLand(it,at,fsz){
  if(it.miss)return;const B=it.big||0;
  if(it.you){if(it.shield)CF.parts.push({shimmer:1,you:1,at:cfB(at),age:0,life:.5});
    if(it.hull||!it.shield){cfBoom(at,.8+B*.7);cfSparks(at,20+B*16,['#ffcd75','#ef7d57','#fff1c2'],1.2+B*.4,.5);cfDebris(at,6+B*6);cfShake(5+B*5,280+B*140);if(B)cfStop(.05+B*.035);if(B)CF.live.push({k:'flash',c:'240,80,110',t:0,dur:.22,t0:CF.clk});}return;}
  if(it.shield)CF.parts.push({shimmer:1,at:cfB(it.ep),rx:tlW(TL.sc.id)*.55+3,ry:tlW(TL.sc.id)*.37+3,hit:cfB(at),age:0,life:.4});
  if(it.k==='torp'){
    if(it.look==='ion'){cfBoomC(at,1.2,['#ffffff','#73eff7','#41a6f6','#29366f']);cfSparks(at,24,['#ffffff','#73eff7','#41a6f6'],1.6,.5);for(let i=0;i<4;i++)CF.live.push({k:'zap',from:at,to:[it.ep[0]+(Math.random()*200-100)*fsz,it.ep[1]+(Math.random()*110-55)*fsz],t:0,dur:.35,c:'#73eff7',t0:CF.clk});}
    else if(it.look==='burn'){cfBoom(at,1.6);for(let i=0;i<3;i++)cfBoom([at[0]+(Math.random()*70-35)*fsz,at[1]+(Math.random()*40-20)*fsz],.9,.05+i*.06);cfSparks(at,34,['#fff1c2','#ffcd75','#ef7d57','#b13e53'],1.3,.9);}
    else{cfBoom(at,1.4+B*.5);cfSparks(at,18+B*10,['#fff1c2','#ffcd75','#ef7d57','#b13e53'],1.4,.5);}
    cfShake(6+B*2,300);cfStop(.035+B*.03);}
  else if(it.k==='frag'){cfBoom(at,.45);cfSparks(at,3,['#ffcd75','#94b0c2'],1,.3);if(it.i===8)cfShake(5,260);}
  else if(it.k==='ray'&&it.look==='heavy'){cfBoom(at,1.5+B*.4);CF.parts.push({ring:1,x:cfB(at)[0],y:cfB(at)[1],age:0,life:.45,r:34});cfSparks(at,30,['#ffffff','#73eff7','#ffcd75'],2,.6);if(it.hull)cfDebris(at,8);cfShake(9,380);cfStop(.09);}
  else if(it.k==='ray'&&it.look==='scorch'){cfBoom(at,.9+B*.4);cfSparks(at,22,['#fff1c2','#ffcd75','#ef7d57'],1.2,.7);if(B)cfStop(.04);}
  else if(it.k==='ray'&&it.look==='needle'){cfSparks(at,14,['#ffffff','#b3a7ff'],1.8,.35);cfSparks([at[0]+70*fsz,at[1]-20],8,['#ffffff','#b3a7ff'],1.6,.3);}
  else if(it.hull||!it.shield){cfBoom(at,.55+B*.5);cfSparks(at,12+B*10,['#ffcd75','#ef7d57','#f4f4f4'],1.1,.4);cfDebris(at,3+B*3);if(B){cfShake(3+B*3,240);cfStop(.03+B*.03);}}
  if(it.jump)for(let i=0;i<4;i++)CF.live.push({k:'zap',from:at,to:[it.ep[0]+Math.cos(i*1.7)*tlW(TL.sc.id)*.55*CF_U,it.ep[1]+Math.sin(i*1.7)*tlW(TL.sc.id)*.37*CF_U],t:i*.04,dur:.3,c:'#c2fbff',t0:CF.clk});
  if(it.kill){tlKill();const E=it.ep;for(let i=0;i<5;i++)cfBoom([E[0]+(Math.random()*160-80)*fsz,E[1]+(Math.random()*70-35)*fsz],1.2+Math.random(),i*.12);cfDebris(E,26);cfSparks(E,30,['#fff1c2','#ffcd75','#ef7d57'],1.8,.8);CF.live.push({k:'flash',c:'255,241,194',t:0,dur:.35,t0:CF.clk});cfShake(9,600);cfStop(.16);}
}
function cfBoomC(at,size,pal){CF.parts.push({boom:1,pal,x:cfB(at)[0],y:cfB(at)[1],age:0,life:.3+.18*size,r:8*size});CF.parts.push({ring:1,x:cfB(at)[0],y:cfB(at)[1],age:0,life:.5,r:22*size});}
/* a jagged line of lightning, new every few frames */
function cfZap(x,A,B,c,now,w){const n=Math.max(3,Math.round(Math.hypot(B[0]-A[0],B[1]-A[1])/9)),st=REDUCED?0:Math.floor(now*22);let p=A;for(let i=1;i<=n;i++){const u=i/n,j=i===n?0:7,h=k=>{const q=Math.sin((i*37.7+k*91.3+st*17.1+A[0])*12.9898)*43758.5453;return q-Math.floor(q)-.5;},q=[A[0]+(B[0]-A[0])*u+h(1)*j,A[1]+(B[1]-A[1])*u+h(2)*j];tlLine(x,p,q,c,1);if(w)tlLine(x,[p[0],p[1]+1],[q[0],q[1]+1],'#ffffff',1);p=q;}}
/* our lances, one look each. u: seconds since it fired */
function cfRay(x,it,A,B,lt,now){
  const k=it.look,L=it.land;let E=B;if(it.miss)E=[A[0]+(B[0]-A[0])*2.1,A[1]+(B[1]-A[1])*2.1-26];
  const dx=E[0]-A[0],dy=E[1]-A[1],n=Math.ceil(Math.hypot(dx,dy)),ux=dx/n,uy=dy/n,out=Math.max(0,1-Math.max(0,lt-(it.dur-.14))/.14);
  const bar=(w,glow,core,wob)=>{for(let i=0;i<=n;i++){const o=wob?Math.sin(i*.35-now*30)*wob:0,px=Math.round(A[0]+ux*i-uy*o),py=Math.round(A[1]+uy*i+ux*o);x.globalAlpha=out*.35;x.fillStyle=glow;x.fillRect(px,py-w,1,w*2+1);x.globalAlpha=out;x.fillRect(px,py-(w>>1),1,w+1);x.fillStyle=core;x.fillRect(px,py-(w>>2),1,Math.max(1,(w>>1)+1));}x.globalAlpha=1;};
  if(k==='heavy'){
    if(lt<L){const u=lt/L,r=Math.round(2+u*6);for(let i=0;i<9;i++){const a=i*2.4+now*3,q=20*(1-((now*2+i*.13)%1));tlR(x,A[0]+Math.cos(a)*q,A[1]+Math.sin(a)*q,2,2,i%2?'#73eff7':'#ffffff');}for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const d=Math.hypot(i,j)/r;if(d<=1)tlR(x,A[0]+i,A[1]+j,1,1,d<.5?'#ffffff':'#73eff7');}return;}
    bar(9,'#41a6f6','#ffffff',0);tlR(x,A[0]-5,A[1]-5,10,10,'#ffffff');
  }else if(k==='needle'){const v=lt<.09||lt>.12;if(v){tlLine(x,A,[E[0]+(it.miss?0:34),E[1]-(it.miss?0:8)],'#b3a7ff',1);tlLine(x,[A[0],A[1]+1],[E[0]+(it.miss?0:34),E[1]+1-(it.miss?0:8)],'#ffffff',1);}}
  else if(k==='arc'){cfZap(x,A,E,'#73eff7',now,1);cfZap(x,[A[0],A[1]+2],E,'#41a6f6',now+7,0);}
  else if(k==='scorch'){bar(5,'#ef7d57','#fff1c2',1.4);if(!REDUCED)for(let i=0;i<2;i++){const q=Math.random()*n;CF.parts.push({x:A[0]+ux*q,y:A[1]+uy*q,vx:0,vy:-.3,life:.35,age:0,c:Math.random()<.5?'#ffcd75':'#ef7d57',sz:2});}}
  else{bar(4,'#41a6f6','#f4f4f4',0);const s=((now*140)%14);for(let i=s;i<n;i+=14)tlR(x,A[0]+ux*i-1,A[1]+uy*i-1,3,3,'#c2fbff');}
  if(lt<.1){tlR(x,A[0]-3,A[1]-3,6,6,k==='scorch'?'#ffcd75':'#c2fbff');tlR(x,A[0]-1,A[1]-1,3,3,'#ffffff');}
  if(!it.miss&&lt>=L&&k!=='needle'&&Math.random()<.6)cfSparks([B[0]*CF_U,B[1]*CF_U],2,k==='scorch'?['#ffcd75','#ef7d57']:['#c2fbff','#ffffff'],1.3,.3);
}

/* ---- the loop: backdrop drift, live projectiles, particles ---- */
function cfLoop(){if(CF.raf)return;const step=()=>{CF.raf=0;const live=(CF.bg&&document.contains(CF.bg))||(CF.cv&&document.contains(CF.cv));if(!live){CF.parts=[];CF.live=[];return;}CF.raf=requestAnimationFrame(step);const rn=performance.now()/1000,dt=Math.min(.25,Math.max(0,rn-CF.real))*(R2.busy?cfRate():1);CF.real=rn;if(CF.stop>0){CF.stop-=dt;return;}CF.clk+=dt;try{cfDraw(CF.clk,dt);}catch(err){CF.parts=[];if(window.console)console.warn('combat fx',err);}};CF.real=performance.now()/1000;CF.raf=requestAnimationFrame(step);}
function cfFit(c){const d=window.devicePixelRatio||1,w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(!w||!h)return null;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}const s=Math.min(w/960,h/540);return {w,h,s,ox:(w-960*s)/2,oy:(h-540*s)/2};}
function cfBuf(k){CF[k]=CF[k]||(()=>{const b=document.createElement('canvas');b.width=CF_W;b.height=CF_H;return b;})();return CF[k];}
function cfDraw(now,dt){
  /* backdrop */
  if(CF.bg&&document.contains(CF.bg)){const m=cfFit(CF.bg);if(m){const b=cfBuf('bgb'),x=b.getContext('2d'),sky=CF_SKY[CF.sec]||CF_SKY[1];
    if(CF.bgSec!==CF.sec){CF.bgSec=CF.sec;let s=(CF.sec==='K'?6:CF.sec)*977;const r=()=>(s=(s*16807)%2147483647)/2147483647;CF.stars=[];for(let i=0;i<260;i++)CF.stars.push({x:r()*CF_W,y:r()*CF_H,z:r()<.7?1:r()<.9?2:3,tw:r()*6});
      const nb=cfBuf('neb'),n=nb.getContext('2d');n.clearRect(0,0,CF_W,CF_H);for(let yy=0;yy<CF_H;yy++)for(let xx=0;xx<CF_W;xx++){const nx=xx/CF_W,ny=yy/CF_H,v=Math.exp(-((nx-.78)**2/.07+(ny-.3)**2/.06))*.9+Math.exp(-((nx-.15)**2/.05+(ny-.85)**2/.04))*.6,th=(TT_BAYER[yy%4][xx%4]+.5)/16,l=v*2.1-th;if(l>1.05){n.fillStyle=sky[2];n.fillRect(xx,yy,1,1);}else if(l>.45){n.fillStyle=sky[1];n.fillRect(xx,yy,1,1);}}}
    x.fillStyle=sky[0];x.fillRect(0,0,CF_W,CF_H);x.drawImage(CF.neb,0,0);
    CF.stars.forEach(s=>{s.x-=.02*s.z;if(s.x<0)s.x+=CF_W;const tw=(Math.sin(now*1.6+s.tw)+1)/2;x.fillStyle=s.z===3?'#f4f4f4':s.z===2?(tw>.5?'#94b0c2':'#566c86'):'#333c57';x.fillRect(Math.round(s.x),Math.round(s.y),1,1);});
    if(CF.sec==='K')for(let i=0;i<34;i++){const q=(now*(.03+(i%5)*.012)+i*.137)%1;x.fillStyle=i%3?'#6b2a22':'#ffcd75';x.fillRect(Math.round((i*53.7+Math.sin(now*.6+i)*8)%CF_W),Math.round(CF_H*(1-q)),1,i%4?1:2);}   /* Kael's space: embers going up */
    const X=CF.bg.getContext('2d');X.imageSmoothingEnabled=false;X.fillStyle=sky[0];X.fillRect(0,0,m.w,m.h);const cs=Math.max(m.w/CF_W,m.h/CF_H);X.drawImage(b,(m.w-CF_W*cs)/2,(m.h-CF_H*cs)/2,CF_W*cs,CF_H*cs);}}
  /* effects */
  if(!(CF.cv&&document.contains(CF.cv)))return;
  const m=cfFit(CF.cv);if(!m)return;
  const b=cfBuf('fxb'),x=b.getContext('2d');x.clearRect(0,0,CF_W,CF_H);
  tlDraw(x,now,dt);   /* both ships, the arcs and the tells (ui-tells.js) */
  CF.live=(CF.live||[]).filter(it=>now-it.t0-it.t<(it.dur||0)*(it.miss||it.wide?1.7:1)+.2||!it.done&&/^(bolt|torp|shell|frag|ray)$/.test(it.k));
  {
    CF.live.slice().forEach(it=>{
      const lt=now-it.t0-it.t;if(lt<0)return;
      if(it.k==='impact'){if(!it.done){it.done=true;cfLand(it,it.at,it.fsz);}return;}
      if(it.k==='flash'){it.done=true;if(lt<it.dur&&!REDUCED&&!document.body.classList.contains('noflash')){x.fillStyle='rgba('+it.c+','+(.38*(1-lt/it.dur)).toFixed(2)+')';x.fillRect(0,0,CF_W,CF_H);}return;}
      if(it.k==='sweep'){it.done=true;if(lt<it.dur){const u=lt/it.dur,X0=it.at[0]/CF_U,w=tlW(TL.sc.id)*.62,yy=it.at[1]/CF_U,Xs=X0-w+2*w*u;for(let j=-34;j<=34;j++)if((j+Math.floor(now*30))%3)tlR(x,Xs+Math.abs(j)*.12,yy+j,2,1,'#73eff7');tlR(x,Xs-10*u,yy,10*u,1,'#c2fbff');}return;}
      if(it.k==='wall'){it.done=true;if(lt>it.dur)return;const Q=TL_ARC[it.arc],u=Math.min(1,lt/.12),al=lt>it.dur-.2?(it.dur-lt)/.2:1,S0=R2_ST;x.globalAlpha=Math.max(0,al);for(let i=0;i<7;i++){const g=(Q[0]+(Q[1]-Q[0])*(i+.5)/7)*Math.PI/180,r=1.1+.12*(1-u),px=(S0.cx+Math.cos(g)*S0.rx*r)/CF_U,py=(S0.cy-Math.sin(g)*S0.ry*(r+.04))/CF_U;tlR(x,px-4,py-4,9,9,'#1a1c2c');tlR(x,px-3,py-3,7,7,it.c);tlR(x,px-3,py-3,7,2,'#ffffff');tlR(x,px-3,py+2,7,2,'#566c86');}x.globalAlpha=1;return;}
      if(it.k==='zap'){it.done=true;if(lt<it.dur)cfZap(x,cfB(it.from),cfB(it.to),it.c,now+it.t*9,lt<it.dur*.5);return;}
      const p=Math.min(1,lt/it.dur),A=cfB(it.from),Bt=cfB(it.to);
      if(it.k==='ray'){if(lt>=it.land&&!it.done){it.done=true;cfLand(it,it.to,it.fsz);}if(lt<it.dur)cfRay(x,it,A,Bt,lt,now);return;}
      if(it.k==='frag'){if(p<1||it.miss&&lt<it.dur*1.5){const q=it.miss?lt/it.dur*1.4:p,hx=A[0]+(Bt[0]-A[0])*q,hy=A[1]+(Bt[1]-A[1])*q-Math.sin(Math.min(1,q)*Math.PI)*6;tlR(x,hx-1,hy-1,3,3,it.i%2?'#ffcd75':'#f4f4f4');tlR(x,hx-4,hy,3,1,'#566c86');}if(p>=1&&!it.done){it.done=true;cfLand(it,it.to,it.fsz);}return;}
      if(it.k==='bolt'){
        let tx=Bt[0],ty=Bt[1];if(it.miss){tx=A[0]+(Bt[0]-A[0])*2.2;ty=A[1]+(Bt[1]-A[1])*2.2-10;}
        const pp=it.miss?p:p,hx=A[0]+(tx-A[0])*pp,hy=A[1]+(ty-A[1])*pp,dx=tx-A[0],dy=ty-A[1],dl=Math.hypot(dx,dy)||1;
        if(p<1||it.miss&&lt<it.dur*1.6){for(let i=0;i<11;i++){const bx=Math.round(hx-dx/dl*i),by=Math.round(hy-dy/dl*i);x.fillStyle=i<3?'#ffffff':it.c||(i<7?'#73eff7':'#41a6f6');x.fillRect(bx,by,1,i<8?2:1);if(i<5){x.fillStyle='rgba(115,239,247,.35)';x.fillRect(bx,by-1,1,4);}}}
        if(p>=1&&!it.done){it.done=true;cfLand(it,it.to,it.fsz);}
        if(lt<.07){x.fillStyle='#c2fbff';x.fillRect(Math.round(A[0])-2,Math.round(A[1])-2,5,5);x.fillStyle='#ffffff';x.fillRect(Math.round(A[0])-1,Math.round(A[1])-1,3,3);}
      }else if(it.k==='torp'){
        const tt=it.miss?Math.min(1.5,lt/it.dur):p,cx=(A[0]+Bt[0])/2,cy=Math.min(A[1],Bt[1])-22,
          q=u=>[(1-u)*(1-u)*A[0]+2*(1-u)*u*cx+u*u*Bt[0],(1-u)*(1-u)*A[1]+2*(1-u)*u*cy+u*u*Bt[1]+(it.look==='seek'?Math.sin(u*17)*9*Math.sin(Math.min(1,u)*Math.PI):0)],h=q(tt),h2=q(Math.max(0,tt-.04)),nc={ion:'#41c8dc',burn:'#ffcd75',seek:'#a99bff'}[it.look]||'#b13e53',tail=it.look==='ion'?['#ffffff','#73eff7','#41a6f6','#29366f']:it.look==='seek'?['#ffffff','#d6ceff','#a99bff','#46407a']:['#fff1c2','#ffcd75','#ef7d57','#b13e53'];
        if(tt<1||it.miss&&tt<1.5){if(it.look==='burn'&&!REDUCED)cfSparks([h2[0]*CF_U,h2[1]*CF_U],1,['#ffcd75','#ef7d57'],.5,.4);if(it.look==='ion')cfZap(x,[h[0]-6,h[1]-6],[h[0]+6,h[1]+6],'#73eff7',now,0);cfSmoke([h2[0]*CF_U,h2[1]*CF_U]);cfSmoke([h2[0]*CF_U-4,h2[1]*CF_U+2]);const ang=Math.atan2(h[1]-h2[1],h[0]-h2[0]),ux=Math.cos(ang),uy=Math.sin(ang),hx=Math.round(h[0]),hy=Math.round(h[1]),fl=Math.random()<.5;
          for(let i=0;i<9;i++){const px=Math.round(hx-ux*(5+i)),py=Math.round(hy-uy*(5+i));x.fillStyle=i<2?tail[0]:i<5?(fl?tail[1]:tail[2]):tail[3];const th=i<3?3:i<6?2:1;x.fillRect(px-(th>>1),py-(th>>1),th,th);}
          for(let i=-5;i<=4;i++){const px=Math.round(hx+ux*i),py=Math.round(hy+uy*i);x.fillStyle=i>2?nc:'#f4f4f4';x.fillRect(px-1,py-1,3,3);x.fillStyle=i>2?tail[1]:'#94b0c2';x.fillRect(px,py+1,1,1);}
          x.fillStyle='rgba(255,205,117,.3)';x.fillRect(hx-6,hy-1,13,3);x.fillRect(hx-1,hy-6,3,13);}
        if(p>=1&&!it.done){it.done=true;cfLand(it,it.to,it.fsz);}
      }else if(it.k==='shell'){
        if(lt<.08){x.fillStyle='#ffcd75';x.fillRect(Math.round(A[0])-2,Math.round(A[1])-2,5,5);x.fillStyle='#fff1c2';x.fillRect(Math.round(A[0])-1,Math.round(A[1])-1,3,3);}
        if(p<1){const hx=A[0]+(Bt[0]-A[0])*p,hy=A[1]+(Bt[1]-A[1])*p;x.fillStyle='#fff1c2';x.fillRect(Math.round(hx),Math.round(hy),3,2);x.fillStyle='#ef7d57';x.fillRect(Math.round(hx)+3,Math.round(hy),2,2);}
        else if(!it.done){it.done=true;if(it.wide)return;cfBoom(it.to,.7);cfSparks(it.to,5,['#ffcd75','#ef7d57'],1,.3);if(it.i===0)cfShake(3,180);}
      }else if(it.k==='beam'&&lt<it.dur){
        const fade=lt<.06?lt/.06:1-Math.max(0,(lt-it.dur*.7)/(it.dur*.3)),n=Math.ceil(Math.hypot(Bt[0]-A[0],Bt[1]-A[1]));
        const core=it.ragged?'#ffd0c8':'#ffffff',glow=it.ragged?'#f0506e':it.warden?'#ffb454':'#a99bff',fat=it.heavy?4:it.warden?2:0;
        x.globalAlpha=Math.max(0,fade);
        for(let i=0;i<=n;i++){const u=i/n,jx=it.ragged?Math.round(Math.sin(u*40+now*50)*1.2):0,jy=it.ragged?Math.round(Math.cos(u*33+now*40)*1.2):0,px=Math.round(A[0]+(Bt[0]-A[0])*u)+jx,py=Math.round(A[1]+(Bt[1]-A[1])*u)+jy;
          x.fillStyle=glow;x.globalAlpha=Math.max(0,fade)*.35;x.fillRect(px,py-3-fat,1,7+fat*2);x.globalAlpha=Math.max(0,fade);x.fillRect(px,py-1-(fat>>1),1,4+fat);x.fillStyle=core;x.fillRect(px,py-(fat>>2),1,2+(fat>>1));}
        x.globalAlpha=1;x.fillStyle=glow;x.fillRect(Math.round(Bt[0])-3,Math.round(Bt[1])-3,7,7);x.fillStyle=core;x.fillRect(Math.round(Bt[0])-2,Math.round(Bt[1])-2,5,5);x.fillStyle=glow;x.fillRect(Math.round(A[0])-2,Math.round(A[1])-2,5,5);
        if(!it.wide&&Math.random()<.7)cfSparks(it.to,2,[glow,'#ffffff'],1.4,.3);
      }
    });
  }
  /* particles */
  const ks=Math.min(6,dt*60);CF.parts=CF.parts.filter(q=>{q.age+=dt;if(q.age>q.life)return false;if(q.age<0)return true;const u=q.age/q.life;
    if(q.boom){const r=Math.max(1,Math.round(q.r*(.4+u*.8)));for(let yy=-r;yy<=r;yy++)for(let xx=-r;xx<=r;xx++){const d=Math.hypot(xx,yy)/r;if(d>1)continue;const heat=1-u-d*.6+((TT_BAYER[((yy%4)+4)%4][((xx%4)+4)%4])/16-.5)*.35;if(heat<.05)continue;const Q=q.pal||CF_HOT;x.fillStyle=heat>.75?Q[0]:heat>.5?Q[1]:heat>.28?Q[2]:Q[3];x.fillRect(Math.round(q.x+xx),Math.round(q.y+yy),1,1);}return true;}
    if(q.ring){const r=q.r*u;x.fillStyle='rgba(255,241,194,'+(1-u).toFixed(2)+')';for(let a=0;a<Math.PI*2;a+=1/Math.max(4,r)){x.fillRect(Math.round(q.x+Math.cos(a)*r),Math.round(q.y+Math.sin(a)*r*.7),1,1);}return true;}
    if(q.shimmer){const al=(1-u);if(q.you){for(let ring=0;ring<3;ring++){const r=(9+ring*3)*(1+u*.4);for(let a=0;a<Math.PI*2;a+=.12){if(((Math.round(a*12)+ring)%2)===0){x.fillStyle='rgba('+(ring?'65,166,246':'115,239,247')+','+(al*(1-ring*.25)).toFixed(2)+')';x.fillRect(Math.round(q.at[0]+Math.cos(a)*r),Math.round(q.at[1]+Math.sin(a)*r*.7),2,1);}}}return true;}
      const cx=q.at[0],cy=q.at[1],ha=Math.atan2((q.hit[1]-cy)/q.ry,(q.hit[0]-cx)/q.rx);for(let a=-1.3;a<=1.3;a+=.04){const aa=ha+a,w=1-Math.abs(a)/1.3;if(((Math.round(a*40)+Math.round(now*24))%3)===0)continue;x.fillStyle='rgba(115,239,247,'+(al*w).toFixed(2)+')';x.fillRect(Math.round(cx+Math.cos(aa)*q.rx),Math.round(cy+Math.sin(aa)*q.ry),2,2);x.fillRect(Math.round(cx+Math.cos(aa)*(q.rx-3)),Math.round(cy+Math.sin(aa)*(q.ry-2)),1,1);}return true;}
    q.x+=q.vx*ks;q.y+=q.vy*ks;q.vx*=q.smoke?.98:.96;q.vy*=q.smoke?.98:.96;
    x.globalAlpha=q.smoke?(1-u)*.6:1-u*u;x.fillStyle=q.c;x.fillRect(Math.round(q.x),Math.round(q.y),q.sz,q.sz);x.globalAlpha=1;return true;});
  const X=CF.cv.getContext('2d');X.clearRect(0,0,m.w,m.h);X.imageSmoothingEnabled=false;X.drawImage(b,m.ox,m.oy,960*m.s,540*m.s);
}
/* test hook: play an effect on the current stage (R2.t.cf({beam:'you',slot:'sec.w1',kin:true,d:{eh:10}})) */
function cfTest(fx){const R=R2.R,f=R&&R.fight;if(!f)return false;const v=RC.view(f),D=r2Disp(f,v),fsz=R2_FOESZ[f.enemyId]||1,ep=r2FoePos(D.range,fsz),wn=R2_HP.map(h=>[R2_ST.cx+h[0],R2_ST.cy+h[1]]);tlScene(f,v,D,fx,ep,fsz);cfStart('t'+performance.now(),f,v,D,fx,ep,fsz,wn);cfLoop();return true;}
R2.t=Object.assign(R2.t||{},{cf:cfTest});
