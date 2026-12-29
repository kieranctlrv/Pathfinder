/* ==== THE TRADE WINDOW (Run): wrecks, traders, the shop, the refit gate, and what a won fight leaves behind ====
   The same shape as the encounter window (ui-events.js, .rv styles): a picture of the place, a few words, then numbered rows.
   A row says what the thing is, what it does, what it replaces, any link it completes, and what it costs. No rules here: r2OfferChoices and
   r2GateButtons (ui-screens.js) supply the offers, RunMap settles them.
   Keys: 1 to 9 choose, Enter leaves a finished screen. */
const OFW={raf:0,buf:null,n:0,fit:[]};   /* fit: parts just taken that could go straight in */
const OF_TEXT={
  wreck:['She went quiet a long time ago, and nobody has been back for the cargo. There is time to bring one thing across.','Cold hull, open bays, no boats left aboard. The boarding party can carry one thing. They have already started to argue.','Whoever flew her got away. We checked. There is room on the sled for one thing.'],
  trader:['A small dock with a kettle on. Two things on the shelf, and the owner would like one of them gone by supper.','The lights are on and the scales are honest. It says so on a sign, twice.','Room for one ship at the dock, and today it is us.'],
  shop:['The biggest shop in the sector. Everything has a price on it, and the prices are not a conversation.','Three decks of shelves, and somebody whose whole job is to follow the captain round with a basket.','Parts, plate, lumite and a smell of new paint. The clock is stopped, so read the labels.'],
  trace:['Kael\'s people broke camp here in a hurry, which is not like them. We can take one thing before the trail cools.','He left the stores stacked and labelled. There is time to lift one thing.','A Cordon supply drop, neat as a drawer. One thing will not be missed until morning.'],
  gate:['A proper dock, with clamps, and people who know what they are doing. Past the gate, {hunter} has to start looking all over again.','The dockmaster has already seen the dent. She would like to talk about the dent.','Hot food, clean air and a crew with real tools. Mend what matters. The next sector is not going anywhere.']
};
const ofSay=k=>{const R=R2.R,b=bossPool(OF_TEXT[k]||OF_TEXT.wreck,'offers',k);return bt(b[hashStr(R.seed+':'+k+R.sector+'.'+R.passage)%b.length]);};
/* a part on offer, written out: what it does, what it would replace, and any link it would complete */
function ofPartSub(part,brief){
  const F=ydFacts(part),d=el('span','of-sub of-part');if(!F)return d;
  const line=(cls,b,t)=>{const p=el('span',cls);if(b)p.appendChild(ydEl('b','',b+' '));p.appendChild(document.createTextNode(t));d.appendChild(p);return p;};
  line('of-does','',F.p.does);if(brief)return d;
  if(!F.slot)line('of-cur','','No slot is open for it yet.');
  else if(F.cur){const p=line('of-cur','Instead of',F.cur.name+': '+F.cur.does+(F.curUp?' Upgraded: '+F.curUp+'.':''));p.insertBefore(r2PartEl(F.cur.id,20),p.firstChild);}
  else line('of-cur','',F.slot.name+' is empty. It goes straight in.');
  F.links.forEach(k=>{const T=YP.TEAMS[k.team],c=PI_TEAM[k.team][0];if(k.gain)line('of-link',(k.now===3?'Full set: ':'Completes a link: ')+T.name+'.',k.now===3?T.three:T.two).style.setProperty('--e',c);else if(k.lose)line('of-link lose','Breaks '+T.name+'.',k.was===3?T.three:T.two);});
  if(F.team&&!F.links.some(k=>k.gain&&k.team===F.p.team)){const n=(YP.teams(R2.R.ship.fitted,R2.R.ship.offline)[F.p.team]||[]).length;if(!n)line('of-one','',"First "+F.team+' part. A second one makes a link.').style.setProperty('--e',F.col);}
  return d;
}
const ofTeamTag=part=>{const F=ydFacts(part);return F&&F.team?[[F.team,'team',F.col]]:[];};
/* fit a part from the hold without leaving this window: the swap plays over it (ydTheatre, ui-yard.js) */
function ofFit(part){const h=R2.R.ship.hold;let ix=-1;h.forEach((q,i)=>{if(q.part===part)ix=i;});if(ix<0)return r2Snd('err');const F=ydFacts(part);if(!F||!F.slot)return ydNo({why:'does not fit that slot'});ydTheatre(ix,F.slot.id);}
const ofHeld=part=>R2.R.ship.hold.some(h=>h.part===part);
/* icons: a part's own picture, or a pictogram for a resource */
function ofIcon(k,col){
  if(/^(hull|lum|sal|trp|dat)$/.test(k))return el('i','pxi i-'+k);
  if(window.RunParts&&RunParts.byId[k])return r2PartEl(k);
  return cdxIconCv(CDX_ICON.cargo,cdxHex(col||'blue'));
}
const OF_RES={salvage:'sal',torpedoes:'trp',lumite:'lum',repair:'hull',data:'dat'};
/* one row: number, icon, name, tags, a line of plain words */
function ofRow(host,o){
  const b=el('button','btn ch of-ch'+(o.lock?' lock':'')+(o.cls?' '+o.cls:'')),n=el('b','rv-n'),t=el('span','chl'),g=el('span','rv-tags');
  b.type='button';if(o.col)b.style.setProperty('--pc','var(--'+o.col+')');
  n.textContent=++OFW.n<10?OFW.n:'';b.appendChild(n);b.appendChild(o.icon||el('i'));t.textContent=r2U(o.t);b.appendChild(t);
  (o.tags||[]).forEach(x=>{const s=el('span','rv-tag '+x[1]);s.textContent=r2U(x[0]);if(x[2])s.style.color=x[2];g.appendChild(s);});b.appendChild(g);
  if(o.sub&&o.sub.nodeType){b.classList.add('part');b.appendChild(o.sub);}else if(o.sub){const s=el('span','of-sub');s.textContent=o.sub;b.appendChild(s);}
  if(o.lock)b.setAttribute('aria-disabled','true');
  b.addEventListener('click',()=>{if(o.lock)return r2Snd('err');r2Snd('tap');o.fn();});host.appendChild(b);return b;
}
function ofHead(host,t){host.appendChild(Object.assign(el('h4','of-h'),{textContent:t}));}
function ofGo(host,label,fn,cls){const b=el('button','btn ch rv-go '+(cls||''));b.type='button';b.textContent=label;b.style.setProperty('--bc','var(--orange)');b.addEventListener('click',()=>{r2Snd('tap');fn();});host.appendChild(b);return b;}

