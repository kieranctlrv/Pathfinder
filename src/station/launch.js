/* ==== THE LAUNCH SCREEN ====
   The Hunt is the game. The title opens on this: a menu down the left, the sky you left off in behind it, and one page at a time on the right
   (new Run, crew, service record, Library, how to play, settings). Runs start with one press: the last ship you chose is remembered.
   A Campaign save from an older build is never read, changed or removed. */
const LC={back:false,view:(()=>{try{const v=sessionStorage.getItem('pf-lc-view');sessionStorage.removeItem('pf-lc-view');return v||'main';}catch(e){return 'main';}})(),ship:'',seed:'',ex:false,im:false,msg:'',bg:null};
try{LC.back=sessionStorage.getItem('pf-lc-back')==='1';sessionStorage.removeItem('pf-lc-back');}catch(e){}
const LAUNCH_BUILD='V0.4';
const bakKey=m=>'lcars-backup-'+m;
function backupSlot(m){try{const raw=localStorage.getItem(SLOT[m]);if(raw)localStorage.setItem(bakKey(m),raw);}catch(e){}}
function hasBackup(m){try{return !!localStorage.getItem(bakKey(m));}catch(e){return false;}}
function restoreBackup(m){
  try{const raw=localStorage.getItem(bakKey(m));if(!raw)return false;
    const cur=localStorage.getItem(SLOT[m]);localStorage.setItem(SLOT[m],raw);if(cur)localStorage.setItem(bakKey(m),cur);else localStorage.removeItem(bakKey(m));return true;}catch(e){return false;}
}
function ago(ts){
  if(!ts)return '';const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<90)return 'just now';if(s<5400)return Math.round(s/60)+' minutes ago';if(s<172800)return Math.round(s/3600)+' hours ago';return Math.round(s/86400)+' days ago';
}
/* what is in the Run slot: {k:'none'|'live'|'over'|'old', r, ts}. 'old' is a Run from a build whose parts no longer exist */
function lcRun(){
  const d=readSlot('run');if(!d||(!d.run&&!d.run2))return {k:'none'};
  const r=d.run2;if(!r||r.v!==RM.VERSION||!r.ship||!r.stats)return {k:'old',ts:d.ts};
  return {k:r.over?'over':'live',r,ts:d.ts};
}
const LC_OLD='Your last Run was flown in an older Pathfinder, with parts this one does not have, so it cannot carry on. Your crew, your record and the Library are all still here.';

