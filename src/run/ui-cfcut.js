/* ==== MOMENTS AROUND A FIGHT ====
   An intercept used to look like the wrong fight loading (playtest 2026-12-27, 1b). Now the fold really starts, and a fifth of the way
   along the Rearguard pulls the ship out of it: the fold is cut off, who caught us, that the place we were going is still ahead, then
   the fight. When it is over, a card on Bridge shows the same line mended, and one press carries the trip on from where it was cut.
   Kael and the guardians get an entrance through the same window. It waits for Space, Enter or its button; after the first time it plays quicker.
   Nothing here changes a rule: the engine's fold still costs and takes exactly what it did. */
const CUT={el:null,raf:0,t0:0,o:null,cv:null};
const CUT_AT=.2;   /* how far along the fold they catch us */
const cutSeen=k=>{let n=0;try{const j=JSON.parse(localStorage.getItem('pf-cut-seen')||'{}');if(typeof j==='number')return j;n=j[k]||0;j[k]=n+1;localStorage.setItem('pf-cut-seen',JSON.stringify(j));}catch(e){n=1;}return n;};

/* where they were going, in words */
function cutDest(rs){const R=R2.R;if(!rs)return null;if(rs.kind!=='fold')return {scan:1,n:rs.mode==='focus'?'FOCUS SCAN':'SWEEP'};const c=R.cards[rs.ix];if(!c)return {n:'YOUR DESTINATION'};
  const I=(c.id!==false&&RM.cardIntel(R,c)||{}),n=I.foe&&(c.type==='contact'||c.type==='guardian')?r2U(I.foe):r2NodeName(c,rs.ix,R.cards);return {n,hostile:!!I.foe};}

/* the route as a strip: where we were, how far we got, the cut, and the place still waiting */
function cutRoute(d,done,mended){
  const r=el('div','cf-route'+(mended?' ok':'')+(d&&d.scan?' scan':''));r.innerHTML='<span class="cf-rl"><i class="go"></i><i class="gap"></i><i class="to"></i><u class="us"></u><u class="x"></u><u class="there"></u></span><span class="cf-rt"><small></small><b></b></span>';
  r.style.setProperty('--at',(done*100).toFixed(1)+'%');$('.cf-rt small',r).textContent=d&&d.scan?(mended?'STILL TO DO':'STILL TO DO AFTER THIS'):mended?'THE WAY IS OPEN':'STILL AHEAD';$('.cf-rt b',r).textContent=d?d.n:'';return r;
}
function cutHost(){const p=$('#view .r2-stage');return p?p.closest('.panel'):null;}