function ofWindow(pn,tr,ch,h3){
  const R=R2.R,O=R.offers,t=R.cur&&R.cur.type,gate=R.phase==='refit',drop=!gate&&!!O.auto,kind=gate?'gate':drop?'drop':O.shop?'shop':O.trader?'trader':t==='trace'?'trace':'wreck';
  OFW.n=0;pn.classList.add('rv','of','of-'+kind);
  pn.style.setProperty('--pc','var(--'+({gate:'yellow',drop:'orange',shop:'blue',trader:'blue',trace:'salmon',wreck:'lav'})[kind]+')');
  const LF=R.lastFight||{},foe=LF.name||'the enemy';
  h3.textContent=gate?'THE REFIT GATE':drop?(LF.guardian?'THE GATE IS CLEAR':LF.hunt!=null&&LF.hunt>=0?'INTERCEPT BEATEN':'VICTORY'):kind==='shop'?'THE SHOP':kind==='trader'?'THE TRADER':kind==='trace'?'WHAT '+bossU()+' LEFT':'THE WRECK';
  h3.parentElement.appendChild(evTag('SECTOR '+R.sector+' · '+r2U(r2Sec().name),'kind'));
  const top=el('div','rv-top'),pic=el('div','rv-pic'),cv=el('canvas','of-cv'),say=el('div','rv-say'),p=el('p','rv-text');
  pic.appendChild(cv);pic.setAttribute('aria-hidden','true');top.appendChild(pic);top.appendChild(say);tr.appendChild(top);say.appendChild(p);
  if(drop){
    const d=O.free[0],T=LF.turns||0,hurt=Math.round(LF.taken||0),g=el('div','rv-tags');
    p.textContent=foe+(T?' beaten in '+T+(T===1?' turn':' turns'):' beaten')+'. '+(hurt>0?'We lost '+hurt+' hull doing it.':'Not a scratch on us.');say.insertBefore(p,say.firstChild);
    const card=(R.vox||[]).slice(-8).reverse().find(e=>e.k==='card'&&/^VICTORY/.test(e.t)),rows=(card&&card.rows||[]).filter(x=>!/DROP:|^HULL /.test(x));
    rows.forEach(x=>{const s=x.match(/^VICTORY\. (\+\d+ SALVAGE)/);g.appendChild(evTag(s?s[1]:x.replace(/ OFFICER PROMOTED TO /,' OFFICER: NOW ').replace(/\. REPLACEMENT:.*/,''),/LOST/.test(x)?'cost':'gain'));});
    if(g.children.length)say.appendChild(g);
    const pt=d.kind==='part',tags=[[d.grade+' drop','info']].filter(x=>d.grade).concat(pt?ofTeamTag(d.part):[]);tags.push([pt?(d.converted?'Hold full: sold for '+d.converted+' salvage':ofHeld(d.part)?'In the hold':'Fitted'):'Already aboard','gain']);
    const b=ofRow(ch,{t:r2OfferText(d),icon:ofIcon(pt?d.part:OF_RES[d.kind]),tags,sub:pt?ofPartSub(d.part,d.converted||!ofHeld(d.part)):'',lock:false,fn:()=>r2Do(RM.leave(R)),cls:'of-got'});b.tabIndex=-1;
    const f=el('div','of-foot');ch.appendChild(f);
    if(pt&&!d.converted&&ofHeld(d.part)&&ydFacts(d.part)&&ydFacts(d.part).slot){const go=ofGo(f,'FIT IT NOW',()=>ofFit(d.part));go.classList.add('of-fit');}
    ofGo(f,'CONTINUE',()=>r2Do(RM.leave(R)));
  }else{
    p.textContent=evFill(ofSay(kind));
    const g=el('div','rv-tags'),sl=el('span','rv-tag info of-purse');sl.appendChild(el('i','pxi i-sal'));sl.appendChild(document.createTextNode((R.ship.salvage)+' SALVAGE'));if(kind!=='wreck'&&kind!=='trace')g.appendChild(sl);
    if(gate)g.appendChild(evTag('HULL '+Math.round(R.ship.hull)+' OF '+R.ship.hullMax,R.ship.hull<R.ship.hullMax*.6?'cost':'info'));
    if(!gate||O){g.appendChild(evTag('HOLD '+R.ship.hold.length+' OF '+r2Stat('holdSlots',0),R.ship.hold.length>=r2Stat('holdSlots',0)?'cost':'info'));if(O.taken)g.appendChild(evTag('ONE TAKEN. THE REST STAYS','info'));else if(kind==='wreck'||kind==='trace')g.appendChild(evTag('TAKE ONE','risk'));}
    say.appendChild(g);
    if(gate)r2GateButtons(ch);else r2OfferChoices(ch);
    r2HoldCards(ch);
    const f=el('div','of-foot');ch.appendChild(f);
    if(OFW.fit)OFW.fit.slice(-2).forEach(q=>ofGo(f,'FIT THE '+r2U(YP.byId[q].name),()=>ofFit(q)).classList.add('of-fit'));
    ofGo(f,gate?(R.sector>=5?'LEAVE':'LEAVE THE GATE: ON TO SECTOR '+(R.sector+1)):O.taken||kind==='shop'||kind==='trader'?'LEAVE':'LEAVE IT ALL',()=>gate?r2LeaveGate():r2Do(RM.leave(R)));
    if(O&&O.shop){const c=RM.rerollCost(O),b=r2Btn('NEW STOCK · '+c+' DATA','lav',()=>r2Do(RM.reroll(R)),R.data<c);b.classList.add('ch');if(R.data<c)b.classList.add('lock');f.appendChild(b);}
  }
  tr.style.flex='1 1 auto';ch.style.flex='0 0 auto';   /* the picture takes the room that is left */
  if(!OFW.raf)OFW.raf=requestAnimationFrame(ofFrame);
}
/* a place by its kind, when the viewer has never shown it (a reloaded Run) */
function ofPlace(type,now){const a=artFind('nodetype',R2_NODE[type]||'derelict');return a&&a.model?mdCanvas(Object.assign({},entryDef(a,'OF-'+type),{res:[96,64]}),now):null;}
/* the picture: the place as the viewer shows it, or the ship we just beat, dark and coming apart */
function ofFrame(){
  const c=$('#enc .of-cv'),R=R2.R;if(!c||!R){OFW.raf=0;return;}OFW.raf=requestAnimationFrame(ofFrame);
  if(c.offsetParent===null)return;fit(c);
  const now=performance.now(),W=c.width,H=c.height,LH=108,LW=Math.max(64,Math.round(LH*W/Math.max(1,H)));
  if(!OFW.buf)OFW.buf=document.createElement('canvas');if(OFW.buf.width!==LW||OFW.buf.height!==LH){OFW.buf.width=LW;OFW.buf.height=LH;}
  const x=OFW.buf.getContext('2d');x.imageSmoothingEnabled=false;evSky(x,LW,LH,R.sector,R.seed+R.passage);
  const drop=R.phase==='offers'&&R.offers&&R.offers.auto;let art=null,t=REDUCED?0:now;
  try{mdPump(14);if(drop)art=mdCanvas(r2ArtDef((R.lastFight||{}).foe),t*.3);else{const at=VW.at&&VW.at.pass===R.sector*10+R.passage?VW.at.ix:Math.max(0,R.cards.findIndex(k=>R.cur&&k.type===R.cur.type));art=(R.cards[at]&&vwArt(R.cards[at],at,t))||ofPlace(R.cur&&R.cur.type,t);}}catch(_){}
  if(art){const h=Math.min(LH*(drop?.62:.84),LW*(drop?.8:.92)*art.height/art.width),w=h*art.width/art.height,bob=REDUCED?0:Math.sin(now/1300)*1.5;
    if(!drop)x.drawImage(art,Math.round(LW/2-w/2),Math.round((LH-h)/2+bob),Math.round(w),Math.round(h));
    else{const n=3,sw=art.width/n;for(let i=0;i<n;i++){x.save();x.translate(LW/2+(i-1)*(w/n+4),LH/2+[4,-5,3][i]+bob*(i-1));x.rotate([-.14,.05,.2][i]);x.globalAlpha=.72;x.drawImage(art,i*sw,0,sw,art.height,-w/n/2,-h/2,w/n,h);x.restore();}
      const rn=saRand(hashStr(R.seed+R.passage));for(let i=0;i<34;i++){const a=rn()*6.3,r=(.12+rn()*.5)*LW*.6,q=rn();x.fillStyle=q<.12&&Math.floor(now/260+i)%3?'#ffcd75':q<.3?'#ef7d57':q<.7?'#566c86':'#94b0c2';x.fillRect(Math.round(LW/2+Math.cos(a)*r),Math.round(LH/2+Math.sin(a)*r*.45+bob),q<.5?2:1,1);}}
  }
  const X=c.getContext('2d');X.imageSmoothingEnabled=false;X.drawImage(OFW.buf,0,0,W,H);
  const d=c.dpr||1;X.fillStyle='rgba(0,0,0,.14)';for(let yy=0;yy<H;yy+=3*d)X.fillRect(0,yy,W,1*d);
}
/* the sky behind a picture: the sector's colours, as a dithered cloud */
const EV_SKY={};
function evSky(x,W,H,sec,seed){
  const k=[W,H,sec,seed].join('|');let c=EV_SKY.k===k?EV_SKY.c:null;
  if(!c){c=document.createElement('canvas');c.width=W;c.height=H;EV_SKY.k=k;EV_SKY.c=c;const q=c.getContext('2d'),sky=CF_SKY[clamp(sec,1,5)],rn=saRand(hashStr(String(seed))),ax=.2+rn()*.6,ay=.25+rn()*.5,bx=rn(),by=rn();
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W,v=j/H,l=clamp(Math.exp(-((u-ax)**2/.09+(v-ay)**2/.09))*1.7+Math.exp(-((u-bx)**2/.05+(v-by)**2/.06))*.8,0,1.95),f=Math.floor(l);q.fillStyle=sky[Math.min(sky.length-1,f+(l-f>(TT_BAYER[j&3][i&3]+.5)/16?1:0))];q.fillRect(i,j,1,1);}
    for(let i=0;i<W*H/170;i++){q.fillStyle='rgba(230,236,255,'+(.25+rn()*.65).toFixed(2)+')';q.fillRect(Math.floor(rn()*W),Math.floor(rn()*H),1,1);}}
  x.drawImage(c,0,0);
}
window.addEventListener('keydown',e=>{
  const R=R2.R,enc=$('#enc');if(!R||!R2.live||R2.pause||HP.h||!(R.phase==='offers'||R.phase==='refit')||!enc||enc.hidden||!$('.of',enc)||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  const t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA')return;
  if(/^[1-9]$/.test(e.key)){const b=$$('.of-ch',enc)[+e.key-1];if(b){e.preventDefault();e.stopPropagation();b.click();}}
  else if(e.key==='Enter'&&!(e.target&&e.target.classList&&e.target.classList.contains('btn'))&&(R.offers&&(R.offers.auto||R.offers.taken))){e.preventDefault();e.stopPropagation();{const L=$$('.rv-go',enc);L[L.length-1].click();}}
},true);