/* ---- starting ships (RunData.SHIPS). Everything here copes with the list not being there ---- */
const SHIP_KEY='pf-ship';
const lcShips=()=>Array.isArray(RD.SHIPS)?RD.SHIPS.filter(s=>s&&s.id):[];
function lcShip(id){const L=lcShips();return L.find(s=>s.id===id)||L[0]||null;}
function lcLastShip(){let id='';try{id=localStorage.getItem(SHIP_KEY)||'';}catch(e){}const s=lcShip(id);return s?s.id:undefined;}
function lcKeepShip(id){if(id)try{localStorage.setItem(SHIP_KEY,id);}catch(e){}}
/* {slot: part id} for a ship, whichever way its list is written */
function shipFit(s){const f=s&&s.fitted||(window.RunParts||{}).START||{},o={};Object.keys(f).forEach(k=>{const v=f[k];if(v)o[k]=typeof v==='string'?v:v.part;});return o;}
const TEAM_COL={storm:'#73eff7',ember:'#ef7d57',ghost:'#b3a7ff',bulwark:'#a7f070'};
const partTeam=id=>{const p=(window.RunParts&&RunParts.byId[id])||null;return p&&p.team||null;};
/* where the two nacelles end on the sprite, read off the picture itself */
function shipStern(art){
  const n=performance.now();if(shipStern.v&&n<shipStern.at+(shipStern.ok?6e4:400))return shipStern.v;let v={x:0,a:art.height*.4,b:art.height*.6};
  try{const W=art.width,H=art.height,g=art.getContext('2d').getImageData(0,0,W,H).data;let x0=W,x1=0;for(let i=0;i<W*H;i++)if(g[i*4+3]>60){x0=Math.min(x0,i%W);x1=Math.max(x1,i%W);}
    let a=H,b=0;for(let y=0;y<H;y++)for(let x=x0;x<x0+4;x++)if(g[(y*W+x)*4+3]>60){a=Math.min(a,y);b=Math.max(b,y);}if(b>a)v={x:x0,a:a+1,b:b-1};shipStern.ok=x1-x0>W*.5&&!!shipStern.v&&shipStern.v.x===v.x;}catch(e){}
  shipStern.v=v;shipStern.at=n;return v;
}
/* the ship as it would look: the sprite, with its drive, shields and plating in the colours of the teams they belong to */
function shipDraw(cv,fit,now){
  const W=cv.width,H=cv.height,x=cv.getContext('2d'),t=REDUCED?0:now/1000;x.clearRect(0,0,W,H);
  let art=null;try{art=mdCanvas(r2ArtDef('pf'),0);}catch(e){}if(!art)return;
  const col=(s,d)=>fit[s]?TEAM_COL[partTeam(fit[s])]||d:null,w=Math.min(W*.74,H*2.4),h=w*art.height/art.width,cx=Math.round(W*.54),cy=Math.round(H/2);
  /* shield arc round the bow */
  const sh=col('shields','#41a6f6');if(sh){x.fillStyle=sh;for(let a=-1.05;a<1.05;a+=.035){if((Math.floor(a*20)+Math.floor(t*3))%5===0)continue;const px=cx+Math.cos(a)*w*.55,py=cy+Math.sin(a)*H*.46;x.globalAlpha=.75;x.fillRect(Math.round(px),Math.round(py),1,1);if(partTeam(fit.shields))x.fillRect(Math.round(px)+2,Math.round(py),1,1);}x.globalAlpha=1;}
  /* the drive's wake, one flame a nacelle */
  const dr=col('drive','#41a6f6');if(dr){const st=shipStern(art),k=w/art.width;[st.a,st.b].forEach((q,i)=>{const n=Math.round(w*.12+(REDUCED?0:Math.sin(t*9+i*2)*2)),X=Math.round(cx-w/2+st.x*k),y=Math.round(cy-h/2+q*k);for(let j=0;j<n;j++){x.fillStyle=j<2?'#fff':j<n*.6?dr:'#29366f';if(j<n*.6||(j+Math.floor(t*12))%2)x.fillRect(X-j,y,1,j<n*.35?2:1);}});}
  x.imageSmoothingEnabled=false;x.drawImage(art,Math.round(cx-w/2),Math.round(cy-h/2),Math.round(w),Math.round(h));
  /* guns that are not standard issue glow at the muzzle */
  ['w1','w2','w3','w4'].forEach((s,i)=>{const c=fit[s]&&TEAM_COL[partTeam(fit[s])];if(!c)return;x.fillStyle=c;const px=Math.round(cx+w*(.05+(i>>1)*.1)),py=Math.round(cy+(i%2?1:-1)*h*.2);x.fillRect(px,py,3,2);if(Math.sin(t*4+i)>0){x.fillStyle='#fff';x.fillRect(px+2,py,1,1);}});
}
/* one part's picture at any size: Yard's icon when the build has it, otherwise the Library's old one */
function partPic(id,px){
  if(typeof r2PartEl==='function')try{const e=r2PartEl(id,px||48);if(e)return e;}catch(e){}
  const p=window.RunParts&&RunParts.byId[id]||r2Part(id)||{},k=p.slot==='weapon'?(/torp|ion|burn|seek|flak|tube/i.test(id+p.name)?'kinetic':'energy'):({drive:'engine',thrusters:'thrusters',bay:'cargo',reactor:'reactor',shields:'shield',plating:'hull',sensors:'array',sickbay:'dc'})[p.slot]||String(p.slot||'').split('.')[1];
  const c=cdxIconCv(CDX_ICON[k]||CDX_ICON.cargo,TEAM_COL[p.team]||'#94b0c2');c.style.width=c.style.height=(px||48)+'px';return c;
}

