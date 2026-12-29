/* ==== THE CHART (navigation rework, 2026-12-28) ====
   One stage where there used to be two tabs and a form. The chart is for deciding: the ship on the left, the gate on the right and
   always in view, the hunters a red front coming up behind, and whatever the scans have found in between. The viewer is for flying:
   it takes over for the fold and for as long as we are somewhere. Under the stage is the one thing to do next: scan, pick a place,
   or set the speed and fold.
   Distances to the hunters are told in minutes, because minutes are what scans and folds cost.
   Rules live in run-map.js (scan, ZONES, routes, fuelFor, threatFor); this file only shows them and passes the choice on. */
const CH={buf:null,fog:null,fogK:'',neb:null,nebK:'',hot:null,rt:null,xy:{},paths:{},pass:null,fade:0,front:null,ang:0,inst:null,key:'',scanHot:false,pop:{}};
const CH_SPEEDS=[{id:'slow',n:'SLOW',k:.7},{id:'steady',n:'STEADY',k:.85},{id:'hard',n:'HARD',k:1}];
const chIx=()=>S.homeSel&&/^c\d$/.test(S.homeSel)?+S.homeSel.slice(1):null;
const chSpeedId=()=>CH_SPEEDS.some(s=>s.id===R2.speed)?R2.speed:'steady';
const chHostile=c=>c.id!==false&&(c.type==='contact'||c.type==='guardian');

/* ---- what a trip comes to ---- */
function chWay(ix){const L=RM.routes(R2.R,ix),w=R2.way&&R2.way.ix===ix&&R2.way.pass===chPass()?R2.way.id:null;return L.find(r=>r.id===w)||L[L.length-1];}   /* round trouble unless told otherwise */
const chPass=()=>R2.R.sector*10+R2.R.passage;
function chFactor(ix,sp,id){
  const R=R2.R,mw=Math.max(1,Math.floor(maxWarp()*10)/10);let w=Math.max(1.5,Math.round(mw*(CH_SPEEDS.find(s=>s.id===sp)||CH_SPEEDS[1]).k*10)/10);
  if(sp==='slow')while(w>1.5&&RM.fuelFor(R,ix,w,id)>R.ship.lumite+1e-9)w=Math.round((w-.1)*10)/10;   /* low on lumite, slow means as slow as it takes */
  return Math.min(w,mw);
}
function chPlan(ix,sp,id){
  const R=R2.R,way=RM.routeOf(R,ix,id||chWay(ix).id),w=chFactor(ix,sp||chSpeedId(),way.id),lum=RM.fuelFor(R,ix,w,way.id),min=RM.foldMinutes(R,way.d,w),thr=RM.threatFor(R,min,way.quiet),gap=chGap(R);
  const free=r2Stat('hullFold',0)>0&&!R.flags.hullFold,short=R.ship.lumite+1e-9<lum&&!free;
  return {way,w,lum,min,thr,short,left:Math.max(0,R.ship.lumite-lum),caught:!!R.intercept||(!way.quiet&&gap.thr!=null&&thr>=gap.thr),after:gap.min==null?null:Math.max(0,gap.min-(way.quiet||!thr?0:min))};
}
/* how far behind the hunters are: threat to the next mark, and the ship time that is */
function chGap(R){
  if(R.intercept)return {thr:0,min:0,in:true};
  const nx=(RM.MARKS||[25,50,75]).find((m,i)=>i>=(R.marks||0)&&m>R.threat),t=nx!=null?nx-R.threat:Math.max(0,100-R.threat),per=RM.threatFor(R,60,0);
  return {thr:t,min:per>0?t/per*60:null,next:nx};
}
const chMin=m=>m>=90?Math.floor(m/60)+' H '+String(Math.round(m%60)).padStart(2,'0'):Math.max(1,Math.round(m))+' MIN';

/* ---- a place, in words: its name on the chart and what the sensors make of it ---- */
const CH_BLUR={'ENERGY SIGNATURE':'Something with a running reactor. A ship, or people. Too far to say which.','MASS READING':'A lot of cold metal, and no engine turning. Too far to make out.','FAINT SIGNAL':'A weak radio signal that repeats. Too far to make out.'};
const CH_READ={
  wreck:['A dead ship, drifting. No power, no heat, and the hold is still shut.','One hull, broken open on one side. Nothing aboard is running.','A cold wreck with a slow tumble. There is cargo in the after section.'],
  outpost:['A small station with a dock, six or so people, and a light on for trade.','A trading post: one dock, one reactor, and a price list on the open band.'],
  shop:['A big trading station. Dozens of ships have been through this month.'],
  gate:['The way out of this sector, and the big shop. Parts, repairs and lumite. It is always open.']};
function r2Reading(c){
  if(c.p&&!c.id)return CH_BLUR[spBlipName(c)]||'';
  if(c.type==='anomaly'){const p=window.RunPlaces&&RunPlaces.of(c.ev);return p?p.read:'';}
  if(c.type==='trace')return bossNow().short+' was here not long ago. There is no ship here now, but something was left behind.';
  const E=c.foe&&RD.ENEMIES[c.foe];
  if(c.type==='guardian')return (E?E.name:'A warship')+' across the gate, guns out.';
  if(c.type==='contact'){const known=E&&r2Stat('huntIntelType',0)>0;return (known?(E.faction?'A warship of the '+E.faction+'. ':'A warship. ')+(CH_FOE[c.foe]||E.about||''):'A warship with its weapons powered. Our sensors are too damaged to say which.')+(c.hard?' Tougher than most, with better salvage.':'');}
  const L=CH_READ[c.type]||[''];return L[(hashStr(R2.R.seed+chPass()+c.type+c.d)>>>0)%L.length];
}
/* what the officers know about each kind of ship, for the chart */
const CH_FOE={cutter:'Small and quick. One light gun, and it hits hardest up close.',raider:'It winds up for one big broadside, then does it again.',picket:'A fast scout with light guns. It will try to call for help.',lancer:'It fires from a long way off and it does not miss often.',screenship:'Heavy screens and small guns. Strip the screens first.',ironclad:'Slow, thickly armoured, and its guns are the biggest in the fleet.',hook:'It reels ships in with a grapple and then sends people across.',corsair:'It stops ships for money, and it may let us pay.',veil:'It hides itself, then strikes. We won\'t see it coming without a scan.',snare:'It locks one of our shields open and then shoots at the gap.',swarm:'Hundreds of small cutting drones flying together. They get weaker as we shoot them down.',repo:'It hooks one part off a ship and won\'t let go of it.',breaker:'It takes parts off ships and uses them in the same fight.',pinnace:'A small Navy boat. It scans us first, then shoots where we are thin.',consort:'A Navy escort. It braces against whatever we fired last.'};
/* what going there is for, in a few words */
function r2CardShort(c){
  if(c.p&&!c.id)return 'UNKNOWN';
  if(c.type==='anomaly')return {distress:'NEEDS HELP',colony:'PEOPLE LIVE HERE',signal:'NOBODY ANSWERS',person:'SOMEONE WE KNOW'}[c.kind]||'WORTH A LOOK';
  return {contact:'A FIGHT',guardian:'A FIGHT: THE WAY OUT',wreck:'SALVAGE',outpost:'TRADE',shop:'PARTS FOR SALE',gate:'REPAIRS AND PARTS',trace:'SOMETHING LEFT BEHIND'}[c.type]||'';
}

