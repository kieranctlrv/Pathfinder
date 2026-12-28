/* ==== THE FIGHT'S OWN KIT ====
   Small things the fight screen is built from: which weapon looks like what, torpedo tubes, the power blocks, the pace of a round,
   parts that are knocked out, team links in words, and who hit for how much. No rules here: everything is read from the engine.

   Two part lists. The old one has slots 'sec.w1' and Mk tiers; the new one (run-parts.js) has 'w1' and none. Every lookup goes
   through the helpers below, so the screen works with either. */
const CFK={spd:'auto',ch:null,tube:{},f:null,drag:null};
try{const s=localStorage.getItem('pf-fight-speed');if(/^(auto|1|2|4)$/.test(s||''))CFK.spd=s;}catch(e){}

/* ---- slots and parts, old list or new ---- */
const CF_NEW=(RD.SLOTS||[]).some(s=>s.id==='w1');
const cfSl=i=>(CF_NEW?'w':'sec.w')+(i+1);
const cfIx=sl=>+String(sl).slice(-1)-1;
const CF_RP=window.RunParts||{byId:{},SLOTS:[],OLD_SLOT:{},TEAMS:{},teams:()=>({})};
const cfPart=id=>CF_RP.byId[id]||r2Part(id)||null;
const cfPName=id=>{const p=r2Part(id)||cfPart(id);return p?p.name:String(id||'');};
const cfNSlot=sl=>CF_RP.OLD_SLOT[sl]||sl;   /* any slot id to the new list's */
const cfSlotName=sl=>{const s=RC.slotById(sl)||CF_RP.SLOTS.find(q=>q.id===sl);return s?s.name:String(sl);};
const cfUnl=(R,sl)=>{const u=R.ship.unlocked||[];return !!R.ship.fitted[sl]||u.indexOf(sl)>=0||u.indexOf('sec.'+sl)>=0||u.indexOf(cfNSlot(sl))>=0;};
const cfPid=(f,sl)=>((f.ship.fitted||{})[sl]||{}).part||null;
/* the name on a button: what it is, its Mk if there still are any, and what broke it if it's broken */
const cfWName=(f,sl)=>{const x=f.ship.fitted[sl];return x?r2U(cfPName(x.part))+(x.tier&&!CF_NEW?' MK '+R2_MK[x.tier-1]:''):'';};

/* ---- one look per weapon: k draws the shot (ui-combatfx.js), land is when it arrives, ms how long the step holds ---- */
const CF_LOOK={
  'w.lance':{k:'beam',land:.12,ms:760,s:'LANCE'},
  'w.pulse':{k:'pulse',land:.26,ms:760,s:'PULSE LANCE'},
  'w.arc':{k:'arc',land:.12,ms:800,s:'ARC LANCE'},
  'w.scorch':{k:'scorch',land:.2,ms:820,s:'SCORCH LANCE'},
  'w.needle':{k:'needle',land:.05,ms:640,s:'NEEDLE'},
  'w.heavy':{k:'heavy',land:.52,ms:1150,s:'HEAVY LANCE'},
  'w.torp':{k:'torp',kin:1,land:.6,ms:1020,s:'TORPEDOES',c:'#b13e53'},
  'w.spread':{k:'torp',kin:1,land:.6,ms:1020,s:'SPREAD',c:'#b13e53'},
  'w.ion':{k:'ion',kin:1,land:.56,ms:1020,s:'ION TUBES',c:'#41c8dc'},
  'w.burn':{k:'burn',kin:1,land:.6,ms:1080,s:'BURNER',c:'#ef7d57'},
  'w.seek':{k:'seek',kin:1,land:.72,ms:1120,s:'SEEKERS',c:'#a99bff'},
  'w.guided':{k:'seek',kin:1,land:.72,ms:1120,s:'GUIDED',c:'#a99bff'},
  'w.flak':{k:'flak',kin:1,land:.42,ms:980,s:'FLAK',c:'#ffcd75'}
};
function cfKin(f,sl){const id=cfPid(f,sl),L=CF_LOOK[id];if(L)return !!L.kin;try{return !!RC.wstat(f,sl,'w.kinetic',0);}catch(e){return false;}}
const cfLook=(f,sl,kin)=>CF_LOOK[cfPid(f,sl)]||CF_LOOK[(kin==null?cfKin(f,sl):kin)?'w.torp':'w.lance'];
/* what it does, in the parts list's own words */
const cfDoes=(f,sl)=>{const id=cfPid(f,sl),p=CF_RP.byId[id];if(p&&(CF_NEW||id==='w.lance'||id==='w.torp'))return p.does;return cfKin(f,sl)?'Best up close. Breaks armour.':'Best from long range. Strips screens.';};
const CF_TEAM={storm:{c:'#73eff7',d:'#257179',n:'STORM'},ember:{c:'#ef7d57',d:'#7a2e1c',n:'EMBER'},ghost:{c:'#b3a7ff',d:'#46407a',n:'GHOST'},bulwark:{c:'#a7f070',d:'#2f6b3a',n:'BULWARK'}};

