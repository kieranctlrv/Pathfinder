/* ---- the encounter overlay (#enc): offers, events, the gate, the end ---- */
function r2Choice(label,tags,fn,dis,col){
  const b=el('button','btn ch'+(dis?' lock':'')),l=el('span','chl');l.textContent=r2U(label);b.appendChild(l);
  if(col)b.style.setProperty('--bc','var(--'+col+')');
  const pv=el('span','pvs');(tags||[]).forEach(t=>{const s=el('span','pv '+(t[1]||'info'));s.textContent=r2U(t[0]);pv.appendChild(s);});
  if(pv.children.length)b.appendChild(pv);
  if(dis)b.addEventListener('click',()=>r2Snd('err'));else b.addEventListener('click',()=>{r2Snd('tap');fn();});
  return b;
}
function r2PerkLines(h){
  const p=r2Part(h.part);if(!p)return [];
  return p.perks.map(pk=>['LV'+pk.l+' '+pk.n+(pk.t?': '+pk.t:''),'info']);
}
function r2OfferText(o){
  if(o.kind==='part')return r2PName(o)+(o.bonus?' + '+o.bonus+' SALVAGE':'');
  if(o.kind==='salvage')return '+'+o.amount+' SALVAGE';
  if(o.kind==='torpedoes')return '+'+o.amount+' TORPEDOES';
  if(o.kind==='lumite')return '+'+o.amount+' LUMITE';
  if(o.kind==='repair')return 'HULL REPAIR +'+o.amount;
  return '+'+o.amount+' DATA';
}
function r2RiskText(k){return k.type==='hull'?'-'+k.amount+' HULL':k.type==='threat'?'+'+k.amount+' THREAT':k.type==='lumite'?'-'+k.amount+' LUMITE':'A PART GOES OFFLINE';}
function r2PartDept(p){if(!p)return null;if(p.slot==='weapon')return 'security';const s=RC.slotById(p.slot);return s?s.department:null;}
function r2OfferChoices(host){
  const R=R2.R,O=R.offers;if(!O)return;
  const mk=(o,free)=>{
    const tags=[],gone=(free&&O.taken)||o.sold,mine=!!(R2.took&&R2.took.k===R.sector+'|'+R.passage&&R2.took.id===o.id),lowL=!!(o.risk&&o.risk.type==='lumite'&&R.ship.lumite<o.risk.amount),dear=!free&&!o.sold&&R.ship.salvage<o.price;
    if(gone)tags.push([o.sold?'Sold':mine?'Taken':'Left behind','info']);
    else{
      if(!free)tags.push([o.price+' salvage',dear?'lock':'risk']);
      if(o.risk)tags.push([lowL?'Not enough lumite':o.risk.type==='part'||!o.risk.amount?'Breaks a part':r2RiskText(o.risk),lowL?'lock':'cost']);
      else if(free&&O.node)tags.push(['Safe','gain']);
      if(o.grade&&!/^(scrap|common)$/i.test(o.grade))tags.push([o.grade,'info']);
    }
    const fn=()=>{const r=RM.claim(R,o.id);if(r&&r.ok){if(free)R2.took={k:R.sector+'|'+R.passage,id:o.id};r2Say(o.kind==='part'?(r.converted?'HOLD FULL: SOLD FOR '+r.converted+' SALVAGE':'IN THE HOLD: '+r2PName(o)):r2OfferText(o));if(o.kind==='torpedoes'||o.kind==='lumite')r2Snd('gain');}r2Do(r);};
    ofRow(host,{t:r2OfferText(o),icon:ofIcon(o.kind==='part'?o.part:OF_RES[o.kind],'blue'),tags,sub:o.kind==='part'?ofPartLine(o):'',lock:gone||dear||lowL,fn,col:gone?'lav':o.risk?'salmon':free?'orange':'blue',cls:mine?'of-mine':''});
  };
  OFW.n=0;O.free.forEach(o=>mk(o,true));O.paid.forEach(o=>mk(o,false));
}
function r2GateButtons(host){
  const R=R2.R,sh=R.ship,rc=RM.repairCost(R);
  const free=!!r2Stat('gateHullFree',0);
  const pay=c=>[c?c+' salvage':'Free',c&&sh.salvage<c?'lock':c?'risk':'gain'];
  OFW.n=0;ofHead(host,'REPAIR AND RESUPPLY');
  ofRow(host,{t:'Repair hull +50',icon:ofIcon('hull'),tags:sh.hull>=sh.hullMax?[['Hull is full','info']]:[pay(free?0:rc)],lock:sh.hull>=sh.hullMax||(!free&&sh.salvage<rc),fn:()=>r2Do(RM.refit(R,'hull')),col:'orange'});
  ofRow(host,{t:'+2 torpedoes',icon:ofIcon('trp'),tags:[pay(3)],lock:sh.salvage<3,fn:()=>r2Do(RM.refit(R,'torpedoes')),col:'orange'});
  ofRow(host,{t:'+4 lumite',icon:ofIcon('lum'),tags:[pay(3)],lock:sh.salvage<3,fn:()=>r2Do(RM.refit(R,'lumite')),col:'orange'});
  ofHead(host,'RAISE A PART TO ITS NEXT MARK: A FIFTH STRONGER EACH TIME');
  Object.keys(sh.fitted).forEach(sl=>{
    const f=sh.fitted[sl],pt=r2Part(f.part);if(!pt)return;const c=RM.tierCost(R,sl);if(c==null&&f.tier<3)return;   const max=f.tier>=3;   /* nothing to strengthen: not listed */
    ofRow(host,{t:pt.name.replace('Standard ','')+' '+R2_MK[Math.min(2,f.tier)],icon:ofIcon(f.part),tags:max?[['As good as it gets','info']]:[pay(c)],lock:max||sh.salvage<c,fn:()=>r2Do(RM.refit(R,'tier',sl)),col:'blue'});
  });
}
function r2CostText(c){const t=[];if(c.hull)t.push('HULL -'+c.hull);if(c.lumite)t.push('LUMITE -'+c.lumite);if(c.salvage)t.push('SALVAGE -'+c.salvage);if(c.data)t.push('DATA -'+c.data);return t.join(', ')||'FREE';}
function r2RewText(r){const t=[];if(r.salvage)t.push('+'+r.salvage+' SALVAGE');if(r.lumite)t.push('+'+r.lumite+' LUMITE');if(r.torpedoes)t.push('+'+r.torpedoes+' TORPEDOES');if(r.data)t.push('+'+r.data+' DATA');if(r.part)t.push('1 PART');return t.join(', ')||'NOTHING';}
function r2Enc(){
  const box=$('#enc');if(!box)return;
  const R=R2.R,mine=box.dataset.r2==='1';
  const key=R.over?'over':R.phase+'|'+R.passage+'|'+R.sector+'|'+(R.cur?R.cur.type:'');
  if(key!==R2.encKey){R2.encKey=key;R2.encHide=!!R2.defer;R2.defer=false;}
  if(erSync(R))return;   /* the end of the Run has its own screen (ui-endrun.js) */
  const want=R.over||R.phase==='offers'||R.phase==='event'||R.phase==='refit';
  if(!want||R2.encHide){if(mine){box.hidden=true;box.innerHTML='';box.dataset.r2='';}return;}
  box.hidden=false;box.innerHTML='';box.dataset.r2='1';
  const pn=el('section','panel');
  pn.innerHTML='<div class="ph"><h3></h3></div><div class="pb" style="display:flex;flex-direction:column;gap:8px"><div class="tr"></div><div class="choices"></div></div>';
  const tr=$('.tr',pn),ch=$('.choices',pn);tr.style.flex='0 0 auto';tr.style.minHeight='0';ch.style.maxHeight='none';ch.style.flex='1 1 auto';const line=(t,k)=>{const p=el('p',k||'in');p.textContent=r2U(t);tr.appendChild(p);};
  const h3=$('h3',pn);box.appendChild(pn);
  if(R.over){
    const won=R.over==='won';pn.style.setProperty('--pc',won?'var(--blue)':'var(--salmon)');
    h3.textContent=won?'RUN COMPLETE: KAEL IS BROKEN':'RUN OVER: THE PATHFINDER IS LOST';
    line(R.why||(won?'THE HUNT IS OVER.':'THE HUNT IS OVER.'));
    const dl=el('dl','kv');dl.innerHTML=[['SCORE',R.score],['SECTOR REACHED',R.sector+' OF 5'],['FOLDS',R.stats.folds],['FIGHTS WON',R.stats.won+' OF '+R.stats.fights],['INTERCEPTS',R.stats.hunts],['PARTS FOUND',R.stats.partsFound],['DATA EARNED',R.stats.dataEarned],['RUN TIME',r2Time(R.secs)],['SEED',R.seed]].map(x=>'<dt>'+x[0]+'</dt><dd>'+x[1]+'</dd>').join('');
    tr.appendChild(dl);
    crewResultLines(R).forEach((t,i)=>line(t,i?'in':'in good'));
    ch.appendChild(r2Choice('NEW RUN',[],()=>r2NewRun(),false,'orange'));
    ch.appendChild(r2Choice('THE CREW: SPEND COMMENDATIONS',[],()=>r2Exit('crew'),false,'blue'));
    ch.appendChild(r2Choice('SAME SEED: '+R.seed,[],()=>r2NewRun(R.seed),false,'peri'));
    ch.appendChild(r2Choice('RETURN TO THE LAUNCH SCREEN',[],()=>r2Exit(),false,'lav'));
    return;
  }
  if(R.phase==='event'){
    evWindow(pn,tr,ch,h3);   /* ui-events.js */
    return;
  }
  ofWindow(pn,tr,ch,h3);   /* offers and the refit gate: ui-offers.js */
}