/* o: {kind:'cut'|'kael'|'guardian', foe, name, lines, dest, done} */
function cutPlay(o){
  cutEnd(true);const n=cutSeen(o.kind),short=n>0;o.short=short;if(window.__FASTFEED__)return;
  const e=el('div','cf-cut '+o.kind+(short?' short':''));e.id='cf-cut';e.setAttribute('role','status');
  e.innerHTML='<canvas width="320" height="150" aria-hidden="true"></canvas><div class="cf-cw"><small></small><h2></h2><p></p></div>';
  $('.cf-cw small',e).textContent=o.over||'';$('.cf-cw h2',e).textContent=o.title;$('.cf-cw p',e).textContent=o.text||'';
  if(o.dest)e.appendChild(cutRoute(o.dest,o.done||0,false));
  const b=el('button','cf-skip');b.type='button';b.textContent='TO BATTLE · SPACE';e.appendChild(b);
  e.addEventListener('click',ev=>{ev.stopPropagation();if(ev.target.closest('.cf-skip'))cutPress();});
  document.body.appendChild(e);document.body.classList.add('cf-cutting');Object.assign(CUT,{el:e,t0:performance.now(),o,cv:$('canvas',e),stars:null,hit:0});
  if(o.kind==='cut')r2Snd('foldOut');cutFrame();
}
/* the first press shows all of it, the next goes on. It never closes by itself, and only the button or Space and Enter count */
function cutPress(){
  const o=CUT.o,t=performance.now()-CUT.t0,all=o.short?700:3100;if(!CUT.el||t<600)return;
  if(t<all&&o.kind==='cut'&&!o.pressed){o.pressed=1;CUT.t0=performance.now()-all;o.at=performance.now();return;}
  if(o.at&&performance.now()-o.at<300)return;r2Snd('tap');cutEnd();
}
function cutEnd(now){
  const e=CUT.el;if(!e)return;CUT.el=null;cancelAnimationFrame(CUT.raf);document.body.classList.remove('cf-cutting');
  if(now||REDUCED)e.remove();else{e.classList.add('out');setTimeout(()=>e.remove(),220);}
}
function cutFrame(){
  const e=CUT.el;if(!e)return;const host=cutHost();if(!host||curView!=='tactical'||!R2.R||R2.R.phase!=='fight'){cutEnd(true);return;}
  CUT.raf=requestAnimationFrame(cutFrame);
  const b=host.getBoundingClientRect(),k=[b.left,b.top,b.width,b.height].map(Math.round).join();if(CUT.k!==k||!e.style.width){CUT.k=k;Object.assign(e.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});}
  const t=(performance.now()-CUT.t0)/1000;if(R2.pause)CUT.t0+=16;
  e.classList.toggle('s1',t>(CUT.o.short?.25:1.25));e.classList.toggle('s2',t>(CUT.o.short?.5:2.9));
  try{mdPump(10);cutDraw(CUT.cv.getContext('2d'),t);}catch(err){}
}
function cutDraw(x,t){
  const c0=x.canvas,want=c0.clientHeight?clamp(Math.round(150*c0.clientWidth/c0.clientHeight),200,420):320;if(c0.width!==want){c0.width=want;CUT.stars=null;}
  const W=c0.width,H=150,o=CUT.o,cutT=o.short?.25:1.1;x.imageSmoothingEnabled=false;x.fillStyle=o.kind==='kael'?'#12060a':'#080b18';x.fillRect(0,0,W,H);
  if(!CUT.stars){const r=saRand(77);CUT.stars=[...Array(90)].map(()=>[r()*W,r()*H,.4+r()*1.4]);}
  const fold=o.kind==='cut'&&o.dest&&!o.dest.scan&&t<cutT,v=REDUCED?0:fold?9:o.kind==='cut'?Math.max(.15,3-(t-cutT)*5):.3;
  CUT.stars.forEach(s=>{s[0]-=s[2]*v;if(s[0]<-40)s[0]+=W+60;x.fillStyle=fold?(s[2]>1?'#c2fbff':'#41a6f6'):s[2]>1.2?'#f4f4f4':'#566c86';x.fillRect(Math.round(s[0]),Math.round(s[1]),fold?Math.round(8+s[2]*18):1,1);});
  const foe=mdCanvas(r2ArtDef(o.foe),performance.now()),pf=mdCanvas(r2ArtDef('pf'),performance.now());
  if(o.kind==='cut'){
    const u=clamp((t-cutT)/.5,0,1),sh=t>cutT&&t<cutT+.45&&!REDUCED?Math.round(Math.sin(t*90)*4*(1-u)):0,px=W*.64-(fold?0:u*8)+(t>cutT?Math.sin(t*1.3)*2:0),py=64+sh;
    if(pf){x.drawImage(pf,Math.round(px-pf.width/2),Math.round(py-pf.height/2));if(fold){for(let i=0;i<14;i++)tlR(x,px-pf.width/2-i*3+4,py-2+(i%2),3,3,i<4?'#ffffff':i<9?'#73eff7':'#41a6f6');}}
    if(t>cutT&&t<cutT+.3){x.fillStyle='rgba(240,80,110,'+(.7*(1-(t-cutT)/.3)).toFixed(2)+')';x.fillRect(0,0,W,H);}
    if(t>cutT&&t<cutT+1){const q=(t-cutT);for(let a=0;a<6.28;a+=.09)tlR(x,px+Math.cos(a)*q*150,py+Math.sin(a)*q*70,2,2,q<.5?'#f0506e':'#7a2238');}
    const f0=o.short?.4:1.7,q=clamp((t-f0)/.6,0,1),e=1-Math.pow(1-q,3);if(foe&&q>0){const fx=-70+e*(70+W*.21),fy=66+Math.sin(t*1.1)*2;x.drawImage(foe,Math.round(fx-foe.width/2),Math.round(fy-foe.height/2));if(q<1)for(let i=0;i<10;i++)tlR(x,fx-foe.width/2-i*4,fy-1,4,2,i<4?'#ffcd75':'#ef7d57');
      if(q>=1&&Math.floor(t*4)%2){const bw=foe.width*.42,bh=foe.height*.4;[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(c=>{tlR(x,fx+c[0]*bw-(c[0]>0?7:0),fy+c[1]*bh,8,2,'#f0506e');tlR(x,fx+c[0]*bw,fy+c[1]*bh-(c[1]>0?7:0),2,8,'#f0506e');});}}
  }else{
    const q=clamp(t/(o.short?.6:1.5),0,1),e=1-Math.pow(1-q,3),S=o.kind==='kael'?2.1:1.6;
    if(o.kind==='kael')for(let i=0;i<40;i++){const w=((t*(.08+(i%5)*.03)+i*.137)%1);tlR(x,(i*53.7)%W,H*(1-w),i%4?1:2,i%4?1:2,i%3?'#8a3a22':'#ffcd75');}
    if(foe){const w=foe.width*S,h=foe.height*S,fx=W+w/2-e*(W/2+w/2)-t*3,fy=68;x.save();x.translate(Math.round(fx),fy);x.scale(-1,1);x.drawImage(foe,Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));x.restore();}
    const c=o.kind==='kael'?'#ffcd75':'#f0506e';x.fillStyle='#05060c';x.fillRect(0,0,W,9);x.fillRect(0,H-9,W,9);x.fillStyle=c;x.fillRect(0,9,Math.round(W*q),2);x.fillRect(W-Math.round(W*q),H-11,Math.round(W*q),2);
  }
}
/* Space and Enter go on; no other key does anything */
window.addEventListener('keydown',e=>{if(!CUT.el||e.ctrlKey||e.metaKey||e.altKey||/^(Tab|Shift|Escape|p|P)$/.test(e.key))return;e.preventDefault();e.stopPropagation();if(!e.repeat&&(e.key===' '||e.key==='Enter'))cutPress();},true);