/* ---- fires on the enemy: {turns, dmg, n: how many are stacked}, or null ---- */
function cfBurn(f,v){const b=(v&&v.enemy&&v.enemy.burn)||(f.enemy&&f.enemy.burn);if(!b)return null;const one=Array.isArray(b)?b.filter(q=>q&&q.turns>0):null;
  if(one)return one.length?{turns:Math.max(...one.map(q=>q.turns)),dmg:Math.round(one.reduce((a,q)=>a+(q.dmg||0),0)),n:one.length}:null;
  return b.turns>0?{turns:b.turns,dmg:Math.round(b.dmg||0),n:b.n||b.stacks||1}:null;}
const cfHeat=b=>b?clamp(Math.round(1+(b.dmg||6)/5+(b.n-1)*2),2,9):0;   /* how many flames that is */

/* ---- torpedo tubes. Real tubes, drawn: loaded, empty, or with the next one on its way in. Never a number ---- */
function cfTubes(f,w){
  if(!cfKin(f,w.slot))return null;const fw=(f.weapons||{})[w.slot]||{},t=w.tubes||fw.tubes;
  if(t&&t.max)return {n:clamp(t.n||0,0,t.max),max:Math.min(6,t.max),wait:t.reloadIn||0};
  const r=fw.reload||0;return {n:r?0:1,max:1,wait:r};
}
/* while a round plays: what was loaded when it began, less what has been fired so far */
function cfTubesNow(f,w){
  const t=cfTubes(f,w);if(!t||!(R2.busy&&R2.pre&&R2.pre.tubes))return t;const p=R2.pre.tubes[w.slot];if(!p)return t;
  const shot=R2.feed.slice(0,R2.feedN).filter(l=>l.ev&&(l.ev.t==='hit'||l.ev.t==='miss')&&l.ev.slot===w.slot).length;
  return {n:Math.max(0,p.n-shot),max:p.max,wait:Math.max(1,p.wait)};
}
function cfTubeEl(f,w,cls){
  const t=cfTubesNow(f,w),c=el('canvas','cf-tb'+(cls?' '+cls:''));c.width=t.max*30-2;c.height=13;c.dataset.slot=w.slot;c.dataset.n=t.n;c.dataset.max=t.max;c.dataset.wait=t.wait;c.dataset.c=cfLook(f,w.slot).c||'#b13e53';if(w.offline)c.dataset.off='1';
  c.setAttribute('role','img');c.setAttribute('aria-label',w.offline?'Tubes offline':t.n>=t.max?'Every tube loaded':t.n?'Some tubes loaded':'Tubes empty, reloading');
  const T=CFK.tube[w.slot]||(CFK.tube[w.slot]={n:t.n,at:[],out:[]}),now=CF.clk;
  if(t.n>T.n){for(let i=T.n;i<t.n;i++)T.at[i]=now+(i-T.n)*.18;if(!T.mute)[...Array(Math.min(3,t.n-T.n)).keys()].forEach(i=>setTimeout(()=>{if(!R2.pause)r2Snd(SND.tubeIn?'tubeIn':'braceHold');},200+i*180));}
  if(t.n<T.n)for(let i=t.n;i<T.n;i++)T.out[i]=now;
  T.n=t.n;cfTubeDraw(c,now);return c;
}
function cfTubeDraw(c,now){
  const x=c.getContext('2d'),n=+c.dataset.n,max=+c.dataset.max,wait=+c.dataset.wait,T=CFK.tube[c.dataset.slot]||{at:[],out:[]},off=!!c.dataset.off,R=(a,b,w,h,q)=>{x.fillStyle=q;x.fillRect(Math.round(a),Math.round(b),w,h);};
  x.clearRect(0,0,c.width,c.height);
  for(let i=0;i<max;i++){
    const X=i*30,full=i<n,a=full&&T.at[i]!=null?now-T.at[i]:9,o=!full&&T.out[i]!=null?now-T.out[i]:9,next=!full&&i===n,thump=a>.2&&a<.42&&!REDUCED?(a<.3?2:1):0;
    R(X,2,28,10,off?'#333c57':'#566c86');R(X,2,28,1,off?'#566c86':'#94b0c2');R(X,11,28,1,'#29304a');R(X+1,4,25,6,'#0a0d1c');
    R(X+4,1,3,12,'#3b4663');R(X+19,1,3,12,'#3b4663');R(X+4,1,3,1,'#94b0c2');R(X+19,1,3,1,'#94b0c2');   /* the bands round the tube */
    let dx=full?(a<.2&&!REDUCED?-22*(1-a/.2):thump?1:0):next&&wait>0&&wait<=1?-12:next?-18:null;
    if(dx!=null){x.save();x.beginPath();x.rect(X+1,4,25,6);x.clip();const dim=!full,b=dim?'#7d8ba0':'#f4f4f4',b2=dim?'#566c86':'#94b0c2';
      R(X+3+dx,4,2,6,dim?'#566c86':c.dataset.c);R(X+5+dx,5,14,4,b);R(X+5+dx,8,14,1,b2);R(X+11+dx,5,2,4,c.dataset.c);R(X+19+dx,5,3,4,dim?'#566c86':c.dataset.c);R(X+22+dx,6,2,2,dim?'#7d8ba0':'#ffe08a');x.restore();}
    if(thump){R(X,1,28,1,'#fff1c2');R(X-1,3,1,8,'#fff1c2');R(X+28,3,1,8,'#fff1c2');}
    if(o<.35){R(X+24,3,3,8,o<.15?'#ffffff':'#ffcd75');}   /* the flash as one leaves */
    const lamp=off?'#333c57':full?'#a7f070':next&&wait?(Math.floor(now*3)%2?'#ffcd75':'#8a5a2a'):'#7a2238';R(X+25,5,2,4,lamp);
  }
}
const cfTubeLoop=()=>document.querySelectorAll('canvas.cf-tb').forEach(c=>{if(c.offsetParent)cfTubeDraw(c,CF.clk);});

