/* ==== THE DIALOGUE BOX ====
   Arrivals, hails and Kael's calls are read here, one page at a time, and nothing moves on until the player does.
   Rules (playtest 2026-12-28): a page types itself out; the first press finishes it, the next one turns it. Presses in the first
   beat are ignored, clicks outside the box do nothing but nudge it, and nothing ever closes by itself. The game behind waits:
   ship time, the encounter's own text and the fight all hold while the box is up.
   A page is {who, text, h (who is drawn and heard; see hsDraw), art (what is drawn when nobody is: {foe}|{ev}|{node}|{md}), tone}. */
const SAY={el:null,q:[],ch:0,next:0,t0:0,done:0,turn:0,n:0,buf:null,cv:null};
const SAY_ARM=600,SAY_TURN=260;           /* ms before the first press counts, and before each later page can be turned */
const SAY_CPS={slow:26,normal:46,fast:95};
let SAY_SPD='normal';try{const s=localStorage.getItem('pf-text');if(SAY_CPS[s])SAY_SPD=s;}catch(e){}
const saySpdTxt=()=>'TEXT SPEED: '+SAY_SPD.toUpperCase();
function saySpdNext(){const L=Object.keys(SAY_CPS);SAY_SPD=L[(L.indexOf(SAY_SPD)+1)%3];try{localStorage.setItem('pf-text',SAY_SPD);}catch(e){}}
const sayOn=()=>SAY.q.length>0;
const sayQuiet=()=>!!(window.__FASTFEED__||window.__NOSAY__);
/* wait for the caught-on-the-way moment, a round that is playing, the sector card and the menus */
const sayFree=()=>!(CUT.el||R2.busy||SEC.el||R2.pause||S.engaged||!R2.R||R2.R.over||!$('#launch').hidden);

function sayPages(L){L=(L||[]).filter(p=>p&&p.text);if(!L.length||sayQuiet())return;SAY.q.push(...L);}
function sayOpen(){
  const e=SAY.el=el('div','say');e.id='say';e.setAttribute('role','dialog');e.setAttribute('aria-live','polite');e.setAttribute('aria-label','Someone is speaking');
  e.innerHTML='<div class="say-box"><div class="say-pic"><canvas></canvas></div><div class="say-tx"><b></b><p></p><small><span>SPACE, OR CLICK HERE</span><i></i></small></div><button type="button" class="say-skip">SKIP ALL · ESC</button></div>';
  const box=$('.say-box',e);
  e.addEventListener('pointerdown',ev=>{ev.stopPropagation();});
  e.addEventListener('click',ev=>{ev.stopPropagation();if(ev.target.closest('.say-skip')){sayAll();return;}if(ev.target.closest('.say-box')){sayNext();return;}
    box.classList.remove('nudge');void box.offsetWidth;box.classList.add('nudge');});
  document.body.appendChild(e);SAY.t0=performance.now();SAY.n=0;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();sayPage();
}
function sayPage(){
  const p=SAY.q[0],e=SAY.el;SAY.ch=0;SAY.done=0;SAY.turn=performance.now();SAY.next=SAY.turn+(SAY.n?90:300);
  HP.h=p.h||{kind:'none',seed:1,who:p.who||''};HP.glitch=SAY.n&&SAY.lastWho===p.who?0:.8;SAY.lastWho=p.who;
  const col=p.h?(p.h.col||HS_COL[p.h.kind]):null;e.className='say'+(p.tone?' '+p.tone:'')+(p.who?'':' plain');e.style.setProperty('--sc',col?'rgb('+col+')':p.tone==='red'?'#f0506e':'#94b0c2');
  $('b',e).textContent=p.who||'';const t=$('p',e);t.innerHTML='<span></span><span class="off" aria-hidden="true"></span>';t.lastChild.textContent=p.text;
  $('.say-skip',e).hidden=SAY.q.length<2;SAY.n++;
}
function sayShut(){if(SAY.el)SAY.el.remove();SAY.el=null;SAY.q=[];HP.h=null;R2.sayEnd=performance.now();}
function sayAll(){if(performance.now()-SAY.t0<SAY_ARM)return;r2Snd('tap');sayShut();}
function sayNext(){
  const now=performance.now(),p=SAY.q[0];if(!p||!SAY.el)return;if(now-SAY.t0<SAY_ARM||now-SAY.turn<SAY_TURN)return;
  if(SAY.ch<p.text.length){SAY.ch=p.text.length;sayShow(p);SAY.done=SAY.turn=now;return;}
  r2Snd('tap');SAY.q.shift();if(SAY.q.length)sayPage();else sayShut();
}
function sayShow(p){const t=$('p',SAY.el);t.firstChild.textContent=p.text.slice(0,SAY.ch);t.lastChild.textContent=p.text.slice(SAY.ch);SAY.el.classList.toggle('full',SAY.ch>=p.text.length);}
window.addEventListener('keydown',e=>{
  if(!SAY.el||R2.pause||e.ctrlKey||e.metaKey||e.altKey)return;if(/^(Tab|Shift)$/.test(e.key)){if(e.key==='Tab')e.preventDefault();return;}
  e.preventDefault();e.stopPropagation();if(e.repeat)return;
  if(e.key==='Escape')sayAll();else if(e.key===' '||e.key==='Enter')sayNext();
},true);

