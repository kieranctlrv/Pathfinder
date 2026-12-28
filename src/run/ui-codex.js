/* ==== THE LIBRARY: the codex, milestones and the service record ====
   Two kinds of page. The first four are a manual, open from the first minute: every part, the four teams, fires and tubes, and the starting
   ships, all read from RunParts and RunData.SHIPS. The rest is a record of what has been met across all Runs: enemies, places, encounters,
   people and hazards. It fills in as you play (ui-log.js reports what happened) and lives in its own storage key, apart from any Run.
   No numbers for an enemy, no weak sides, nothing about the ship in front of you. The launch screen shows the same Library.
   All lists come from the game's data, so new enemies, parts, events and hazards appear here by themselves.
   Milestones: R2_MILESTONES, and r2NewMilestones(R) for the ones a Run earned. No rewards.
   Service record: the last 30 Runs with their captain's logs, shown on the launch screen (lcRuns). */
const CDX_KEY='pathfinder-codex',CDX_RUNS_KEY='pathfinder-service-record',CDX_RUNS_MAX=30;
const CDX={d:null,runs:null,tab:'part',sel:{}};

/* ---- storage: whatever is in there, what comes out is safe to read ---- */
const cdxObj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const cdxN=x=>typeof x==='number'&&isFinite(x)&&x>0?Math.floor(x):0;
const cdxStr=(x,n)=>typeof x==='string'?x.slice(0,n||80):'';
function cdxClean(j){
  j=cdxObj(j);const D={v:1};
  const sec=(k,fn)=>{D[k]={};const o=cdxObj(j[k]);Object.keys(o).forEach(id=>{if(!/^[\w.:-]{1,60}$/.test(id)||id==='__proto__'||!o[id]||typeof o[id]!=='object')return;D[k][id]=fn(o[id]);});};
  sec('foe',e=>({n:cdxN(e.n),w:cdxN(e.w),l:cdxN(e.l),f:cdxN(e.f),s:cdxN(e.s)}));
  sec('part',e=>({f:cdxN(e.f),u:cdxN(e.u)&3,s:cdxN(e.s)}));   /* f: Runs it was fitted on. u: which of its two upgrades have been used (1, 2) */
  sec('place',e=>({n:cdxN(e.n),s:cdxN(e.s)}));
  sec('ev',e=>({n:cdxN(e.n),s:cdxN(e.s),c:cdxStr(e.c),b:e.b?1:0}));
  sec('haz',e=>({n:cdxN(e.n),s:cdxN(e.s)}));
  sec('ms',e=>({seed:cdxStr(e.seed,12),ts:cdxN(e.ts)}));
  return D;
}
function cdxData(){if(!CDX.d){let j=null;try{j=JSON.parse(localStorage.getItem(CDX_KEY)||'null');}catch(e){}CDX.d=cdxClean(j);}return CDX.d;}
function cdxSave(){try{localStorage.setItem(CDX_KEY,JSON.stringify(cdxData()));}catch(e){}}

/* ---- filing (called by ui-log.js) ---- */
function cdxRow(k,id,s,base){const o=cdxData()[k];if(!Object.prototype.hasOwnProperty.call(o,id))o[id]=Object.assign({s:s||1},base);return o[id];}
function cdxFoe(id,k,s){const e=cdxRow('foe',id,s,{n:0,w:0,l:0,f:0});e[k]=(e[k]||0)+1;}
function cdxPlace(id,s){cdxRow('place',id,s,{n:0}).n++;}
function cdxHaz(id,s){cdxRow('haz',id,s,{n:0}).n++;}
function cdxHazNow(R){try{const h=RM.hazard?RM.hazard(R):null;return h&&h.id?h:null;}catch(e){return null;}}
/* an encounter counts once when you arrive; the choice is noted when it is made */
function cdxEv(C,id,s,p,label,bad){
  const k=id+'@'+s+'.'+p,seen=C.evk===k,e=cdxRow('ev',id,s,{n:0,c:'',b:0});
  if(!seen){C.evk=k;e.n++;}
  if(label){e.c=cdxStr(label);e.b=bad?1:0;}
  return !seen||!!label;
}
function cdxPartsSeen(R,C){
  let ch=false;const P=C.parts||(C.parts={}),O=R.offers;
  const see=(h,fit)=>{if(!h||!h.part||!r2Part(h.part))return;const v=fit?1:0,u=h.up===0?1:h.up===1?2:0,was=P[h.part];if(was&&was[0]>=v&&(was[1]&u)===u)return;
    const e=cdxRow('part',h.part,R.sector,{f:0,u:0});if(v&&!(was&&was[0]))e.f++;e.u=(e.u||0)|u;P[h.part]=[Math.max(v,was?was[0]:0),(was?was[1]:0)|u];ch=true;};
  Object.keys(R.ship.fitted).forEach(s=>see(R.ship.fitted[s],true));(R.ship.hold||[]).forEach(h=>see(h));
  if(O)(O.free||[]).concat(O.paid||[]).forEach(o=>see({part:o.part}));
  return ch;
}