/* a lance's charge, as three heavy cells that light in turn */
function cfCells(w){
  const n=w.offline?0:w.ready?3:clamp(3-(w.cd||1),0,2),d=el('span','cf-cells'+(w.ready?' full':'')+(w.charge>1?' held':''));for(let i=0;i<3;i++)d.appendChild(el('i',i<n?'on':''));return d;
}

/* ---- icons for parts: the Yard's drawings when they are there, else a plain glyph for the kind of part ---- */
const CF_GL={drive:['.....##..','...####..','.######.#','#########','#########','.######.#','...####..','.....##..','.........'],thrusters:['....#....','...###...','..##.##..','.........','....#....','...###...','..##.##..','.........','.........'],
  bay:['#########','#.......#','#.##.##.#','#.##.##.#','#.......#','#.##.##.#','#.##.##.#','#.......#','#########'],reactor:['...###...','..#...#..','.#.#.#.#.','#...#...#','#..###..#','#...#...#','.#.#.#.#.','..#...#..','...###...'],
  shields:['.#######.','#.......#','#..###..#','#..###..#','#...#...#','.#.....#.','..#...#..','...#.#...','....#....'],plating:['####.####','####.####','####.####','.........','##.####.#','##.####.#','##.####.#','.........','####.####'],
  sensors:['..#####..','.#.....#.','#..###..#','..#...#..','....#....','....#....','....#....','...###...','..#####..'],sickbay:['...###...','...###...','...###...','#########','#########','#########','...###...','...###...','...###...'],
  weapon:['.........','.###.....','#####....','#########','#########','#####....','.###.....','.........','.........']};