/* every frame (from r2HailTick) */
function sayTick(dt){
  if(!SAY.q.length)return;
  if(!SAY.el){if(sayFree())sayOpen();return;}
  if(!R2.live||!R2.R||R2.R.over||!$('#launch').hidden){sayShut();return;}
  const now=performance.now();SAY.el.hidden=!!R2.pause;if(R2.pause){SAY.next=now;return;}
  const p=SAY.q[0],T=p.text,cps=SAY_CPS[SAY_SPD]*(p.h&&p.h.kind==='kael'?.7:1);let moved=0;
  while(SAY.ch<T.length&&now>=SAY.next){const c=T[SAY.ch++];moved=1;if(p.h&&SAY.ch%2)hbBlip(Object.assign({ask:/\?\s*$/.test(T)},p.h),c,SAY.ch,T.length);SAY.next+=/[,;:]/.test(c)?1000/cps*4:/[.!?]/.test(c)?1000/cps*8:1000/cps;}
  if(moved)sayShow(p);if(SAY.ch>=T.length&&!SAY.done)SAY.done=now;
  HP.glitch=Math.max(0,(HP.glitch||0)-dt*2.5);
  const c=$('canvas',SAY.el);if(c&&c.offsetParent!==null)try{if(p.h)hsDraw(c,p.h,now,SAY.ch<T.length);else sayArt(c,p.art,now);}catch(_){}
}
function sayArt(c,a,now){
  fit(c);const W=c.width,H=c.height,LH=72,LW=Math.max(60,Math.round(LH*W/Math.max(1,H)));if(!SAY.buf)SAY.buf=document.createElement('canvas');if(SAY.buf.width!==LW||SAY.buf.height!==LH){SAY.buf.width=LW;SAY.buf.height=LH;}
  const x=SAY.buf.getContext('2d');x.imageSmoothingEnabled=false;evSky(x,LW,LH,R2.R.sector,'say'+R2.R.passage);
  let cv=null;mdPump(8);const t=REDUCED?0:now;
  if(a&&a.foe)cv=mdCanvas(r2ArtDef(a.foe),t);else if(a&&a.ev){const w=evArt(a.ev);cv=w&&mdCanvas(Object.assign({},entryDef(w.art,a.ev),{res:[128,96]}),t);}
  else if(a&&a.md)cv=mdCanvas(a.def||(a.def=Object.assign(MD(a.md[0],a.md[1],a.md[2],{pitch:-.3,sweep:70,frames:8}),{res:[128,96]})),t);else if(a&&a.node)cv=ofPlace(a.node,t);
  if(cv){const h=Math.min(LH*.9,LW*.94*cv.height/cv.width),w=h*cv.width/cv.height,b=REDUCED?0:Math.round(Math.sin(now/1300)*1.5);x.drawImage(cv,Math.round(LW/2-w/2),Math.round((LH-h)/2)+b,Math.round(w),Math.round(h));}
  const X=c.getContext('2d'),d=c.dpr||1;X.imageSmoothingEnabled=false;X.drawImage(SAY.buf,0,0,W,H);X.fillStyle='rgba(0,0,0,.14)';for(let y=0;y<H;y+=3*d)X.fillRect(0,y,W,d);
}