/* ---- buttons ---- */
function plainBtn(label,col,fn,cls){const b=el('button','btn'+(cls?' '+cls:''));b.type='button';b.style.setProperty('--bc',col);b.textContent=label;b.addEventListener('click',()=>{SND.tap();fn();});return b;}
function lcSet(v){LC.view=v;LC.ex=LC.im=false;LC.msg='';SND.tap();renderLaunch();}
function startMode(mode,o){const L=$('#launch');if(L)L.hidden=true;r2Start(o||{});}
function lcLaunch(o){SND.nav();lcKeepShip(o&&o.run&&o.run.ship);startMode('run',o);}

/* ---- save codes: move a Run between copies of the game ---- */
function exportCode(m){let raw=null;try{raw=localStorage.getItem(SLOT[m]);}catch(e){}if(!raw)return '';try{return 'PFSAVE1:'+btoa(unescape(encodeURIComponent(raw)));}catch(e){return '';}}
function importCode(text){
  try{
    text=String(text||'').trim();const pm=text.match(/^(PFSAVE1|LCARS1):/);if(!pm)return {ok:false,why:'That is not a save code from this game.'};
    const raw=decodeURIComponent(escape(atob(text.slice(pm[0].length)))),d=JSON.parse(raw);
    if(!d||d.v!==3||d.mode!=='run'||!d.run2)return {ok:false,why:'That code is not a Run this version can play.'};
    if(d.run2.v!==RM.VERSION)return {ok:false,why:'That Run was flown in a different version of the game, so it cannot carry on in this one.'};
    backupSlot('run');localStorage.setItem(SLOT.run,raw);return {ok:true};
  }catch(e){return {ok:false,why:'The save code could not be read. Check that all of it was copied.'};}
}
function copyText(t,ta){
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t);return true;}}catch(e){}
  try{ta.select();return document.execCommand('copy');}catch(e){return false;}
}