function cfPartIcon(f,sl,px){
  const id=cfPid(f,sl);let c=null;
  try{if(id&&typeof r2PartIcon==='function'){const s=r2PartIcon(id);if(s&&s.width){c=document.createElement('canvas');c.width=s.width;c.height=s.height;c.getContext('2d').drawImage(s,0,0);}}}catch(e){c=null;}
  if(!c){c=document.createElement('canvas');c.width=c.height=9;const k=cfNSlot(sl),g=CF_GL[/w[1-4]$/.test(k)?'weapon':k]||CF_GL.reactor,x=c.getContext('2d');x.fillStyle='#ffd0c8';g.forEach((r,j)=>{for(let i=0;i<9;i++)if(r[i]==='#')x.fillRect(i,j,1,1);});}
  c.className='cf-pic';c.style.width=c.style.height=px+'px';c.setAttribute('aria-hidden','true');return c;
}
/* the parts that are out, with their pictures, for as long as they are out */
function cfKoRow(host,f,v){
  const L=(v.offline||[]).filter(s=>f.ship.offline[s]);if(!L.length)return;const row=el('div','cf-ko');
  const seen=R2.busy?R2.feed.slice(0,R2.feedN).filter(l=>l.ev&&l.ev.t==='offline').map(l=>l.ev.slot):null,was=R2.busy&&R2.pre&&R2.pre.off||[];
  L.forEach(sl=>{if(seen&&was.indexOf(sl)<0&&seen.indexOf(sl)<0)return;   /* it hasn't happened yet in this round */
    const o=f.ship.offline[sl]||{},half=o.frac>0&&o.frac<1,b=el('span',half?'half':'');b.append(cfPartIcon(f,sl,22),Object.assign(el('b'),{textContent:r2U(cfSlotName(sl))}),Object.assign(el('small'),{textContent:half?'HALF WORKING':o.back>0?'BACK IN '+o.back:'KNOCKED OUT'}));row.appendChild(b);});
  if(row.childNodes.length)host.appendChild(row);
}

/* ---- the pace of a round. AUTO starts unhurried and quickens as the fight goes on; holding F is still ×4 ---- */
function cfRate(){if(R2.cff)return 4;if(CFK.spd!=='auto')return +CFK.spd;const t=(R2.pre&&R2.pre.turn)||1;return t<=1?1:t<=3?1.25:t<=6?1.6:2;}
function cfSpdNext(){const L=['auto','1','2','4'];CFK.spd=L[(L.indexOf(CFK.spd)+1)%4];try{localStorage.setItem('pf-fight-speed',CFK.spd);}catch(e){}r2Snd('tap');cfPaceCss();$$('.cf-spd').forEach(b=>{b.lastChild.textContent=cfSpdTxt();});}
const cfSpdTxt=()=>CFK.spd==='auto'?'AUTO':'×'+CFK.spd;
function cfSpdBtn(){const b=el('button','cf-spd');b.type='button';b.innerHTML='<i>E</i><span>SPEED</span><b></b>';b.lastChild.textContent=cfSpdTxt();b.title='How fast a round plays out. AUTO gets quicker as a fight goes on. Hold F for ×4';b.addEventListener('click',e=>{e.stopPropagation();cfSpdNext();});return b;}
const cfPaceCss=()=>document.body.style.setProperty('--cfr',String(1/cfRate()));

