/* ---- Run: the crew between Runs (step 7c). Commendations earned each Run buy crew training; officers who serve well become veterans ---- */
const CREW_DRILLS={
  gunnery:{n:'GUNNERY DRILLS',d:'security',t:'Each level lands 3 more shots in every 100.',key:'accuracy',per:3,cost:[6,12,20]},
  helm:{n:'HELM DRILLS',d:'operations',t:'Each level dodges 3 more shots in every 100.',key:'dodge',per:3,cost:[6,12,20]},
  damage:{n:'SICKBAY DRILLS',d:'medical',t:'Each level makes a hurt officer a little more likely to pull through.',key:'casualty',per:-2,cost:[6,12,20]},
  sensor:{n:'SENSOR DRILLS',d:'science',t:'Each level sees half a light year further.',key:'scanRange',per:0.5,cost:[6,12,20]},
  power:{n:'POWER DRILLS',d:'engineering',t:'Each level gives Overcharge 5 more points.',key:'reroute.boost',per:5,cost:[6,12,20]}
};
const CREW_ACADEMY_COST=[15,35];     /* starting rank Lieutenant, then Lieutenant Commander */
const CREW_SLOT_COST=[0,25,60];      /* veteran berths: the first is free */
function crewP(){
  const c=PROFILE.crew=PROFILE.crew&&typeof PROFILE.crew==='object'?PROFILE.crew:{};
  if(!(c.cm>=0))c.cm=0;if(!(c.cmTotal>=0))c.cmTotal=0;if(!c.drills)c.drills={};if(!c.academy)c.academy={};
  if(!Array.isArray(c.roster))c.roster=[];if(!Array.isArray(c.memorial))c.memorial=[];if(!Array.isArray(c.pick))c.pick=[];if(!(c.slots>=1))c.slots=1;
  return c;
}
/* what the next Run starts with */
function crewForRun(){
  const c=crewP(),drill={};
  Object.keys(CREW_DRILLS).forEach(k=>{const lv=c.drills[k]||0,D0=CREW_DRILLS[k];if(lv)drill[D0.key]=(drill[D0.key]||0)+D0.per*lv;});
  const used={},vets=[];
  c.pick.forEach(nm=>{const v=c.roster.find(x=>x.nm===nm);if(v&&!used[v.d]&&vets.length<c.slots){used[v.d]=1;vets.push({nm:v.nm,d:v.d,level:Math.max(1,Math.min(2,(v.best||1)-1))});}});
  return {drill,academy:Object.assign({},c.academy),vets};
}
/* at the end of a Run: commendations, new veterans, the fallen */
function crewRecord(R){
  if(!R||!R.over||R.flags.crewRecorded)return null;R.flags.crewRecorded=1;
  const c=crewP(),st=R.stats||{},rows=[];let cm=0;
  const add=(n,t)=>{if(n>0){cm+=n;rows.push(t+': +'+n);}};
  add((R.over==='won'?5:R.sector-1)*4,'SECTORS CLEARED');
  add((st.guardians||0)*3,'GUARDIANS BEATEN');
  add(st.interceptsWon||0,'INTERCEPTS BEATEN');
  add(st.promos||0,'PROMOTIONS');
  const alive=Object.keys(R.officers).filter(d=>R.officers[d].alive);
  add(alive.filter(d=>R.officers[d].level>=1).length,'OFFICERS HOME');
  if(R.over==='won')add(15,'KAEL BEATEN');
  const lost=R.lostCrew||[];
  if(lost.length&&r2Stat('honour',0)>0)add(lost.length*2,'HONOURS FOR THE FALLEN');
  c.cm+=cm;c.cmTotal+=cm;
  const news=[];
  alive.forEach(d=>{const o=R.officers[d];if(!o.nm)return;let v=c.roster.find(x=>x.nm===o.nm);
    if(v){v.runs=(v.runs||0)+1;v.best=Math.max(v.best||0,o.level);}
    else if(o.level>=2){c.roster.push({nm:o.nm,d:d,runs:1,best:o.level});news.push(o.nm);}});
  lost.forEach(x=>{const i=c.roster.findIndex(v=>v.nm===x.nm);if(i>=0){c.memorial.unshift({nm:x.nm,d:x.d,runs:c.roster[i].runs||1,sector:R.sector});c.roster.splice(i,1);c.pick=c.pick.filter(n=>n!==x.nm);}});
  c.memorial=c.memorial.slice(0,20);
  saveProfile();
  R.crewOut={cm,rows,news};
  return R.crewOut;
}
/* the result panel adds this */
function crewResultLines(R){
  const o=R.crewOut||crewRecord(R);if(!o)return [];
  const L=['COMMENDATIONS EARNED: '+o.cm+'. YOU HAVE '+crewP().cm+'.'].concat(o.rows);
  if(o.news.length)L.push('NEW VETERANS: '+o.news.map(n=>n.toUpperCase()).join(', ')+'. THEY CAN SERVE AGAIN.');
  return L;
}
/* ---- the launch screen's CREW page: three ways to spend commendations, and who is coming ---- */
function lcCrew(main){
  const c=crewP();
  main.appendChild(Object.assign(el('h2'),{textContent:'THE CREW'}));
  const purse=el('div','lx-purse');purse.appendChild(cdxIconCv(CDX_ICON.medal,'#ffcd75'));purse.appendChild(Object.assign(el('b'),{textContent:c.cm}));purse.appendChild(Object.assign(el('span'),{textContent:'commendation'+(c.cm===1?'':'s')+' to spend. A Run earns them for sectors cleared, guardians and intercepts beaten, promotions, and everyone you bring home.'}));main.appendChild(purse);
  const buy=(cost,fn)=>{if(c.cm<cost){SND.err();return;}c.cm-=cost;fn();saveProfile();SND.ok();renderLaunch();};
  const cols=el('div','lx-cols'),cl=[el('div','lx-col'),el('div','lx-col')];cl.forEach(x=>cols.appendChild(x));main.appendChild(cols);
  const sec=(n,t,p)=>{const d=el('div','lx-sec');d.appendChild(Object.assign(el('h4'),{textContent:t}));if(p)d.appendChild(el('p','lx-p dim')).textContent=p;cl[n].appendChild(d);return d;};
  const row=(d,name,text,col,lv,max,btn,on)=>{const r=el('div','lx-cr'+(on?' on':''));r.style.setProperty('--dc','var(--'+col+')');r.appendChild(Object.assign(el('b'),{textContent:name}));r.appendChild(Object.assign(el('span'),{textContent:text}));
    if(max){const p=el('div','lx-pip');p.setAttribute('aria-label','Level '+lv+' of '+max);for(let i=0;i<max;i++)p.appendChild(el('i',i<lv?'on':''));r.appendChild(p);}if(btn)r.appendChild(btn);d.appendChild(r);};
  const price=(t,cost,fn)=>{const b=plainBtn(t+' · '+cost,'var(--orange)',()=>buy(cost,fn),'sm');b.disabled=c.cm<cost;if(b.disabled)b.title='You need '+(cost-c.cm)+' more.';return b;};
  let d=sec(0,'ACADEMY','Send a department\'s officers out with a rank already earned.');
  Object.keys(RD.DEPT).forEach(dp=>{const lv=c.academy[dp]||0;row(d,R2_DEPT[dp],'Starts as '+capRank(lv),R2_DCOL[dp],lv,2,lv<2?price('TRAIN',CREW_ACADEMY_COST[lv],()=>{c.academy[dp]=lv+1;}):null);});
  d=sec(1,'DRILLS','Small, and yours for good.');
  Object.keys(CREW_DRILLS).forEach(k=>{const D0=CREW_DRILLS[k],lv=c.drills[k]||0;row(d,D0.n,D0.t,R2_DCOL[D0.d],lv,3,lv<3?price('DRILL',D0.cost[lv],()=>{c.drills[k]=lv+1;}):null);});
  d=sec(0,'VETERANS','Officers who made Lieutenant Commander and came home. One who serves again starts ranked and learns half as fast again. One who is lost is gone.');
  if(!c.roster.length)d.appendChild(el('p','lx-p')).textContent='Nobody yet. Bring a Lieutenant Commander home and they will be here.';
  else d.appendChild(el('p','lx-p')).textContent=c.pick.length+' of '+c.slots+' berth'+(c.slots===1?'':'s')+' filled for the next Run, one to a department.';
  c.roster.forEach(v=>{const on=c.pick.indexOf(v.nm)>=0;
    row(d,v.nm.toUpperCase(),capUp(R2_DEPT[v.d].toLowerCase())+'. '+v.runs+' Run'+(v.runs===1?'':'s')+', best rank '+capRank(clamp(v.best||0,0,3))+'.',R2_DCOL[v.d],0,0,plainBtn(on?'STAND DOWN':'SERVE',on?'var(--lav)':'var(--orange)',()=>{if(on)c.pick=c.pick.filter(n=>n!==v.nm);else{c.pick=c.pick.filter(n=>{const o=c.roster.find(x=>x.nm===n);return o&&o.d!==v.d;});if(c.pick.length>=c.slots){SND.err();LC.msg='Every berth is taken. Stand someone down, or buy another berth.';renderLaunch();LC.msg='';return;}c.pick.push(v.nm);}saveProfile();renderLaunch();},'sm'),on);});
  if(c.slots<CREW_SLOT_COST.length&&c.roster.length)d.appendChild(price('ANOTHER BERTH',CREW_SLOT_COST[c.slots],()=>{c.slots++;}));
  if(c.memorial.length){d=sec(1,'IN MEMORY');c.memorial.forEach(m=>d.appendChild(el('p','lx-p')).textContent=m.nm+', '+capUp(R2_DEPT[m.d].toLowerCase())+'. '+m.runs+' Run'+(m.runs===1?'':'s')+'. Lost in sector '+m.sector+'.');}
}