/* ---- the bar under the stage ---- */
function chPic(c,size){
  const cv=document.createElement('canvas');cv.width=cv.height=size||40;cv.className='ch-pic';const x=cv.getContext('2d');x.imageSmoothingEnabled=false;
  const n=Math.floor(cv.width/11),b=document.createElement('canvas');b.width=b.height=11;const q=b.getContext('2d'),col='rgb('+saRGB(c.p&&!c.id?'lav':spCol(c)).join(',')+')';
  if(c.p&&!c.id){const g=SCA_GLYPH[spBlipName(c)];if(g)saIcon(q,g,5,5,col,col);q.fillStyle='rgba(154,166,204,.5)';[[1,2],[9,3],[2,8],[8,9],[5,1],[1,6],[9,7]].forEach(p=>q.fillRect(p[0],p[1],1,1));}
  else{let a=null;if(chHostile(c)&&c.foe)try{a=mdCanvas(r2ArtDef(c.foe),0);}catch(_){}
    if(a&&a.width){const w=cv.width-2,h=w*a.height/a.width;x.drawImage(a,1,Math.round((cv.height-h)/2),w,h);return cv;}saIcon(q,spIcon(c),5,5,col,'#ffffff');}
  const o=Math.floor((cv.width-11*n)/2);x.drawImage(b,o,o,11*n,11*n);return cv;
}
const chEl=(t,c,x)=>{const e=el(t,c||'');if(x!=null)e.textContent=x;return e;};
function chName(c,ix){return r2NodeName(c,ix,R2.R.cards);}
function chShown(){return R2.R.cards.map((c,i)=>({c,i})).filter(o=>!o.c.p||o.c.found);}
function chBar(host){
  if(!host)return;const R=R2.R,choose=R.phase==='choose'&&!R.over,ix=choose&&!S.engaged&&!SP.anim?chIx():null,c=ix!=null?R.cards[ix]:null;
  if(S.engaged)return chTripBar(host);
  const at=R.cur&&R.cur.card;if(!choose&&!R.over&&R.phase!=='fight'&&at){const k='h'+chPass()+at.type+(at.ev||'');if(host.dataset.k!==k){host.dataset.k=k;const c0=Object.assign({},at,{id:true}),w=chEl('div','ch-what ch-here'),h=chEl('div','ch-wh');w.style.setProperty('--cc','var(--'+spCol(c0)+')');h.append(chPic(c0,40),chEl('h4','',chName(c0,R.cards.indexOf(at))));w.append(h,chEl('p','ch-read',r2Reading(c0)));host.replaceChildren(w);}return;}
  if(!choose){const t=r2PhaseText();if(host.dataset.k!=='t'+t){host.dataset.k='t'+t;host.replaceChildren(chEl('p','ch-note',t));}return;}
  if(c&&(!c.p||c.found))return chPlanBar(host,c,ix);
  const L=chShown(),pv=RM.scanPreview(R),left=R.cards.some(q=>q.p&&!q.id),cs=chSpeedId();
  const key='l|'+L.map(o=>o.i+':'+(o.c.id?1:0)).join()+'|'+pv.scanMin+'|'+pv.reach+'|'+!!SP.anim+'|'+(SP.anim?SP.anim.shown:0)+'|'+left+'|'+Math.round(R.ship.lumite*10)+'|'+maxWarp().toFixed(1)+'|'+chPass()+'|'+!!R.intercept+'|'+cs;
  if(host.dataset.k===key)return;host.dataset.k=key;host.replaceChildren();
  const row=chEl('div','ch-list n'+Math.min(4,L.length));
  L.forEach((o,n)=>{
    const q=o.c,pl=chPlan(o.i,cs),b=chEl('button','dc ch-dc'+(chHostile(q)&&q.id?' hostile':'')+(q.p&&!q.id?' un':'')+(pl.short?' short':''));b.type='button';b.disabled=!!SP.anim;b.dataset.ix=o.i;b.style.setProperty('--cc','var(--'+(q.p&&!q.id?'lav':spCol(q))+')');
    const h=chEl('span','ch-dh');h.append(chPic(q,40),chEl('b','',chName(q,o.i)));b.append(chEl('i','',n+1),h,chEl('p','',r2Reading(q)),chEl('small','',pl.short?'NOT ENOUGH LUMITE':fmt(q.d||0)+' LY'+(q.old?' BACK':'')+' · '+r2CardShort(q)));
    const on=v=>()=>{CH.hot=v?o.i:CH.hot===o.i?null:CH.hot;};b.addEventListener('mouseenter',on(1));b.addEventListener('mouseleave',on(0));b.addEventListener('focus',on(1));b.addEventListener('blur',on(0));
    b.addEventListener('click',()=>{SND.tap();CH.hot=null;S.homeSel='c'+o.i;r2Render();});row.appendChild(b);});
  if(left||!L.length){
    const s=chEl('button','ch-scan'+(L.length?'':' big'));s.id=host.id==='ch-bar'?'ch-scan':'';s.type='button';s.disabled=!!SP.anim;
    s.append(chEl('b','',SP.anim?'SCANNING':R.pulses?'SCAN FURTHER':'SCAN'),chEl('span','',pv.scanMin+' MIN'),chEl('small','',L.length?(L.some(o=>o.c.p&&!o.c.id)?'Reaches '+fmt(pv.reach)+' LY, and names what we can\'t make out.':'There is more out there. Reaches '+fmt(pv.reach)+' LY.'):'One pulse, every direction. Reaches '+fmt(pv.reach)+' LY. More sensor power reaches further.'));
    s.addEventListener('mouseenter',()=>{CH.scanHot=true;});s.addEventListener('mouseleave',()=>{CH.scanHot=false;});s.addEventListener('click',()=>r2DoScan());row.appendChild(s);}
  host.appendChild(row);
}
/* one place picked: which way, how fast, and what it comes to */
function chPlanBar(host,c,ix){
  const R=R2.R,way=chWay(ix),L=RM.routes(R,ix),sp=chSpeedId(),P=CH_SPEEDS.map(s=>chPlan(ix,s.id,way.id)),me=P[CH_SPEEDS.findIndex(s=>s.id===sp)];
  const key='p|'+ix+'|'+(c.id?1:0)+way.id+sp+P.map(p=>p.lum+'/'+Math.round(p.min)+(p.short?'s':'')).join()+'|'+Math.round(R.ship.lumite*10)+'|'+Math.round(R.threat*5)+'|'+!!R.intercept+chPass();
  if(host.dataset.k===key)return;const f=document.activeElement&&host.contains(document.activeElement)?document.activeElement.dataset.f:null;host.dataset.k=key;host.replaceChildren();
  const w=chEl('div','ch-plan');w.style.setProperty('--cc','var(--'+(c.p&&!c.id?'lav':spCol(c))+')');
  const a=chEl('div','ch-what'),hd=chEl('div','ch-wh');hd.append(chPic(c,40),chEl('h4','',chName(c,ix)));a.append(hd,chEl('p','ch-read',r2Reading(c)));
  if(L.length>1){const Z=RM.ZONES[L[0].kind],rw=chEl('div','ch-ways');
    L.forEach(r=>{const b=chEl('button','ch-way'+(r.id===way.id?' on':''));b.type='button';b.dataset.f='w'+r.id;const D=r.id==='direct';b.append(chEl('b','',D?'THROUGH IT':'GO ROUND'),chEl('span','',D?(r.hull?'-'+r.hull+' HULL':'')+(r.quiet?'HIDES US, +50% LUMITE':'')+(r.fuel<1?', HALF THE LUMITE':''):'+'+fmt(r.d-(c.d||0))+' LY'));b.addEventListener('click',()=>chSetWay(ix,r.id));
      b.addEventListener('mouseenter',()=>{CH.rt=r.id;});b.addEventListener('mouseleave',()=>{CH.rt=null;});rw.appendChild(b);});
    a.append(chEl('p','ch-zone',Z.name+' in the way.'),rw);}
  const b=chEl('div','ch-how'),sr=chEl('div','ch-sp');
  CH_SPEEDS.forEach((s,i)=>{const p=P[i],k=chEl('button','ch-s '+s.id+(s.id===sp?' on':'')+(p.short?' short':''));k.type='button';k.dataset.f='s'+s.id;const pips=chEl('i','ch-pips');for(let j=0;j<=i;j++)pips.appendChild(chEl('u'));k.append(pips,chEl('b','',s.n),(()=>{const q=chEl('span','',fmt(p.lum)+' LUM');q.appendChild(chEl('i','lu','ITE'));return q;})(),chEl('small','',chMin(p.min)));k.addEventListener('click',()=>chSetSpeed(s.id));sr.appendChild(k);});
  const G=chGap(R),hu=hunterU(),t=me.short?'NOT ENOUGH LUMITE. SLOW DOWN'+(L.length>1?', OR TRY THE OTHER WAY.':'.'):R.intercept?hu+' IS RIGHT BEHIND US AND WILL CATCH US ON THE WAY.':me.caught?hu+' CATCHES US ON THE WAY. BE READY FOR A FIGHT.':way.quiet?hu+' LOSES OUR TRAIL IN THE DUST. NO GROUND LOST.':me.after==null?'NOBODY IS FOLLOWING YET.':hu+' WILL BE '+chMin(me.after)+' BEHIND US.';
  const out=chEl('p','ch-out'+(me.short||me.caught?' bad':way.quiet?' good':''),t);
  const go=chEl('div','ch-go'),bk=chEl('button','btn','BACK · ESC'),fo=chEl('button','ch-fold');bk.type=fo.type='button';bk.id='ch-back';bk.style.setProperty('--bc','var(--lav)');bk.dataset.f='b';fo.dataset.f='g';fo.id=host.id==='ch-bar'?'ch-go':'hl-go';fo.disabled=me.short;fo.append(chEl('b','',R.resume&&R.resume.kind==='fold'&&R.resume.ix===ix?'CARRY ON':'FOLD'),chEl('span','','ENTER'));
  bk.addEventListener('click',()=>{SND.tap();S.homeSel=null;r2Render();});fo.addEventListener('click',()=>chGo(ix));go.append(bk,fo);
  b.append(sr,out,go);w.append(a,b);host.appendChild(w);if(f){const q=host.querySelector('[data-f="'+f+'"]');if(q)q.focus({preventScroll:true});}
}
function chSetWay(ix,id){r2Snd('tap');R2.way={ix,id,pass:chPass()};CH.rt=null;r2Render();}
function chSetSpeed(id){r2Snd('tap');R2.speed=id;try{localStorage.setItem('pf-speed',id);}catch(_){}r2Render();}
try{R2.speed=localStorage.getItem('pf-speed')||'steady';}catch(_){}
function chGo(ix){
  const R=R2.R;if(R.phase!=='choose'||S.engaged||SP.anim)return;const rs=R.resume,back=rs&&rs.kind==='fold'&&rs.ix===ix?rs.done||0:0,p=chPlan(ix);if(p.short){r2Snd('err');return;}
  const id=p.way.id;R2.way={ix,id,pass:chPass()};S.warpSet=p.w;
  R2.trip={ix,id,w:p.w,min:p.min,quiet:p.way.quiet,kind:p.way.zone!=null&&id==='direct'?p.way.kind:null,hull:p.way.hull,secs:(p.w>=maxWarp()*.95?5:p.w>=maxWarp()*.78?6.5:8.5)+Math.min(9,p.way.d)*.3,at:back,seen:0};
  if(!goTo('c'+ix,true)){R2.trip=null;}else if(S.engaged)S.distLeft=S.distTotal*(1-back);
  r2Render();
}
/* under way: how far, and a button to hurry */
function chTripBar(host){
  const T=R2.trip,c=T&&R2.R.cards[T.ix];if(!c)return;
  if(host.dataset.k!=='trip'+T.ix){host.dataset.k='trip'+T.ix;host.replaceChildren();const w=chEl('div','ch-trip'),h=chEl('div','ch-th');h.append(chEl('h4','','TO '+chName(c,T.ix)),chEl('span','ch-tl'));const bar=chEl('div','ch-tb');bar.append(chEl('i'),chEl('b'));
    const ff=chEl('button','btn');ff.id='hm-ff';ff.type='button';ff.textContent='HOLD F TO HURRY';ff.style.setProperty('--bc','var(--lav)');const on=v=>e=>{e.preventDefault();R2.ff=v;};ff.addEventListener('pointerdown',on(true));['pointerup','pointerleave','pointercancel'].forEach(t=>ff.addEventListener(t,on(false)));
    w.append(h,bar,chEl('p','ch-read',r2Reading(c)),ff);host.appendChild(w);}
  const p=clamp(T.at,0,1);$('.ch-tl',host).textContent=chMin(T.min*(1-p))+' TO GO';$('.ch-tb i',host).style.width=$('.ch-tb b',host).style.left=(p*100).toFixed(1)+'%';$('#hm-ff',host).classList.toggle('on',!!R2.ff);
}