/* ---- the lists, straight from the game's data ---- */
function cdxEvents(){const X=window.RunEvents;let L=X&&X.EVENTS||RM.ANOMALIES||[];if(!Array.isArray(L))L=Object.keys(L).map(k=>L[k]);return L.filter(e=>e&&e.id);}
const cdxEvent=id=>cdxEvents().find(e=>e.id===id)||(RM.ANOMALIES||[]).find(e=>e.id===id)||null;
const CDX_PLACE={
  wreck:{name:'Wreck',t:'A dead ship with its cargo still aboard. Two finds are safe to take. Two are better, and cost you something.',node:'derelict'},
  outpost:{name:'Outpost',t:'A small trader. Two things on the shelf, a little cheaper than the big shops.',node:'base'},
  shop:{name:'Shop',t:'The big trader, once a sector. Parts, supplies and hull plate, and new stock in exchange for data.',node:'base'},
  trace:{name:'Fresh trail',t:'Where the ship you are hunting has been. Data, and whatever was left behind in a hurry.',node:'mystery'},
  gate:{name:'Refit gate',t:'The end of a sector. Repairs, supplies and better marks for your parts, all for salvage.',node:'gate'}
};
const CDX_SEC_T={1:'The busy edge of the Concord. Traders, lane buoys, and a few people who would like your cargo.',2:'Wreckage from the blockade, sector wide. Good salvage and bad company.',3:'Ion fog, thick enough to lean on. Everyone in it is guessing.',4:'Lanes nobody flies any more. The Cordon likes it that way.',5:'The last charted space. Whoever you are hunting is at the far end of it.'};
function cdxHazards(){const H=cdxObj(RD.HAZARDS),seen={};return Object.keys(H).map(k=>Object.assign({sec:+k||null},H[k])).filter(h=>h.id&&!seen[h.id]&&(seen[h.id]=1));}
function cdxLists(){
  const D=cdxData(),ev=cdxEvents(),who=e=>e.kind==='person'||e.kind==='kael',L={};
  L.foe=Object.keys(RD.ENEMIES).filter(k=>!bossFoe(k)).map(k=>({id:k,name:RD.ENEMIES[k].name,sub:RD.ENEMIES[k].faction}));
  const P=window.RunParts||{PARTS:[],TEAMS:{},SLOTS:[]};
  L.part=[];[null].concat(Object.keys(P.TEAMS)).forEach(t=>P.PARTS.filter(p=>p.team===t).forEach(p=>L.part.push({id:p.id,name:p.name,p,grp:t?r2U(P.TEAMS[t].name):'STANDARD',sub:cdxFits(p)})));
  L.team=Object.keys(P.TEAMS).map(t=>({id:t,name:P.TEAMS[t].name,team:P.TEAMS[t]}));
  L.boss=RB.LIST.map(b=>({id:b.id,name:b.name,boss:b,sub:bossRec(b.id).w?'Beaten':'Still out there'}));
  L.how=CDX_HOW.map(h=>Object.assign({},h));
  L.ship=lcShips().map(s=>({id:s.id,name:s.name,ship:s}));
  L.place=RM.SECTORS.map(s=>({id:'s'+s.n,name:s.name,sub:'Sector '+s.n,sec:s.n,t:CDX_SEC_T[s.n]||'',grp:'SECTORS'}))
    .concat(Object.keys(CDX_PLACE).map(k=>Object.assign({id:k,grp:'STOPS',sub:'Stop'},CDX_PLACE[k])));
  const evIds={};ev.forEach(e=>{if(e.kind)evIds[e.kind]=1;});   /* kinds of place that only hold encounters are told there */
  Object.keys(D.place).forEach(k=>{if(k!=='anomaly'&&!evIds[k]&&!/^s\d+$/.test(k)&&!CDX_PLACE[k])L.place.push({id:k,grp:'STOPS',name:capUp((R2_TYPE[k]||k).toLowerCase()),sub:'Stop',t:'',node:R2_NODE[k]});});
  L.ev=ev.filter(e=>!who(e)).map(e=>({id:e.id,name:e.name,ev:e,sub:e.kind?capUp(e.kind):'Anomaly'}));
  L.who=ev.filter(who).map(e=>({id:e.id,name:e.name,ev:e,sub:'Person'}));
  L.haz=cdxHazards().map(h=>({id:h.id,name:h.name||h.id,t:h.text||'',sec:h.sec,sub:h.sec?'Sector '+h.sec:'Hazard'}));
  L.ms=R2_MILESTONES.map(m=>({id:m.id,name:m.n,t:m.t}));
  return L;
}
/* the pages about how fights work. Words only; any number worth knowing is on the button it belongs to */
const CDX_HOW=[
  {id:'links',name:'Links',icon:'links',t:['Parts belong to teams. Two working parts from one team link up and give you the first bonus. A third gives you the second.','A knocked-out part does not count, so a link can drop in the middle of a fight. It comes back when the part does.','Three is the most a team gives. After that, look for a pair in another one.']},
  {id:'fires',name:'Fires',icon:'fire',t:['A burning ship loses hull at the end of every turn, whatever its screen is doing. Fires go out by themselves after a few turns.','Setting a new fire on a burning ship keeps it going longer. It does not double it, unless a part says so.','Fires pay you to live a long time: brace, keep your distance, and let them burn.']},
  {id:'tubes',name:'Tubes',icon:'tubes',t:['Every fight starts with full tubes. There is nothing to count or buy between fights.','A shot empties a tube, and tubes reload by themselves, one after another. The lamps on the launcher show how many are loaded.','So the question is when. Fire early for the damage, or hold one until their screen is down and it all goes into the hull.']},
  {id:'ups',name:'Upgrades',icon:'up',t:['A part learns by doing its job. Weapons learn from hits, shields from taking them, and everything learns a little from a fight won.','When the bar is full, pick one of its two upgrades in Engineering. There is no hurry, and it keeps the one you pick.','A part takes what it has learned with it into the hold and back out again.']},
  {id:'power',name:'Power',icon:'power',t:['The reactor has a hundred points to share out between propulsion, shields, sensors and weapons.','Moving them is free outside a fight. It gives you an edge, not a victory.','Overcharge pushes one of the four past its limit for a couple of turns.']},
  {id:'knock',name:'Knocked out',icon:'knock',t:['A hard hit on a bare side can knock out the part behind it. It does nothing until it is mended.','Repair it in a fight and lose the turn, or wait and pay salvage in Engineering afterwards.','Sickbay mends one for free each sector.']}
];
const cdxFits=p=>p.slot==='weapon'?'Any weapon mount':(((window.RunParts||{}).SLOTS||[]).find(s=>s.id===p.slot)||{}).name||'';
const CDX_SEC=[['part','PARTS','part'],['team','TEAMS',''],['how','HOW THINGS WORK',''],['ship','SHIPS',''],['boss','THE HUNTED','boss'],['foe','ENEMIES','foe'],['place','PLACES','place'],['ev','ENCOUNTERS','ev'],['who','PEOPLE','ev'],['haz','HAZARDS','haz'],['ms','MILESTONES','ms']];
const cdxHas=(k,id)=>!k?{open:1}:k==='boss'?(bossRec(id).n?{open:1,n:bossRec(id).n}:null):Object.prototype.hasOwnProperty.call(cdxData()[k],id)?cdxData()[k][id]:null;

