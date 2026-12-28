
const planetSys=p=>Object.keys(SYS).find(k=>SYS[k].name===p.name)||null;
const catNodes=()=>S.run&&SYS[S.run.cur]?SYS[S.run.cur].links.filter(k=>SYS[k]):[];
function catDesired(){
  const at=homeAt();let best=-1,bd=1e9;
  PLANETS.forEach((p,i)=>{const k=planetSys(p);if(!k)return;if(at&&k===at){best=i;bd=-1;}else if(bd>=0){const d=distTo(k);if(d<bd){bd=d;best=i;}}});
  return best>=0?best:S.planetIdx;
}
function catalogAuto(force){
  if(S.run)return;
  if(S.catUser&&!force)return;
  const i=clamp(catDesired(),0,PLANETS.length-1);
  if(i!==S.planetIdx){S.planetIdx=i;renderPData(true);}else if(force)renderPData(true);
}
function renderIntel(flick){
  r2IntelPanel(flick);
}
let catKey='';
function renderCatMeta(){
  const R=R2.R,k=R?[R.phase,R.sector,R.passage,R.over,(R.cards||[]).map(c=>c.type).join(','),S.catIdx].join('|'):'';if(k!==R2.intelKey){R2.intelKey=k;r2IntelPanel(false);}else r2CatMeta();
}
/* the main map can show the forward viewer, like the helm */
function setHomeView(v,quiet){
  S.homeView=v==='view'?'view':'map';
  $('#hmap').hidden=S.homeView==='view';$('#hstars').hidden=S.homeView!=='view';$('#hvov').hidden=S.homeView!=='view';
  $$('[data-hv]').forEach(b=>b.classList.toggle('on',b.dataset.hv===S.homeView));
  if(!quiet){SND.tap();saveSettings();}
}
/* hold panel */
let hdKey='';
function renderHold(){
  r2Hold();
}
/* comms panel */
let cmKey='';
function renderComms(){
  r2CommsPanel();
}
/* crew panel */
let cwBuilt=false,cwKey='';
function renderCrew(){
  r2CrewPanel();
}
function renderStrip(){
  renderHold();renderComms();renderCrew();renderCatMeta();
  if(!S.catUser)catalogAuto();
  const v=$('#hvov');if(v&&!v.hidden){const t=viewerLabel();if(v.textContent!==t)v.textContent=t;}
}