/* ---- the screen ---- */
function renderLaunch(){
  const L=$('#launch');if(!L)return;const S0=lcRun(),R=S0.r;bossArtIn();
  L.classList.add('lx');
  if(!LC.bg||!LC.bg.isConnected){L.innerHTML='';LC.bg=el('canvas','lx-bg');LC.bg.setAttribute('aria-hidden','true');L.appendChild(LC.bg);lcSky(R?R.sector:1);}
  const was=$('.lx-in',L);if(was)was.remove();
  const inn=el('div','lx-in'+(LC.view==='main'?' home':'')),side=el('nav','lx-menu');side.setAttribute('aria-label','Main menu');
  side.appendChild(Object.assign(el('h1'),{textContent:'PATHFINDER'}));side.appendChild(Object.assign(el('p','lx-sub'),{textContent:R&&S0.k==='live'?'THE HUNT FOR '+r2U(RB.of(R).name):'THE HUNT'}));
  const item=(t,sub,fn,cls)=>{const b=el('button','lx-b'+(cls?' '+cls:''));b.type='button';b.appendChild(Object.assign(el('b'),{textContent:t}));if(sub)b.appendChild(Object.assign(el('small'),{textContent:sub}));b.addEventListener('click',fn);side.appendChild(b);return b;};
  const ships=lcShips(),last=lcShip(lcLastShip()),page=(v,t,sub)=>item(t,sub,()=>lcSet(LC.view===v?'main':v),LC.view===v?'on':'');
  if(S0.k==='live'){item('CONTINUE','Sector '+R.sector+', '+r2SecName(R.sector),()=>lcLaunch({fresh:false}),'go');page('new','NEW RUN');}
  else{
    item('NEW RUN',ships.length>1?'In the '+last.name:'About an hour. A different voyage every time.',()=>lcLaunch({fresh:true,run:{ship:last?last.id:undefined}}),'go');
    page('new',ships.length>1?'CHOOSE A SHIP':'FLY A SEED');
  }
  const cm=crewP().cm;page('crew','THE CREW',cm?cm+' commendation'+(cm===1?'':'s')+' to spend':'');page('record','SERVICE RECORD');page('library','LIBRARY');page('guide','HOW TO PLAY');page('settings','SETTINGS');
  side.appendChild(Object.assign(el('p','lx-ver'),{textContent:LAUNCH_BUILD+' · CNS PATHFINDER, CN-4417'}));
  inn.appendChild(side);
  const main=el('section','lx-page lx-'+LC.view);inn.appendChild(main);L.appendChild(inn);
  if(LC.msg){const m=el('p','lc-msg');m.setAttribute('role','status');m.textContent=LC.msg;main.appendChild(m);}
  ({main:lcMain,new:lcNew,crew:lcCrew,record:lcRecord,library:lcLibrary,guide:lcGuide,settings:lcSettings}[LC.view]||lcMain)(main,S0);
  const f=LC.view==='main'?$('.lx-b.go',L):$('.lx-go',main)||$('.lx-b.on',L);if(f)f.focus({preventScroll:true});
}
const r2SecName=n=>{const s=RM.SECTORS[clamp(n,1,5)-1];return s?s.name.replace(/^The /,'the '):'';};
/* the sky behind it all: the sector you are in, the ship coming in, and any pictures the open page asks for */
function lcSky(n){
  const sc=secScene(clamp(n,1,5),'LAUNCH'),me=LC.bg;let t0=0;
  const f=now=>{if(!me.isConnected)return;requestAnimationFrame(f);const L=$('#launch');if(L.hidden||document.hidden||now-t0<30)return;t0=now;
    try{secPaint(me,sc,now,.6,.5);}catch(e){}
    try{$$('canvas.lx-ship',L).forEach(c=>shipDraw(c,JSON.parse(c.dataset.fit),now));
      $$('canvas.r2-art',L).forEach(c=>{const src=mdCanvas(r2ArtDef(c.dataset.art),now);if(!src)return;if(c.width!==src.width||c.height!==src.height){c.width=src.width;c.height=src.height;}const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.drawImage(src,0,0);});r2CodexDraw();}catch(e){}};
  requestAnimationFrame(f);
}
const lcHead=(m,t,p)=>{m.appendChild(Object.assign(el('h2'),{textContent:t}));if(p)m.appendChild(el('p','lx-p')).textContent=p;};
function shipCv(fit,w,h){const c=el('canvas','lx-ship');c.width=w;c.height=h;c.dataset.fit=JSON.stringify(fit);c.setAttribute('aria-hidden','true');return c;}

