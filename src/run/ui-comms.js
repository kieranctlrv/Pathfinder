/* ==== COMMS in a Run: hails, the channel and quiet chatter ====
   A hail is a short transmission when something worth a voice happens: a shopkeeper or outpost on arrival, a wreck's
   beacon, an enemy before a fight, the Rearguard at an intercept, Kael in sector 5, an anomaly's signal, gate control.
   It is read in the dialogue box (ui-say.js) as soon as you arrive, and stays in the ship's feed and on Comms to REPLAY.
   The words come from ui-lines.js.
   What is said is the subtitle and it matches the game (real prices, the real ship, the real threat); the audio is
   babble: one synth blip per character with a voice per speaker. Silhouettes are built from parts, lit from behind.
   Flavour only: no rule changes. */
const HP={h:null};   /* who is speaking now; set by the dialogue box, read by the keys, the tips and the music */
const CM={buf:null,chat:[],nextChat:0};

/* ---- voices ---- */
const HB={
  trader:{type:'square',base:520,sc:[0,2,4,7,9,12],cps:24,vol:.035,lp:3200},
  outpost:{type:'triangle',base:330,sc:[0,2,3,5,7,10],cps:20,vol:.05,lp:2400},
  machine:{type:'square',base:760,sc:[0,7,12],cps:26,vol:.022,lp:2600,glide:1.15},
  beacon:{type:'square',base:880,sc:[0,0,12],cps:16,vol:.02,lp:3000},
  wrecker:{type:'sawtooth',base:120,sc:[0,1,3,5],cps:18,vol:.045,lp:700},
  cordon:{type:'square',base:260,sc:[0,0,5,7],cps:20,vol:.03,lp:1400},
  rear:{type:'square',base:200,sc:[0,0,3],cps:17,vol:.03,lp:1100},
  kael:{type:'triangle',base:98,sc:[0,3,5,7],cps:13,vol:.07,lp:900},
  anomaly:{type:'sine',base:440,sc:[0,1,6,11],cps:12,vol:.04,lp:5000,glide:.7}
};
HB.crew={type:'triangle',base:392,sc:[0,2,4,7,9],cps:24,vol:.045,lp:2600};
const HB_SP={ashkar:{mul:.8,sc:[0,3,6,9]},thessine:{mul:1.25,sc:[0,4,7,11]}};
function hbVoice(h){const v=Object.assign({},HB[h.kind]||HB.trader),s=HB_SP[h.species];if(s){v.base*=s.mul;v.sc=s.sc;}return v;}
function hbBlip(h,c,i,len,quiet){
  if(S.mute||!/[A-Za-z0-9]/.test(c))return;const A=ac();if(!A||!BUS)return;
  const v=hbVoice(h),code=c.toUpperCase().charCodeAt(0),ix=(code*31+(h.seed||0))%v.sc.length,q=h.ask&&i>len-4?4:0;
  const f=v.base*Math.pow(2,(v.sc[ix]+q)/12);
  try{vox(auVoice(),{t:A.currentTime+.005,f,f2:v.glide?f*v.glide:null,dur:.045,type:v.type,vol:v.vol*(quiet?.35:1),lp:v.lp});}catch(_){}
}
function hbChirp(){if(S.mute)return;const A=ac();if(!A||!BUS)return;const t=A.currentTime+.01;try{vox(BUS,{t,f:880,dur:.06,type:'square',vol:.03,lp:3000});vox(BUS,{t:t+.09,f:1320,dur:.08,type:'square',vol:.03,lp:3000});}catch(_){}}