/* ---- in words: what an enemy does, from its entry in RunData.ENEMIES. Habits, never numbers, and not its weak side ---- */
const CDX_HABIT={close:'It likes to come in close.',open:'It keeps its distance when it can.',repair:'It stops shooting to mend its screen.',hold:'Now and then it waits to see what you do.',
  board:'It sends boarders across.',cloak:'It can drop off the sensors.',lock:'It can lock down part of your shields.',snare:'It can lock down part of your shields.',launch:'It launches more of itself.',ram:'It will ram if it gets the chance.'};
function cdxFoeText(E){
  const L=[],at=(E.attacks||[]).slice(),ints=(E.intents||[]).slice().sort((a,b)=>(b.w||0)-(a.w||0)),ord=ints.map(i=>i.atk);
  at.sort((a,b)=>{const x=ord.indexOf(a.id),y=ord.indexOf(b.id);return (x<0?9:x)-(y<0?9:y);});
  at.forEach((a,i)=>{const n=a.name?String(a.name).toLowerCase():{lance:'energy lances',broadside:'broadsides of heavy shells'}[a.id]||String(a.id).replace(/[_-]/g,' ')+(a.kind==='kinetic'?', solid shot':a.kind==='energy'?', an energy weapon':'');
    L.push((i?'It also carries ':'Its main weapon: ')+n+(a.arcs==='side'?', fired from its flanks.':a.arcs==='fore'?', fired over the bow.':'.'));});
  const b=[];const sc=E.screenPips||0,ar=E.armourPips||0;
  b.push(sc>=4?'heavy screens':sc>=1?'light screens':'no screens');b.push(ar>=3?'thick armour':ar>=1?'some armour':'bare plating');
  L.push(capUp(b.join(' and '))+(E.speed>=13?', and quick on the turn.':E.speed<=8?', and slow to turn.':'.')+(E.dodge>=15?' Hard to hit.':''));
  ints.forEach(i=>{if(i.atk||i.id==='strike'||!i.w)return;const k=String(i.id),h=CDX_HABIT[k]||CDX_HABIT[Object.keys(CDX_HABIT).find(q=>k.indexOf(q)===0)]||'Also known to '+k.replace(/[_-]/g,' ')+'.';if((i.w>=2||!/^(close|open|hold)$/.test(k))&&L.indexOf(h)<0)L.push(h);});
  const own=E.t||E.text||E.desc||E.note;if(typeof own==='string'&&own&&!/\d/.test(own))L.push(own);   /* an entry's own words, unless they give numbers away */
  return L;
}
/* one line on what a part does (offer cards ask for it) */
const cdxPartText=p=>[p&&p.does||''];