/* ---- who hit for how much, per weapon, from a slice of the fight's log ---- */
function cfDealt(f,evs){
  const by={},L=[];let hull=0,screen=0;const add=(k,name,e)=>{const x=by[k]||(L.push(by[k]={k,name,hull:0,screen:0,n:0}),by[k]);x.hull+=e.hull||0;x.screen+=e.screen||0;x.n++;hull+=e.hull||0;screen+=e.screen||0;};
  evs.forEach(e=>{if(e.t==='hit')add(e.slot,cfPName(cfPid(f,e.slot))||'A shot',e);else if(e.t==='burn')add('burn','Fire',{hull:e.dmg||e.hull||0});
    else if(e.t==='special'&&e.d&&(e.d.eh>0)&&e.id==='turret')add('turret','Gate turrets',{hull:e.d.eh});});
  const same={};L.forEach(x=>{same[x.name]=(same[x.name]||0)+1;});L.forEach(x=>{if(same[x.name]>1&&/w[1-4]$/.test(x.k))x.name+=' '+(cfIx(x.k)+1);});
  return {by:L.sort((a,b)=>b.hull-a.hull||b.screen-a.screen),hull,screen,alpha:evs.some(e=>e.t==='order'&&e.name==='alpha')};
}
/* one sentence for a turn of ours: "Alpha Strike, 266 hull: Heavy Lance 120, Lance Array 96, Torpedo Tubes 50." */
function cfDealtSay(d,low){
  const h=d.by.filter(x=>x.hull>0.5),n=x=>Math.round(x);if(!h.length)return '';
  if(h.length===1)return h[0].k==='burn'?'The fire took '+n(h[0].hull)+' hull.':(low?'':'The ')+h[0].name+' got through for '+n(h[0].hull)+' hull'+(h[0].n>1?' in '+h[0].n+' hits.':'.');
  return (d.alpha?'Alpha Strike, ':'We got through for ')+n(d.hull)+' hull: '+h.map(x=>x.name+' '+n(x.hull)).join(', ')+'.';
}

