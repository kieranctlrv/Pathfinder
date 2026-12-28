/* ---- ship log bar, status chips, adaptive home ---- */
function log(text,kind,go){
  const e={ts:shipHM(),text:text,kind:kind||'',go:go||null,t:Date.now()};
  S.logs.push(e);if(S.logs.length>60)S.logs.shift();
  renderOps();
}
const isPhone=()=>!!(window.matchMedia&&window.matchMedia('(max-width:1000px)').matches);
let opsOpen=false,lastChips='';
function renderOps(){
  const box=$('#oplog');if(!box)return;
  const n=opsOpen?40:(headerLog?4:(isPhone()?1:2)),now=Date.now();
  box.innerHTML='';
  S.logs.slice(-n).forEach(e=>{
    const line=el('div','ll '+e.kind+(now-e.t<2600?' fresh':''));
    if(e.go){line.dataset.go=e.go;line.title='Open '+e.go;}
    line.appendChild(el('time','',e.ts));
    line.appendChild(document.createTextNode((e.kind==='gain'?'+ ':'')+e.text));
    box.appendChild(line);
  });
  box.scrollTop=box.scrollHeight;
}
function statusChips(){
  return r2Chips();
}
function renderChips(){
  const host=$('#ob-chips');if(!host)return;
  const all=statusChips(),max=opsOpen?99:(headerLog?4:(isPhone()?2:6)),shown=all.slice(0,max);
  const key=shown.map(x=>x.t+x.sev).join('|')+'|'+all.length+'|'+opsOpen;
  if(key===lastChips)return;lastChips=key;
  host.innerHTML='';
  if(!all.length){host.appendChild(el('span','chip none','ALL SYSTEMS NOMINAL'));return;}
  shown.forEach(x=>{
    const b=el('button','chip '+x.sev);b.textContent=x.t;b.dataset.go=x.go;host.appendChild(b);
  });
  if(all.length>shown.length){const b=el('button','chip more','+'+(all.length-shown.length)+' MORE');b.dataset.go='@open';host.appendChild(b);}
}
function setOps(open){
  opsOpen=open;$('#opsbar').classList.toggle('open',open);{const hm=$('#hdr-mid');if(hm)hm.classList.toggle('open',headerLog&&open);const t=$('#hm-t');if(t)t.textContent=open?'COLLAPSE':'EXPAND';}
  $('#ob-toggle').textContent=open?'SHIP LOG: CLOSE':'SHIP LOG: OPEN';
  $('#ob-toggle').setAttribute('aria-expanded',open?'true':'false');
  lastChips='';renderOps();renderChips();
}
function opsGo(dest){
  if(!dest)return;
  if(dest==='@r2enc'){R2.encHide=false;r2Enc();return;}
  if(dest==='@open'){setOps(true);return;}
  SND.nav();go(dest);
}

function refreshHome(){
  const t=$('#toast');t.classList.toggle('hero',curView==='home'&&!t.hidden&&t.dataset.hero==='1');
  if(curView==='home'){renderHomeMap();r2ShipFeed();renderStrip();}
}
function initOps(){
  $('#ob-toggle').addEventListener('click',()=>{SND.tap();setOps(!opsOpen);});
  $('#oplog').addEventListener('click',e=>{const l=e.target.closest('.ll[data-go]');if(l)opsGo(l.dataset.go);});
  $('#ob-chips').addEventListener('click',e=>{const b=e.target.closest('.chip[data-go]');if(b)opsGo(b.dataset.go);});
  window.addEventListener('resize',()=>{placeLog();lastChips='';renderOps();renderChips();});
  $('#hm-t').addEventListener('click',()=>{SND.tap();setOps(!opsOpen);});
  placeLog();
  renderOps();renderChips();renderRes();
}

function applyPreset(k){
  r2Preset(k);
}
function setWarp(v){
  const mw=maxWarp();
  if(v>mw+.05){
    v=Math.floor(mw*10)/10;
    if(Date.now()-S.limitedAt>1200){S.limitedAt=Date.now();SND.err();log('FOLD LIMITED TO '+fmt(v)+(S.inv.dilithium<=0?' BY EMPTY LUMITE RESERVES':' BY AVAILABLE PROPULSION POWER'),'warn','engineering');}
  }
  S.warpSet=v;return v;
}
function engage(){
  if(R2.live&&!r2CanEngage())return false;
  if(R2.live)r2BeginFold();
  if(S.warpSet<1){SND.err();log('SET A FOLD FACTOR OF 1.0 OR HIGHER BEFORE ENGAGING','warn');return false;}
  S.engaged=true;SND.warpUp();log('ENGAGING FOLD DRIVE AT FOLD '+fmt(S.warpSet));return true;
}
function disengage(){
  if(!S.engaged){SND.err();return false;}
  S.engaged=false;SND.warpDown();log('DROPPING TO CRUISE');return true;
}
function goTo(id,andEngage){
  if(!setCourse(id))return false;
  if(andEngage){if(S.warpSet<1)S.warpSet=Math.min(6,Math.floor(maxWarp()*10)/10);return engage();}
  return true;
}
function homeAt(){let at=null;Object.keys(SYS).forEach(k=>{if(distTo(k)<0.5)at=k;});return at;}

/* ---- home: sector map card ---- */
const st=(l,v,bad)=>'<div><span>'+l+'</span><b'+(bad?' class="bad"':'')+'>'+v+'</b></div>';
function renderHomeMap(){
  r2HomeMap();
}

let acKey='';

/* ---- home: contacts ---- */
let ctKey='';
function initHome(){
  $('#cb-ship').innerHTML=shieldGridSVG();
  [['.p-hold','YOUR CARGO HOLD. TAP TO OPEN IT.'],['.p-comms','INCOMING AND RECENT TRANSMISSIONS. TAP TO OPEN COMMS.'],['.p-warp','FOLD FACTOR, TRIP TIME, AND WHAT THE TRIP COSTS IN LUMITE.'],['.p-cat','BROWSE PLANETS. THE CURRENT ORBIT AND YOUR OBJECTIVE ARE MARKED.'],['.p-crew','YOUR OFFICERS. YELLOW IS INJURED, ORANGE MEANS READY IN A FIGHT. TAP FOR DETAILS.']].forEach(t=>{const e=$(t[0]);if(e)e.title=t[1];});
  initStars();$$('[data-hv]').forEach(b=>b.addEventListener('click',()=>setHomeView(b.dataset.hv)));setHomeView(S.homeView,true);
  $('#c-orb').addEventListener('click',()=>{S.catUser=false;SND.tap();catalogAuto(true);});
  initAria();
  $('#mc-fuel').addEventListener('click',e=>{const b=e.target.closest('.fw');if(!b)return;SND.tap();setWarp(+b.dataset.w);fpKey='';renderHomeMap();});
  $('#mc-set').addEventListener('click',()=>{setCourse(S.homeSel);renderHomeMap();});
  $('#mc-go').addEventListener('click',()=>{goTo(S.homeSel,true);renderHomeMap();});
  $('#hm-sl').addEventListener('input',e=>{const v=setWarp(+e.target.value);e.target.value=v;renderHomeMap();});
  $('#hm-dis').addEventListener('click',()=>{disengage();renderHomeMap();});
  $$('#presets .btn').forEach(b=>b.addEventListener('click',()=>applyPreset(b.dataset.pre)));
}