/* ---- pictures ---- */
/* 9x9 part icons by slot; weapons by kind */
const CDX_ICON={
  energy:['.......##','......##.','.....#+..','....#+...','...#+....','.##+.....','.###.....','##.#.....','#........'],kinetic:['....#....','...###...','...#+#...','...#+#...','...###...','...###...','..##.##..','.#.....#.','....+....'],
  coupling:['##.....##','#+#...#+#','.#+###+#.','..#+++#..','...#+#...','..#+++#..','.#+###+#.','#+#...#+#','##.....##'],shield:['.#######.','#+++++++#','#+.....+#','#+.....+#','#+.....+#','.#+...+#.','..#+.+#..','...#+#...','....#....'],
  emitters:['#..#..#..','.#..#..#.','..#..#..#','..+..+..+','..+..+..+','..+..+..+','..#..#..#','.#..#..#.','#..#..#..'],deflector:['#########','#+#+#+#+#','#########','#+#+#+#+#','#########','#+#+#+#+#','#########','#+#+#+#+#','#########'],
  fold:['..#####..','.#.....#.','#..###..#','#.#.+.#.#','#.#+++#.#','#.#.+.#.#','#..###..#','.#.....#.','..#####..'],capacitor:['...###...','.#######.','.#.....#.','.#+++++#.','.#+++++#.','.#.....#.','.#+++++#.','.#######.','.........'],
  reactor:['....#....','..#####..','.##...##.','.#.+++.#.','##.+#+.##','.#.+++.#.','.##...##.','..#####..','....#....'],hull:['####.####','#++#.#++#','#++#.#++#','####.####','.........','####.####','#++#.#++#','#++#.#++#','####.####'],
  engine:['..####...','.######..','.##++##+.','.##++##++','.##++##++','.##++##++','.##++##+.','.######..','..####...'],thrusters:['....+....','...+++...','...###...','+.#####.+','++##.##++','+.#####.+','...###...','...+++...','....+....'],
  fuel:['..#####..','.#.....#.','.#.....#.','.#.....#.','.#+++++#.','.#+++++#.','.#+++++#.','.#+++++#.','..#####..'],cargo:['#########','#...#...#','#...#...#','#..+++..#','####+####','#...#...#','#...#...#','#...#...#','#########'],
  array:['##.......','#.##..+..','#...##...','.#...#...','.#..+.#..','..#.#.#..','...###...','....#....','..#####..'],processor:['.#.#.#.#.','#########','.#.....#.','##.+++.##','.#.+++.#.','##.+++.##','.#.....#.','#########','.#.#.#.#.'],
  jammer:['#...#...#','.#..#..#.','..#.#.#..','....+....','###+++###','....+....','..#.#.#..','.#..#..#.','#...#...#'],comms:['#.......#','#.#...#.#','#.#.+.#.#','#.#.+.#.#','#.#.+.#.#','#.#.#.#.#','#...#...#','....#....','..#####..'],
  dc:['...###...','...###...','...#+#...','####+####','##+++++##','####+####','...#+#...','...###...','...###...'],repair:['..#...#..','.##...##.','.###.###.','..#####..','...#+#...','...#+#...','...#+#...','...#+#...','...###...'],
  deck:['.........','##.......','##..###..','##.#####.','#########','#+++++++#','#########','##.....##','##.....##'],
  unknown:['..#####..','.##...##.','.##...##.','......##.','....###..','....##...','.........','....##...','....##...'],medal:['....#....','....#....','...#+#...','####+####','.##+++##.','..##+##..','..##+##..','.##...##.','.#.....#.'],
  links:['.........','.####....','#....#...','#..####..','#.#..#.#.','.#.#..#.#','..####..#','...#....#','....####.'],fire:['....#....','...##....','...###...','..####.#.','.##+####.','.#+++###.','##+++++##','.#+++++#.','..#####..'],
  tubes:['.........','.#######.','.#+++++#.','.#######.','.........','.#######.','.#+++++#.','.#######.','.........'],up:['....#....','...###...','..#####..','.##.#.##.','....#....','....#....','....#....','.+++++++.','.........'],
  power:['.....##..','....##...','...##....','..#####..','....##...','...##....','..##.....','..#......','.........'],knock:['##.....##','###...###','.###.###.','..##+##..','...+++...','..##+##..','.###.###.','###...###','##.....##'],
  haze:['.........','.##...##.','#..#.#..#','....#....','.++...++.','+..+.+..+','.##...##.','#..#.#..#','....#....'],face:['...###...','..#####..','..#+#+#..','..#####..','...###...','.#######.','#########','#########','#########']
};
const CDX_ECOL={anomaly:'#a99bff',distress:'#ef7d57',colony:'#a7f070',signal:'#73eff7',person:'#ffcd75',kael:'#f0506e'};
function cdxIconCv(rows,col,hi){const c=document.createElement('canvas');c.className='cx-ic';c.width=c.height=11;c.setAttribute('aria-hidden','true');saIcon(c.getContext('2d'),rows||CDX_ICON.unknown,5,5,col||'#94b0c2',hi||'#f4f4f4');return c;}
const cdxHex=n=>'rgb('+saRGB(n).join(',')+')';
/* a sector's sky, in the colours of its map */
function cdxSky(n,big){
  const c=document.createElement('canvas'),W=big?176:48,H=big?75:30,x=c.getContext('2d'),m=SCA_SEC[n]||SCA_SEC[1],r=saRand(n*977+5);c.className='cx-sky';c.width=W;c.height=H;c.setAttribute('aria-hidden','true');
  x.fillStyle='rgb('+m.bg.join(',')+')';x.fillRect(0,0,W,H);
  m.neb.forEach((nb,i)=>{const cx=W*(.3+.4*i),cy=H*(.35+.35*i),R=W*.42;for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){const a=1-Math.hypot(xx-cx,(yy-cy)*1.4)/R;if(a>0&&TT_BAYER[yy&3][xx&3]/16<a*.8){x.fillStyle='rgba('+nb.join(',')+',.6)';x.fillRect(xx,yy,1,1);}}});
  for(let i=0;i<(big?90:26);i++){x.fillStyle='rgba(244,244,244,'+(.3+r()*.7).toFixed(2)+')';x.fillRect(Math.floor(r()*W),Math.floor(r()*H),1,1);}
  return c;
}
/* the picture for one entry: the game's own model, a sector's sky, or an icon */
function cdxPic(k,o,big){
  const w=el('span','cx-pic'+(big?' big':''));
  const model=(cls,ds)=>{const c=el('canvas',cls);c.setAttribute('aria-hidden','true');Object.assign(c.dataset,ds);w.appendChild(c);};
  if(k==='foe')model('r2-art',{art:o.id});   /* drawn by the combat art loop: one enemy, one picture */
  else if(k==='place'&&o.sec)w.appendChild(cdxSky(o.sec,big));
  else if(k==='place'){if(o.node&&artFind('nodetype',o.node)){model('cx-art',{node:o.node,id:o.id});const c=w.firstChild;c.width=c.height=11;saIcon(c.getContext('2d'),SCA_ICON[o.id]||SCA_ICON.wreck,5,5,'#566c86','#94b0c2');}   /* the map icon until the model is ready */
    else w.appendChild(cdxIconCv(SCA_ICON[o.id]||SCA_ICON.wreck));}
  else if(k==='part'){w.style.setProperty('--tc',TEAM_COL[o.p.team]||'var(--frame)');w.appendChild(partPic(o.id,big?120:60));}
  else if(k==='team'){const P=window.RunParts;P.PARTS.filter(p=>p.team===o.id).slice(0,big?6:3).forEach(p=>w.appendChild(partPic(p.id,big?46:42)));}
  else if(k==='how')w.appendChild(cdxIconCv(CDX_ICON[o.icon],'#ffcd75'));
  else if(k==='boss'){const c=el('canvas','r2-art');c.width=128;c.height=80;c.dataset.art=o.boss.foe;c.setAttribute('aria-hidden','true');w.appendChild(c);}
  else if(k==='ship'){const c=shipCv(shipFit(o.ship),150,54);w.appendChild(c);if(R2.live)shipDraw(c,shipFit(o.ship),0);}
  else if(k==='haz')w.appendChild(cdxIconCv(CDX_ICON.haze,'#ffcd75'));
  else if(k==='ms')w.appendChild(cdxIconCv(CDX_ICON.medal,'#ffcd75'));
  else w.appendChild(cdxIconCv(k==='who'?CDX_ICON.face:SCA_ICON.anomaly,CDX_ECOL[o.ev&&o.ev.kind]||'#a99bff'));
  return w;
}
/* every frame while the Library is open: place models turn as they do on the viewer */
function r2CodexDraw(){
  const L=$$('#view canvas.cx-art,#launch canvas.cx-art'),now=performance.now();
  if(R2.live)$$('#view canvas.lx-ship').forEach(c=>shipDraw(c,JSON.parse(c.dataset.fit),now));
  if(!L.length)return;try{mdPump(6);}catch(e){}
  L.forEach(c=>{let src=null;try{const a=artFind('nodetype',c.dataset.node);src=a&&a.model?mdCanvas(CDX['m_'+c.dataset.id]||(CDX['m_'+c.dataset.id]=Object.assign({},entryDef(a,'codex-'+c.dataset.id),{res:[96,64]})),now):null;}catch(e){}
    if(!src)return;if(c.width!==src.width||c.height!==src.height){c.width=src.width;c.height=src.height;}const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.imageSmoothingEnabled=false;x.drawImage(src,0,0);});
}

