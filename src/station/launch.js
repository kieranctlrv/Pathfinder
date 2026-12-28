/* ---- launch screen ---- */
const LC={back:false,view:(()=>{try{const v=sessionStorage.getItem('pf-lc-view');sessionStorage.removeItem('pf-lc-view');return v||'main';}catch(e){return 'main';}})(),mode:'run',diff:'green',kit:'standard',seed:'',ex:null,im:null,msg:''};
try{LC.back=sessionStorage.getItem('pf-lc-back')==='1';sessionStorage.removeItem('pf-lc-back');}catch(e){}
const LAUNCH_BUILD='V0.2 BUILD 1';
const MODES={
  run:{n:'RUN: THE HUNT',d:'Five sectors, one ship, one man to catch. A different voyage every time, about an hour long. If the ship is lost, the Run is over.',ok:true},
  campaign:{n:'CAMPAIGN',d:'The Wreckers story. A hand-written mystery across one sector, in three acts, with eleven endings.',ok:true},
  endless:{n:'ENDLESS',d:'A patrol that never ends. Coming in a later update.',ok:false}
};
const bakKey=m=>'lcars-backup-'+m;
function backupSlot(m){try{const raw=localStorage.getItem(SLOT[m]);if(raw)localStorage.setItem(bakKey(m),raw);}catch(e){}}
function clearSlot(m){try{localStorage.removeItem(SLOT[m]);if(m==='campaign')localStorage.removeItem(LEGACY_SAVE);}catch(e){}}
function hasBackup(m){try{return !!localStorage.getItem(bakKey(m));}catch(e){return false;}}
function restoreBackup(m){
  try{const raw=localStorage.getItem(bakKey(m));if(!raw)return false;
    const cur=localStorage.getItem(SLOT[m]);localStorage.setItem(SLOT[m],raw);if(cur)localStorage.setItem(bakKey(m),cur);else localStorage.removeItem(bakKey(m));return true;}catch(e){return false;}
}
function ago(ts){
  if(!ts)return '';const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<90)return 'JUST NOW';if(s<5400)return Math.round(s/60)+' MINUTES AGO';if(s<172800)return Math.round(s/3600)+' HOURS AGO';return Math.round(s/86400)+' DAYS AGO';
}
function slotLines(m){
  const d=readSlot(m);
  if(!d)return null;
  if(m==='run'&&d.run2){
    const r=d.run2;
    if(r.over)return ['RUN ENDED: '+(r.over==='won'?'VICTORY':r.flags&&r.flags.abandoned?'ABANDONED':'LOST')+'. SCORE '+r.score+'.','SECTOR '+r.sector+' OF 5. RUN TIME '+r2Time(r.secs)+'.','SEED '+r.seed+'. '+ago(d.ts)];
    return ['SECTOR '+r.sector+' OF 5, PASSAGE '+r2PassN(r)+'.','HULL '+Math.round(r.ship.hull/r.ship.hullMax*100)+'%. THREAT '+Math.round(r.threat)+'%. RUN TIME '+r2Time(r.secs)+'.','SEED '+r.seed+'. '+ago(d.ts)];
  }
  if(m==='run'&&d.run){
    return ['OLD V0.1 RUN. NOT PLAYABLE IN V0.2.','STARTING A NEW RUN KEEPS IT AS A BACKUP.','SEED '+d.run.seed+'. '+ago(d.ts)];
  }
  if(m==='run'&&d.run&&0){
    const r=d.run,nodes=r.nodes||0;
    return [ 'ACT '+ROMAN[clamp((r.act||1),1,3)-1]+' OF III. '+nodes+' NODES CLEARED.','HULL '+Math.round(d.hull||0)+'%. THREAT '+Math.round(r.clock||0)+'%. '+(DIFF[r.diff]?DIFF[r.diff].n:'')+'.','SEED '+r.seed+'. '+ago(d.ts)];
  }
  const vis=Object.keys(d.visited||{}).length,ev=Object.keys(d.evid||{}).length;
  return [d.ending?'CAMPAIGN COMPLETE.':'IN PROGRESS. '+vis+' SYSTEMS VISITED. '+ev+' OF 14 EVIDENCE.','HULL '+Math.round(d.hull==null?100:d.hull)+'%. DATA '+(d.data||0)+'.',ago(d.ts)];
}
function lastSlot(){
  let best=null,bt=-1;
  ['campaign','run','endless'].forEach(m=>{const d=readSlot(m);if(d){const t=d.ts||1;if(t>bt){bt=t;best=m;}}});
  return best;
}
const diffOpen=k=>k==='green'||(k==='yellow'&&(PROFILE.diffWins.green||0)>0)||(k==='red'&&(PROFILE.diffWins.yellow||0)>0);
const kitOpen=k=>KITS[k].pts<=PROFILE.pts;
function holdBtnEl(label,col,ms,fn,cls){
  const b=el('button','btn sm hb'+(cls?' '+cls:''));b.style.setProperty('--bc',col);b.innerHTML='<span class="ring"></span><em></em>';b.querySelector('em').textContent=label;holdBtn(b,ms,fn);return b;
}
function plainBtn(label,col,fn,cls){const b=el('button','btn'+(cls?' '+cls:''));b.style.setProperty('--bc',col);b.textContent=label;b.addEventListener('click',()=>{SND.tap();fn();});return b;}
function lcSet(v){LC.view=v;LC.ex=null;LC.im=null;LC.msg='';SND.tap();renderLaunch();}
function startMode(mode,o){
  o=o||{};
  if(mode==='run'){const L0=$('#launch');if(L0)L0.hidden=true;r2Start(o);return;}S.mode=mode;
  const has=!!readSlot(mode);
  if(o.fresh){backupSlot(mode);clearSlot(mode);}
  if(o.fresh||!has){S.gt=21600;if(mode==='run')newRun(o.run||{});}
  const L=$('#launch');if(L)L.hidden=true;
  init();
  if(!window.__NOLAUNCH__&&!PROFILE.guide[mode])setTimeout(()=>{if(!S.enc&&!S.fight&&!(S.run&&S.run.pick))showGuide(mode);},1500);
}
function lcLaunch(mode,o){SND.nav();startMode(mode,o);}
function exportCode(m){const raw=localStorage.getItem(SLOT[m]);if(!raw)return '';try{return 'PFSAVE1:'+btoa(unescape(encodeURIComponent(raw)));}catch(e){return '';}}
function importCode(text){
  try{
    text=String(text||'').trim();const pm=text.match(/^(PFSAVE1|LCARS1):/);if(!pm)return {ok:false,why:'THAT IS NOT A SAVE CODE FROM THIS GAME.'};
    const raw=decodeURIComponent(escape(atob(text.slice(pm[0].length)))),d=JSON.parse(raw);
    if(!d||(d.v!==1&&d.v!==2&&d.v!==3))return {ok:false,why:'THIS SAVE IS FROM AN UNKNOWN VERSION.'};
    const m=d.mode&&SLOT[d.mode]?d.mode:'campaign';
    if(m==='run'&&!d.run&&!d.run2)return {ok:false,why:'THIS RUN SAVE IS INCOMPLETE.'};
    backupSlot(m);localStorage.setItem(SLOT[m],raw);return {ok:true,mode:m};
  }catch(e){return {ok:false,why:'THE SAVE CODE COULD NOT BE READ.'};}
}
function copyText(t,ta){
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t);return true;}}catch(e){}
  try{ta.select();return document.execCommand('copy');}catch(e){return false;}
}
function renderLaunch(){
  const L=$('#launch');if(!L)return;
  L.innerHTML='';
  const top=el('div','lc-top');
  top.innerHTML='<div><div class="lc-title">PATHFINDER WATCHSTATION</div><div class="lc-sub">CNS PATHFINDER CN-4417</div></div><div class="lc-ver">'+LAUNCH_BUILD+'</div>';
  L.appendChild(top);
  const body=el('div','lc-body'),side=el('div','lc-side'),main=el('div','lc-main');
  const nav=[['main',lastSlot()?'CONTINUE':'WELCOME'],['new','NEW GAME'],['crew','THE CREW'],['slots','SAVE SLOTS'],['record','SERVICE RECORD'],['guide','HOW TO PLAY']];
  nav.forEach(n=>{const b=el('button','lc-nav'+(LC.view===n[0]?' on':''));b.textContent=n[1];b.addEventListener('click',()=>lcSet(n[0]));side.appendChild(b);});
  const au=el('div','lc-aud');
  au.appendChild(plainBtn(S.mute?'SOUND: OFF':'SOUND: ON','var(--blue)',()=>{S.mute=!S.mute;if(S.mute)klaxon(false);applyAudio();saveSettings();renderLaunch();},'sm'));
  au.appendChild(plainBtn(S.set.amb!==false?'AMBIENCE: ON':'AMBIENCE: OFF','var(--blue)',()=>{S.set.amb=S.set.amb===false;applyAudio();saveSettings();renderLaunch();},'sm'));
  au.appendChild(plainBtn('TEXT SIZE: '+tsName(),'var(--blue)',()=>{cycleTextSize();renderLaunch();},'sm'));
  side.appendChild(au);
  body.appendChild(side);body.appendChild(main);L.appendChild(body);
  const hero=el('div','lc-ship');hero.innerHTML=shipSVG('side',{},{labels:false,crop:true});L.appendChild(hero);
  if(LC.msg){const m=el('p','lc-msg');m.textContent=LC.msg;main.appendChild(m);}
  if(LC.view==='main')lcMain(main);else if(LC.view==='new')lcNew(main);else if(LC.view==='slots')lcSlots(main);else if(LC.view==='guide')lcGuide(main);else if(LC.view==='crew')lcCrew(main);else lcRecord(main);
  if(LC.view==='main'){const c=$('.lc-go',L);if(c)c.focus();}
}
function lcMain(main){
  const m=lastSlot(),h=el('h2');
  if(!m){
    h.textContent='WELCOME ABOARD';main.appendChild(h);
    main.appendChild(el('p','lc-p','Two ways to fly. The Hunt is a new voyage every time, about an hour long. The Campaign is one long story.'));
    const r=el('div','rowbtn lc-first');r.appendChild(plainBtn('START A RUN: THE HUNT','var(--orange)',()=>lcLaunch('run',{fresh:true}),'lc-go big'));r.appendChild(plainBtn('START THE CAMPAIGN','var(--peri)',()=>lcLaunch('campaign',{fresh:true}),'big'));main.appendChild(r);
    main.appendChild(el('p','lc-p','New here? The Hunt explains itself as you go.'));lcArt(main,1);return;
  }
  const d=readSlot(m),over=!!(m==='run'&&d&&d.run2&&d.run2.over),old=!!(m==='run'&&d&&!d.run2);
  h.textContent=(over?'LAST TIME OUT: ':'CONTINUE: ')+MODES[m].n;main.appendChild(h);
  const card=el('div','lc-card');slotLines(m).forEach(t=>{const p=el('p');p.textContent=t;card.appendChild(p);});main.appendChild(card);
  const row=el('div','rowbtn lc-first');main.appendChild(row);
  if(over||old){row.appendChild(plainBtn('NEW RUN','var(--orange)',()=>lcLaunch('run',{fresh:true}),'lc-go big'));if(over)row.appendChild(plainBtn('SEE HOW IT ENDED','var(--lav)',()=>lcLaunch(m,{fresh:false}),'big'));}
  else{row.appendChild(plainBtn('CONTINUE','var(--orange)',()=>lcLaunch(m,{fresh:false}),'lc-go big'));
    if(m==='run')row.appendChild(holdBtnEl('HOLD FOR A NEW RUN','var(--salmon)',900,()=>lcLaunch('run',{fresh:true}),'big'));}
  const o=m==='run'?'campaign':'run',od=readSlot(o),live=!!(od&&(o!=='run'||(od.run2&&!od.run2.over)));   /* the other mode, one press away */
  if(o!=='run'||live||!od||od.run2)row.appendChild(plainBtn((live?'CONTINUE ':'START ')+(o==='run'?'THE HUNT':'THE CAMPAIGN'),'var(--peri)',()=>lcLaunch(o,{fresh:!live}),'big'));
  if(over||old)main.appendChild(el('p','lc-p','A new Run replaces this one. The old one is kept in Save Slots.'));
  lcArt(main,m==='run'&&d.run2?d.run2.sector:1);
}
/* the sector you are in (or the first one) fills the rest of the page (ui-sector.js) */
function lcArt(main,n){
  main.classList.add('has-art');const c=el('canvas','lc-art');c.setAttribute('aria-hidden','true');main.appendChild(c);
  requestAnimationFrame(()=>{if(!c.isConnected||c.clientHeight<60){c.remove();return;}const sc=secScene(clamp(n,1,5),'LAUNCH',c.clientHeight/Math.max(1,c.clientWidth));const f=now=>{if(!c.isConnected||$('#launch').hidden)return;requestAnimationFrame(f);secPaint(c,sc,now,.3,.42);};requestAnimationFrame(f);});
}
function lcNew(main){
  main.appendChild(Object.assign(el('h2'),{textContent:'NEW GAME'}));
  const row=el('div','lc-modes');
  Object.keys(MODES).forEach(k=>{
    const b=el('button','lc-mode'+(LC.mode===k?' on':'')+(MODES[k].ok?'':' off'));b.innerHTML='<b></b><span></span>';b.children[0].textContent=MODES[k].n;b.children[1].textContent=MODES[k].d;
    b.addEventListener('click',()=>{if(!MODES[k].ok){SND.err();return;}LC.mode=k;SND.tap();renderLaunch();});row.appendChild(b);
  });
  main.appendChild(row);
  if(LC.mode==='run'){
    const o=el('div','lc-opts');
    o.appendChild(Object.assign(el('h4'),{textContent:'SEED'}));
    const si=el('input','lc-seed');si.placeholder='RANDOM';si.maxLength=12;si.value=LC.seed;si.addEventListener('input',()=>{LC.seed=si.value.toUpperCase().replace(/[^A-Z0-9]/g,'');});
    o.appendChild(si);o.appendChild(el('p','lc-p','Type a seed to replay or share a voyage. Leave it blank for a new one.'));
    main.appendChild(o);
  }
  const has=!!readSlot(LC.mode),go=()=>lcLaunch(LC.mode,{fresh:true,run:{diff:LC.diff,kit:LC.kit,seed:LC.seed}});
  if(!MODES[LC.mode].ok)return;
  if(has){
    main.appendChild(el('p','lc-warn','YOU ALREADY HAVE A SAVED '+MODES[LC.mode].n+'. STARTING A NEW ONE REPLACES IT. THE OLD SAVE IS KEPT AS A BACKUP YOU CAN RESTORE FROM SAVE SLOTS.'));
    main.appendChild(holdBtnEl('HOLD TO OVERWRITE AND START','var(--salmon)',900,go,'big'));
  }else main.appendChild(plainBtn('START '+MODES[LC.mode].n,'var(--orange)',go,'big'));
}
function lcSlots(main){
  main.appendChild(Object.assign(el('h2'),{textContent:'SAVE SLOTS'}));
  Object.keys(MODES).forEach(m=>{
    const card=el('div','lc-slot'),lines=slotLines(m);
    const h=el('h3');h.textContent=MODES[m].n;card.appendChild(h);
    if(!MODES[m].ok){card.appendChild(el('p','lc-p','COMING SOON.'));main.appendChild(card);return;}
    if(lines)lines.forEach(t=>{const p=el('p');p.textContent=t;card.appendChild(p);});else card.appendChild(el('p','lc-p','EMPTY.'));
    const r=el('div','rowbtn');
    if(lines)r.appendChild(plainBtn('CONTINUE','var(--orange)',()=>lcLaunch(m,{fresh:false}),'sm'));
    if(lines)r.appendChild(holdBtnEl('RESTART','var(--salmon)',900,()=>{const d=readSlot(m);lcLaunch(m,{fresh:true,run:d&&d.run2?{seed:d.run2.seed}:{}});}));
    if(lines)r.appendChild(holdBtnEl('DELETE','var(--salmon)',900,()=>{backupSlot(m);clearSlot(m);LC.msg=MODES[m].n+' SAVE DELETED. A BACKUP WAS KEPT.';renderLaunch();}));
    if(lines)r.appendChild(plainBtn('EXPORT','var(--blue)',()=>{LC.ex={mode:m,text:exportCode(m)};LC.im=null;renderLaunch();},'sm'));
    r.appendChild(plainBtn('IMPORT','var(--blue)',()=>{LC.im=m;LC.ex=null;renderLaunch();},'sm'));
    if(hasBackup(m))r.appendChild(plainBtn('RESTORE BACKUP','var(--lav)',()=>{if(restoreBackup(m))LC.msg='BACKUP RESTORED TO THE '+MODES[m].n+' SLOT.';renderLaunch();},'sm'));
    card.appendChild(r);
    if(LC.ex&&LC.ex.mode===m){
      const ta=el('textarea','lc-code');ta.readOnly=true;ta.value=LC.ex.text;card.appendChild(ta);
      const rr=el('div','rowbtn');rr.appendChild(plainBtn('COPY CODE','var(--orange)',()=>{LC.msg=copyText(ta.value,ta)?'CODE COPIED. PASTE IT INTO IMPORT ON THE OTHER COPY OF THE GAME.':'SELECT THE CODE AND COPY IT BY HAND.';renderLaunch();},'sm'));card.appendChild(rr);
    }
    if(LC.im===m){
      const ta=el('textarea','lc-code');ta.placeholder='PASTE A PFSAVE1: SAVE CODE HERE';card.appendChild(ta);
      const rr=el('div','rowbtn');rr.appendChild(plainBtn('APPLY IMPORT','var(--orange)',()=>{const x=importCode(ta.value);LC.msg=x.ok?'IMPORTED INTO THE '+MODES[x.mode].n+' SLOT. THE OLD SAVE WAS KEPT AS A BACKUP.':x.why;LC.im=null;renderLaunch();},'sm'));card.appendChild(rr);
    }
    main.appendChild(card);
  });
}
function lcRecord(main){
  main.appendChild(Object.assign(el('h2'),{textContent:'SERVICE RECORD'}));
  const n=Object.keys(PROFILE.endings).length;
  main.appendChild(el('dl','kv','<dt>SERVICE POINTS</dt><dd>'+PROFILE.pts+'</dd><dt>CAMPAIGN ENDINGS SEEN</dt><dd>'+n+' OF '+Object.keys(ENDINGS).length+'</dd><dt>RUNS</dt><dd>'+PROFILE.runs+'</dd><dt>RUNS WON</dt><dd>'+PROFILE.wins+'</dd><dt>BEST RUN SCORE</dt><dd>'+PROFILE.best+'</dd>'));
  if(lcRuns(main))return;   /* past Runs with their logs (ui-codex.js); the short list below is for profiles without any */
  main.appendChild(Object.assign(el('h4'),{textContent:'RECENT RUNS'}));
  if(!PROFILE.history.length)main.appendChild(el('p','lc-p','NO RUNS YET.'));
  PROFILE.history.forEach(h=>{const p=el('p','lc-run'+(h.won?' win':''));if(h.v2){p.textContent=(h.won?'VICTORY':'LOST IN SECTOR '+h.sector)+'. SCORE '+h.score+'. RUN TIME '+r2Time(h.secs)+'. SEED '+h.seed+'.';main.appendChild(p);return;}p.textContent=(h.won?'VICTORY':'LOST IN ACT '+ROMAN[clamp(h.act,1,3)-1])+'. '+DIFF[h.diff].n+'. '+KITS[h.kit].n+'. SCORE '+h.score+'. SEED '+h.seed+'.';main.appendChild(p);});
}
function boot(){
  if(window.__NOLAUNCH__){startMode(window.__MODE__||'campaign',{fresh:!!window.__FRESH__,run:window.__RUNOPT__});return;}
  loadSettings();loadProfile();applyA11y();
  const L=$('#launch'),show=()=>{L.hidden=false;renderLaunch();};if(LC.back)show();else titleShow(show);   /* coming back from a Run skips the title */
  document.addEventListener('keydown',e=>{if(!L.hidden&&e.target.tagName!=='TEXTAREA')shArrows(e,L);});
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.defaultPrevented&&!L.hidden&&LC.view==='main'&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='TEXTAREA'&&e.target.tagName!=='INPUT'){const c=$('.lc-go',L);if(c&&e.target!==c)c.click();}});
}