/* ---- screens: Run versions of the original views ---- */
const R2V={};
function r2WireMap(cv){
  cv.addEventListener('click',e=>{
    const r=cv.getBoundingClientRect(),k=cv.width/r.width,px=(e.clientX-r.left)*k,py=(e.clientY-r.top)*k;
    let best=null,bd=1e9;Object.keys(S.known).forEach(id=>{const s=SYS[id];if(!s)return;const p=mapXY(cv,s.x,s.y),dd=Math.hypot(p[0]-px,p[1]-py);if(dd<bd){bd=dd;best=id;}});
    if(best&&bd<34*(cv.dpr||1)){S.homeSel=best;SND.tap();r2Render();}
  });
}
R2V.helm=root=>{
  const R=R2.R;initStars();
  root.innerHTML='<section class="panel" style="--pc:var(--peri)"><div class="ph"><div class="rowbtn" style="gap:4px"><button class="mini" data-hm="map">MAP</button><button class="mini" data-hm="view">VIEWER</button></div><h3>HELM</h3></div><div class="pb"><canvas id="smap" class="fill"></canvas><canvas id="stars" class="fill" hidden></canvas><div class="vov" id="vov"></div></div></section>';
  const mapv=()=>{const m=S.helmMode==='map';$('#smap',root).hidden=!m;$('#stars',root).hidden=m;$('#vov',root).hidden=m;$$('[data-hm]',root).forEach(b=>b.classList.toggle('on',b.dataset.hm===S.helmMode));if(!m)$('#vov',root).textContent=viewerLabel();};
  $$('[data-hm]',root).forEach(b=>b.addEventListener('click',()=>{S.helmMode=b.dataset.hm;SND.tap();mapv();}));mapv();
  r2WireMap($('#smap',root));
  const p=r2P('HELM CONTROL','orange'),b=r2Body(p);
  const choose=R.phase==='choose'&&!R.over;
  if(!choose){b.appendChild(r2Note(r2PhaseText()));b.appendChild(r2KV([['LUMITE',(Math.round(R.ship.lumite*10)/10)+' OF '+r2Stat('lumiteCap',10)],['THREAT',Math.round(R.threat)+'%'],['PASSAGE',r2PassN(R)]]));}
  else{
    const sel=S.homeSel&&/^c\d$/.test(S.homeSel)?+S.homeSel.slice(1):0,c=R.cards[sel]||R.cards[0],ix=R.cards.indexOf(c);
    const big=el('div','wbig');big.innerHTML='<span></span><small>LUMITE FOR THIS FOLD</small>';big.querySelector('span').textContent=(Math.round(c.fuel*100)/100).toFixed(1);b.appendChild(big);
    b.appendChild(r2Qrow('LUMITE',R.ship.lumite/Math.max(1,r2Stat('lumiteCap',10))*100,(Math.round(R.ship.lumite*10)/10)+' / '+r2Stat('lumiteCap',10),'orange'));
    b.appendChild(r2KV([['AFTER THE FOLD',(Math.round((R.ship.lumite-c.fuel)*10)/10)+' LUMITE'],['THREAT',c.type==='gate'?'NONE':Math.round(R.threat)+'% TO '+Math.round(Math.min(100,R.threat+c.threat))+'%'],['NEXT INTERCEPT',r2NextMark()!=null?'AT '+r2NextMark()+'%':'NONE LEFT'],['FOLDS LEFT',Math.floor((R.ship.lumite+1e-9)/Math.max(.01,c.fuel))]]));
    const act=r2Row();
    act.appendChild(r2Btn(R2.course===ix?'COURSE SET':'SET COURSE','peri',()=>{r2Course('c'+ix);r2Render();},R2.course===ix));
    act.appendChild(r2Btn('FOLD','orange',()=>r2FoldCard(ix),R.ship.lumite+1e-9<c.fuel&&!(r2Stat('hullFold',0)>0&&!R.flags.hullFold)));
    b.appendChild(act);
    b.appendChild(Object.assign(el('h4'),{textContent:'PASSAGES'}));
    const list=el('div','list');
    R.cards.forEach((cc,i)=>{
      const w=el('button','row'+(i===ix?' sel':''));w.style.setProperty('--rcol',cc.type==='contact'||cc.type==='guardian'?'var(--salmon)':'var(--blue)');w.innerHTML='<span></span><span></span><span></span>';
      w.children[0].textContent=r2NodeName(cc,i,R.cards);w.children[1].textContent=(Math.round(cc.fuel*100)/100)+' LUMITE';w.children[2].textContent=cc.crossesMark?'INTERCEPT MARK':'';
      w.addEventListener('click',()=>{S.homeSel='c'+i;SND.tap();r2Render();});list.appendChild(w);
    });
    b.appendChild(list);
    r2CardTags(c).forEach(t=>b.appendChild(r2Note(t,/INTERCEPT MARK/.test(t)?'bad':'')));
  }
  root.appendChild(p);
};
/* UI pass: the Run's Helm Control is one fold card (course, distance, ETA, lumite, threat) under the fold factor and Engage */
function r2HelmCard(root){
  const R=R2.R,kv=$('#w-kv',root);if(!R||!kv)return;
  const p=kv.closest('.panel');
  if(!p.classList.contains('r2helm')){
    p.classList.add('r2helm');$('#w-dis',root).textContent='STOP';
    const card=el('div','r2fold');card.id='w-r2';$('#w-eng',root).parentElement.after(card);
    const h=$('h4',p);if(h)h.textContent='COURSE';
  }
  const card=$('#w-r2',root),id=S.dest&&/^c\d$/.test(S.dest.id)?S.dest.id:(S.homeSel&&/^c\d$/.test(S.homeSel)?S.homeSel:null);
  const c=id?R.cards[+id.slice(1)]:null,ix=id?+id.slice(1):-1;
  const w=S.engaged&&S.warpEff>=1?S.warpEff:(S.warpSet>=1?S.warpSet:Math.min(6,maxWarp()));
  let rows,status;
  if(!c||R.phase!=='choose'){status=R.phase==='choose'?'NO COURSE. PICK A CONTACT BELOW OR ON THE MAP.':r2PhaseText();rows=[['LUMITE',(Math.round(R.ship.lumite*10)/10)+' OF '+r2Stat('lumiteCap',10)],['THREAT',Math.round(R.threat)+'%']];}
  else{
    const d=S.engaged&&S.dest&&S.dest.id===id?Math.max(0,S.distLeft):distTo(id),eta=d/Math.max(.001,r2V(w)),cost=r2FoldCost(c,w),after=Math.round((R.ship.lumite-cost)*10)/10;
    status=S.engaged&&S.dest&&S.dest.id===id?'UNDER WAY AT FOLD '+fmt(S.warpEff):'READY. SET A FOLD FACTOR, THEN ENGAGE.';
    rows=[['DESTINATION',r2NodeName(c,ix,R.cards)],['DISTANCE',fmt(d)+' LY'],['ETA',fmtEta(eta)+' · '+(isFinite(eta)?Math.max(1,Math.round(eta*R2_TRANSIT)):'--')+' MIN SHIP TIME'],['LUMITE COST',cost+(after<0?' · NOT ENOUGH':'')],['LUMITE AFTER',Math.max(0,after)+' OF '+r2Stat('lumiteCap',10)],['THREAT',c.type==='gate'?'NONE':Math.round(R.threat)+'% → '+Math.round(Math.min(100,R.threat+(c.threat||0)))+'%']];
  }
  const key=status+'|'+rows.map(r=>r.join(':')).join('|');if(card._k===key)return;card._k=key;
  card.innerHTML='';card.appendChild(Object.assign(el('p','r2fold-st'),{textContent:status}));
  const d=el('dl','kv');rows.forEach(r=>{d.appendChild(Object.assign(el('dt'),{textContent:r[0]}));const dd=el('dd');dd.textContent=r[1];if(/NOT ENOUGH/.test(r[1]))dd.className='bad';d.appendChild(dd);});card.appendChild(d);
}
R2V.science=root=>r2SciView(root);   /* the scan bay lives in ui-science.js */
/* R2V.engineering, the parts and the power blocks live in ui-yard.js */
function r2HoldCards(hb,full){
  const R=R2.R,sh=R.ship;
  if(!full){if(!sh.hold.length)return;
    /* UI pass: on a prize screen the hold is one quiet line; open it only to make room */
    const hs=r2Stat('holdSlots',0),isFull=sh.hold.length>=hs,open=R2.holdOpen!=null?R2.holdOpen:isFull,ln=el('div','r2-holdln'+(isFull?' full':''));
    const t=el('span');t.textContent='HOLD '+sh.hold.length+'/'+hs+(isFull?' · FULL: SELL OR FIT A PART TO MAKE ROOM':' · '+sh.hold.map(h=>r2PName(h)).join(', '));ln.appendChild(t);
    ln.appendChild(r2Btn(open?'HIDE':'MANAGE','lav',()=>{R2.holdOpen=!open;r2Render();},false,'sm'));
    hb.appendChild(ln);if(!open)return;}
  sh.hold.forEach((h,ix)=>{
    const c=el('div','mcard on'+(full?'':' r2-holdc')),hd=el('h5');c.dataset.hix=ix;hd.textContent=r2PName(h);c.appendChild(hd);
    const pt=r2Part(h.part),m=el('p');m.textContent=r2U(R2_DEPT[r2PartDept(pt)]||'')+(pt&&pt.slot==='weapon'?' WEAPON':'');c.appendChild(m);
    r2PerkLines(h).forEach(t=>{const q=el('p');q.textContent=t[0];c.appendChild(q);});
    const row=r2Row();
    const slots=pt?(pt.slot==='weapon'?RC.slotsAvailable(sh).filter(s=>/^sec\.w[1-4]$/.test(s.id)).map(s=>s.id):(RC.slotsAvailable(sh).some(s=>s.id===pt.slot)?[pt.slot]:[])):[];
    slots.forEach(sl=>{const old=sh.fitted[sl],s=RC.slotById(sl);row.appendChild(r2Btn('FIT TO '+r2U(s.name)+(old?' (REPLACES '+r2U(r2Part(old.part).name)+' MK '+R2_MK[old.tier-1]+')':''),'blue',()=>r2Do(RM.fitFromHold(R,ix,sl),'FITTED'),false,'sm'));});
    const val=Math.round((3+2*h.tier)*(r2Stat('fullResale',0)?1:0.5));
    row.appendChild(r2Btn('SELL: +'+val+' SALVAGE','salmon',()=>r2Do(RM.sellFromHold(R,ix)),false,'sm'));
    c.appendChild(row);hb.appendChild(c);
  });
}
R2V.cargo=root=>{
  const R=R2.R,sh=R.ship,hs=r2Stat('holdSlots',0);
  const hp=el('section','panel');hp.style.setProperty('--pc','var(--peri)');
  hp.innerHTML='<div class="ph">'+cargoTabs()+'<h3 id="hg-t"></h3></div><div class="pb vcol"></div>';
  root.appendChild(hp);cargoWire(root);
  const hb=hp.querySelector('.pb'),sp=r2P('SUPPLIES','blue'),sb=r2Body(sp);
  sb.appendChild(r2KV([['SALVAGE',sh.salvage],['TORPEDOES',Math.round(sh.torpedoes*10)/10],['LUMITE',(Math.round(sh.lumite*10)/10)+' OF '+r2Stat('lumiteCap',10)],['DATA',R.data],['HULL',Math.round(sh.hull)+' OF '+sh.hullMax]]));
  root.appendChild(sp);
  if(S.cargoTab==='req'){
    $('#hg-t',root).textContent='REQUISITION';
    if(R.phase==='offers'){
      hb.appendChild(r2Note(R.offers&&R.offers.auto?'THE DROP IS ADDED.':R.offers&&(R.offers.shop||R.offers.trader)?'SPEND SALVAGE.':'TAKE ONE. RED HAS A COST.'));
      const ch=el('div','choices');ch.style.maxHeight='none';if(!R.offers.auto)r2OfferChoices(ch);hb.appendChild(ch);
      hb.appendChild(r2Btn('LEAVE','orange',()=>{r2Do(RM.leave(R));},false,'big'));
    }else if(R.phase==='refit'){
      hb.appendChild(r2Note('THE REFIT GATE: REPAIRS, SUPPLIES AND TIER UPGRADES COST SALVAGE.'));
      const ch=el('div','choices');ch.style.maxHeight='none';r2GateButtons(ch);hb.appendChild(ch);
      hb.appendChild(r2Btn(R.sector>=5?'LEAVE':'LEAVE THE GATE: SECTOR '+(R.sector+1),'orange',()=>r2LeaveGate(),false,'big'));
    }else hb.appendChild(r2Note('NO TRADER HERE. OUTPOSTS, WRECKS AND REFIT GATES TRADE ON THE PASSAGE WHERE YOU FIND THEM.'));
    return;
  }
  $('#hg-t',root).textContent='HOLD: '+sh.hold.length+' OF '+hs+' SLOTS';
  const g=el('div','holdgrid');for(let i=0;i<Math.max(hs,1);i++)g.appendChild(el('i','hc'+(sh.hold[i]?' t-parts':'')));hb.appendChild(g);
  if(!sh.hold.length)hb.appendChild(r2Note('THE HOLD IS EMPTY. PARTS FROM WRECKS AND OUTPOSTS ARRIVE HERE.'));
  r2HoldCards(hb,true);
  hb.appendChild(r2Note(R.phase==='fight'?'PARTS CANNOT BE FITTED DURING A FIGHT.':'FITTING A PART TAKES EFFECT AT ONCE. THE OLD PART GOES INTO THE HOLD AND KEEPS WHAT IT LEARNED.'));
};
{const o=R2V.cargo;R2V.cargo=root=>{o(root);r2HoldView(root);};}   /* the hold camera (ui-hold.js) sits to the left */
/* the Rearguard: threat, intercept marks and what is coming (shown on Tactical) */
function r2RearPanel(root){
  const R=R2.R,m=r2NextMark();
  const p=r2P('KAEL\'S REARGUARD','salmon'),b=r2Body(p);
  const bar=el('div','r2-tbar');const i=el('i');i.style.width=clamp(R.threat,0,100)+'%';bar.appendChild(i);
  RM.MARKS.forEach((mk,ix)=>{const t=el('u',R.marks>ix?'hit':'');t.style.left=mk+'%';t.innerHTML='<em>INTERCEPT '+['I','II','III'][ix]+'</em>';bar.appendChild(t);});
  b.appendChild(bar);
  b.appendChild(r2KV([['THREAT',Math.round(R.threat)+'%'],['NEXT INTERCEPT',m!=null?'AT '+m+'%':'NONE LEFT'],['INTERCEPTS BEATEN',(R.stats.interceptsWon||0)+' OF '+R.stats.hunts],['FOLDS THIS RUN',R.stats.folds]]));
  RM.MARKS.forEach((mk,ix)=>{const f=RD.ENEMIES[RM.interceptFoe(R,ix)];b.appendChild(r2Note('INTERCEPT '+['I','II','III'][ix]+' AT '+mk+'%: '+(R.marks>ix?'TRIGGERED':(r2Stat('huntIntelType',0)>0?r2U(f.name):'FOE UNKNOWN. A SENSOR PART SHOWS IT'))));});
  b.appendChild(r2Note('THREAT RISES WITH SHIP TIME. THE REARGUARD INTERCEPTS YOU AT EACH MARK; BEATING ONE DROPS THREAT BY 35.'));
  root.appendChild(p);
}
R2V.comms=root=>{
  r2CommsView(root);   /* channel and hails (ui-comms.js) */
  const R=R2.R;
  const q=r2P('PRICES','peach'),qb=r2Body(q);
  qb.appendChild(r2KV([['REPAIR A PART',RM.repairCost(R)+' SALVAGE'],['SELL A PART','+'+(r2Stat('fullResale',0)?'5, 7 OR 9':'2, 3 OR 4')+' SALVAGE'],['GATE: HULL +50',(r2Stat('gateHullFree',0)?0:RM.repairCost(R))+' SALVAGE'],['GATE: +2 TORPEDOES','3 SALVAGE'],['GATE: +4 LUMITE','3 SALVAGE'],['GATE: RAISE A TIER','5 X CURRENT TIER'],['FOLD COST NOW',(Math.round(RM.foldCost(R)*100)/100)+' LUMITE']]));
  root.appendChild(q);
};
/* R2V.missions: the logs, orders and crew live in ui-log.js */