/* ---- the screen ---- */
const CDX_NOTE={foe:'Every kind of ship you have fought, and how it went.',part:'Every part the yards make. Four teams, and the plain ones every ship starts with.',team:'Two parts from one team link up. Three link up properly.',how:'The bits nobody reads until they need them.',ship:'Every ship starts with something different, and gives something up for it.',place:'Where you have been.',ev:'Odd things met on the way, and what you did about them.',who:'People you have run into.',haz:'What a sector can do to you.',ms:'Things worth doing at least once. They give nothing but the satisfaction.'};
const CDX_UNMET={foe:'You have not met this one yet.',place:'You have not been here yet.',ev:'You have not run into this yet.',who:'You have not met yet.',haz:'You have not flown through this yet.'};
function r2CodexView(root){
  root.classList.add('cx');const lists=cdxLists(),D=cdxData();
  const secs=CDX_SEC.filter(s=>lists[s[0]].length);if(!secs.some(s=>s[0]===CDX.tab))CDX.tab='foe';
  const cur=secs.find(s=>s[0]===CDX.tab),k=cur[0],st=cur[2],L=lists[k],met=o=>k==='part'?cdxHas(st,o.id)||{new:1}:cdxHas(st,o.id),cnt=s=>lists[s[0]].filter(o=>cdxHas(s[2],o.id)).length;
  const lp=r2P('LIBRARY','blue');lp.classList.add('cx-main');const lb=r2Body(lp);
  r2LogTabs(lb,secs.map(s=>[s[0],s[1]+(s[2]&&s[0]!=='part'?' '+cnt(s)+'/'+lists[s[0]].length:'')]),k,t=>{CDX.tab=t;if($('#launch').hidden)r2LogAgain('library',t);else{renderLaunch();const b=$('#launch [data-tk="'+t+'"]');if(b)b.focus();}}).classList.add('cx-tabs');
  lb.appendChild(Object.assign(el('p','cx-note'),{textContent:CDX_NOTE[k]}));
  const wrap=el('div','cx-scroll');lb.appendChild(wrap);root.appendChild(lp);
  const rp=r2P('','peri'),rb=r2Body(rp);rp.classList.add('cx-side');root.appendChild(rp);
  if(!L.some(o=>o.id===CDX.sel[k]))CDX.sel[k]=(L.find(met)||L[0]).id;
  let grid=null,grp=null;const cards=[];
  L.forEach(o=>{
    const e=met(o);
    if(!grid||o.grp!==grp){grp=o.grp;if(grp){const h=el('h4');const G=L.filter(x=>x.grp===grp);h.textContent=grp+(k==='part'?'':' '+G.filter(met).length+'/'+G.length);wrap.appendChild(h);}grid=el('div','cx-grid'+(k==='ms'?' ms':''));wrap.appendChild(grid);}
    const c=el('button','cx-card'+(e?'':' un'));c.type='button';c.dataset.id=o.id;
    c.appendChild(e?cdxPic(k,o):(()=>{const w=el('span','cx-pic');w.appendChild(cdxIconCv(k==='ms'?CDX_ICON.medal:CDX_ICON.unknown,'#566c86','#566c86'));return w;})());
    const t=el('span','cx-t'),b=el('b');b.textContent=e||k==='ms'?o.name:'UNKNOWN';t.appendChild(b);
    if(k==='ms'){const s=el('small');s.textContent=o.t;t.appendChild(s);}
    c.appendChild(t);
    c.addEventListener('click',()=>{SND.tap();pick(o.id);});c.addEventListener('focus',()=>{if(CDX.sel[k]!==o.id)pick(o.id);});
    cards.push(c);grid.appendChild(c);
  });
  const pick=id=>{CDX.sel[k]=id;cards.forEach(c=>{const on=c.dataset.id===id;c.classList.toggle('on',on);c.tabIndex=on?0:-1;c.setAttribute('aria-pressed',on?'true':'false');});
    const o=L.find(x=>x.id===id);rp.querySelector('h3').textContent=met(o)||k==='ms'?r2U(o.name):'UNKNOWN';rb.innerHTML='';rb.scrollTop=0;cdxDetail(rb,k,o,met(o));if(k==='part')rp.style.setProperty('--pc',TEAM_COL[o.p.team]||'var(--frame)');};
  /* arrows walk the cards by where they sit on screen; Home and End jump */
  wrap.addEventListener('keydown',ev=>{
    const i=cards.indexOf(document.activeElement);if(i<0)return;let j=-1;
    if(ev.key==='ArrowRight')j=i+1;else if(ev.key==='ArrowLeft')j=i-1;else if(ev.key==='Home')j=0;else if(ev.key==='End')j=cards.length-1;
    else if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){const dir=ev.key==='ArrowDown'?1:-1,a=cards[i].getBoundingClientRect();let bd=1e9;
      cards.forEach((c,n)=>{const r=c.getBoundingClientRect(),dy=(r.top-a.top)*dir;if(dy<4)return;const s=dy*10+Math.abs(r.left-a.left);if(s<bd){bd=s;j=n;}});}
    else return;
    ev.preventDefault();ev.stopPropagation();if(cards[j]){cards[j].focus();cards[j].scrollIntoView({block:'nearest'});}
  });
  pick(CDX.sel[k]);
  onView(null);
}
/* name on one line, what it does under it */
function cdxPair(b,n,t,c){const p=el('p','cx-u'+(c?' '+c:''));p.appendChild(Object.assign(el('b'),{textContent:n}));p.appendChild(document.createTextNode(t));b.appendChild(p);}
/* where one of these is right now */
function cdxOwn(R,p){const f=Object.keys(R.ship.fitted).find(s=>R.ship.fitted[s]&&R.ship.fitted[s].part===p.id);if(f)return 'Fitted now.';return (R.ship.hold||[]).some(h=>h.part===p.id)?'There is one in the hold.':null;}
function cdxDetail(b,k,o,e){
  const say=(t,c)=>{if(!t)return;const p=el('p','cx-p'+(c?' '+c:''));p.textContent=t;b.appendChild(p);},head=t=>b.appendChild(Object.assign(el('h4'),{textContent:t})),sec=n=>{const s=RM.SECTORS[n-1];return s?s.name:'Sector '+n;};
  if(k==='ms'){b.appendChild(cdxPic(k,o,true));say(o.t);if(e){const d=e.ts?new Date(e.ts):null;b.appendChild(r2KV([['EARNED',d&&!isNaN(d)?d.toLocaleDateString():'YES'],['SEED',e.seed||'--']]));}else say('Not yet.','dim');return;}
  if(!e){const w=el('span','cx-pic big');w.appendChild(cdxIconCv(CDX_ICON.unknown,'#566c86','#566c86'));b.appendChild(w);say(CDX_UNMET[k]);return;}
  b.appendChild(cdxPic(k,o,true));
  if(k==='foe'){const E=RD.ENEMIES[o.id];
    b.appendChild(r2KV([['FACTION',r2U(E.faction||'UNKNOWN')],['FIRST MET',r2U(sec(e.s))],['TIMES MET',e.n],['BEATEN',e.w],['LOST TO',e.l]].concat(e.f?[['GOT AWAY FROM',e.f]]:[])));
    head('IN A FIGHT');cdxFoeText(E).forEach(t=>say(t));}
  else if(k==='part'){const p=o.p,T=p.team&&RunParts.TEAMS[p.team],own=R2.live&&R2.R?cdxOwn(R2.R,p):null;
    say(p.does,'big');b.appendChild(r2KV([['FITS',r2U(o.sub)]].concat(T?[['TEAM',r2U(T.name)]]:[],e.f?[['FLOWN ON',e.f+' RUN'+(e.f>1?'S':'')]]:[])));
    if(own)say(own,'on');else if(!e.f)say('You have not flown with one yet.','dim');
    head('EARNS ONE OF THESE');p.up.forEach((u,i)=>cdxPair(b,u.name,u.does,(e.u||0)&(i+1)?'on':''));
    if(T){head(r2U(T.name)+' LINKS');cdxPair(b,'2 parts',T.two);cdxPair(b,'3 parts',T.three);}}
  else if(k==='team'){const T=o.team;say(T.about,'big');head('TWO PARTS LINKED');say(T.two);head('THREE PARTS LINKED');say(T.three);head('PARTS');
    const g=el('div','cx-mem');RunParts.PARTS.filter(p=>p.team===o.id).forEach(p=>{const c=el('button','cx-m');c.type='button';c.appendChild(partPic(p.id,36));const t=el('span');t.appendChild(Object.assign(el('b'),{textContent:p.name}));t.appendChild(Object.assign(el('small'),{textContent:p.does}));c.appendChild(t);c.addEventListener('click',()=>{SND.tap();CDX.tab='part';CDX.sel.part=p.id;if($('#launch').hidden)remountView('library');else renderLaunch();});g.appendChild(c);});b.appendChild(g);}
  else if(k==='how')o.t.forEach(t=>say(t));
  else if(k==='boss'){const b=o.boss,q=bossRec(b.id),def=RD.ENEMIES[b.foe]||{};say(b.about,'big');head('ON THE WAY');say(RB.fill('{Hunter} will be behind you the whole time.',b));head('THE LAST FIGHT');say(b.entrance);if(q.w)(def.phases||[]).forEach((p,i)=>say((i+1)+'. '+p.name+'. '+p.text));head('YOUR RECORD');say('Hunted '+q.n+' time'+(q.n===1?'':'s')+', beaten '+q.w+'.'+(q.w?' You can choose this hunt when you start a Run.':' Beat '+b.him+' once and you can choose this hunt.'));}
  else if(k==='ship'){const s=o.ship,F=shipFit(s),std=RunParts.START;say(s.about,'big');const dn=s.down||s.downside||s.cost;if(dn){head('THE CATCH');say(dn);}
    head('STARTS WITH');const d=Object.keys(F).filter(q=>RunParts.byId[F[q]]&&F[q]!==std[q]);if(!d.length)say('Standard parts throughout. The plain ship, and a good one.');d.forEach(q=>cdxPair(b,RunParts.byId[F[q]].name,RunParts.byId[F[q]].does));}
  else if(k==='place'){b.appendChild(r2KV([['TIMES VISITED',e.n]].concat(o.sec?[]:[['FIRST FOUND',r2U(sec(e.s))]])));say(o.t);}
  else if(k==='haz'){b.appendChild(r2KV([['TIMES FLOWN',e.n],['FIRST MET',r2U(sec(e.s))]]));say(o.t);}
  else{b.appendChild(r2KV([['KIND',r2U(o.sub)],['TIMES MET',e.n],['FIRST MET',r2U(sec(e.s))]]));say(typeof o.ev.text==='string'?o.ev.text:Array.isArray(o.ev.text)?String(o.ev.text[0]):'');
    head('LAST TIME');say(e.c?'You chose "'+e.c+'".'+(e.b?' It went badly.':''):'You have not made a choice yet.');}
}
/* ==== MILESTONES ====  test(R, C, w): R the Run, C its log facts (R.cap), w what just happened: w.won a fight just won, w.sec the sector just left */
/* [biggest team's working parts, how many teams have two or more] */
function msLinks(R){const T=RunParts.teams(R.ship.fitted,R.ship.offline),n=Object.keys(T).map(k=>T[k].length);return [Math.max(0,...n),n.filter(x=>x>1).length];}
const R2_MILESTONES=[
  {id:'win',n:'Opening argument',t:'Win a fight.',test:(R,C,w)=>!!w.won},
  {id:'clean',n:'Not a scratch',t:'Win a fight without losing any hull.',test:(R,C,w)=>!!w.won&&w.won.taken===0},
  {id:'quick',n:'Brief exchange',t:'Win a fight in three turns or fewer.',test:(R,C,w)=>!!w.won&&w.won.turns>0&&w.won.turns<=3},
  {id:'wire',n:'Held together with tape',t:'Win a fight and come out with less than 15% hull.',test:(R,C,w)=>!!w.won&&R.ship.hull/R.ship.hullMax<.15},
  {id:'link2',n:'Good company',t:'Link two parts of one team.',test:R=>msLinks(R)[0]>=2},
  {id:'gate',n:'Papers in order',t:'Beat a guardian and reach the second sector.',test:R=>R.sector>=2},
  {id:'chase',n:'Bad penny',t:'Beat three intercepts in one Run.',test:R=>(R.stats.interceptsWon||0)>=3},
  {id:'slip',n:'Nobody here but us',t:'Have the hunters lose your trail.',test:(R,C)=>C.cnt.slips>0},
  {id:'peace',n:'Good neighbours',t:'Cross a sector fighting nobody but its guardian and the hunters.',test:(R,C,w)=>!!w.sec&&!w.sec.late&&w.sec.fights===0},
  {id:'careful',n:'Careful driving',t:'Cross a sector without dropping below half hull.',test:(R,C,w)=>!!w.sec&&!w.sec.late&&w.sec.min>=.5},
  {id:'tour',n:'The full tour',t:'Visit a wreck, a trader, an encounter and a fresh trail in one sector.',test:(R,C)=>['wreck','outpost','anomaly','trace'].every(k=>C.sec.kinds[k])},
  {id:'back',n:'Forgot something',t:'Double back to a place you had passed.',test:(R,C)=>C.cnt.old>0},
  {id:'risk',n:'Hands in the machinery',t:'Take five risky finds in one Run.',test:(R,C)=>C.cnt.risk>=5},
  {id:'oops',n:'It seemed like a good idea',t:'Have an encounter go wrong, and reach the next sector anyway.',test:(R,C,w)=>!!w.sec&&C.cnt.bad>0},
  {id:'shop',n:'Regular customer',t:'Buy six things in one Run.',test:(R,C)=>C.cnt.buys>=6},
  {id:'traces',n:'Following footprints',t:'Find four fresh trails in one Run.',test:R=>(R.traces||0)>=4},
  {id:'link3',n:'Made for each other',t:'Link three parts of one team.',test:R=>msLinks(R)[0]>=3},
  {id:'links',n:'Two of everything',t:'Have two different teams linked at once.',test:R=>msLinks(R)[1]>=2},
  {id:'learn',n:'Broken in',t:'Give a part its upgrade.',test:R=>Object.keys(R.ship.fitted).some(s=>R.ship.fitted[s]&&R.ship.fitted[s].up!=null)},
  {id:'commander',n:'Seat at the table',t:'See an officer make Commander.',test:R=>Object.keys(R.officers).some(d=>R.officers[d].alive&&R.officers[d].level>=3)},
  {id:'five',n:'All hands',t:'Reach the Sill with all five officers you set out with.',test:R=>R.sector>=5&&!(R.lostCrew||[]).length&&!Object.keys(R.officers).some(d=>!R.officers[d].alive)},
  {id:'parts',n:'Well fitted',t:'Fly with 25 different parts across all your Runs.',test:()=>{const P=cdxData().part;return Object.keys(P).filter(k=>P[k].f>0&&RunParts.byId[k]).length>=25;}},
  {id:'kael',n:'The Hunt is over',t:'Beat Kael.',test:R=>R.over==='won'&&(R.boss||'kael')==='kael'},
  {id:'home',n:'Everyone home',t:'Win a Run without losing an officer.',test:R=>R.over==='won'&&!(R.lostCrew||[]).length}
];
/* the milestones this Run earned, in the order they came */
function r2NewMilestones(R){return ((R&&R.msNew)||[]).map(id=>R2_MILESTONES.find(m=>m.id===id)).filter(Boolean);}
window.R2_MILESTONES=R2_MILESTONES;window.r2NewMilestones=r2NewMilestones;
function cdxMilestones(R,C,w){
  const D=cdxData().ms,got=[];
  R2_MILESTONES.forEach(m=>{
    if(Object.prototype.hasOwnProperty.call(D,m.id))return;let ok=false;try{ok=!!m.test(R,C,w);}catch(e){}
    if(!ok)return;D[m.id]={seed:R.seed,ts:Date.now()};(R.msNew=R.msNew||[]).push(m.id);got.push(m);
  });
  if(!got.length)return false;
  r2VoxCard(got.length===1?'MILESTONE: '+got[0].n:got.length+' MILESTONES',got.length===1?[got[0].t]:got.map(m=>m.n+': '+m.t),'good');r2Snd('gain');
  return true;
}