/* ---- the stage picks itself: the chart to decide, the viewer for everything else ---- */
function r2HomeMap(){
  if(r2HomeStage())return;
  const R=R2.R,chart=R.phase==='choose'&&!R.over&&!S.engaged,want=chart?'map':'view';
  if(S.homeView!==want||$('#hmap').hidden===chart)setHomeView(want,true);
  $('#hm-title').textContent=S.engaged&&S.dest?'UNDER WAY':r2U(r2Sec().name)+' · PASSAGE '+r2PassN(R);
  chBar($('#ch-bar'));
}

/* ---- keys: 1 to 9 pick a place, S scans, left and right set the speed, W changes the way, Enter folds, Escape goes back ---- */
document.addEventListener('keydown',e=>{
  const R=R2.R;if(!R||!R2.live||R2.pause||R.over||R.phase!=='choose'||(curView!=='home'&&curView!=='helm')||S.engaged||SP.anim||e.defaultPrevented)return;
  const t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA'||e.ctrlKey||e.metaKey||e.altKey||(e.target.getAttribute&&e.target.getAttribute('role')==='slider'))return;
  const ix=chIx(),L=chShown(),k=e.key.length===1?e.key.toLowerCase():e.key;
  if(/^[1-9]$/.test(k)){const o=L[+k-1];if(o){e.preventDefault();SND.tap();S.homeSel='c'+o.i;r2Render();}return;}
  if(k==='s'&&!e.repeat&&R.cards.some(q=>q.p&&!q.id)){e.preventDefault();S.homeSel=null;r2DoScan();return;}
  if(ix==null)return;
  if(k==='Enter'){if(e.target.dataset&&e.target.dataset.f==='b')return;e.preventDefault();if(!e.repeat)chGo(ix);}
  else if(k==='Escape'){e.preventDefault();e.stopImmediatePropagation();S.homeSel=null;r2Render();}   /* back to the list, not to the pause menu */
  else if(k==='ArrowLeft'||k==='ArrowRight'){const i=CH_SPEEDS.findIndex(s=>s.id===chSpeedId()),n=CH_SPEEDS[i+(k==='ArrowLeft'?-1:1)];if(n){e.preventDefault();chSetSpeed(n.id);}}
  else if(k==='w'){const q=RM.routes(R,ix);if(q.length>1){e.preventDefault();const c=chWay(ix).id;chSetWay(ix,c==='direct'?'round':'direct');}}
});