/* the first page: the voyage you are on, how the last one ended, or what this is */
function lcMain(main,S0){
  const R=S0.r,card=el('div','lx-card');main.appendChild(card);const add=(t,c)=>{const p=el('p',c||'lx-p');p.textContent=t;card.appendChild(p);return p;},h=t=>card.appendChild(Object.assign(el('h2'),{textContent:t}));
  if(S0.k==='live'){
    h('SECTOR '+R.sector+' OF 5: '+r2U(RM.SECTORS[clamp(R.sector,1,5)-1].name));
    const pp=el('div','sec-pips');for(let i=1;i<=5;i++)pp.appendChild(el('i',i<R.sector?'done':i===R.sector?'here':''));card.appendChild(pp);
    const hp=clamp(R.ship.hull/Math.max(1,R.ship.hullMax),0,1),bar=el('div','lx-hull');bar.innerHTML='<span>HULL</span><div><i></i></div><b></b>';$('i',bar).style.width=hp*100+'%';if(hp<.35)bar.classList.add('low');$('b',bar).textContent=Math.round(R.ship.hull)+' of '+R.ship.hullMax;card.appendChild(bar);
    const up=Object.keys(R.officers||{}).filter(d=>R.officers[d].alive).length,sh=lcShip(R.shipId||R.ship.id);
    add('Passage '+r2PassN(R).toLowerCase()+'. '+(R.stats.won?R.stats.won+' fight'+(R.stats.won===1?'':'s')+' won. ':'No fights yet. ')+up+' of 5 officers aboard.');
    add((lcShips().length>1&&sh?'Flying the '+sh.name+'. ':'')+r2Time(R.secs)+' played, saved '+ago(S0.ts)+'.','lx-p dim');
  }else if(S0.k==='over'){
    h(R.over==='won'?r2U(RB.of(R).short)+' IS BEATEN':(R.flags&&R.flags.abandoned)?'THE LAST VOYAGE WAS CALLED OFF':'LOST IN '+r2U(r2SecName(R.sector)));
    add(R.over==='won'?'The last Run went all the way, for '+R.score+' points. There is always another name on the list.':'The last Run scored '+R.score+' points. The yard has another hull ready and the crew have opinions about what went wrong.');
    const b=plainBtn('SEE HOW IT ENDED','var(--lav)',()=>lcLaunch({fresh:false}));card.appendChild(b);
  }else{
    h(S0.k==='old'?'A NEW SHIP':'WELCOME ABOARD');
    add(S0.k==='old'?LC_OLD:'Somebody has to be stopped, and yours is the ship going after them. Who it is changes every time. Five sectors, one hull, five officers.');
    if(S0.k!=='old')add('It takes about an hour, and explains itself as you go.');
  }
}
/* choose a ship, or type a seed */
function lcNew(main,S0){
  const ships=lcShips();if(!LC.ship||!ships.some(s=>s.id===LC.ship))LC.ship=lcLastShip()||'';
  lcHead(main,ships.length>1?'CHOOSE A SHIP':'NEW RUN',ships.length>1?'Same hull, different yard. Each one starts you off on a different foot, and any part can be changed on the way.':'');
  if(ships.length){
    const row=el('div','lx-ships');row.setAttribute('role','radiogroup');row.setAttribute('aria-label','Starting ship');row.style.setProperty('--n',Math.min(ships.length,4));
    ships.forEach(s=>{const b=el('button','lx-sc'+(s.id===LC.ship?' on':''));b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',s.id===LC.ship?'true':'false');b.dataset.ship=s.id;b.appendChild(shipCv(shipFit(s),150,54));b.appendChild(Object.assign(el('b'),{textContent:r2U(s.name)}));
      b.addEventListener('click',()=>{LC.ship=s.id;SND.tap();renderLaunch();const n=$('#launch [data-ship="'+s.id+'"]');if(n)n.focus({preventScroll:true});});row.appendChild(b);});
    if(ships.length>1)main.appendChild(row);
    const s=lcShip(LC.ship),fit=shipFit(s),P=(window.RunParts||{}),std=P.START||{},d=el('div','lx-sd');main.appendChild(d);
    const say=el('div','lx-say');d.appendChild(say);say.appendChild(shipCv(fit,240,66));say.appendChild(Object.assign(el('h3'),{textContent:r2U(s.name)}));if(s.about)say.appendChild(el('p','lx-p')).textContent=s.about;
    const empty=(P.SLOTS||[]).filter(q=>std[q.id]&&!fit[q.id]).map(q=>q.name.toLowerCase()),down=s.down||s.downside||s.cost||(empty.length?'Leaves the yard with nothing fitted in '+empty.join(' or ')+'.':'');
    if(down){const p=el('p','lx-down'+(/^no /i.test(down)?' ok':''));p.innerHTML='<b>'+(/^no /i.test(down)?'THE TRADE':'THE CATCH')+'</b> <span></span>';p.lastChild.textContent=down;say.appendChild(p);}
    const diff=Object.keys(fit).filter(k=>P.byId&&P.byId[fit[k]]&&fit[k]!==std[k]),show=(diff.length?diff:['w1','w2','drive','shields'].filter(k=>fit[k]&&P.byId&&P.byId[fit[k]])).slice(0,6),g=el('div','lx-parts');
    g.appendChild(Object.assign(el('h4'),{textContent:diff.length?'WHAT IS DIFFERENT ABOUT HER':'STANDARD PARTS THROUGHOUT'}));
    show.forEach(k=>{const p=P.byId[fit[k]],w=el('div','lx-pt');w.style.setProperty('--tc',TEAM_COL[p.team]||'var(--frame)');w.appendChild(partPic(p.id,48));const t=el('div');t.appendChild(Object.assign(el('b'),{textContent:p.name}));if(p.team)t.appendChild(Object.assign(el('i'),{textContent:P.TEAMS[p.team].name}));t.appendChild(Object.assign(el('span'),{textContent:p.does}));w.appendChild(t);g.appendChild(w);});
    d.appendChild(g);
  }
  /* the target: a surprise, or anyone you have already beaten (ui-boss.js) */
  const open=RB.LIST.filter(b=>bossRec(b.id).w);
  if(open.length){const w=el('div','lx-tg');w.setAttribute('role','radiogroup');w.setAttribute('aria-label','Who to hunt');w.appendChild(Object.assign(el('span'),{textContent:'WHO TO HUNT'}));if(LC.boss&&!open.some(b=>b.id===LC.boss))LC.boss='';
    [{id:'',short:'Surprise me'}].concat(open).forEach(b=>{const on=(LC.boss||'')===b.id,q=el('button',on?'on':'');q.type='button';q.setAttribute('role','radio');q.setAttribute('aria-checked',on?'true':'false');q.textContent=r2U(b.short);q.addEventListener('click',()=>{LC.boss=b.id;SND.tap();renderLaunch();});w.appendChild(q);});
    const left=RB.LIST.length-open.length;w.appendChild(Object.assign(el('small'),{textContent:left?'Beat someone once and you can choose them. '+left+' to go.':'All of them, at one time or another.'}));main.appendChild(w);}
  const ft=el('div','lx-foot');main.appendChild(ft);
  if(S0.k==='live')ft.appendChild(el('p','lx-warn')).textContent='You have a Run in progress. Setting out now ends it. One backup is kept in Settings.';
  const go=()=>lcLaunch({fresh:true,run:{seed:LC.seed,ship:LC.ship||undefined,boss:LC.boss||undefined}});
  ft.appendChild(plainBtn(S0.k==='live'?'END IT AND SET OUT':'SET OUT',S0.k==='live'?'var(--salmon)':'var(--orange)',go,'big lx-go'));
  const lb=el('label','lx-seed'),si=el('input');si.type='text';si.placeholder='RANDOM';si.maxLength=12;si.value=LC.seed;si.addEventListener('input',()=>{LC.seed=si.value=si.value.toUpperCase().replace(/[^A-Z0-9]/g,'');});si.addEventListener('keydown',e=>{if(e.key==='Enter')go();});
  lb.appendChild(Object.assign(el('span'),{textContent:'SEED'}));lb.appendChild(si);lb.appendChild(Object.assign(el('small'),{textContent:'Type one to fly the same voyage as somebody else. Blank is a new one.'}));ft.appendChild(lb);
}
function lcRecord(main){
  lcHead(main,'SERVICE RECORD');
  const g=el('div','lx-nums');[['RUNS',PROFILE.runs],['WON',PROFILE.wins],['BEST SCORE',PROFILE.best||0],['MILESTONES',Object.keys(cdxData().ms).filter(id=>R2_MILESTONES.some(m=>m.id===id)).length+' of '+R2_MILESTONES.length]].forEach(x=>{const d=el('div');d.appendChild(Object.assign(el('b'),{textContent:x[1]}));d.appendChild(Object.assign(el('span'),{textContent:x[0]}));g.appendChild(d);});main.appendChild(g);
  if(lcRuns(main))return;   /* past Runs with their logs (ui-codex.js); the short list below is for profiles without any */
  const H=PROFILE.history.filter(h=>h&&h.v2);
  if(!H.length)main.appendChild(el('p','lx-p')).textContent='Nothing here yet. Every Run you finish is kept, with its captain\'s log.';
  H.forEach(h=>{const p=el('p','lc-run'+(h.won?' win':''));p.textContent=(h.won?RB.get(h.boss).short+' beaten':'Lost in sector '+h.sector)+'. Score '+h.score+'. '+r2Time(h.secs)+'. Seed '+h.seed+'.';main.appendChild(p);});
}
function lcLibrary(main){r2CodexView(main);}
function lcSettings(main){
  lcHead(main,'SETTINGS');const g=el('div','lx-set');main.appendChild(g);const sec=t=>{const d=el('section');d.appendChild(Object.assign(el('h4'),{textContent:t}));g.appendChild(d);return d;};
  let d=sec('SOUND');const a=el('div','au-p');d.appendChild(a);auPanel(a);
  d=sec('READING AND COMFORT');let r=el('div','rowbtn');
  const tog=(t,on,fn)=>{const b=plainBtn(t,'var(--blue)',()=>{fn();renderLaunch();},'sm'+(on?' on':''));r.appendChild(b);};
  tog('TEXT SIZE: '+tsName(),false,cycleTextSize);tog('REDUCE FLASHING: '+(noFlash()?'ON':'OFF'),noFlash(),()=>{S.set.noflash=!noFlash();saveSettings();applyA11y();});tog(saySpdTxt(),false,saySpdNext);d.appendChild(r);
  d=sec('TIPS');thButtons(d);
  d=sec('YOUR SAVED RUN');r=el('div','rowbtn');const S0=lcRun();
  if(S0.k==='live'||S0.k==='over')r.appendChild(plainBtn('COPY IT AS A CODE','var(--blue)',()=>{LC.ex=!LC.ex;LC.im=false;LC.msg='';renderLaunch();},'sm'));
  r.appendChild(plainBtn('PASTE A CODE','var(--blue)',()=>{LC.im=!LC.im;LC.ex=false;LC.msg='';renderLaunch();},'sm'));
  if(hasBackup('run'))r.appendChild(plainBtn('BRING BACK THE LAST ONE','var(--lav)',()=>{LC.msg=restoreBackup('run')?'Done. The Run before this one is back, and this one is the backup.':'That did not work. Nothing was changed.';renderLaunch();},'sm'));
  d.appendChild(r);d.appendChild(el('p','lx-p dim')).textContent='The Run saves itself after everything you do, on this device only. A code carries it to another one.';
  if(LC.ex||LC.im){const ta=el('textarea','lc-code');if(LC.ex){ta.readOnly=true;ta.value=exportCode('run');}else ta.placeholder='Paste a code that starts with PFSAVE1:';d.appendChild(ta);
    d.appendChild(plainBtn(LC.ex?'COPY':'USE THIS CODE','var(--orange)',()=>{if(LC.ex)LC.msg=copyText(ta.value,ta)?'Copied. Paste it into Settings on the other copy of the game.':'Select the code and copy it by hand.';else{const x=importCode(ta.value);LC.msg=x.ok?'Your Run is here. Continue is on the menu.':x.why;if(x.ok)LC.im=false;}renderLaunch();},'sm'));}
}
function boot(){
  if(window.__NOLAUNCH__){startMode('run',{fresh:!!window.__FRESH__,run:window.__RUNOPT__});return;}
  loadSettings();loadProfile();applyA11y();
  const L=$('#launch'),show=()=>{L.hidden=false;renderLaunch();};if(LC.back)show();else titleShow(show);   /* coming back from a Run skips the title */
  document.addEventListener('keydown',e=>{if(L.hidden)return;const t=e.target.tagName;
    if(e.key==='Escape'&&LC.view!=='main'){e.preventDefault();SND.back();lcSet('main');return;}
    if(t==='TEXTAREA'||(t==='INPUT'&&e.target.type==='range'&&/Left|Right/.test(e.key)))return;shArrows(e,L);
    if(e.key==='Enter'&&!e.defaultPrevented&&LC.view==='main'&&!/^(BUTTON|INPUT)$/.test(t)){const c=$('.lx-b.go',L);if(c)c.click();}});
}