/* ==== THE SERVICE RECORD ==== */
function cdxRuns(){
  if(!CDX.runs){let j=null;try{j=JSON.parse(localStorage.getItem(CDX_RUNS_KEY)||'null');}catch(e){}
    const L=Array.isArray(j)?j:Array.isArray(cdxObj(j).runs)?j.runs:[],arr=x=>Array.isArray(x)?x:[];
    CDX.runs=L.filter(r=>r&&typeof r==='object'&&typeof r.seed==='string').slice(0,CDX_RUNS_MAX).map(r=>({id:cdxStr(r.id,40),ts:cdxN(r.ts),won:!!r.won,ab:r.ab?1:0,sector:clamp(cdxN(r.sector)||1,1,5),passage:clamp(cdxN(r.passage)||1,1,8),why:cdxStr(r.why,160),seed:cdxStr(r.seed,12),score:cdxN(r.score),secs:cdxN(r.secs),m:cdxN(r.m),fights:cdxN(r.fights),fwon:cdxN(r.fwon),
      lost:arr(r.lost).filter(x=>x&&typeof x.nm==='string').map(x=>({nm:cdxStr(x.nm,40),d:cdxStr(x.d,20)})),best:arr(r.best).filter(x=>typeof x==='string').slice(0,5),ms:arr(r.ms).filter(x=>typeof x==='string'),
      log:arr(r.log).filter(e=>e&&typeof e.t==='string').map(e=>({s:cdxN(e.s)||1,p:cdxN(e.p),m:typeof e.m==='number'?e.m:null,t:e.t}))}));}
  return CDX.runs;
}
function cdxRunsSave(){
  const L=cdxRuns();
  for(let i=L.length;i>=0;i--){try{localStorage.setItem(CDX_RUNS_KEY,JSON.stringify({v:1,runs:L}));return;}catch(e){if(i>1)L[i-1].log=[];}}   /* storage full: the oldest logs go first, the Runs stay */
}
/* what the record keeps of a finished Run (also handy for the end screen) */
function r2RunRecord(R){
  const C=R.cap||{},lf=R.lastFight,E=lf&&RD.ENEMIES[lf.foe],byFoe=R.over==='lost'&&lf&&lf.result==='lost',kinds={};
  const best=(C.best||[]).slice().sort((a,b)=>b.v-a.v).filter(b=>{const k=b.k.slice(0,3);kinds[k]=(kinds[k]||0)+1;return kinds[k]<=2;}).slice(0,4).map(b=>b.t);
  return {id:C.id||'',ts:Date.now(),won:R.over==='won',ab:erKind(R)==='abandoned'?1:0,sector:R.sector,passage:Math.min(R.passage,RM.passages(R)),seed:R.seed,score:R.score||0,secs:Math.round(R.secs||0),m:Math.round(R.shipMin||0),
    boss:R.boss||'kael',why:R.over==='won'?bossNow().short+' was beaten.':byFoe?'Lost to '+(E?capFoe(lf.foe):'an unknown ship')+'.':capUp(String(R.why||'Lost').toLowerCase()),
    fights:R.stats.fights||0,fwon:R.stats.won||0,lost:(R.lostCrew||[]).map(x=>({nm:x.nm,d:x.d})),best,ms:(R.msNew||[]).slice(),log:(C.out||[]).map(e=>({s:e.s,p:e.p,m:e.m,t:e.t}))};
}
function cdxFile(R,C){const L=cdxRuns();if(L.some(r=>r.id===C.id))return;L.unshift(r2RunRecord(R));if(L.length>CDX_RUNS_MAX)L.length=CDX_RUNS_MAX;cdxRunsSave();}