/* ---- who is calling, and what they say (from the real state of the Run) ---- */
const hPick=(a,s)=>a[Math.abs(s)%a.length];
function hailMake(R){
  const c=R.cur;if(!c)return null;const seed=(R.sector*131+R.passage*17+(R.stats.folds||0)*7)>>>0,t=c.type;
  const sp=['human','human','ashkar','thessine'][Math.floor(Math.random()*4)],x=lnCtx(R),O=R.offers||{},sci=r2Officer('science');x.science_or=sci&&sci.alive?sci.tag:'The computer';
  if(t==='shop'){const it=(O.paid||[]),lum=it.find(o=>o.kind==='lumite'),pt=it.find(o=>o.kind==='part');x.lum=lum&&lum.price;x.part=pt?r2PName(pt):'';
    const L=[lnSay('shop',LN_SHOP,x)],a=lum?lnSay('shoplum',LN_LUM,x):'',b=pt?lnSay('shoppart',LN_PART,x):'';L.push(a&&b?(Math.random()<.5?a:b):a||b||lnSay('shopx',LN_SHOPX,x));if(Math.random()<.3)L.push(lnSay('shopx',LN_SHOPX,x));
    return {kind:'trader',species:sp,seed:lnSeed(),who:'TRADER · '+sp.toUpperCase(),lines:L};}
  if(t==='outpost'){const mach=Math.random()<.3;{const it=O.paid||[],pt=it.find(o=>o.kind==='part'),ot=it.find(o=>o.kind!=='part');x.part=pt?r2PName(pt):'';x.price=pt?pt.price:'';x.other=ot?{lumite:'lumite',repair:'hull repairs'}[ot.kind]||'supplies':'';}
    if(mach)return {kind:'machine',species:'machine',seed:lnSeed(),who:'DEPOT AI',lines:lnPick('depot',LN_DEPOT,x).map(q=>lnFill(q,x))};
    return {kind:'outpost',species:sp,seed:lnSeed(),who:'OUTPOST · '+sp.toUpperCase(),lines:[lnSay('post',LN_POST,x),lnSay('stock',LN_STOCK,x),lnSay('postx',LN_POSTX,x)]};}
  if(t==='wreck'){const w=lnPick('wreck',LN_WRECK,x);return {kind:w.k,species:w.sp,seed:hashStr(w.n),who:w.who,art:w.a,lines:w.l.map(q=>lnFill(q,x))};}
  if((t==='trace'||t==='anomaly')&&R.phase!=='fight')return null;   /* the event window does the talking (ui-events.js) */
  if(t==='gate'){x.next=R.sector+1;x.beyond=R.sector<5?lnSay('beyond',LN_BEYOND,x):'No sector lies beyond. Clearance granted.';const hurt=x.hull<.4;return {kind:'machine',species:'human',seed:lnSeed(),who:'GATE CONTROL',lines:lnPick(hurt?'gateh':'gate',hurt?LN_GATE_HURT:LN_GATE,x).map(q=>lnFill(q,x))};}
  if(t==='contact'||t==='guardian'||t==='intercept'||t==='anomaly'){
    const f=R.fight;if(!f)return null;const def=RD.ENEMIES[f.enemyId]||{},nm=x.foe=RC.view(f).enemy.name||def.name||'Contact',mk=(kind,species,who,lines)=>({kind,species,seed:lnSeed(),who,lines}),m=f.meta||{};
    if(bossFoe(f.enemyId))return Object.assign({},bossNow().face,{lines:RB.lastHail(R,hashStr(R.seed+':kael'))});
    if(t==='intercept'||(m.hunt!=null&&m.hunt>=0)){const n=clamp((R.marks||1)-1,0,2);return mk(bossNow().hunterKind||'rear','human',bossNow().hunterTag+' · '+r2U(nm),[lnSay('rear'+n,LN_REAR[n],x),lnSay('rearx',LN_REARX,x)]);}
    if(t==='guardian')return mk(def.faction==='Wreckers'?'wrecker':'cordon','human','GATE WARDEN · '+r2U(nm),[lnSay('ward',LN_WARD,x),lnSay('wardx',LN_WARDX,x)]);
    if(f.enemyId==='corsair')return mk('trader',sp,r2U(nm),lnPick('cors',LN_SAIR,x).slice());
    if(def.faction==='Quiet Houses')return mk('anomaly','none','NO CALLSIGN',lnPick('house',LN_HOUSE,x).map(q=>lnFill(q,x)));
    if(def.faction==='Lathe')return mk('machine','machine','LATHE SWARM',lnPick('lathe',LN_LATHE,x).slice());
    return def.faction==='Wreckers'?mk('wrecker','human',r2U(nm),[lnSay('wrk',LN_WRK,x),lnSay('wrkx',LN_WRKX,x)]):mk('cordon','human',r2U(nm),[lnSay('cor',LN_COR,x),lnSay('corx',LN_CORX,x)]);
  }
  return null;
}
const lnSeed=()=>Math.floor(Math.random()*1e6);
/* one hail per place: made when you arrive (called from r2Render) */
function r2HailCheck(){
  const R=R2.R;if(!R||R.over||!R.cur)return;
  evBossPhase(R);
  const ok=R.phase==='offers'||R.phase==='event'||R.phase==='refit'||(R.phase==='fight'&&R.fight&&R.fight.turn<=1);if(!ok)return;
  const key=R.sector+'|'+R.passage+'|'+R.cur.type+'|'+(R.stats.fights||0);if(R.hailKey===key)return;R.hailKey=key;
  const h=hailMake(R);sayArrive(R,h);if(!h)return;
  h.lines=h.lines.filter(Boolean);h.ask=false;h.id=(R.hailN=(R.hailN||0)+1);h.key=key;h.sector=R.sector;h.passage=R.passage;h.m=R.shipMin||0;h.ans=!sayQuiet();
  R.hails=(R.hails||[]).concat([h]).slice(-40);
  r2Vox({k:'hail',hid:h.id,t:'MESSAGE',who:h.who});if(!sayQuiet())hbChirp();
}
const hailById=id=>(R2.R&&R2.R.hails||[]).find(h=>h.id===id);
const hailLive=h=>h&&!h.ans&&R2.R&&(h.tx||h.key===R2.R.hailKey&&R2.R.phase!=='choose');