/* ---- the drawing. Two screen pixels to an art pixel, like the viewer and the fights ---- */
const CH_WIN=8.7,CH_TILT=.62;
function chGeo(LW,LH){const ox=Math.round(LW*.23),sx=(LW-ox-16)/CH_WIN,sy=Math.min(sx*CH_TILT,LH*.43/5);return {ox,oy:Math.round(LH*.5),sx,sy,P:q=>[ox+q[0]*sx,LH*.5+q[1]*sy]};}
function chInstall(c){
  if(c._ch)return;c._ch=1;
  const at=e=>{const r=c.getBoundingClientRect(),k=CH.k||1,d=c.dpr||1;return [(e.clientX-r.left)*d/k,(e.clientY-r.top)*d/k];};
  const hit=p=>{let b=null,bd=17;Object.keys(CH.xy).forEach(i=>{const q=CH.xy[i],d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;b=+i;}});return b;};
  const way=p=>{const ix=chIx();if(ix==null)return null;let b=null,bd=8;Object.keys(CH.paths).forEach(id=>CH.paths[id].forEach(q=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;b=id;}}));return b;};
  c.addEventListener('pointermove',e=>{const p=at(e),h=hit(p);CH.mouse=p;CH.hot=h;CH.rt=h==null?way(p):null;c.style.cursor=h!=null||CH.rt?'pointer':'default';});
  c.addEventListener('pointerleave',()=>{CH.mouse=null;CH.hot=null;CH.rt=null;});
  c.addEventListener('click',e=>{const R=R2.R;if(!R||R.phase!=='choose'||S.engaged||SP.anim)return;const p=at(e),h=hit(p),w=h==null?way(p):null;if(h!=null){SND.tap();S.homeSel='c'+h;CH.hot=null;r2Render();}else if(w)chSetWay(chIx(),w);});
}
const chBay=(x,y)=>TT_BAYER[y&3][x&3]/16;
/* the sky and its clouds, painted once a sector */
function chSky(R,LW,LH){
  const k=[R.seed,R.sector,LW,LH].join();if(CH.nebK===k)return CH.neb;CH.nebK=k;const c=CH.neb=document.createElement('canvas');c.width=LW;c.height=LH;const x=c.getContext('2d'),m=SCA_SEC[R.sector]||SCA_SEC[1],r=saRand(hashStr(k)||1);
  x.fillStyle='rgb('+m.bg.join(',')+')';x.fillRect(0,0,LW,LH);const B=[];for(let i=0;i<7;i++)B.push([r()*LW,r()*LH,30+r()*LW*.2,16+r()*LH*.3,m.neb[i%2]]);
  B.forEach(b=>{for(let y=Math.max(0,Math.floor(b[1]-b[3]));y<Math.min(LH,b[1]+b[3]);y++)for(let q=Math.max(0,Math.floor(b[0]-b[2]));q<Math.min(LW,b[0]+b[2]);q++){const e=((q-b[0])/b[2])**2+((y-b[1])/b[3])**2;if(e<1&&(1-e)*.55>chBay(q,y)+.08){x.fillStyle='rgba('+b[4].join(',')+',.2)';x.fillRect(q,y,1,1);}}});
  for(let i=0;i<LW*LH/420;i++){const v=r();x.fillStyle='rgba(225,232,255,'+(.2+v*.7).toFixed(2)+')';x.fillRect(Math.floor(r()*LW),Math.floor(r()*LH),v>.96?2:1,1);}
  return c;
}
/* space we have not looked at yet: a dither that thins toward the edge of what the last scan reached */
function chFog(R,LW,LH,G,reach){
  const k=[LW,LH,reach.toFixed(2)].join();if(CH.fogK===k)return CH.fog;CH.fogK=k;const c=CH.fog=CH.fog||document.createElement('canvas');c.width=LW;c.height=LH;const x=c.getContext('2d'),im=x.createImageData(LW,LH),D=im.data;
  for(let y=0;y<LH;y++)for(let q=0;q<LW;q++){const d=Math.hypot((q-G.ox)/G.sx,(y-G.oy)/G.sy)-reach;if(d>0&&Math.min(.62,.2+d*.3)>chBay(q,y)){const o=(y*LW+q)*4;D[o]=8;D[o+1]=10;D[o+2]=22;D[o+3]=170;}}
  x.putImageData(im,0,0);return c;
}
/* what each kind of trouble looks like */
function chZone(x,z,G,now,hot){
  const c=G.P([z.x,z.y]),rx=z.r*G.sx,ry=z.r*G.sy*1.15,t=REDUCED?0:now/1000,r=saRand(hashStr(z.k+z.x+z.y)||1);
  if(z.k==='dust'||z.k==='shear'){const col=z.k==='dust'?[[176,150,120],[120,98,104]]:[[120,150,255],[90,70,190]];
    for(let y=Math.floor(c[1]-ry);y<=c[1]+ry;y++)for(let q=Math.floor(c[0]-rx);q<=c[0]+rx;q++){const u=(q-c[0])/rx,v=(y-c[1])/ry,e=u*u+v*v+.16*Math.sin(u*5+t*.5+v*3)*Math.sin(v*4-t*.3);if(e>1)continue;
      if(z.k==='dust'){if((1-e)*1.1>chBay(q,y)){x.fillStyle='rgba('+col[(1-e)*.9+.2>chBay(y,q+1)?0:1].join(',')+',.62)';x.fillRect(q,y,1,1);}}
      else if((Math.sin(v*11+Math.sin(u*3+t)*1.3)+1)/2*(1.15-e)>.55+chBay(q,y)*.35){x.fillStyle='rgba('+col[((q+Math.floor(t*26))>>3)&1].join(',')+',.75)';x.fillRect(q,y,1,1);}}
  }else if(z.k==='wreckage'){for(let i=0;i<46;i++){const a=r()*6.28,d=Math.sqrt(r()),s=r(),px=c[0]+Math.cos(a+t*.03*(s+.4))*d*rx,py=c[1]+Math.sin(a+t*.03*(s+.4))*d*ry,w=1+Math.floor(s*4),h=1+Math.floor(r()*3);x.fillStyle=s>.8?'#c3d0dc':s>.4?'#7b8aa3':'#4c5872';x.fillRect(Math.round(px),Math.round(py),w,h);x.fillStyle='rgba(8,10,22,.6)';x.fillRect(Math.round(px),Math.round(py)+h,w,1);}}
  else for(let i=0;i<4;i++){const a=i*1.57+.5,px=Math.round(c[0]+Math.cos(a)*rx*.62),py=Math.round(c[1]+Math.sin(a)*ry*.62),b=(Math.floor(t*1.4)+i)%4===0;x.fillStyle='#566c86';x.fillRect(px-3,py-1,7,4);x.fillStyle='#94b0c2';x.fillRect(px-1,py-3,3,3);x.fillStyle=b?'#ff5a72':'#7a2238';x.fillRect(px,py-4,1,1);if(b)saLine(x,[px,py-4],[px+Math.cos(t+i)*rx*.9,py-4+Math.sin(t+i)*ry*.9],'rgba(255,90,114,.5)',2);}
  if(hot)for(let i=0;i<60;i++){const a=i/60*6.28;x.fillStyle='rgba(255,205,117,.8)';x.fillRect(Math.round(c[0]+Math.cos(a)*(rx+3)),Math.round(c[1]+Math.sin(a)*(ry+3)),1,1);}
}
/* the way there as points, straight or bent round the outside of whatever is in between */
function chPath(R,ix,id,G){
  const c=R.cards[ix],to=c.p?RM.chartAt(R,c.p):[6,0],W=RM.routeOf(R,ix,id),z=id==='round'&&W.zone!=null?R.zones[W.zone]:null,out=[],E=CH.xy[ix]||G.P(to);let m=null;
  if(z){const l=Math.hypot(to[0],to[1])||1,nx=-to[1]/l,ny=to[0]/l,s=(z.x*nx+z.y*ny)>0?-1:1;let k=(z.r*1.55+.25)*2;let my=z.y+ny*s*k;if(Math.abs(my)>7.5)k*=.8;m=G.P([z.x+nx*s*k,z.y+ny*s*k]);}
  const A=[G.ox,G.oy];for(let i=0;i<=80;i++){const t=i/80;out.push(m?[(1-t)*(1-t)*A[0]+2*t*(1-t)*m[0]+t*t*E[0],(1-t)*(1-t)*A[1]+2*t*(1-t)*m[1]+t*t*E[1]]:[A[0]+(E[0]-A[0])*t,A[1]+(E[1]-A[1])*t]);}
  return out;
}
const chFrontX=(G,min)=>min==null?-6:Math.round(5+(1-clamp(min/200,0,1))*(G.ox-27));   /* 200 ship minutes from the left edge to our stern */
function r2Space(c){
  if(!c||c.hidden||!c.offsetParent)return;fit(c);chInstall(c);
  const R=R2.R,X=c.getContext('2d'),W=c.width,H=c.height,d=c.dpr||1,now=performance.now();if(!R){X.fillStyle='#060B16';X.fillRect(0,0,W,H);return;}
  const px=Math.max(2*d,H/300),LH=Math.max(90,Math.round(H/px)),LW=Math.max(140,Math.round(W/px)),k=CH.k=W/LW,G=chGeo(LW,LH);
  if(!CH.buf)CH.buf=document.createElement('canvas');if(CH.buf.width!==LW||CH.buf.height!==LH){CH.buf.width=LW;CH.buf.height=LH;}
  const x=CH.buf.getContext('2d');x.imageSmoothingEnabled=false;try{mdPump(5);}catch(_){}
  const dt=Math.min(.1,(now-(CH.t||now))/1000);CH.t=now;if(CH.pass!==chPass()){CH.fade=CH.pass==null?0:1;CH.pass=chPass();CH.ang=0;}CH.fade=Math.max(0,CH.fade-dt*2.2);
  const choose=R.phase==='choose'&&!R.over,sel=choose&&!S.engaged?chIx():null,look=sel!=null?sel:CH.hot,an=SP.anim,labs=[];
  x.drawImage(chSky(R,LW,LH),0,0);
  /* lanes toward the gate, so ahead reads as ahead */
  for(let q=G.ox+18;q<LW-6;q+=9)for(let j=-2;j<=2;j++){if(!j)continue;const y=Math.round(G.oy+j*LH*.19),f=((q+now/90)%72)/72;x.fillStyle='rgba(148,176,194,'+(.1+.16*f*(REDUCED?0:1)).toFixed(2)+')';x.fillRect(q,y,3,1);}
  /* the gate, always at the end of the road */
  const gi=R.cards.findIndex(q=>q.type==='gate'),GA=RM.gateAt(R),togo=GA?GA-R.passage:null;
  if(gi<0&&GA){const gx=LW-14,gy=G.oy,b=REDUCED?.6:.5+.3*Math.sin(now/700);for(let i=0;i<120;i++){const a=i/120*6.28;x.fillStyle=i%10<7?'rgba(255,205,117,.85)':'#94b0c2';x.fillRect(Math.round(gx+Math.cos(a)*9),Math.round(gy+Math.sin(a)*24),2,2);if(i%2){x.fillStyle='rgba(115,239,247,'+(b*.55).toFixed(2)+')';x.fillRect(Math.round(gx+Math.cos(a)*5*((i%7)/7)),Math.round(gy+Math.sin(a)*20*((i%7)/7)),1,1);}}
    labs.push({x:LW-12,y:G.oy+31,t:'THE GATE',c:'#ffcd75',a:'r'},{x:LW-12,y:G.oy+40,t:togo===1?'NEXT PASSAGE':togo+' PASSAGES ON',c:'#c3d0dc',a:'r'});}
  (R.zones||[]).forEach((z,i)=>{const s=sel!=null&&RM.routes(R,sel)[0].zone===i,near=CH.mouse&&(()=>{const q=G.P([z.x,z.y]);return Math.abs(CH.mouse[0]-q[0])<z.r*G.sx&&Math.abs(CH.mouse[1]-q[1])<z.r*G.sy;})();chZone(x,z,G,now,s||near);const q=G.P([z.x,z.y]);labs.push({x:q[0],y:q[1]+z.r*G.sy*1.15+3,t:r2U(RM.ZONES[z.k].name)+(near&&sel==null?'. '+r2U(RM.ZONES[z.k].text):''),c:s||near?'#ffcd75':'#94b0c2',a:'c',lo:!(s||near)});});
  /* what we have looked at, and the pulse */
  const seen=Math.max(2.6,R.seen||0),pt=an?clamp((now-an.t0)/900,0,1):1,lit=an?an.from+(an.reach-an.from)*pt:seen;x.drawImage(chFog(R,LW,LH,G,an?Math.round(lit*8)/8:seen),0,0);
  const ring=(r,col,gap,th)=>{const n=Math.round(r*G.sx*5);for(let i=0;i<n;i+=gap){const a=i/n*6.283,q=Math.round(G.ox+Math.cos(a)*r*G.sx),y=Math.round(G.oy+Math.sin(a)*r*G.sy);if(q>=0&&y>=0&&q<LW&&y<LH){x.fillStyle=col;x.fillRect(q,y,th||1,th||1);}}};
  if(an&&pt<1){ring(an.reach*pt,'rgba(230,255,255,.95)',1,2);ring(Math.max(.1,an.reach*pt-.35),'rgba(115,239,247,.6)',2);ring(Math.max(.1,an.reach*pt-.8),'rgba(115,239,247,.35)',4);}
  else if(choose&&!S.engaged&&sel==null&&R.cards.some(q=>q.p&&!q.id)){const r=RM.scanReach(R);ring(r,'rgba(115,239,247,'+(CH.scanHot?.95:.4)+')',CH.scanHot?3:8);}
  /* the hunters: a front that is as far back as they are behind us */
  const gap=chGap(R),fx=gap.in?G.ox-19:chFrontX(G,gap.min);CH.front=CH.front==null||CH.fade>.9?fx:CH.front+(fx-CH.front)*Math.min(1,dt*3);
  const plan=sel!=null&&!an?chPlan(sel):null,ink=(fx0,al)=>{for(let y=0;y<LH;y++){const e=Math.round(fx0+Math.sin(y*.21+now/500)*1.6+Math.sin(y*.07-now/900)*2.4-Math.abs(y-G.oy)*.05);for(let q=0;q<e;q++)if((.16+.5*Math.pow(q/Math.max(1,e),2))*al>chBay(q,y)){x.fillStyle='rgba(240,64,96,.5)';x.fillRect(q,y,1,1);}if(e>=0){x.fillStyle='rgba(255,110,132,'+(.95*al).toFixed(2)+')';x.fillRect(e,y,1,1);}}};
  if(!R.over&&(gap.min!=null||gap.in)){ink(CH.front,1);
    const v=(vx,vy,s)=>{for(let i=0;i<s;i++){x.fillStyle=i<2?'#ffd0d6':'#ff5a72';x.fillRect(Math.round(vx-i),Math.round(vy-i),2,1);x.fillRect(Math.round(vx-i),Math.round(vy+i),2,1);}};const bob=REDUCED?0:Math.sin(now/400);v(CH.front-1+bob,G.oy,6);v(CH.front-8-bob,G.oy-15,5);v(CH.front-8+bob,G.oy+15,5);
    if(plan&&!plan.way.quiet&&!gap.in&&plan.after!=null){const nx2=plan.caught?G.ox-13:chFrontX(G,plan.after);for(let y=8;y<LH-8;y++)if((y+Math.floor(now/90))%5<3){x.fillStyle='rgba(255,150,160,.95)';x.fillRect(nx2,y,1,1);}for(let q=Math.round(CH.front)+3;q<nx2-1;q+=4){const o=REDUCED?0:Math.floor(now/110)%4;[-24,24].forEach(yy=>{x.fillStyle='rgba(255,120,140,.7)';x.fillRect(q+o,G.oy+yy,2,1);});}}
    labs.push({x:4,y:5,t:hunterU(),c:'#ff8ea0',a:'l',keep:1},{x:4,y:14,t:gap.in?'RIGHT BEHIND US':chMin(gap.min)+' BEHIND',c:'#ffd0d6',a:'l',keep:1});}
  /* places */
  const hits=an?new Set(an.hits.slice(an.shown).filter(h=>!h.identified).map(h=>h.ix)):new Set(),L=choose?chShown().filter(o=>o.c.p&&!hits.has(o.i)):[];CH.xy={};
  L.forEach(o=>{const q=G.P(RM.chartAt(R,o.c.p));CH.xy[o.i]=[clamp(q[0],o.c.old?12:G.ox+20,LW-20),clamp(q[1],15,LH-24)];});
  /* the way there */
  CH.paths={};const li=look!=null&&CH.xy[look]&&!an?look:null;
  if(li!=null){const on=chWay(li).id;RM.routes(R,li).slice().sort((a,b)=>(a.id===on)-(b.id===on)).forEach(r=>{const P=chPath(R,li,r.id,G);if(sel===li)CH.paths[r.id]=P;const me=r.id===on,hv=CH.rt===r.id;if(sel!==li&&!me)return;let run=0;
      for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])));for(let j=0;j<n;j++){run++;const f=(run-(REDUCED?0:Math.floor(now/45)))%9;if(me?((f+9)%9)<6:run%5<2){x.fillStyle=me?'#ffcd75':hv?'rgba(255,240,200,.95)':'rgba(195,208,220,.5)';const q=Math.round(a[0]+(b[0]-a[0])*j/n),y=Math.round(a[1]+(b[1]-a[1])*j/n);x.fillRect(q,y,me?2:1,me?2:1);}}}});}
  const num=[];
  L.forEach(o=>{const q=CH.xy[o.i],cc=o.c,un=!cc.id,col='rgb('+saRGB(un?'lav':spCol(cc)).join(',')+')',cx=Math.round(q[0]),cy=Math.round(q[1]),me=sel===o.i,ht=CH.hot===o.i;
    x.fillStyle='rgba(8,10,22,.55)';for(let i=-11;i<=11;i++){const h=Math.round(Math.sqrt(121-i*i)*.8);x.fillRect(cx+i,cy-h,1,h*2+1);}
    let art=null;if(!un&&chHostile(cc)&&cc.foe)try{art=mdCanvas(r2ArtDef(cc.foe),now);}catch(_){}
    if(un){for(let i=0;i<20;i++){const a=Math.random()*6.28,r=Math.random()*8;x.fillStyle='rgba(170,182,216,'+(.25+Math.random()*.55).toFixed(2)+')';x.fillRect(Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r*.8),1,1);}chIcon(x,SCA_GLYPH[spBlipName(cc)],cx,cy,2,col,col);}
    else if(art){const w=cc.type==='guardian'?46:36,h=Math.round(w*art.height/art.width);x.save();x.translate(cx,cy);x.scale(-1,1);x.drawImage(art,-w/2,-h/2,w,h);x.restore();}
    else chIcon(x,spIcon(cc),cx,cy,2,col,'#ffffff');
    const ph=an&&an.pop&&an.pop[o.i]?clamp((now-an.pop[o.i])/420,0,1):1;if(ph<1){const r=6+ph*16;for(let i=0;i<40;i++){const a=i/40*6.28;x.fillStyle='rgba(230,255,255,'+(1-ph).toFixed(2)+')';x.fillRect(Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r*.8),2,2);}}
    if(me||ht){const b=14+(Math.floor(now/300)%2);x.fillStyle=me?'#ffcd75':'#fff';[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy])=>{x.fillRect(cx+sx*b-(sx>0?4:0),cy+sy*(b-3),5,1);x.fillRect(cx+sx*b,cy+sy*(b-3)-(sy>0?4:0),1,5);});}
    labs.push({x:cx,y:cy+14,t:chName(cc,o.i),c:me||ht?'#fff':col,a:'c',keep:1});num.push([cx-13,cy-12,chShown().findIndex(v=>v.i===o.i)+1]);});
  /* us */
  let ship=null;try{ship=mdCanvas(r2ArtDef('pf'),now);}catch(_){}
  const tgt=li!=null&&CH.paths[chWay(li).id]?(()=>{const P=CH.paths[chWay(li).id];return Math.atan2(P[8][1]-P[0][1],P[8][0]-P[0][0]);})():0;CH.ang+=(tgt-CH.ang)*Math.min(1,dt*4);
  if(ship){const w=44,h=w*ship.height/ship.width;x.save();x.translate(G.ox,G.oy+(REDUCED?0:Math.round(Math.sin(now/900))));x.rotate(Math.round(CH.ang*16)/16);x.drawImage(ship,Math.round(-w/2),Math.round(-h/2),w,Math.round(h));for(let i=0;i<4;i++){x.fillStyle=['#fff','#ffcd75','#ef7d57','#7a2238'][i];if((Math.floor(now/90)+i)%4)x.fillRect(-w/2-2-i*3,-1,2,2);}x.restore();}
  if(CH.fade>0){x.fillStyle='#070a16';for(let y=0;y<LH;y++)for(let q=0;q<LW;q++)if(chBay(q,y)<CH.fade)x.fillRect(q,y,1,1);}
  X.imageSmoothingEnabled=false;X.drawImage(CH.buf,0,0,W,H);
  /* words, at full resolution, kept off each other */
  const fs=clamp(H/28,13*d,19*d);X.font=cfont(fs/1.25);X.textBaseline='top';const box=[];
  labs.sort((a,b)=>(b.keep?1:0)-(a.keep?1:0)).forEach(l=>{const w=X.measureText(l.t).width,h=fs*1.02;let tx=l.x*k-(l.a==='c'?w/2:l.a==='r'?w:0),ty=l.y*k;tx=clamp(tx,6*d,W-w-6*d);for(let i=0;i<4&&box.some(b=>tx<b[0]+b[2]&&tx+w>b[0]&&ty<b[1]+b[3]&&ty+h>b[1]);i++)ty+=h;if(ty+h>H)return;if(l.lo&&box.some(b=>tx<b[0]+b[2]&&tx+w>b[0]&&ty<b[1]+b[3]&&ty+h>b[1]))return;box.push([tx,ty,w,h]);X.fillStyle='rgba(6,8,18,.72)';X.fillRect(tx-4*d,ty-1*d,w+8*d,h);X.fillStyle=l.c;X.fillText(l.t,tx,ty);});
  num.forEach(n=>{const s=fs*.98;X.fillStyle='#ffcd75';X.fillRect(n[0]*k-s/2,n[1]*k-s/2,s,s);X.fillStyle='#1a1c2c';X.textAlign='center';X.fillText(n[2],n[0]*k,n[1]*k-s*.5);X.textAlign='left';});
  X.fillStyle='rgba(0,0,0,.1)';for(let y=0;y<H;y+=3*d)X.fillRect(0,y,W,d);X.textBaseline='alphabetic';
}
function chIcon(x,rows,cx,cy,s,col,hi){if(!rows)return;const n=rows.length,o=Math.floor(n*s/2);rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const ch=r[i];if(ch==='.')continue;x.fillStyle=ch==='+'?hi:col;x.fillRect(cx-o+i*s,cy-o+j*s,s,s);}});}