/* ---- power: four heavy blocks in notched tracks. Moving one takes from, or gives to, the others, five at a time ---- */
const CF_CH={propulsion:{n:'PROPULSION',c:'#ffcd75',ic:CF_GL.drive},shields:{n:'SHIELDS',c:'#94b0c2',ic:CF_GL.shields},sensors:{n:'SENSORS',c:'#73eff7',ic:CF_GL.sensors},weapons:{n:'WEAPONS',c:'#f0506e',ic:CF_GL.weapon}};
const cfCeil=(f,ch)=>{try{return clamp(Math.floor(RC.ceiling(f,ch)/5)*5,10,100);}catch(e){return 60;}};
function cfShift(f,p,ch,v){
  const q=Object.assign({},p),o=R2_CH.filter(c=>c!==ch),cap={};R2_CH.forEach(c=>{cap[c]=cfCeil(f,c);});q[ch]=clamp(v,0,cap[ch]);let d=100-R2_CH.reduce((a,c)=>a+q[c],0),g=0;
  while(Math.abs(d)>.01&&g++<200){const s=Math.min(5,Math.abs(d)),L=o.filter(c=>d>0?q[c]<cap[c]:q[c]>0).sort((a,b)=>d>0?q[a]-q[b]:q[b]-q[a]);if(!L.length){q[ch]+=d;break;}const c=L[0],k=d>0?Math.min(s,cap[c]-q[c]):Math.min(s,q[c]);q[c]+=d>0?k:-k;d-=d>0?k:-k;}
  return q;
}
/* what the level buys right now, in a few words */
function cfPwSay(f,ch){try{return ch==='propulsion'?'DODGE '+Math.round(RC.dodgeChance(f))+'%':ch==='shields'?'MEND '+Math.round(RC.arcRegen(f))+' A TURN':ch==='weapons'?'DAMAGE '+(m=>(m>=0?'+':'')+m+'%')(Math.round((RC.weaponPowerMul(f)-1)*100)):(n=>'READS '+n+' AHEAD')(Math.max(1,Math.round((RC.stat(f,'scanTurns',2)||2)+(RC.channelPower(f,'sensors')>=30?1:0)-(f.enemy.scanCut||0)-1)));}catch(e){return '';}}
function cfSetPower(ch,v){
  const R=R2.R,f=R.fight;if(!f||f.over||R2.busy)return false;const was=JSON.stringify(R.power),p=cfShift(f,R.power,ch,Math.round(v/5)*5);if(JSON.stringify(p)===was)return false;
  const r=RM.setPower(R,p);if(!r.ok){r2Snd('err');r2Say(r.why,true);r2Render();return false;}
  r2Snd(SND.powerSlide?'powerSlide':'tap');r2Save();r2Render();return true;
}
function cfPowerPlace(row,p){R2_CH.forEach(c=>{const t=$('.cf-ch[data-ch="'+c+'"]',row);if(!t)return;const mx=+t.dataset.max;t.style.setProperty('--v',(p[c]/mx).toFixed(4));$('.cf-bk b',t).textContent=Math.round(p[c]);$$('.cf-nt i',t).forEach((n,i)=>n.classList.toggle('on',(i+1)*5<=p[c]+.01));t.setAttribute('aria-valuenow',Math.round(p[c]));});}
function cfPower(host,f,v){
  const row=el('div','cf-pw'),dis=R2.busy||!!f.over;if(dis)row.classList.add('dis');
  R2_CH.forEach(ch=>{const D=CF_CH[ch],mx=Math.max(60,cfCeil(f,ch)),cap=cfCeil(f,ch),t=el('div','cf-ch'+(CFK.ch===ch&&!dis?' sel':''));t.dataset.ch=ch;t.dataset.max=mx;t.style.setProperty('--k',D.c);
    t.setAttribute('role','slider');t.tabIndex=dis?-1:0;t.setAttribute('aria-label','Power to '+D.n.toLowerCase());t.setAttribute('aria-valuemin','0');t.setAttribute('aria-valuemax',String(cap));if(dis)t.setAttribute('aria-disabled','true');
    t.innerHTML='<span class="cf-nm"><b></b><small></small></span><span class="cf-tr"><span class="cf-nt"></span><span class="cf-bk"><b></b></span></span>';$('.cf-nm b',t).textContent=D.n;$('.cf-nm small',t).textContent=cfPwSay(f,ch);
    const nt=$('.cf-nt',t);for(let i=0;i<mx/5;i++){const n=el('i',(i+1)*5>cap?'cap':'');nt.appendChild(n);}
    const ic=document.createElement('canvas');ic.width=ic.height=9;{const x=ic.getContext('2d');x.fillStyle='#1a1c2c';D.ic.forEach((r,j)=>{for(let i=0;i<9;i++)if(r[i]==='#')x.fillRect(i,j,1,1);});}$('.cf-bk',t).insertBefore(ic,$('.cf-bk b',t));
    if(!dis){
      const at=e=>{const r=$('.cf-tr',t).getBoundingClientRect(),bw=$('.cf-bk',t).offsetWidth;return clamp((e.clientX-r.left-bw/2)/Math.max(1,r.width-bw),0,1)*mx;};
      t.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();t.focus({preventScroll:true});CFK.ch=ch;$$('.cf-ch',row).forEach(q=>q.classList.toggle('sel',q===t));CFK.drag={ch,p:Object.assign({},R2.R.power),x:e.clientX,moved:0,last:-1};try{t.setPointerCapture(e.pointerId);}catch(_){}t.classList.add('held');
        if(!e.target.closest('.cf-bk')){CFK.drag.moved=1;mv(e);}});
      const mv=e=>{const d=CFK.drag;if(!d||d.ch!==ch)return;if(!d.moved&&Math.abs(e.clientX-d.x)<4)return;d.moved=1;const n=Math.round(at(e)/5)*5;if(n===d.last)return;d.last=n;d.q=cfShift(f,d.p,ch,n);cfPowerPlace(row,d.q);r2Snd('tap');};
      const up=()=>{const d=CFK.drag;CFK.drag=null;t.classList.remove('held');if(d&&d.moved&&d.q)cfSetPower(ch,d.q[ch])||r2Render();};
      t.addEventListener('pointermove',mv);t.addEventListener('pointerup',up);t.addEventListener('pointercancel',up);
      t.addEventListener('focus',()=>{CFK.ch=ch;});
    }
    row.appendChild(t);});
  cfPowerPlace(row,R2.R.power);host.appendChild(row);
}
/* W picks a channel, A and D (or the arrows) slide its block */
function cfPowerKey(k){
  if(k==='w'){CFK.ch=R2_CH[(R2_CH.indexOf(CFK.ch)+1)%4];r2Snd('tap');r2Render();return true;}
  const d=k==='a'||k==='arrowleft'?-5:k==='d'||k==='arrowright'?5:0;if(!d)return false;if(!CFK.ch)CFK.ch='weapons';const had=document.activeElement&&document.activeElement.classList.contains('cf-ch');
  if(!cfSetPower(CFK.ch,(R2.R.power[CFK.ch]||0)+d))r2Render();if(had){const t=$('#view .cf-ch[data-ch="'+CFK.ch+'"]');if(t)t.focus({preventScroll:true});}return true;
}