/* ---- a hail is read in the dialogue box (ui-say.js); REPLAY opens it again ---- */
function r2HailAnswer(id){const h=hailById(id);if(!h||sayOn())return;SND.tap();h.ans=true;R2.fdKey='';sayPages(h.lines.map(t=>({who:h.who,text:t,h})));}
function r2HailTick(dt){sayTick(dt);}

/* ---- the silhouette, from parts, lit from behind ---- */
const HS_COL={trader:'255,205,117',outpost:'167,240,112',machine:'115,239,247',beacon:'239,125,87',wrecker:'239,125,87',cordon:'65,166,246',rear:'59,93,201',kael:'177,62,83',anomaly:'148,150,255'};
function hsDraw(c,h,now,talk){
  fit(c);const d=c.dpr||1,W=c.width,H=c.height,LW=96,LH=72;   /* fixed frame, drawn centred at the canvas height so the figure keeps its shape */
  if(!HP.buf)HP.buf=document.createElement('canvas');if(HP.buf.width!==LW||HP.buf.height!==LH){HP.buf.width=LW;HP.buf.height=LH;}
  const x=HP.buf.getContext('2d'),col=h.col||HS_COL[h.kind]||'148,176,194',rn=saRand(h.seed+7);
  x.fillStyle='#07080f';x.fillRect(0,0,LW,LH);
  /* back light */
  const cx=LW/2,cy=LH*.48;for(let yy=0;yy<LH;yy++)for(let xx=0;xx<LW;xx++){const r=Math.hypot((xx-cx)/LW,(yy-cy)/LH)*2.2,a=Math.max(0,1-r);if(TT_BAYER[yy&3][xx&3]/16<a*a*.9){x.fillStyle='rgba('+col+','+(.18+a*.35).toFixed(2)+')';x.fillRect(xx,yy,1,1);}}
  if(h.kind==='anomaly'||h.kind==='beacon'){
    /* no figure: a waveform that moves while the signal plays */
    for(let xx=0;xx<LW;xx++){const yv=Math.round(cy+Math.sin(xx*.35+now/120)*(talk?LH*.18:LH*.04)*Math.sin(xx*.07+now/900));x.fillStyle='rgba('+col+',.9)';x.fillRect(xx,yv,1,1);x.fillStyle='rgba(244,244,244,.5)';x.fillRect(xx,yv-1,1,1);}
  }else{
    let tag=1;const M=new Uint8Array(LW*LH),set=(xx,yy)=>{if(xx>=0&&yy>=0&&xx<LW&&yy<LH)M[yy*LW+xx]=tag;};   /* 1 body, 2 face, 3 hat, hair or hood */
    const ell=(ex,ey,rx,ry)=>{for(let yy=Math.floor(ey-ry);yy<=ey+ry;yy++)for(let xx=Math.floor(ex-rx);xx<=ex+rx;xx++){if(((xx-ex)/rx)**2+((yy-ey)/ry)**2<=1)set(xx,yy);}};
    const rect=(x0,y0,w,hh)=>{for(let yy=y0;yy<y0+hh;yy++)for(let xx=x0;xx<x0+w;xx++)set(Math.round(xx),Math.round(yy));};
    const bob=talk?Math.round(Math.sin(now/90)):0,hx=Math.round(cx),hy=Math.round(LH*.42)+bob,sp=h.species;
    ell(cx,LH+LH*.08,LW*.37,LH*.42);rect(hx-6,hy+8,12,12);   /* shoulders, neck */
    const hood=h.kind==='wrecker'||h.kind==='trader'||(h.kind==='outpost'&&sp==='human'&&rn()>.5);tag=2;
    if(sp==='machine'){rect(hx-11,hy-11,22,20);rect(hx-1,hy-19,2,8);if(rn()>.5)rect(hx+6,hy-16,1,5);}
    else if(sp==='ashkar'){ell(hx,hy-2,10,15);for(let i=-2;i<=2;i++)rect(hx+i*3,hy-18-(2-Math.abs(i)),1,4);}
    else if(sp==='thessine'){ell(hx,hy,14,11);for(const s of[-1,1])for(let i=0;i<7;i++)rect(hx+s*(13+i),hy-3+i,1,Math.max(1,6-i));}
    else{ell(hx,hy,10,13);rect(hx-12,hy-2,2,5);rect(hx+11,hy-2,2,5);
      if(!hood&&!/^(cordon|rear|kael)$/.test(h.kind)||h.kind==='cordon'&&h.who&&/VAEL/.test(h.who)){tag=3;const st=h.seed%4;for(let yy=-14;yy<=(st===1?12:-4);yy++)for(let xx=-13;xx<=13;xx++){const q=(xx/(11.5+(st===3?1:0)))**2+(yy/14)**2;if(q<=1.08&&(yy<-7+(st===2?Math.abs(xx)*.2:st===0?-xx*.15:0)||(st===1&&Math.abs(xx)>8)))set(hx+xx,hy+yy);}if(st===3)ell(hx,hy-15,5,4);}}
    tag=3;
    if(/^(cordon|rear|kael)$/.test(h.kind)&&!/VAEL/.test(h.who||'')){rect(hx-12,hy-14,24,4);rect(hx-14,hy-11,28,2);rect(hx-9,hy+10,3,8);rect(hx+6,hy+10,3,8);rect(hx-26,hy+20,8,2);rect(hx+18,hy+20,8,2);if(h.kind==='kael'){rect(hx-20,hy+12,6,10);rect(hx+14,hy+12,6,10);}}
    if(hood){ell(hx,hy-1,14,17);tag=2;ell(hx,hy+1,9,11);}   /* hood, and the face inside it */
    for(let yy=0;yy<LH;yy++)for(let xx=0;xx<LW;xx++){if(!M[yy*LW+xx])continue;const edge=!M[yy*LW+xx-1]||!M[yy*LW+xx+1]||!M[(yy-1)*LW+xx]||!(yy+1<LH&&M[(yy+1)*LW+xx]);const m=M[yy*LW+xx],inner=!edge&&(M[yy*LW+xx-1]!==m||M[(yy-1)*LW+xx]!==m);
      /* lit from the left in the caller's colour, in dithered steps, so there is a person there and not an outline */
      const l=(m===1?.2+(cx-xx)/LW*.55-(yy-LH*.72)/LH*.5:m===2?.5+(hx-xx)*.035-(yy-hy)*.012:.12+(hx-xx)*.016-(yy-hy)*.008)*3,f=clamp(Math.floor(l)+(l-Math.floor(l)>(TT_BAYER[yy&3][xx&3]+.5)/16?1:0),0,3);
      x.fillStyle='#0b0d18';x.fillRect(xx,yy,1,1);x.fillStyle='rgba('+col+','+(edge?.85:inner?.12:[.06,.2,.38,.58][f])+')';x.fillRect(xx,yy,1,1);}
    /* a face: eyes that blink, a brow, a nose, a mouth that moves with the words */
    if(sp!=='machine'&&h.kind!=='wrecker'){const bl=(now/1000+h.seed)%4.3<.14,dk='#07080f',ew=sp==='thessine'?7:5,ey=hy-(sp==='ashkar'?3:1);
      x.fillStyle=dk;[-1,1].forEach(s2=>{const ex=hx+s2*ew-(s2>0?0:2);x.fillRect(ex,ey,3,bl?1:2);if(!bl){x.fillStyle='#f4f4f4';x.fillRect(ex+1,ey,1,1);x.fillStyle=dk;}x.fillRect(ex-(s2<0?1:0),ey-3,4,1);});
      x.fillRect(hx,ey+3,1,2);const mo=talk&&Math.sin(now/70)>-.1?2:1;x.fillRect(hx-2,hy+6,5,mo);}
    /* details that catch the light */
    if(sp==='machine'){x.fillStyle='rgba('+col+',.95)';x.fillRect(hx-7,hy-3,14,2);}
    if(h.kind==='wrecker'){x.fillStyle='rgba('+col+',.7)';for(let i=0;i<14;i++)x.fillRect(hx+3+Math.round(i*.8),hy+5+Math.round(Math.sin(i*.5)*3+i*.9),1,1);}
    if(h.kind==='kael'){x.fillStyle='#ffcd75';x.fillRect(hx-1,hy-13,2,2);x.fillStyle='rgba(239,125,87,.9)';x.fillRect(hx+3,hy-1,2,1);}
  }
  /* static and the odd torn line, more of both while the signal settles */
  const g=HP.glitch||0,ns=.04+g*.25;for(let i=0;i<LW*LH*ns*.1;i++){x.fillStyle='rgba(244,244,244,'+(Math.random()*.35).toFixed(2)+')';x.fillRect(Math.floor(Math.random()*LW),Math.floor(Math.random()*LH),1,1);}
  const X=c.getContext('2d');X.imageSmoothingEnabled=false;X.fillStyle='#07080f';X.fillRect(0,0,W,H);
  const dh=H,dw=Math.min(W,Math.round(H*LW/LH)),dx=Math.round((W-dw)/2);X.drawImage(HP.buf,dx,0,dw,dh);
  {const gr=X.createLinearGradient(0,0,W,0),cc='rgba('+col+',.10)';gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.5,cc);gr.addColorStop(1,'rgba(0,0,0,0)');X.fillStyle=gr;X.fillRect(0,0,dx,H);X.fillRect(dx+dw,0,W-dx-dw,H);}
  if(Math.random()<.05+g*.4){const ty=Math.floor(Math.random()*H),th=Math.max(2*d,Math.random()*H*.06);X.drawImage(c,0,ty,W,th,Math.round((Math.random()-.5)*14*d),ty,W,th);}
  X.fillStyle='rgba(0,0,0,.18)';for(let yy=0;yy<H;yy+=3*d)X.fillRect(0,yy,W,1*d);
  X.font=cfont(12*d);X.textBaseline='top';X.fillStyle='rgba('+col+',.9)';if(!SAY.el)X.fillText((Math.floor(now/500)%2?'● ':'  ')+(h.lb||'MESSAGE · ')+h.who,10*d,8*d);X.textBaseline='alphabetic';
}

