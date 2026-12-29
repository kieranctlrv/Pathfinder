/* ==== TEACHING: tips at the moment a thing first matters, and the How to Play panel ====
   There is no tutorial level. Each tip waits for its moment (when), points at the thing it is about (at), and is shown once ever
   on this device. One at a time; it never takes focus or blocks a click, and it steps aside when you do what it says (done).
   GOT IT or Q closes it. Settings and the pause menu can replay them or turn them off.
   To add one: a row in TIPS (side is where it would rather sit). who is a department (spoken by that officer) or null (the ship's computer). */
const TCH={on:null,el:null,fr:null,next:0,t0:0,seen:{},off:false,mark:{}};
try{const j=JSON.parse(localStorage.getItem('pf-tips')||'null');if(j){TCH.off=!!j.off;TCH.seen=j.seen&&typeof j.seen==='object'?j.seen:{};}}catch(e){}
function thSave(){try{localStorage.setItem('pf-tips',JSON.stringify({off:TCH.off,seen:TCH.seen}));}catch(e){}}
const thBtn=(sel,re)=>$$(sel).find(b=>re.test(b.textContent)&&b.offsetParent);
const thTab=n=>$('.tab[data-go="'+n+'"]');
const thMap=R=>R.phase==='choose'&&curView==='home'&&!S.engaged&&!SP.anim;
const thFight=R=>R.phase==='fight'&&R.fight&&!R.fight.over&&!R2.busy&&curView==='tactical';
const thCards=R=>R.cards.filter(c=>c.found);
const thYard=R=>R.phase==='choose'&&curView==='engineering'&&!S.engaged&&!!window.RunParts;
const thFitKey=R=>Object.keys(R.ship.fitted).map(k=>(R.ship.fitted[k]||{}).part).join();
const thReady=R=>Object.keys(R.ship.fitted).find(k=>{const f=R.ship.fitted[k];return f&&f.up==null&&f.xp>=1&&!R.ship.offline[k]&&RunParts.byId[f.part];});
const thTubes=f=>Object.keys(f.weapons||{}).some(k=>{const T=f.weapons[k].tubes;return T&&T.n<T.max;});
const TIPS=[
  /* finding somewhere to go */
  {id:'scan',who:'science',t:'We can only fold to what we can see. One scan goes out in every direction, and whatever it touches goes on the chart.',
    at:()=>$('#ch-scan'),when:R=>thMap(R)&&!thCards(R).length,done:R=>SP.anim||thCards(R).length>0},
  {id:'pick',side:'up',who:'operations',t:'That\'s us on the left, and the gate is at the far end. Pick somewhere to stop on the way.',
    at:()=>$('#ch-bar .ch-list'),when:R=>thMap(R)&&thCards(R).length&&!S.homeSel,done:()=>!!S.homeSel||S.engaged},
  {id:'ways',side:'up',who:'operations',t:'There\'s something between us and there. Through it is shorter, but it does something to us. Round it is longer. Try both and watch the numbers.',
    at:()=>$('#ch-bar .ch-ways'),when:R=>thMap(R)&&!!$('#ch-bar .ch-ways'),done:()=>S.engaged||!S.homeSel},
  {id:'fold',side:'up',who:'operations',t:'A hard fold burns lumite. A slow one is cheap, but it gives {hunter} longer to catch up. The dotted red line is where they will be.',
    at:()=>$('#ch-bar .ch-sp'),when:R=>thMap(R)&&!!$('#ch-bar .ch-sp'),done:()=>S.engaged||!S.homeSel},
  {id:'transit',who:null,t:'Under way. Hold F, or this button, to hurry the clock along. Nothing is lost by it.',
    at:()=>$('#hm-ff'),when:()=>curView==='home'&&S.engaged&&R2.trip&&R2.trip.at>.15,done:()=>!S.engaged||R2.ff},
  {id:'blip',who:'science',t:'That one is only a smudge so far. Scan again and I can tell you what it is, or fold there and find out in person.',
    at:R=>{const i=R.cards.findIndex(c=>c.found&&!c.id);return i>=0?$('#ch-bar .dc[data-ix="'+i+'"]'):null;},when:R=>TCH.seen.pick&&thMap(R)&&!S.homeSel&&R.cards.some(c=>c.found&&!c.id),done:()=>!!S.homeSel||!!SP.anim},
  /* the clock behind you */
  {id:'intercept',who:'security',t:'{Hunter} has our scent. They reach us on the next scan or fold, so set the power the way you want it now.',
    at:()=>$('.tb-thr'),when:R=>R.phase==='choose'&&!!R.intercept&&!S.engaged,done:R=>!R.intercept},
  {id:'threat',who:'security',t:'This is how close {hunter} is. It climbs with ship time, so scans and folds feed it. At 25, 50 and 75 someone catches up with us.',
    at:()=>$('.tb-thr'),when:R=>R.phase==='choose'&&R.threat>=9&&!S.engaged&&(R.stats.folds||0)>=1},
  {id:'lumite',who:'engineering',t:'Lumite is getting low. A gentler fold factor stretches it, and traders, wrecks and the gate all carry more.',
    at:()=>$('.tb-r[data-k="lum"]'),when:R=>R.phase==='choose'&&!S.engaged&&R.ship.lumite<4},
  /* the ship */
  {id:'power',who:'engineering',t:'Slide the power about as much as you like while nobody is shooting. Sensors see further, propulsion folds faster, and the other two are for company.',
    at:()=>curView==='home'?($('#gauges')||$('#presets')):thTab('engineering'),when:R=>thMap(R)&&(R.stats.folds||0)>=1&&!R.intercept,done:R=>TCH.mark.power!=null&&TCH.mark.power!==JSON.stringify(R.power)},
  {id:'fit',who:'operations',t:'There is a spare in the hold, and it does nothing in a crate. Engineering can put it on the ship.',
    at:()=>thTab('engineering'),when:R=>R.phase==='choose'&&!S.engaged&&curView!=='engineering'&&R.ship.hold.length>0,done:()=>curView==='engineering'},
  {id:'yard',side:'up',who:'engineering',t:'Pick a spare and the slots it fits light up green. Or drag it straight onto the ship. Whatever comes out goes in the hold, so nothing is lost by trying.',
    at:()=>$('#yd-hold'),when:R=>thYard(R)&&R.ship.hold.length>0,done:R=>TCH.mark.fit!==thFitKey(R)},
  {id:'teams',side:'left',who:'engineering',t:'Parts come in teams. Two from one team link up and do something extra, and three do it properly. This is where to keep count.',
    at:()=>$('#yd-links'),when:R=>thYard(R)&&Object.keys(RunParts.teams(R.ship.fitted,{})).length>0||thYard(R)&&R.ship.hold.some(h=>(RunParts.byId[h.part]||{}).team)},
  {id:'ready',who:'engineering',t:'That part has learned something on the job. Pick one of its two upgrades whenever you like. It keeps the one you choose.',
    at:()=>$('#view .yd-t.rdy')||(curView!=='engineering'?thTab('engineering'):$('#yd-al')),when:R=>R.phase==='choose'&&!S.engaged&&!!thReady(R),done:R=>!thReady(R)},
  {id:'broken',who:'engineering',t:'Something got knocked out, and any link it was part of went with it. I can mend it in Engineering for a little salvage.',
    at:()=>curView==='engineering'?$('#yd-al'):thTab('engineering'),when:R=>R.phase==='choose'&&!S.engaged&&Object.keys(R.ship.offline).length>0,done:R=>!Object.keys(R.ship.offline).length},
  {id:'rank',who:'medical',t:'Somebody earned a promotion. A higher rank brings a new knack for the station, and the parts in their care learn faster.',
    at:()=>curView==='home'?$('.p-crew'):null,when:R=>R.phase==='choose'&&!S.engaged&&(R.stats.promos||0)>0},
  /* a first fight, a turn at a time */
  {id:'fight',who:'security',t:'We each take one action a turn. Pick a weapon, check the odds at the bottom, then press it again or hit Space to fire.',
    at:()=>$('#view .r2-wl'),when:R=>thFight(R),done:R=>R.fight&&R.fight.turn>1},
  {id:'fscan',side:'down',who:'science',t:'We can see them winding up, but not which side they are aiming at. A scan costs our turn and tells us exactly.',
    at:()=>thBtn('#view .r2-tr .btn',/SCAN/),when:R=>thFight(R)&&R.fight.turn>=2&&!RC.view(R.fight).enemy.intent&&!!(TL.sc&&TL.sc.tell&&TL.sc.tell.hit),done:R=>R.fight&&!!RC.view(R.fight).enemy.intent},
  {id:'fbrace',side:'down',who:'engineering',t:'Now we know where that shot is going. Brace that side and we shrug off a good part of it.',
    at:()=>thBtn('#view .r2-tr .btn',/BRACE/),when:R=>{if(!thFight(R))return false;const i=RC.view(R.fight).enemy.intent;return !!(i&&i.arc);},done:()=>!!(R2.sel&&R2.sel.type==='brace')},
  {id:'screens',who:'security',t:'Lances take their screen down. Torpedoes want bare hull, so it often pays to keep one back until the screen is gone.',
    at:()=>$('#view .tl-es'),when:R=>{if(!thFight(R)||R.fight.turn<2)return false;const e=RC.view(R.fight).enemy;return e.screenPips>0||e.armour>0;}},
  {id:'tubes',who:'security',t:'That tube reloads by itself in a few turns, and every fight starts with them full. There is nothing to save them for but a better moment.',
    at:()=>$('#view .r2-wl'),when:R=>thFight(R)&&thTubes(R.fight)},
  {id:'fire',side:'down',who:'security',t:'Fire hurts them at the end of every turn, screen or no screen. The next few turns can be about staying in one piece.',
    at:()=>$('#view .tl-es'),when:R=>thFight(R)&&!!(R.fight.enemy.burn&&R.fight.enemy.burn.turns>0)},
  {id:'knock',side:'down',who:'engineering',t:'They knocked a part out. A turn on repairs brings it back now, or it can wait for salvage after the fight.',
    at:()=>thBtn('#view .r2-tr .btn',/REPAIR/)||$('#view .r2-tr'),when:R=>thFight(R)&&Object.keys(R.fight.ship.offline||{}).length>0},
  {id:'frange',who:'operations',t:'Distance matters. Lances like it long, torpedoes like it close, and I can move us either way.',
    at:()=>$('#view .r2-rg'),when:R=>thFight(R)&&R.fight.turn>=3},
  {id:'forder',who:null,t:'Officer orders are free, once each per fight. They do not use your turn, and nobody gets a prize for saving them.',
    at:()=>$('#view .r2-or'),when:R=>thFight(R)&&R.fight.turn>=4},
  /* places */
  {id:'shop',who:'operations',t:'Traders take salvage. The clock stops while we are docked, so read everything twice if you like.',
    at:()=>$('#enc .choices'),when:R=>R.phase==='offers'&&!$('#enc').hidden&&!!R.offers&&!!(R.offers.shop||R.offers.trader),done:R=>R.phase!=='offers'},
  {id:'loot',who:'operations',t:'One thing comes with us and the rest stays. Look for a part on a team you already fly. The risky ones tend to be better, and they cost what they say.',
    at:()=>$('#enc .choices'),when:R=>R.phase==='offers'&&!$('#enc').hidden&&!!R.offers&&!R.offers.auto&&!R.offers.shop&&!R.offers.trader&&!R.offers.taken,done:R=>R.phase!=='offers'||!R.offers||!!R.offers.taken},
  {id:'event',who:null,t:'Ship time is stopped. Each answer shows what it costs, what it pays and what could go wrong. Take as long as you want.',
    at:()=>$('#enc .choices'),when:R=>R.phase==='event'&&!$('#enc').hidden,done:R=>R.phase!=='event'},
  {id:'dock',who:'engineering',t:'A proper dock at last. Hull first, then lumite, then have them teach a part a thing or two. Past the gate the threat starts low again.',
    at:()=>$('#enc .choices'),when:R=>R.phase==='refit'&&!$('#enc').hidden,done:R=>R.phase!=='refit'}
];
/* each sector's hazard is explained once, in the engine's own words */
Object.keys(RD.HAZARDS||{}).forEach(n=>{const h=RD.HAZARDS[n];TIPS.splice(TIPS.findIndex(d=>d.id==='lumite'),0,{id:'hz-'+h.id,who:'science',t:'Something to know about this sector. '+(h.text||h.name),at:()=>$('#fd-now'),when:R=>thMap(R)&&R.sector===+n});});
const thOn=()=>!TCH.off&&(!window.__NOLAUNCH__||!!window.__TIPS__);   /* tests run without tips unless they ask */
function thText(d,R){return bt(typeof d.t==='function'?d.t(R):d.t);}
function thClose(seen){
  if(TCH.on&&seen){TCH.seen[TCH.on.id]=1;thSave();}
  TCH.on=null;TCH.next=performance.now()+1400;if(TCH.el)TCH.el.hidden=true;if(TCH.fr)TCH.fr.hidden=true;
}
function thShow(d,R,a){
  if(!TCH.el){
    TCH.fr=el('div','th-fr');TCH.fr.hidden=true;document.body.appendChild(TCH.fr);
    TCH.el=el('div','th');TCH.el.setAttribute('role','status');TCH.el.innerHTML='<b></b><p></p><div><button type="button" class="mini th-ok">GOT IT · Q</button><button type="button" class="mini th-no">TURN OFF TIPS</button></div>';document.body.appendChild(TCH.el);
    $('.th-ok',TCH.el).addEventListener('click',()=>{SND.tap();thClose(true);});
    $('.th-no',TCH.el).addEventListener('click',()=>{SND.back();thOff(true);});
  }
  const o=d.who&&r2Officer(d.who);
  TCH.on=d;TCH.t0=performance.now();TCH.mark.power=JSON.stringify(R.power);TCH.mark.fit=thFitKey(R);
  $('b',TCH.el).textContent=d.who?R2_DEPT[d.who]+(o&&o.alive?' · '+o.nm.toUpperCase():''):'SHIP\'S COMPUTER';
  TCH.el.style.setProperty('--tc','var(--'+(d.who?{engineering:'orange',operations:'peach',science:'blue',security:'salmon',medical:'lav'}[d.who]:'peri')+')');
  $('p',TCH.el).textContent=thText(d,R);TCH.el.hidden=false;TCH.fr.hidden=false;
  if(!REDUCED){TCH.el.classList.remove('in');void TCH.el.offsetWidth;TCH.el.classList.add('in');}
  thPlace(a);r2Snd('blip');
}
/* beside the thing it is about, never on top of it */
function thPlace(a){
  const r=a.getBoundingClientRect(),W=innerWidth,H=innerHeight,w=TCH.el.offsetWidth,h=TCH.el.offsetHeight,g=14,cx=clamp(r.left+r.width/2-w/2,10,W-w-10),cy=clamp(r.top+r.height/2-h/2,10,H-h-10);
  const S4={down:r.bottom+g+h<H-6&&[cx,r.bottom+g],up:r.top-g-h>6&&[cx,r.top-g-h],left:r.left-g-w>6&&[r.left-g-w,cy],right:r.right+g+w<W-6&&[r.right+g,cy]};   /* a tip can ask for a side, to keep clear of controls it talks about */
  const at=S4[TCH.on.side]||S4.down||S4.up||S4.left||S4.right||[W-w-14,Math.max(10,r.top+8)];
  TCH.el.style.left=Math.round(at[0])+'px';TCH.el.style.top=Math.round(at[1])+'px';
  TCH.fr.style.cssText='left:'+Math.round(r.left-5)+'px;top:'+Math.round(r.top-5)+'px;width:'+Math.round(r.width+10)+'px;height:'+Math.round(r.height+10)+'px';
}
const thVis=a=>{if(!a)return false;const r=a.getBoundingClientRect();return r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight;};
function thTick(){
  const R=R2.R,now=performance.now(),quiet=!R2.live||!R||!!SEC.el||R.over||R2.pause||document.hidden||!thOn()||!!HP.h||!$('#launch').hidden||toastActive();
  if(TCH.on){
    const d=TCH.on;let a=null,ok=false,fin=false;
    try{fin=!quiet&&d.done&&d.done(R);a=!quiet&&d.at(R);ok=!quiet&&d.when(R);}catch(e){}
    if(fin&&now-TCH.t0>700)return thClose(true);
    if(!ok||!thVis(a))return thClose(now-TCH.t0>6000);      /* its moment passed: count it as read only if there was time to read it */
    thPlace(a);return;
  }
  if(quiet||now<TCH.next)return;
  for(const d of TIPS){
    if(TCH.seen[d.id])continue;let a=null;
    try{if(!d.when(R))continue;if(d.done&&!/^(power|yard)$/.test(d.id)&&d.done(R))continue;a=d.at(R);}catch(e){continue;}
    if(!thVis(a))continue;
    thShow(d,R,a);return;
  }
}
setInterval(()=>{try{thTick();}catch(e){}},220);
document.addEventListener('keydown',e=>{if((e.key==='q'||e.key==='Q')&&TCH.on&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA')return;SND.tap();thClose(true);}});
function thOff(off){TCH.off=!!off;thSave();thClose(false);}
function thReplay(){TCH.seen={};TCH.off=false;thSave();TCH.next=performance.now()+600;}
/* the two buttons, for Settings and the pause menu */
function thButtons(host){
  const a=el('button','btn sm'),b=el('button','btn sm'),n=el('p','note');[a,b].forEach(x=>{x.type='button';x.style.setProperty('--bc','var(--blue)');});
  const upd=t=>{a.textContent=TCH.off?'TIPS: OFF':'TIPS: ON';a.classList.toggle('on',!TCH.off);b.textContent='REPLAY TIPS';n.textContent=t||'TIPS SHOW ONCE, WHEN A THING FIRST MATTERS.';};
  a.addEventListener('click',()=>{SND.ok();thOff(!TCH.off);upd();});b.addEventListener('click',()=>{SND.ok();thReplay();upd('EVERY TIP WILL SHOW AGAIN AS IT COMES UP.');});
  const r=el('div','rowbtn');r.appendChild(a);r.appendChild(b);host.appendChild(r);host.appendChild(n);upd();
}

/* ---- HOW TO PLAY: one page, for the launch menu and the pause menu ---- */
const HOWTO=[
  ['THE VOYAGE','Five sectors, a handful of passages in each. Every passage: scan, pick somewhere, fold there, deal with what you find. A guardian holds the way out, and the gate behind it repairs and refits. Whoever you are hunting waits at the end of the fifth.'],
  ['TIME IS THE COST','Scans and folds spend ship time, and ship time brings the hunters closer. At 25, 50 and 75 percent threat they catch you. Fights, talks, traders and pausing stop the clock.'],
  ['LUMITE','Fold fuel. Distance and fold factor both raise the price. If there is none left and nothing in reach, the voyage is over.'],
  ['FIGHTS','One action each per turn: fire, scan, move, brace, repair. Lances strip screens, torpedoes want bare hull. Tubes are full at the start of a fight and reload by themselves. Scan to read their next move, then brace the side they aim at. Officer orders are free.'],
  ['THE SHIP','Twelve parts, and spares in the hold. Swap them in Engineering any time nobody is shooting. A part that does its job earns one upgrade, picked from two. Power slides about freely.'],
  ['TEAMS','Storm, Ember, Ghost and Bulwark. Two working parts from one team link up for a bonus, and a third brings a second one. A knocked-out part does not count.'],
  ['THE CREW','Officers gain rank by fighting and can be lost. A Run ends for good, but it earns commendations to train the next crew.']
];
const HOWKEYS=[['ANYWHERE',[['P or Esc','Pause'],['Q','Close a tip'],['Tab, Enter','Move between buttons, press one']]],
  ['ON THE MAP',[['1 to 9','Pick a destination'],['Enter','Engage'],['Esc','Back to the list'],['Hold F','Hurry a fold'],['+  -  0','Zoom, reset'],['Drag','Turn the view']]],
  ['IN A FIGHT',[['1 to 4','Weapons'],['S','Scan'],['G','Brace, again to change side'],['R, T','Closer, further'],['Y','Repair'],['H, F','Hold, flee'],['Z X C V B','Officer orders'],['Space','Do it, or skip the replay']]]];
function thHowto(host){
  const w=el('div','th-how'),l=el('div','th-hl'),r=el('div','th-hr');
  HOWTO.forEach(h=>{const d=el('section');d.innerHTML='<h4></h4><p></p>';d.children[0].textContent=h[0];d.children[1].textContent=h[1];l.appendChild(d);});
  HOWKEYS.forEach(g=>{const d=el('section'),dl=el('dl');d.appendChild(Object.assign(el('h4'),{textContent:g[0]}));g[1].forEach(k=>{dl.appendChild(Object.assign(el('dt'),{textContent:k[0]}));dl.appendChild(Object.assign(el('dd'),{textContent:k[1]}));});d.appendChild(dl);r.appendChild(d);});
  w.appendChild(l);w.appendChild(r);host.appendChild(w);
}

/* ---- the Settings station in a Run ---- */
function r2SettingsView(root){
  const R=R2.R,lp=r2P('SOUND AND COMFORT','blue'),l=r2Body(lp),rp=r2P('THIS RUN','peach'),r=r2Body(rp),head=(b,t)=>b.appendChild(Object.assign(el('h4'),{textContent:t}));
  [lp,rp].forEach(p=>root.appendChild(p));root.style.gridTemplateColumns='minmax(0,1fr) minmax(0,1fr)';l.classList.add('st-b');r.classList.add('st-b');
  head(l,'SOUND');const a=el('div','au-p');l.appendChild(a);auPanel(a);l.appendChild(r2Note('Ambience is the hum of the bridge. It rises as the ship folds.'));
  head(l,'READING AND COMFORT');const w=r2Row(),t=r2Btn('','blue',()=>{cycleTextSize();u();},false,'sm'),f=r2Btn('','blue',()=>{S.set.noflash=!noFlash();saveSettings();applyA11y();u();},false,'sm'),u=()=>{t.textContent='TEXT SIZE: '+tsName();f.textContent='REDUCE FLASHING: '+(noFlash()?'ON':'OFF');f.classList.toggle('on',noFlash());};
  u();w.appendChild(t);w.appendChild(f);const sp=r2Btn(saySpdTxt(),'blue',()=>{saySpdNext();sp.textContent=saySpdTxt();},false,'sm');w.appendChild(sp);l.appendChild(w);l.appendChild(r2Note('Reduce flashing also stops the screen shaking.'));
  head(l,'TIPS');thButtons(l);
  const go1=(x,c,fn)=>{const b=r2Btn(x,c,fn,!!R.over);r.appendChild(b);return b;},page=p=>()=>{R2.pause=true;PM.page=p;r2Save();r2Render();};
  const q=lcShip(R.shipId);
  r.appendChild(r2KV((q&&lcShips().length>1?[['SHIP',r2U(q.name)]]:[]).concat([['SECTOR',R.sector+' OF 5: '+r2U(r2Sec().name)],['RUN TIME',r2Time(R.secs)],['FOLDS',R.stats.folds],['FIGHTS WON',R.stats.won+' OF '+R.stats.fights],['PARTS FOUND',R.stats.partsFound||0],['SEED',R.seed]])));
  r.appendChild(r2Note('The Run saves after everything you do. The clock stops while you are paused or on another tab.'));
  const bt=el('div','st-go');r.appendChild(bt);[['PAUSE','orange','main'],['HOW TO PLAY','blue','howto']].forEach(x=>bt.appendChild(r2Btn(x[0],x[1],page(x[2]),!!R.over)));
  bt.appendChild(r2Btn('SAVE AND EXIT','peri',()=>r2Exit('main')));bt.appendChild(r2Btn('ABANDON THE RUN','salmon',page('abandon'),!!R.over));
  onView(null);
}

/* ---- the pause menu ---- */
const PM={page:'main'};
/* arrow keys move between the buttons of a menu; the browser does the rest */
function shArrows(e,root){
  const d={ArrowDown:1,ArrowUp:-1}[e.key];if(!d)return false;
  const l=$$('button,input',root).filter(b=>!b.disabled&&b.offsetParent);if(!l.length)return false;
  const i=l.indexOf(document.activeElement);l[i<0?(d>0?0:l.length-1):(i+d+l.length)%l.length].focus();e.preventDefault();return true;
}
function pmGo(p){PM.page=p;const o=$('#r2-pause');if(o)o.replaceWith(pmEl(true));}
function pmResume(){PM.page='main';R2.pause=false;r2Render();}
function pmEl(focus){
  const R=R2.R,o=el('div','r2-pause'),b=el('div','r2-pbox pm');o.id='r2-pause';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','Paused');
  const big=(t,c,fn)=>{const x=r2Btn(t,c,fn,false);x.type='button';b.appendChild(x);return x;},head=t=>b.appendChild(Object.assign(el('h2'),{textContent:t}));
  if(PM.page==='howto'){b.classList.add('wide');head('HOW TO PLAY');thHowto(b);big('BACK','orange',()=>pmGo('main'));}
  else if(PM.page==='settings'){
    head('SETTINGS');auPanel(b);thButtons(b);
    const r=el('div','rowbtn'),t=el('button','btn sm'),f=el('button','btn sm'),u=()=>{t.textContent='TEXT SIZE: '+tsName();f.textContent='REDUCE FLASHING: '+(noFlash()?'ON':'OFF');f.classList.toggle('on',noFlash());};
    [t,f].forEach(x=>{x.type='button';x.style.setProperty('--bc','var(--lav)');r.appendChild(x);});u();
    t.addEventListener('click',()=>{cycleTextSize();SND.tap();u();});f.addEventListener('click',()=>{S.set.noflash=!noFlash();SND.tap();saveSettings();applyA11y();u();});
    {const q=el('button','btn sm');q.type='button';q.style.setProperty('--bc','var(--lav)');q.textContent=saySpdTxt();q.addEventListener('click',()=>{saySpdNext();SND.tap();q.textContent=saySpdTxt();});r.appendChild(q);}
    b.appendChild(r);big('BACK','orange',()=>pmGo('main'));
  }else if(PM.page==='abandon'){
    head('ABANDON THIS RUN?');
    const p=el('p','pm-p');p.textContent='The voyage ends here, in '+RM.SECTORS[clamp(R.sector,1,5)-1].name.replace(/^The /,'the ')+'. It is scored as it stands, and the crew keep the commendations they have earned. There is no coming back to it.';b.appendChild(p);
    big('KEEP GOING','orange',()=>pmGo('main'));big('ABANDON THE RUN','salmon',()=>{PM.page='main';R2.pause=false;R.flags.abandoned=1;RM.endRun(R,'lost','ABANDONED BY ORDER OF THE CAPTAIN.');r2Alert('green');r2Save();r2Render();});
  }else{
    head('PAUSED');
    const p=el('p','note');p.textContent='SECTOR '+R.sector+', '+r2U(r2Sec().name)+' · PASSAGE '+Math.min(R.passage,erLen(R))+' OF '+erLen(R)+' · RUN TIME '+r2Time(R.secs)+' · SEED '+R.seed;b.appendChild(p);
    big('RESUME','orange',pmResume);big('HOW TO PLAY','blue',()=>pmGo('howto'));big('SETTINGS','blue',()=>pmGo('settings'));big('SAVE AND EXIT','peri',()=>r2Exit('main'));big('ABANDON THE RUN','salmon',()=>pmGo('abandon'));
  }
  o.appendChild(b);
  if(focus!==false)setTimeout(()=>{const f=$('#r2-pause .btn');if(f&&!f.closest('#r2-pause').contains(document.activeElement))f.focus({preventScroll:true});},0);
  return o;
}
/* while the menu is up it owns the keyboard, so Enter on RESUME can't also engage the fold drive */
window.addEventListener('keydown',e=>{
  const o=$('#r2-pause');if(!o||!R2.pause)return;
  if(e.key==='Escape'||((e.key==='p'||e.key==='P')&&!e.ctrlKey&&!e.metaKey)){e.preventDefault();e.stopPropagation();if(PM.page==='main')pmResume();else pmGo('main');return;}
  if(e.key==='Tab'){const l=$$('button,input',o).filter(b=>!b.disabled),i=l.indexOf(document.activeElement);if(l.length&&(i<0||(e.shiftKey?i===0:i===l.length-1))){e.preventDefault();l[i<0||!e.shiftKey?0:l.length-1].focus();}}
  shArrows(e,o);e.stopPropagation();
},true);