/* the list on the launch screen (Service Record). Returns false if there is nothing here, so the old short list shows instead */
function lcRuns(main){
  const L=cdxRuns();if(!L.length)return false;
  main.appendChild(Object.assign(el('h4'),{textContent:'PAST RUNS'}));
  L.forEach(r=>{
    const w=el('div','sr-run'+(r.won?' win':'')),b=el('button','sr-h');b.type='button';b.setAttribute('aria-expanded','false');
    b.innerHTML='<b></b><span></span><small></small>';const d=r.ts?new Date(r.ts):null;
    b.children[0].textContent=r.won?r2U(RB.get(r.boss).short)+' BEATEN':(r.ab?'ABANDONED · ':'')+'SECTOR '+r.sector+', PASSAGE '+r.passage;b.children[1].textContent=r.why;b.children[2].textContent=(d&&!isNaN(d)?d.toLocaleDateString()+' · ':'')+'SEED '+r.seed;
    const x=el('div','sr-b');x.hidden=true;
    b.addEventListener('click',()=>{SND.tap();x.hidden=!x.hidden;b.setAttribute('aria-expanded',x.hidden?'false':'true');w.classList.toggle('open',!x.hidden);if(!x.hidden&&!x.childElementCount)fill();});
    const fill=()=>{
      x.appendChild(r2KV([['SCORE',r.score],['FIGHTS WON',r.fwon+' OF '+r.fights],['SHIP TIME','DAY '+r2ShipTime({shipMin:r.m}).day],['RUN TIME',r2Time(r.secs)]]));
      const sec=(t,list)=>{if(!list.length)return;x.appendChild(Object.assign(el('h4'),{textContent:t}));list.forEach(s=>{const p=el('p','sr-p');p.textContent=s;x.appendChild(p);});};
      sec('BEST MOMENTS',r.best);
      sec('LOST',r.lost.map(o=>o.nm+(R2_DEPT[o.d]?', '+capUp(R2_DEPT[o.d].toLowerCase()):'')));
      sec('MILESTONES',r.ms.map(id=>(R2_MILESTONES.find(m=>m.id===id)||{}).n).filter(Boolean));
      x.appendChild(Object.assign(el('h4'),{textContent:'CAPTAIN\'S LOG'}));
      if(r.log.length)x.appendChild(capEntries(r.log));else x.appendChild(el('p','sr-p','THE LOG FOR THIS RUN WAS NOT KEPT.'));
    };
    w.appendChild(b);w.appendChild(x);main.appendChild(w);
  });
  /* Runs from before the record began are still in the profile */
  const old=PROFILE.history.filter(h=>h&&h.v2&&!L.some(r=>r.seed===h.seed&&r.score===h.score));
  if(old.length){main.appendChild(Object.assign(el('h4'),{textContent:'EARLIER RUNS'}));old.forEach(h=>{const p=el('p','lc-run'+(h.won?' win':''));p.textContent=(h.won?'VICTORY':'LOST IN SECTOR '+h.sector)+'. SCORE '+h.score+'. RUN TIME '+r2Time(h.secs)+'. SEED '+h.seed+'.';main.appendChild(p);});}
  return true;
}
