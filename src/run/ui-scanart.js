/* ===== The scan space, pixel art (UI pass). The scene is drawn into a 360-pixel-tall buffer and scaled up with hard edges,
   so stars, grid, cones, contacts and the little Pathfinder share one chunky look with the combat sprites.
   Labels are drawn afterwards at full resolution so they stay readable. Same camera and projection as before (spProj). ===== */
const SCA={buf:null,stars:null,starSec:0,dust:null,puffs:[],disp:null,lastT:0,pat:{},lastNose:null};
const SCA_H=360;
/* sector moods: base colour and two nebula tints */
const SCA_SEC={1:{bg:[10,17,42],neb:[[60,110,220],[40,80,180]]},2:{bg:[5,29,32],neb:[[40,170,150],[30,120,130]]},3:{bg:[28,15,44],neb:[[150,80,190],[110,60,140]]},4:{bg:[21,24,31],neb:[[130,138,155],[90,96,120]]},5:{bg:[43,12,14],neb:[[220,80,50],[170,50,60]]}};
/* little pixel icons, 9x9: '#' main colour, '+' highlight, '.' dark */
const SCA_ICON={
  wreck:['..#......','.###.....','..####...','...#.##..','....###..','..##.###.','.##...##.','.#.....#.','.........'],
  outpost:['....#....','...###...','.#######.','##+#+#+##','.#######.','...###...','....#....','.........','.........'],
  shop:['....#....','...###...','.#######.','##+#+#+##','.#######.','...###...','....#....','.........','.........'],
  anomaly:['..####...','.#....#..','#..##..#.','#.#..#.#.','#.#.##.#.','#..#...#.','.#....#..','..####...','.........'],
  trace:['....#....','...#+#...','..#+++#..','...#+#...','....#....','....#....','...#.#...','..#...#..','.........'],
  distress:['....+....','...+++...','....+....','..#####..','.##+#+##.','.#+++++#.','.##+#+##.','..#####..','.........'],
  colony:['.........','....#....','..#####..','.#+++++#.','.#+###+#.','##+#+#+##','##+#+#+##','#########','.........'],
  signal:['#.......#','#..#.#..#','#.#...#.#','#.#.+.#.#','#.#...#.#','#..#+#..#','#...+...#','...+++...','.........'],
  person:['...###...','..#+++#..','..#+++#..','..#+++#..','...###...','..#####..','.#######.','.#######.','.........'],
  gate:['..#####..','.#.....#.','#..+++..#','#.+...+.#','#.+...+.#','#..+++..#','.#.....#.','..#####..','.........']
};
const SCA_GLYPH={'ENERGY SIGNATURE':['.#.','###','.#.'],'MASS READING':['###','#.#','###'],'FAINT SIGNAL':['#.#','.#.','#.#']};
function saRGB(n){return spHex(n).split(',').map(Number);}
function saRot(p){const cy=Math.cos(SP.yaw),sy=Math.sin(SP.yaw),cp=Math.cos(SP.pitch),sp=Math.sin(SP.pitch);const x=p[0]*cy-p[1]*sy,y=p[0]*sy+p[1]*cy,z=p[2];return [x,y*cp-z*sp,y*sp+z*cp];}
function saRand(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296;};}
function saInit(R){
  const sec=R.sector||1;if(SCA.starSec===sec&&SCA.stars)return;SCA.starSec=sec;
  const r=saRand(hashStr((R.seed||'X')+':sky'+sec));SCA.stars=[];
  for(let i=0;i<340;i++){const u=r()*2-1,a=r()*Math.PI*2,q=Math.sqrt(1-u*u);const t=r();SCA.stars.push({d:[q*Math.cos(a),q*Math.sin(a),u],c:t<.08?[255,214,160]:t<.2?[170,200,255]:[230,232,245],b:.35+r()*.65,big:r()<.04,tw:r()*6});}
  SCA.neb=[0,1,2,3,4,5,6].map(i=>{const u=r()*1.4-1,a=r()*Math.PI*2,q=Math.sqrt(1-u*u);return {d:[q*Math.cos(a),q*Math.sin(a),u],s:.35+r()*.4,c:(SCA_SEC[sec]||SCA_SEC[1]).neb[i%2]};});
  SCA.dust=[];for(let i=0;i<70;i++)SCA.dust.push([r()*20-10,r()*20-10,r()*8-4,r()]);
}
/* dither pattern for cone fills */
function saPat(x,rgb,a){const k=rgb+'|'+a;if(SCA.pat[k])return SCA.pat[k];const c=document.createElement('canvas');c.width=c.height=2;const q=c.getContext('2d');q.fillStyle='rgba('+rgb+','+a+')';q.fillRect(0,0,1,1);q.fillRect(1,1,1,1);return SCA.pat[k]=x.createPattern(c,'repeat');}
function saIcon(x,rows,cx,cy,col,hi){const n=rows.length,o=Math.floor(n/2);rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const ch=r[i];if(ch==='#'){x.fillStyle=col;x.fillRect(cx-o+i,cy-o+j,1,1);}else if(ch==='+'){x.fillStyle=hi;x.fillRect(cx-o+i,cy-o+j,1,1);}}});}
function saDot(x,px,py,col,s){x.fillStyle=col;x.fillRect(Math.round(px-(s||1)/2),Math.round(py-(s||1)/2),s||1,s||1);}
function saLine(x,A,B,col,gap){const dx=B[0]-A[0],dy=B[1]-A[1],n=Math.max(1,Math.round(Math.hypot(dx,dy)));x.fillStyle=col;for(let i=0;i<=n;i+=(gap||1))x.fillRect(Math.round(A[0]+dx*i/n),Math.round(A[1]+dy*i/n),1,1);}
/* the Pathfinder sprite: 4 view heights x 16 headings, rendered by the art system from the same model as the combat sprite */
const SCA_PITCH=[-1.25,-0.7,-0.15,0.45];
function saShipDefs(){return SCA_PITCH.map(p=>Object.assign({},R2_ARTDEF.pf,{pitch:p,sweep:360,frames:16,res:[46,28]}));}
SCA.shipCv={};
function saShipFrame(dir){
  /* pick the rendered heading whose nose, in the renderer's view space, best matches ours (right, up, away) */
  const c=saRot(dir),want=[c[0],c[2],-c[1]];let best=null,bd=1e9;
  SCA_PITCH.forEach((p,pi)=>{for(let k=0;k<16;k++){const ps=k*2*Math.PI/16,v=[Math.cos(ps),Math.sin(ps)*Math.sin(p),-Math.sin(ps)*Math.cos(p)],e=(v[0]-want[0])**2+(v[1]-want[1])**2+(v[2]-want[2])**2;if(e<bd){bd=e;best=[pi,k];}}});
  const def=saShipDefs()[best[0]],mc=mdGet(def);const fr=mc.frames[best[1]]||mc.frames[0];if(!fr)return null;
  const key=best[0]+':'+best[1],tick=Math.floor(performance.now()/230)%4;let cv=SCA.shipCv[key+':'+tick];
  if(!cv){cv=document.createElement('canvas');cv.width=fr.W;cv.height=fr.H;const im=cv.getContext('2d').createImageData(fr.W,fr.H);mrBlit(fr,def.skin||'concord',tick,im);cv.getContext('2d').putImageData(im,0,0);if(mc.frames[best[1]])SCA.shipCv[key+':'+tick]=cv;}
  return cv;
}
function r2Space(c){
  if(!c||c.hidden||!c.offsetParent)return;fit(c);spInstall(c);
  const R=R2.R,X=c.getContext('2d'),W=c.width,H=c.height,d=c.dpr||1,now=performance.now();
  if(!R){X.fillStyle='#060B16';X.fillRect(0,0,W,H);return;}
  saInit(R);try{SCA_PITCH.length&&saShipDefs().forEach(df=>mdGet(df));mdPump(5);}catch(_){}
  const px=Math.max(2*d,H/SCA_H),LH=Math.max(90,Math.round(H/px)),LW=Math.max(64,Math.round(W/px));   /* 360 rows on a full-height view; never finer than 2 screen pixels per art pixel */
  if(!SCA.buf){SCA.buf=document.createElement('canvas');}
  if(SCA.buf.width!==LW||SCA.buf.height!==LH){SCA.buf.width=LW;SCA.buf.height=LH;}
  const x=SCA.buf.getContext('2d'),L={width:LW,height:LH,dpr:1},P=p=>spProj(L,p),k=W/LW;
  const mood=SCA_SEC[R.sector]||SCA_SEC[1],dt=Math.min(.1,(now-(SCA.lastT||now))/1000);SCA.lastT=now;spFit(dt,L);
  /* the sky: base, nebula, stars (they turn with the camera, so dragging feels like looking around) */
  x.fillStyle='rgb('+mood.bg.join(',')+')';x.fillRect(0,0,LW,LH);
  const F=LH*1.25,sky=v=>{const q=saRot(v);if(q[1]>-0.05)return null;return [LW/2+q[0]/-q[1]*F,LH/2-q[2]/-q[1]*F];};
  SCA.neb.forEach(n=>{const s=sky(n.d);if(!s)return;const r=LH*n.s,g=x.createRadialGradient(s[0],s[1],0,s[0],s[1],r);g.addColorStop(0,'rgba('+n.c.join(',')+',.38)');g.addColorStop(1,'rgba('+n.c.join(',')+',0)');x.fillStyle=g;x.fillRect(s[0]-r,s[1]-r,r*2,r*2);});
  SCA.stars.forEach(st=>{const s=sky(st.d);if(!s||s[0]<0||s[1]<0||s[0]>LW||s[1]>LH)return;const tw=st.big?(.6+.4*Math.sin(now/600+st.tw)):1;x.fillStyle='rgba('+st.c.join(',')+','+(st.b*tw).toFixed(2)+')';x.fillRect(Math.round(s[0]),Math.round(s[1]),st.big?2:1,st.big?2:1);});
  const choose=R.phase==='choose'&&!R.over;
  /* the floor: a dotted grid on the ship's plane, fading out with distance */
  const blue=spHex('blue'),sal=spHex('salmon'),peri=spHex('peri');
  for(let gx=-9;gx<=9;gx++)for(let gy=-9;gy<=9;gy++){const r=Math.hypot(gx,gy);if(r>9.5)continue;const p=P([gx,gy,0]),major=gx%3===0&&gy%3===0;x.fillStyle='rgba('+peri+','+((major?.8:.42)*(1-r/10.5)).toFixed(2)+')';x.fillRect(Math.round(p[0]),Math.round(p[1]),major?2:1,1);}
  /* range rings on the ship's plane at 2, 4 and 6 LY, so distance reads at a glance */
  /* map rework: one faint ring at scan reach instead of three rulers; a scale bar in the corner does the measuring */
  const rings=[];if(choose&&!S.engaged){const c0=spShipPos(),r=RM.scanReach(R,SP.mode),n=Math.round(40*r);for(let i=0;i<n;i+=3){const t=i/n*Math.PI*2,q=P([c0[0]+Math.cos(t)*r,c0[1]+Math.sin(t)*r,0]);x.fillStyle='rgba('+peri+',.28)';x.fillRect(Math.round(q[0]),Math.round(q[1]),1,1);}}
  /* dust drifting through the volume */
  SCA.dust.forEach(q=>{q[0]-=dt*.25;if(q[0]<-10)q[0]+=20;const p=P(q);x.fillStyle='rgba(200,210,240,'+(.12+.2*q[3]).toFixed(2)+')';x.fillRect(Math.round(p[0]),Math.round(p[1]),1,1);});
  /* the facing the ship shows: it turns smoothly toward where the nose really is, with thruster puffs while it swings */
  const dcard=S.engaged&&S.dest&&/^c\d$/.test(S.dest.id)?R.cards[+S.dest.id.slice(1)]:null,shipNow=spShipPos();
  const nose=dcard&&dcard.p?spUnit(dcard.p.map((v,i)=>v-shipNow[i])):spNose();if(!SCA.disp)SCA.disp=nose.slice();
  /* while you pick a destination the ship turns its nose toward it (just the picture: the scan heading stays put) */
  const pk=!dcard&&R.phase==='choose'?(S.homeSel&&/^c\d$/.test(S.homeSel)?+S.homeSel.slice(1):SP.prev!=null?SP.prev:null):null,pc=pk!=null?R.cards[pk]:null;
  const face=pc&&pc.p?spUnit(pc.p.map((v,i)=>v-shipNow[i])):nose;
  /* chase cam: under way the camera eases in behind the ship, until you touch it */
  /* a new passage: dissolve through black instead of snapping */
  if(SCA.pass!==R.sector*10+R.passage){if(SCA.pass!=null){SCA.fadeT=now;SP.zoom=null;}SCA.pass=R.sector*10+R.passage;}
  {const a=spAng(SCA.disp,face);if(a>0.5){const t=Math.min(1,dt*3.2);SCA.disp=spUnit(SCA.disp.map((v,i)=>v+(face[i]-v)*t));if(Math.random()<0.6)SCA.puffs.push({p:spShipPos().map((v,i)=>v+(Math.random()-.5)*.5),t:0});}else SCA.disp=nose.slice();}
  const aim=spAim(),turning=choose&&!SP.anim&&spAng(nose,aim)>1,ship=spShipPos(),O=P(ship);
  /* cones: dithered; the planned facing in salmon; a pulse rides out through the cone while scanning */
  const cone=(dir,mode,frac,rgb,a)=>{const ax=spUnit(dir),reach=RM.scanReach(R,mode)*frac,kk=Math.tan(RM.SCAN_HALF[mode]*Math.PI/180),u=Math.abs(ax[2])>0.5?[1,0,0]:[0,0,1];
    const v1=spUnit([ax[1]*u[2]-ax[2]*u[1],ax[2]*u[0]-ax[0]*u[2],ax[0]*u[1]-ax[1]*u[0]]),v2=[ax[1]*v1[2]-ax[2]*v1[1],ax[2]*v1[0]-ax[0]*v1[2],ax[0]*v1[1]-ax[1]*v1[0]];
    const ring=[];for(let i=0;i<28;i++){const t=i/28*Math.PI*2;ring.push(P(ax.map((q,j)=>ship[j]+(q+kk*(Math.cos(t)*v1[j]+Math.sin(t)*v2[j]))*reach/Math.hypot(1,kk))));}
    x.fillStyle=saPat(x,rgb,a);x.beginPath();x.moveTo(O[0],O[1]);ring.forEach(q=>x.lineTo(q[0],q[1]));x.closePath();x.fill();
    for(let i=0;i<ring.length;i++)saLine(x,ring[i],ring[(i+1)%ring.length],'rgba('+rgb+','+Math.min(1,.25+a*4)+')',2);
    [0,7,14,21].forEach(i=>saLine(x,O,ring[i],'rgba('+rgb+','+Math.min(1,.15+a*3)+')',3));return ring;};
  if(choose&&!S.engaged){
    if(SP.anim){const t=clamp((now-SP.anim.t0)/800,0,1);cone(SP.anim.dir,SP.anim.mode,1,blue,.12);const ring=cone(SP.anim.dir,SP.anim.mode,Math.max(.05,t),blue,.0);ring.forEach(q=>{x.fillStyle='rgba(220,255,250,'+(1-t*.6).toFixed(2)+')';x.fillRect(Math.round(q[0]),Math.round(q[1]),2,2);});}
    else if(SP.cone){if(turning)cone(aim,SP.mode,1,sal,.08);cone(nose,SP.mode,1,blue,turning?.05:.09);}
    else if(turning)cone(aim,SP.mode,1,sal,.05);
  }
  /* empty scans leave a small X */
  (R.scanMarks||[]).forEach(p=>{const q=P(p);const cx=Math.round(q[0]),cy=Math.round(q[1]);x.fillStyle='rgba('+peri+',.7)';for(let i=-2;i<=2;i++){x.fillRect(cx+i,cy+i,1,1);x.fillRect(cx+i,cy-i,1,1);}});
  /* gate bearing (Operations perk) */
  if(R.gateDir&&R.passage>=3&&R.passage<RM.guardianAt(R)&&RM.perk(R,'gateBearing'))saLine(x,O,P(R.gateDir.map(q=>q*9)),'rgba('+spHex('yellow')+',.7)',3);
  /* the course line to a planned or engaged destination */
  const sel=S.homeSel&&/^c\d$/.test(S.homeSel)?+S.homeSel.slice(1):SP.prev!=null&&!S.engaged?SP.prev:null,dest=S.dest&&/^c\d$/.test(S.dest.id)?+S.dest.id.slice(1):null;
  if(choose&&(sel!=null||dest!=null)){const ix=dest!=null?dest:sel,cc=R.cards[ix];if(cc&&cc.p&&cc.found)saLine(x,O,P(cc.p),'rgba('+spHex('orange')+',.95)',2);}
  /* contacts: drop line to the floor, then an icon by type (hostiles use their combat sprite) */
  const shown=new Set(SP.anim?SP.anim.hits.slice(0,SP.anim.shown).map(h=>h.ix):[]),pending=new Set(SP.anim?SP.anim.hits.slice(SP.anim.shown).filter(h=>!h.identified).map(h=>h.ix):[]);
  const hv=[];
  /* the sector so far (navigation pass): the route flown, places visited and places passed by, and the Rearguard behind you */
  {const o=R.origin||[0,0,0],toL=w=>[w[0]-o[0],w[1]-o[1],w[2]-o[2]],tr=(R.trail||[]).map(toL);
   for(let i=1;i<tr.length;i++)saLine(x,P(tr[i-1]),P(tr[i]),'rgba(255,205,117,.26)',1);
   tr.forEach((t,i)=>{if(!i||i===tr.length-1)return;const q=P(t);x.fillStyle='rgba(255,205,117,.45)';x.fillRect(Math.round(q[0]),Math.round(q[1]),1,1);});
   (R.world||[]).forEach(nd=>{const l=toL(nd.w),q=P(l);if(q[0]<-20||q[1]<-20||q[0]>LW+20||q[1]>LH+20)return;const vis=nd.state==='visited';
     x.globalAlpha=vis?.45:.6;saIcon(x,spIcon(nd),Math.round(q[0]),Math.round(q[1]),vis?'rgb(120,130,150)':'rgb('+saRGB(nd.id?spCol(nd):'lav').join(',')+')',vis?'#c0c8d8':'#ffffff');x.globalAlpha=1;
     if(vis){x.fillStyle='rgba(255,205,117,.7)';x.fillRect(Math.round(q[0])+5,Math.round(q[1])-6,2,2);}
     hv.push({x:q[0],y:q[1],key:'w'+nd.w.join(','),t:r2U(nd.type)+(vis?' · VISITED':' · PASSED BY')+' · '+fmt(Math.hypot(l[0]-ship[0],l[1]-ship[1],l[2]-ship[2]))+' LY',col:'rgb(170,180,200)'});});
   /* the Rearguard, drawn behind you: the closer threat gets to the next intercept mark, the closer it sits */
   if(!R.intercept&&R.phase!=='fight'&&!R.over){const mk=RM.MARKS?RM.MARKS:[25,50,75],nx=mk.find((m,i)=>i>=(R.marks||0)&&m>R.threat),gap=nx!=null?nx-R.threat:Math.max(0,100-R.threat),dd=clamp(gap/25*8,.8,9),sp=spShipPos(),pv=tr.length>1?tr[tr.length-2]:null,bk=pv?spUnit([sp[0]-pv[0],sp[1]-pv[1],sp[2]-pv[2]]):null,gd=bk&&isFinite(bk[0])&&Math.hypot(sp[0]-pv[0],sp[1]-pv[1])>.3?bk:(R.gateDir||[1,0,0]),rp=[sp[0]-gd[0]*dd,sp[1]-gd[1]*dd,sp[2]-gd[2]*dd+.6],q=P(rp);
     const pu=(Math.sin(now/260)+1)/2;x.fillStyle='rgba(240,80,110,'+(.25+pu*.35).toFixed(2)+')';x.fillRect(Math.round(q[0])-2,Math.round(q[1])-2,5,5);x.fillStyle='#f0506e';x.fillRect(Math.round(q[0])-1,Math.round(q[1])-1,3,3);
     hv.push({x:q[0],y:q[1],key:'rg',t:hunterU()+' · '+fmt(dd)+' LY'+(nx!=null?' · INTERCEPT AT '+nx+'%':''),col:'rgb('+spHex('salmon')+')'});}}
  const list=choose?R.cards.map((cc,ix)=>({cc,ix})).filter(o=>o.cc.p&&o.cc.found&&!pending.has(o.ix)&&(!S.engaged||o.ix===dest)):[],labels=[],nums=[];
  list.sort((a,b)=>P(a.cc.p)[2]-P(b.cc.p)[2]).forEach(({cc,ix})=>{
    const q=P(cc.p),B=P([cc.p[0],cc.p[1],0]),col='rgb('+saRGB(cc.id?spCol(cc):'lav').join(',')+')';
    saLine(x,q,B,'rgba('+peri+',.2)',2);x.fillStyle='rgba('+peri+',.35)';x.fillRect(Math.round(B[0]),Math.round(B[1]),1,1);
    const cx=Math.round(q[0]),cy=Math.round(q[1]);
    if(!cc.id){const on=Math.floor(now/450+ix)%2===0;x.fillStyle=on?col:'rgba(154,166,204,.5)';x.fillRect(cx-1,cy-1,3,3);const g=SCA_GLYPH[spBlipName(cc)];if(g)saIcon(x,g,cx,cy-5,col,col);}
    else if(cc.foe&&(cc.type==='contact'||cc.type==='guardian')){let art=null;try{art=mdCanvas(r2ArtDef(cc.foe),now);}catch(_){}
      if(art){const w=cc.type==='guardian'?40:30,h=Math.round(w*art.height/art.width);x.imageSmoothingEnabled=false;x.drawImage(art,cx-w/2,cy-h/2,w,h);}else{x.fillStyle=col;x.fillRect(cx-2,cy-2,5,5);}
      x.fillStyle=col;x.fillRect(cx-1,cy+7,3,1);}
    else saIcon(x,spIcon(cc),cx,cy,col,'#ffffff');
    nums.push([cx,cy,cc]);
    if(shown.has(ix)){x.strokeStyle='rgba(220,255,250,.8)';x.strokeRect(cx-7.5,cy-7.5,15,15);}
    if(sel===ix||dest===ix){const b=Math.floor(now/300)%2?9:10;x.fillStyle='#ffd27a';[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy])=>{x.fillRect(cx+sx*b-(sx>0?2:0),cy+sy*b,3,1);x.fillRect(cx+sx*b,cy+sy*b-(sy>0?2:0),1,3);});}
    {const nm=cc.id?r2NodeName(cc,ix,R.cards):spBlipName(cc),dd=S.engaged&&ix===dest?Math.max(0,S.distLeft):cc.d,w2=S.warpSet>=1?S.warpSet:Math.min(6,maxWarp());
     hv.push({x:cx,y:cy,key:'c'+ix,ix,t:nm+' · '+fmt(dd)+' LY'+(S.engaged?'':' · '+fmtEta(dd/Math.max(.001,r2V(w2)))+' · '+r2FoldCost(cc,w2)+' LUM'),col,keep:sel===ix||dest===ix,short:nm+' '+fmt(dd)+' LY'});}
  });
  /* the Rearguard: a red arrow with a comet tail, closing from aft */
  if(R.intercept&&R.intercept.p&&!R.over){const q=P(R.intercept.p),pu=.5+.5*Math.sin(now/200),dx=O[0]-q[0],dy=O[1]-q[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;
    for(let i=1;i<14;i++){x.fillStyle='rgba('+sal+','+(.5-i*.035).toFixed(2)+')';x.fillRect(Math.round(q[0]-ux*i*2),Math.round(q[1]-uy*i*2),2,2);}
    x.fillStyle='rgb('+sal+')';for(let i=0;i<5;i++)for(let j=-i;j<=i;j++)x.fillRect(Math.round(q[0]+ux*(4-i)-uy*j),Math.round(q[1]+uy*(4-i)+ux*j),1,1);
    x.globalAlpha=pu*.5;x.strokeStyle='rgb('+sal+')';x.strokeRect(Math.round(q[0])-8.5,Math.round(q[1])-8.5,17,17);x.globalAlpha=1;
    labels.push({x:q[0],y:q[1],t:hunterU()+' · INBOUND',col:'rgb('+sal+')',bold:1});hv.push({x:q[0],y:q[1],key:'ri',t:hunterU()+' · INBOUND · REACHES YOU ON YOUR NEXT SCAN OR FOLD',col:'rgb('+sal+')'});}
  /* fold trail while under way */
  /* thruster puffs */
  SCA.puffs=SCA.puffs.filter(f=>(f.t+=dt)<0.6);SCA.puffs.forEach(f=>{const q=P(f.p);x.fillStyle='rgba(220,230,255,'+(0.6-f.t).toFixed(2)+')';x.fillRect(Math.round(q[0]+(f.t*14)*(Math.random()-.5)),Math.round(q[1]+(f.t*14)*(Math.random()-.5)),1,1);});
  /* the ghost of a planned turn, then the ship itself, then its engine glow */
  /* playtest: the ship is the combat sprite (same design and scale feel), drawn at full resolution after the up-scale, turned to its heading */
  const pfArt=(()=>{try{return mdCanvas(r2ArtDef('pf'),now);}catch(_){return null;}})();
  const drawShip=(dir,alpha)=>{
    const A=P(ship),B=P(ship.map((v,j)=>v+dir[j]*.8)),dx=(B[0]-A[0])*k,dy=(B[1]-A[1])*k,ang=Math.atan2(dy,dx),f0=Math.max(1e-6,A[2]*.8*k),fore=clamp(Math.hypot(dx,dy)/f0,.3,1);
    const L=clamp(H*.13,60*d,170*d),cx=A[0]*k,cy=A[1]*k;
    if(!pfArt){X.fillStyle='rgb('+spHex('peach')+')';X.fillRect(cx-3*d,cy-3*d,6*d,6*d);return;}
    /* centre on the drawn hull, not the canvas (measured once per art size) */
    let bb=SCA.pfBox;if(!bb||bb.k!==pfArt.width+'x'+pfArt.height){try{const g=pfArt.getContext('2d').getImageData(0,0,pfArt.width,pfArt.height).data;let x0=1e9,x1=-1,y0=1e9,y1=-1;for(let yy=0;yy<pfArt.height;yy++)for(let xx=0;xx<pfArt.width;xx++)if(g[(yy*pfArt.width+xx)*4+3]>40){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(yy<y0)y0=yy;if(yy>y1)y1=yy;}
      if(x1>=0)bb=SCA.pfBox={k:pfArt.width+'x'+pfArt.height,x0,x1,y0,y1};}catch(_){}}
    const sw=bb?bb.x1-bb.x0+1:pfArt.width,sh=bb?bb.y1-bb.y0+1:pfArt.height,w=L,h=L*sh/sw;
    X.save();X.globalAlpha=alpha;X.imageSmoothingEnabled=false;X.translate(cx,cy);X.rotate(ang);if(Math.cos(ang)<0)X.scale(1,-1);X.scale(fore,1);
    X.drawImage(pfArt,bb?bb.x0:0,bb?bb.y0:0,sw,sh,-w/2,-h/2,w,h);X.restore();
    return {ang,len:w*fore*.5,cx,cy};
  };
  X.imageSmoothingEnabled=false;X.drawImage(SCA.buf,0,0,W,H);
  if(turning&&SP.ptr&&SP.ptr.moved&&SP.drag==='helm')drawShip(aim,.35);   /* the planned-turn ghost only while you steer by dragging */
  {const sp=drawShip(SCA.disp,1);
   /* engine glow; a short streak while folding */
   if(sp){const ux=Math.cos(sp.ang),uy=Math.sin(sp.ang),ex=sp.cx-ux*sp.len,ey=sp.cy-uy*sp.len,n=S.engaged&&S.warpEff>=1?9:2;
     for(let i=0;i<n;i++){X.fillStyle='rgba(255,'+(170+i*8)+',90,'+(.9-i*.09).toFixed(2)+')';const s2=(i?2:3)*d;X.fillRect(Math.round(ex-ux*i*3*d-s2/2),Math.round(ey-uy*i*3*d-s2/2),s2,s2);}}}
  X.font=cfont(13*d,1);X.textBaseline='middle';
  const boxes=[];
  const lab=(px,py,t,col,bold)=>{const w=X.measureText(t).width;let lx=px*k+14*d,ly=clamp(py*k,14*d,H-30*d);if(lx+w>W-10*d)lx=px*k-14*d-w;lx=clamp(lx,10*d,W-10*d-w);for(let i=0;i<6&&boxes.some(b=>lx<b[0]+b[2]&&lx+w>b[0]&&Math.abs(ly-b[1])<16*d);i++)ly+=16*d;boxes.push([lx,ly,w]);
    X.fillStyle='rgba(4,7,14,.72)';X.fillRect(lx-4*d,ly-8*d,w+8*d,16*d);X.fillStyle=col;X.fillText(t,lx,ly);};
  /* the number on the card, beside the place it stands for */
  if(choose&&!S.engaged){const at=[];nums.forEach(([nx,ny,cc])=>{const t=String(R.cards.filter(q=>!q.p||q.found).indexOf(cc)+1),px2=nx*k-20*d;let py2=ny*k-15*d;while(at.some(q=>Math.abs(q[0]-px2)<17*d&&Math.abs(q[1]-py2)<18*d))py2-=18*d;at.push([px2,py2]);X.fillStyle='rgba(4,7,14,.85)';X.fillRect(px2-8*d,py2-9*d,16*d,17*d);X.font=cfont(16*d,1);X.textAlign='center';X.fillStyle='#ffcd75';X.fillText(t,px2,py2);X.textAlign='left';X.font=cfont(13*d,1);});}
  hv.push({x:O[0],y:O[1],key:'ship',t:'PATHFINDER'+(S.engaged?' · UNDER WAY · '+fmt(Math.max(0,S.distLeft))+' LY TO GO':''),col:'rgb('+spHex('peach')+')',r:12});
  /* hover: the nearest thing under the pointer, within a few pixels */
  let hov=null;if(SP.mouse&&SP.mouse.c===c){const mx=SP.mouse.x/k,my=SP.mouse.y/k;let bd=9;hv.forEach(h=>{const dd=Math.hypot(h.x-mx,h.y-my)*(h.r?.6:1);if(dd<bd){bd=dd;hov=h;}});}
  c.style.cursor=hov&&hov.ix!=null&&choose&&!S.engaged?'pointer':SP.ptr&&SP.ptr.moved?'grabbing':'grab';
  {const hk=hov&&hov.ix!=null?hov.ix:null;if(SCA.hovIx!==hk){SCA.hovIx=hk;$$('#mc-hint .dc').forEach(b=>b.classList.toggle('hot',+b.dataset.ix===hk));}}
  labels.forEach(l=>lab(l.x,l.y,l.t,l.col,l.bold));
  hv.forEach(h=>{if(h.keep&&h!==hov)lab(h.x,h.y,h.short,h.col);});
  if(hov){X.font=cfont(13*d,1);lab(hov.x,hov.y,hov.t,hov.col,1);}
  /* scale bar: two light years at the ship's depth */
  {const f2=P(ship)[2]*k*2;if(f2>8*d&&f2<W*.45){const bx=W-14*d-f2,by=H-34*d;X.fillStyle='rgba(148,176,194,.75)';X.fillRect(bx,by,f2,1*d);X.fillRect(bx,by-4*d,1*d,9*d);X.fillRect(bx+f2-1*d,by-4*d,1*d,9*d);X.font=cfont(11*d);X.textAlign='right';X.fillText('2 LY',W-14*d,by-8*d);X.textAlign='left';X.font=cfont(13*d,1);}}
  if(R.gateDir&&R.passage>=3&&R.passage<RM.guardianAt(R)&&RM.perk(R,'gateBearing')){const g=P(R.gateDir.map(q=>q*9));lab(g[0],g[1],'GATE BEARING','rgb('+spHex('yellow')+')');}
  X.fillStyle='rgba(0,0,0,.10)';for(let yy=0;yy<H;yy+=3*d)X.fillRect(0,yy,W,1*d);
  const vg=X.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.45)');X.fillStyle=vg;X.fillRect(0,0,W,H);
  X.font=cfont(12*d);X.fillStyle='rgba(200,206,230,.75)';X.textBaseline='alphabetic';
  {const hz=RM.hazard(R);X.fillText('SECTOR '+R.sector+' OF 5'+(hz?' · HAZARD: '+r2U(hz.name):''),12*d,H-12*d);}
  if(!choose){const hz=RM.hazard(R),l=X.measureText('SECTOR 5 OF 5'+(hz?' · HAZARD: '+r2U(hz.name):'')).width,t=r2PhaseText();X.textAlign='right';X.fillText(t,W-12*d,H-(l+X.measureText(t).width+40*d>W?30:12)*d);X.textAlign='left';}
  if(SCA.fadeT&&now-SCA.fadeT<650){const u=(now-SCA.fadeT)/650;X.fillStyle='rgba(8,10,22,'+(1-u).toFixed(3)+')';X.fillRect(0,0,W,H);}
}