/* ---- the feed card ---- */
function r2HailCard(e){
  const h=hailById(e.hid),n=el('div','fd-card hail-card'+(h&&hailLive(h)?' live':''));const t=el('h5');t.textContent='MESSAGE · '+(e.who||'');n.appendChild(t);
  if(h){const b=el('button','mini');b.type='button';b.textContent=hailLive(h)?'PLAY MESSAGE':'REPLAY';b.addEventListener('click',ev=>{ev.stopPropagation();r2HailAnswer(h.id);});n.appendChild(b);}
  return n;
}
/* the prompt in the trade or event window */
function r2HailPrompt(box){const R=R2.R,h=(R.hails||[]).slice(-1)[0];if(!hailLive(h)||h.tx||!box||(R.offers&&R.offers.auto)||(R.fight&&R.fight.over))return;const ph=box.querySelector('.ph');if(!ph||ph.querySelector('.hail-ask'))return;
  const b=el('button','mini hail-ask');b.type='button';b.textContent='MESSAGE · PLAY';b.addEventListener('click',()=>r2HailAnswer(h.id));ph.insertBefore(b,ph.firstChild);}

/* ---- quiet chatter on Comms: flavour that matches the Run ---- */
function cmChatter(R){
  const thr=R.threat,sec=Object.values(RD.ENEMIES).filter(e=>e.sectors&&R.sector>=e.sectors[0]&&R.sector<=e.sectors[1]),wr=sec.some(e=>e.faction==='Wreckers'),s=Math.floor(Math.random()*1e6);
  const pool=[];
  pool.push(['CORDON TRAFFIC','cordon',thr<25?hPick(['Picket four, sweep complete. Lanes are quiet.','Hold position. Nothing on the board.'],s):thr<60?hPick(['{Hunter} reports a contact running for the gate.','All pickets, tighten the sweep. {Hunter} is moving.'],s):hPick(['All units, she\'s close. Converge on {hunter}\'s mark.','Orders from the top: no one passes the gate.'],s)]);
  if(wr)pool.push(['WRECKER BAND','wrecker',hPick(['That\'s my salvage, Dray. Back off.','Split it fair or I split you.','Cordon\'s sniffing around again. Keep your drives cold.'],s)]);
  pool.push(['TRADE BAND','trader',hPick(['Lumite\'s up again. Blame the Cordon tolls.','Buying hull plate, any grade. Paying in salvage.','Anyone heading coreward? I\'ve cargo and no escort.'],s)]);
  if(R.sector>=4)pool.push(['CORDON TRAFFIC','cordon',hPick(['The Warden wants hourly reports. Send them.','Kael\'s flagship is at the last gate. Nothing gets through.'],s)]);
  const own=(bossNow().lines.hail||{}).chatter;if(own)own.forEach(q=>pool.push(q));
  const fit=pool.filter(q=>RB.ok(q[2],bossNow())),q=hPick(fit.length?fit:pool,s);return [q[0],q[1],bt(q[2])];
}
function r2CommsDraw(dt){
  const host=$('#cm-ch'),c=$('#cm-cv'),R=R2.R;if(!host||!c||!R||c.offsetParent===null)return;
  if(HP.h&&HP.host===host){c.style.visibility='hidden';return;}c.style.visibility='';
  fit(c);const d=c.dpr||1,W=c.width,H=c.height,now=performance.now(),X=c.getContext('2d');
  if(now>CM.nextChat){CM.nextChat=now+9000+Math.random()*9000;const [w,k,t]=cmChatter(R);CM.chat.push({w,k,t,t0:now,ch:0,nx:now});CM.chat=CM.chat.slice(-5);}
  X.fillStyle='#07080f';X.fillRect(0,0,W,H);
  /* the open channel: a faint line of noise that lifts while someone talks */
  const live=CM.chat.find(m=>m.ch<m.t.length);
  X.fillStyle='rgba(115,239,247,.5)';for(let xx=0;xx<W;xx+=2*d){const a=(live?18:4)*d*Math.sin(xx/(9*d)+now/140)*Math.sin(xx/(53*d)+now/700)+(Math.random()-.5)*3*d;X.fillRect(xx,Math.round(H*.27+a),2*d,1*d);}
  const z=clamp(H/d/560,1,1.5);X.font=cfont(14*d*z);X.textBaseline='top';X.fillStyle='rgba(148,176,194,.95)';X.fillText((Math.floor(now/600)%2?'● ':'  ')+'LISTENING',14*d,12*d);
  /* chatter types out quietly, older lines fade */
  CM.chat.forEach(m=>{const v=hbVoice({kind:m.k});while(m.ch<m.t.length&&now>=m.nx){const ch=m.t[m.ch];m.ch++;if(curView==='comms'&&m.ch%2)hbBlip({kind:m.k,seed:3},ch,m.ch,m.t.length,true);m.nx+=/[,.!?]/.test(ch)?260:1000/v.cps;}});
  let y=H*.46;CM.chat.slice().reverse().forEach((m,i)=>{const al=Math.max(.15,1-i*.2);X.globalAlpha=al;X.fillStyle='rgba(148,176,194,.9)';X.font=cfont(13*d*z);X.fillText(m.w,18*d,y);X.fillStyle='rgba(244,244,244,.9)';X.font=cfont(17*d*z);X.fillText(m.t.slice(0,m.ch)+(m.ch<m.t.length?'_':''),18*d,y+18*d*z);y+=54*d*z;X.globalAlpha=1;});
  X.fillStyle='rgba(0,0,0,.15)';for(let yy=0;yy<H;yy+=3*d)X.fillRect(0,yy,W,1*d);X.textBaseline='alphabetic';
}

/* ---- the Comms screen ---- */
function r2CommsView(root){
  const R=R2.R;root.classList.add('cm');
  const lp=r2P('OPEN CHANNEL','yellow');lp.classList.add('cm-ch');lp.querySelector('.pb').innerHTML='<div id="cm-ch" class="cm-host"><canvas id="cm-cv" class="fill"></canvas></div>';root.appendChild(lp);
  const lg=r2P('CHANNEL LOG','yellow'),lb=r2Body(lg),hs=(R.hails||[]).slice().reverse();
  if(!hs.length)lb.appendChild(r2Note('Nobody has called yet. Hails wait here, and you can play the old ones back.'));
  hs.slice(0,20).forEach(h=>{const row=el('div','cm-row');const t=el('div');t.innerHTML='<b></b><p></p>';t.querySelector('b').textContent=h.who+' · SECTOR '+h.sector;t.querySelector('p').textContent=h.lines[0]||'';row.appendChild(t);
    row.appendChild(r2Btn(hailLive(h)?'ANSWER':'REPLAY','yellow',()=>r2HailAnswer(h.id),false,'sm'));lb.appendChild(row);});
  root.appendChild(lg);
  if(HP.h)setTimeout(hpAttach,0);
}
