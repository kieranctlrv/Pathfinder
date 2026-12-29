/* ==== ENTERING A SECTOR (Run): the place, in one picture, before the work starts ====
   Shown when a Run begins (with the orders) and at every gate. Ship time stands still while it is up. Any key or a click goes on.
   Nothing here changes a rule. Off in tests (__NOLAUNCH__) unless __SECTOR__=1. */
const SEC={el:null,raf:0,buf:null,sc:null,t0:0};
const SEC_TEXT={
  1:['The busy edge of the Concord. Lane buoys, traders, and a few people who would like your cargo.'],
  2:['What is left of the blockade, spread across a whole sector. Good pickings, and we will not be the only ones picking.','Old hulls in every direction. Some of them still have their lights on, which is worse.'],
  3:['Fog, right up against the windows. The crew have started to whisper in it, as if it could hear.','You could lose a fleet in here. People have, and some of them were hiding it.'],
  4:['Nobody flies these lanes any more. The gates still have power, and nobody told the turrets to go home.','Empty lanes, dark gates, and a marker buoy still wishing us a good morning.'],
  5:['The last charted space there is. Past the far end of it there is no map, and {boss} is standing in the doorway.','The charts stop here. So does {boss}, if we are any good.']
};
const secOn=()=>!window.__NOLAUNCH__||!!window.__SECTOR__;
function secShow(){
  const R=R2.R;if(!R||R.over||!secOn())return;secHide();
  const n=clamp(R.sector,1,5),hz=RM.hazard(R),o=SEC.el=el('div','sec');o.id='sector-card';o.setAttribute('role','dialog');o.setAttribute('aria-label','Sector '+n);
  o.innerHTML='<canvas aria-hidden="true"></canvas><div class="sec-in"><div class="sec-pips"></div><small></small><h1></h1><div class="sec-t"></div><button type="button" class="btn big"></button></div>';
  for(let i=1;i<=5;i++)$('.sec-pips',o).appendChild(el('i',i<n?'done':i===n?'here':''));
  $('small',o).textContent='SECTOR '+n+' OF 5';$('h1',o).textContent=r2U(r2Sec().name);
  const T=$('.sec-t',o),p=(t,c)=>{const q=el('p',c||'');q.textContent=t;T.appendChild(q);return q;};
  if(n===1){
    const B=bossNow();$('small',o).textContent='THE HUNT: '+r2U(B.name);B.brief.forEach(t=>p(t));
    const d=el('div','sec-hz ord');d.innerHTML='<b></b><span></span>';d.children[0].textContent='YOUR ORDERS';d.children[1].textContent=bt(B.orders||'Cross five sectors and stop {boss} at the last one. {Hunter} is behind you, and every hour you spend brings it closer.');T.appendChild(d);
  }else{const b=bossPool(SEC_TEXT[n],'sec',n);p(bt(b[hashStr(R.seed+':sec'+n)%b.length]));
    if(hz){const d=el('div','sec-hz');d.innerHTML='<b></b><span></span>';d.children[0].textContent='HAZARD: '+r2U(hz.name);d.children[1].textContent=hz.text;T.appendChild(d);}}
  const b=$('button',o);b.style.setProperty('--bc','var(--orange)');b.textContent=n===1?'TAKE HER OUT':'CARRY ON';
  o.addEventListener('click',()=>{r2Snd('tap');secHide();});document.body.appendChild(o);secFit();SEC.t0=performance.now();b.focus({preventScroll:true});
  SEC.sc=secScene(n,R.seed);SEC.raf=requestAnimationFrame(secFrame);
}
/* everything on one page whatever the window: the words step down until the button is on screen (playtest 2026-12-28, 1) */
function secFit(){const n=SEC.el&&$('.sec-in',SEC.el);if(!n)return;let f=1;n.style.setProperty('--sf',f);while(f>.5&&(n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1)){f-=.04;n.style.setProperty('--sf',f.toFixed(2));}}
window.addEventListener('resize',secFit);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>secFit());
function secHide(){if(SEC.el){SEC.el.remove();SEC.el=null;}cancelAnimationFrame(SEC.raf);}
window.addEventListener('keydown',e=>{if(!SEC.el||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();e.stopPropagation();if(!e.repeat&&performance.now()-SEC.t0>350&&!/^(Tab|Shift)$/.test(e.key)){r2Snd('tap');secHide();}},true);
/* the still part of the picture, drawn once: 320 pixels wide, in the sector's colours */
function secScene(n,seed,ratio){
  const W=320,H=Math.max(40,Math.round(W*(ratio||innerHeight/Math.max(1,innerWidth)))),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),rn=saRand(hashStr(seed+':card'+n)),sky=CF_SKY[n],P=(lx,ly,q)=>{x.fillStyle=q;x.fillRect(lx,ly,1,1);},th=(i,j)=>(TT_BAYER[j&3][i&3]+.5)/16;
  const bl=[[.78,.3,.05,1.9],[.5,.75,.07,.9],[.12,.15,.04,.9]];
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W,v=j/H;let l=0;bl.forEach(b=>{l+=Math.exp(-((u-b[0])**2+((v-b[1])*.7)**2)/b[2])*b[3];});if(n===5)l=clamp((u-.52+Math.sin(v*3)*.05)*4.2,0,1)*1.95;l=clamp(l,0,1.95);const f=Math.floor(l);P(i,j,sky[f+(l-f>th(i,j)?1:0)]);}
  for(let i=0;i<240;i++){const sx=Math.floor(rn()*W),sy=Math.floor(rn()*H);if(n===5&&sx>W*.66)continue;if(n===3&&rn()<.6)continue;P(sx,sy,['#566c86','#94b0c2','#f4f4f4'][Math.floor(rn()*rn()*3)]);}
  const ball=(cx,cy,r,cols,lx,ly)=>{for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(i*i+j*j>r*r)continue;const l=clamp(((i*lx+j*ly)/r+1)*.5*cols.length,0,cols.length-.01),f=Math.floor(l);P(cx+i,cy+j,cols[Math.min(cols.length-1,f+(l-f>th(cx+i&3,cy+j&3)?1:0))]||cols[f]);}};
  const slab=(cx,cy,w,h,a,cols)=>{const ca=Math.cos(a),sa=Math.sin(a),r=Math.ceil(Math.hypot(w,h)/2);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const u=i*ca+j*sa,v=-i*sa+j*ca;if(Math.abs(u)>w/2||Math.abs(v)>h/2)continue;if(Math.abs(u)>w/2-3&&((Math.round(v)*7+Math.round(cx))%5+5)%5<2)continue;const q=v<-h/2+1.5?2:(Math.round(u)%6===0||v>h/4)?0:1;P(Math.round(cx+i),Math.round(cy+j),cols[q]);}};
  if(n===1){ball(Math.round(W*.84),Math.round(H*.3),34,['#1a1c2c','#29366f','#3b5dc9','#41a6f6','#73eff7'],-.75,-.6);ball(Math.round(W*.67),Math.round(H*.16),6,['#1a1c2c','#566c86','#94b0c2'],-.75,-.6);}
  if(n===2){for(let i=0;i<16;i++){const far=i<9,s=far?8+rn()*12:20+rn()*26;slab(W*(.42+rn()*.58),H*(.06+rn()*.72),s,s*(.25+rn()*.2),rn()*3.1,far?['#10282b','#1b3f42','#2a5a5a']:['#1a1c2c','#333c57','#94b0c2']);}}
  if(n===4){const gx=W*.76,gy=H*.36,R0=52;for(let a=0;a<360;a+=.5){if((a>205&&a<248)||(a>20&&a<33))continue;const t=a*Math.PI/180;for(let k=0;k<8;k++){const r=R0+k,q=k===7?'#94b0c2':k>4?'#566c86':k===0?'#0c0d12':'#333c57';P(Math.round(gx+Math.cos(t)*r*.62),Math.round(gy+Math.sin(t)*r),Math.floor(a/9)%4===0&&k>2?'#1a1c2c':q);}}[[60,1],[130,1],[300,1]].forEach(([a])=>{const t=a*Math.PI/180,px=gx+Math.cos(t)*(R0+10)*.62,py=gy+Math.sin(t)*(R0+10);slab(px,py,12,5,t,['#1a1c2c','#566c86','#94b0c2']);});}
  if(n===5){for(let i=0;i<26;i++){const sx=Math.floor(W*(.72+rn()*.28)),sy=Math.floor(rn()*H);P(sx,sy,'#ffcd75');}}
  return {c,n,W,H,t0:performance.now(),bits:Array.from({length:60},()=>[rn()*W,rn()*H,rn()])};
}
function secFrame(now){
  const o=SEC.el;if(!o||!SEC.sc)return;SEC.raf=requestAnimationFrame(secFrame);secPaint($('canvas',o),SEC.sc,now,.74,.7);
}
/* the moving part, onto any canvas (the launch screen borrows it): drifting bits, and the Pathfinder coming in to x, y */
function secPaint(cv,s,now,sx,sy){
  fit(cv);if(!SEC.buf)SEC.buf=document.createElement('canvas');const b=SEC.buf,W=s.W,H=s.H;if(b.width!==W||b.height!==H){b.width=W;b.height=H;}
  const x=b.getContext('2d'),t=REDUCED?9:(now-s.t0)/1000,n=s.n;x.imageSmoothingEnabled=false;x.drawImage(s.c,0,0);
  if(n===1){for(let i=0;i<9;i++){const k=Math.pow(.74,i),on=(Math.floor(t*2)+i)%9===0;[[.98,1.02],[.3,1.12]].forEach(([ax,ay])=>{const px=W*(.6+(ax-.6)*k),py=H*(.42+(ay-.42)*k),z=k>.6?2:1;x.fillStyle=on?'#f4f4f4':'#ffcd75';x.fillRect(Math.round(px),Math.round(py),z,z);});}}
  if(n===2)s.bits.slice(0,34).forEach(q=>{x.fillStyle=q[2]<.4?'#566c86':'#94b0c2';x.fillRect(Math.round((q[0]+t*(2+q[2]*5))%W),Math.round(q[1]),q[2]>.8?2:1,1);});
  if(n===3){for(let j=0;j<H;j+=1)for(let i=0;i<W;i++){const u=i/W,v=j/H,l=(Math.sin(u*7+t*.18+v*3)+Math.sin(u*13-t*.11+v*9)+2)*.25*(.35+v*.8);if(l*.62>(TT_BAYER[j&3][i&3]+.5)/16){x.fillStyle=l>.66?'#6b4a86':'#47285c';x.fillRect(i,j,1,1);}}}
  if(n===4){const f=Math.sin(t*9)*Math.sin(t*2.3)>.35;x.fillStyle=f?'#f0506e':'#5d275d';x.fillRect(Math.round(W*.76),Math.round(H*.36-60),2,2);if(f){x.fillStyle='rgba(240,80,110,.25)';x.fillRect(Math.round(W*.76)-2,Math.round(H*.36-62),6,6);}}
  if(n===5){for(let i=0;i<40;i++){const q=s.bits[i],a=q[1]/H,px=W*.58+((q[2]*W*.42+t*(6+q[2]*10))%(W*.42));x.fillStyle='rgba(255,205,117,'+(.15+q[2]*.4).toFixed(2)+')';x.fillRect(Math.round(px),Math.round(a*H+Math.sin(px*.03)*6),2+Math.round(q[2]*4),1);}}
  try{mdPump(8);const art=mdCanvas(r2ArtDef('pf'),REDUCED?0:now);if(art){const e=REDUCED?1:1-Math.pow(1-clamp(t/2.4,0,1),3),w=66,h=Math.round(w*art.height/art.width),px=Math.round(-w+e*(W*sx+w/2)+Math.sin(t*.4)*2),py=Math.round(H*sy+Math.sin(t*.9)*1.5);
    for(let i=0;i<16*(1.25-e);i++){x.fillStyle=i<4?'#fff1c2':i<9?'#ffcd75':'#ef7d57';x.fillRect(px+7-i,py+Math.round(h/2)+(i%3)-1,1,1);}x.drawImage(art,px,py,w,h);}}catch(_){}
  const X=cv.getContext('2d');X.imageSmoothingEnabled=false;X.drawImage(b,0,0,cv.width,cv.height);const d=cv.dpr||1;X.fillStyle='rgba(0,0,0,.12)';for(let yy=0;yy<cv.height;yy+=4*d)X.fillRect(0,yy,cv.width,1*d);
}