/* an intercept: called by r2MeetIntercept once the fight is on Tactical */
function cutIntercept(idx,foe,name,resume){
  const d=cutDest(resume);cutPlay({kind:'cut',foe,over:d&&d.scan?'THE SCAN IS CUT OFF':'THE FOLD IS CUT OFF',title:hunterU()+' HAS US',text:name+', close astern. We fight our way clear first.',dest:d,done:(resume&&resume.done)||0});
}
/* the ones that hold a gate, and the last one: once per fight, remembered on the fight so a reload doesn't repeat it */
function cutEntrance(){
  const R=R2.R,f=R.fight,m=f&&f.meta;if(!f||f.over||f.turn>1||!m||m.intro||!m.guardian||curView!=='tactical'||CUT.el)return;m.intro=1;const v=RC.view(f),k=bossFoe(f.enemyId);
  cutPlay({kind:k?'kael':'guardian',foe:f.enemyId,over:k?'THE END OF THE CHASE':'IT HOLDS THE GATE',title:r2U(v.enemy.name),text:k?bossNow().entrance+(m.edge&&m.edge.length?' '+m.edge.map(e=>e.t).join(' '):''):v.enemy.signature?v.enemy.signature.name+'. '+v.enemy.signature.text:'Beat it and the way on is open.'});
}

/* ---- after the fight: the trip carries on ---- */
function cutBack(){
  const R=R2.R,hm=$('#home .hero-map');let c=$('#cf-on');const rs=R&&R.resume,show=!!(rs&&R.phase==='choose'&&!R.over&&curView==='home'&&!S.engaged&&!rs.later&&!R.intercept);
  if(!show){if(c)c.remove();return;}
  if(!hm)return;const d=cutDest(rs),key=JSON.stringify([rs.ix,rs.kind,d,Math.round(R.ship.hull)]);if(c&&c.dataset.k===key&&hm.contains(c))return;if(c)c.remove();
  c=el('div','cf-on');c.id='cf-on';c.dataset.k=key;c.dataset.t=performance.now();const fold=rs.kind==='fold',card=fold?R.cards[rs.ix]:null,cost=card?r2FoldCost(card,rs.factor||6):0,short=card&&R.ship.lumite+1e-9<cost&&!(r2Stat('hullFold',0)>0);
  c.append(Object.assign(el('small'),{textContent:hunterU()+' IS BEHIND US'}),Object.assign(el('h2'),{textContent:fold?'BACK ON COURSE':'BACK TO THE SCAN'}),cutRoute(d,rs.done||0,true));
  const hp=R.ship.hull/R.ship.hullMax,off=Object.keys(R.ship.offline).length;c.appendChild(Object.assign(el('p',hp<.4||off?'bad':''),{textContent:'Hull '+Math.round(R.ship.hull)+' of '+Math.round(R.ship.hullMax)+(off?', and '+off+' part'+(off>1?'s':'')+' knocked out':'')+(d&&d.hostile?'. There is a fight at the other end too.':'.')}));
  const row=r2Row();const go1=r2Btn(fold?'CARRY ON · ENTER':'SCAN NOW · ENTER','orange',()=>cutOn(),!!short);row.appendChild(go1);row.appendChild(r2Btn('NOT YET · ESC','lav',()=>{rs.later=1;r2Save();r2Render();}));c.appendChild(row);
  hm.appendChild(c);
}
function cutOn(){const R=R2.R;if(!R||!R.resume)return;const c=$('#cf-on');if(c)c.remove();r2Resume();}
window.addEventListener('keydown',e=>{const c=$('#cf-on');if(!c||curView!=='home'||R2.pause||!c.offsetParent||e.defaultPrevented||performance.now()-c.dataset.t<350||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;const t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA')return;
  if(e.key==='Enter'){const b=$('.btn',c);if(b&&!b.disabled){e.preventDefault();e.stopPropagation();b.click();}}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();$$('.btn',c)[1].click();}},true);