/* ---- the scan: run it in the engine, then play it out ---- */
function r2DoScan(){
  const R=R2.R;if(!R||R.phase!=='choose'||R.over||SP.anim||S.engaged)return;
  if(R.intercept&&r2MeetIntercept({kind:'scan'}))return;
  const from=Math.max(2.6,R.seen||0),r=RM.scan(R,{noIntercept:true});if(!r.ok){r2Snd('err');r2Say(r.why||'CANNOT SCAN',true);return;}
  S.homeSel=null;CH.scanHot=false;const A=SP.anim={t0:performance.now(),from,reach:Math.max(from,r.reach),hits:r.hits,shown:0,pop:{}};r2Snd('sweep');
  const step=window.__FASTFEED__||REDUCED?40:330,first=window.__FASTFEED__||REDUCED?60:700,tick=()=>{
    if(SP.anim!==A)return;if(R2.R!==R){SP.anim=null;return;}const t=performance.now()-A.t0,due=t<first?0:Math.min(A.hits.length,Math.floor((t-first)/step)+1);
    while(A.shown<due){const h=A.hits[A.shown++];A.pop[h.ix]=performance.now();r2Snd(R.cards[h.ix].id?'blipId':'blip');if(curView==='home')r2HomeMap();}
    if(t<first+A.hits.length*step+300){requestAnimationFrame(tick);return;}
    SP.anim=null;r2ScanRec({mode:'pulse',hits:r.hits.map(h=>h.ix),empty:!!r.empty});
    if(r.empty){r2Snd('scanNone');r2VoxCard('SCAN, '+r.scanMin+' MINUTES',['NOTHING ELSE OUT THERE.'],'');r2Voice('scanEmpty');}
    else{r2VoxCard('SCAN, '+r.scanMin+' MINUTES',r.hits.map(h=>{const c=R.cards[h.ix];return chName(c,h.ix)+', '+fmt(c.d)+' LY';}),'');
      const foe=r.hits.map(h=>R.cards[h.ix]).find(c=>c.id&&c.foe&&chHostile(c)),odd=r.hits.map(h=>R.cards[h.ix]).find(c=>c.id&&c.type==='anomaly');
      if(foe)r2Voice('scanHostile',{foe:RD.ENEMIES[foe.foe]?RD.ENEMIES[foe.foe].name:'a warship'});
      else if(odd&&r2Reading(odd))r2VoxOfficer('science',r2Reading(odd));   /* the science officer tells us what it is, not what the story is called */
      else if(r.hits.length>1)r2Voice('scanMany',{n:r.hits.length});
      else{const c=R.cards[r.hits[0].ix];if(r2Reading(c))r2VoxOfficer('science',r2Reading(c));}}
    r2Save();r2Render();};
  requestAnimationFrame(tick);r2Save();r2Render();
}

if(/netlify\.app$/.test(location.hostname))document.documentElement&&document.addEventListener('DOMContentLoaded',()=>document.body.classList.add('on-netlify')),document.body&&document.body.classList.add('on-netlify');