/* ---- what is read on arriving: the place in a line (or an officer's word on it), then whoever is calling ---- */
function sayArrive(R,h){
  const c=R.cur;if(!c||sayQuiet())return;const f=R.phase==='fight'?R.fight:null,m=f&&f.meta||{},hunt=m.hunt!=null&&m.hunt>=0,k=f?(m.guardian?'guardian':'contact'):R.phase==='refit'?'gate':c.type==='anomaly'?(c.kind||'anomaly'):c.type;
  const L=[],x=lnCtx(R);if(f)x.foe=RC.view(f).enemy.name;
  const art=f?{foe:f.enemyId}:h&&h.art?{md:h.art}:c.ev&&R.phase==='event'?{ev:c.ev}:{node:c.type==='anomaly'?'wreck':c.type};
  if(!hunt&&!(f&&f.enemyId==='kael')&&LN_ARR[k]){
    const of=Math.random()<.4?r2VLine('arrive_'+(f?k:c.kind||c.type),{foe:x.foe||'a warship'}):null,o=of&&r2Officer(of.d);
    if(o&&o.alive)L.push(sayOfficer(of.d,o,of.t));else L.push({text:lnSay('arr_'+k,LN_ARR[k],x),art,tone:f?'red':''});
  }
  if(h)h.lines.forEach(t=>L.push({who:h.who,text:t,h,tone:f?'red':''}));
  sayPages(L);
}
const sayOfficer=(d,o,t)=>({who:o.tag+' · '+(R2_DEPT[d]||''),text:t,h:{kind:'crew',species:'human',seed:hashStr(o.nm||o.tag),who:o.tag,col:SAY_DC[d]}});
const SAY_DC={engineering:'255,205,117',operations:'239,125,87',science:'115,239,247',security:'240,80,110',medical:'148,176,194'};
/* test hooks (tests/say.py) */
window.__SAYT={queue:()=>SAY.q.map(p=>(p.who||'')+' '+p.text),wreck:()=>lnPick('wreck',LN_WRECK,null),audit:()=>{
  const x={lum:9,part:'Arc Lance',gun:'Arc Lance',team:'Storm',foe:'Wrecker Raider',safe:2,risky:2,sec:2,next:3,beyond:'B',won:5,science_or:'The computer'},bad=[],w=t=>{const s=lnFill(t,x);if(/[{}]|undefined|\u2014/.test(s)||s.length>150)bad.push(s);};
  const go1=v=>{if(typeof v==='string')w(v);else if(Array.isArray(v))v.forEach(go1);else if(v&&v.t)w(v.t);else if(v&&v.l)v.l.forEach(w);};
  [LN_WRECK,LN_SHOP,LN_LUM,LN_PART,LN_SHOPX,LN_POST,LN_CRATE,LN_POSTX,LN_DEPOT,LN_GATE,LN_GATE_HURT,LN_BEYOND,LN_WRK,LN_WRKX,LN_COR,LN_CORX,LN_SAIR,LN_HOUSE,LN_LATHE,LN_WARD,LN_WARDX,LN_REAR,LN_REARX,Object.values(LN_ARR)].forEach(go1);return bad;}};
