/* ==== PART ICONS: 24 by 24 pixel art for every part in run-parts.js, drawn in code ====
   r2PartIcon(partId) gives a cached, outlined 24x24 canvas to draw with. r2PartEl(partId, px) gives a sized <canvas> for the page.
   Each drawing is a list of blocks, "x y w h colour", painted in order. Letters are Sweetie-16; T is the part's team colour,
   U its lighter tint, so a team reads at a glance. Lances are barrels, tubes are launchers with something in them. */
const PI_PAL={k:'#1a1c2c',d:'#333c57',g:'#566c86',s:'#94b0c2',w:'#f4f4f4',b:'#41a6f6',B:'#3b5dc9',n:'#29366f',c:'#73eff7',o:'#ef7d57',r:'#b13e53',y:'#ffcd75',G:'#38b764',l:'#a7f070',t:'#257179',v:'#a99bff',p:'#5d275d'};
const PI_TEAM={storm:['#73eff7','#f4f4f4','#41a6f6'],ember:['#ef7d57','#ffcd75','#b13e53'],ghost:['#a99bff','#f4f4f4','#5d275d'],bulwark:['#a7f070','#f4f4f4','#38b764']};
const PI_STD=['#41a6f6','#73eff7','#3b5dc9'];
const r2PartCol=id=>{const p=window.RunParts&&RunParts.byId[id];return p&&p.team?PI_TEAM[p.team][0]:'#94b0c2';};
/* shared pieces */
const PI_GUN='1 8 8 9 g,1 8 8 2 s,1 15 8 2 d,3 17 4 3 d,3 17 1 3 g',PI_TUBE='2 7 13 10 g,2 7 13 2 s,2 15 13 2 d,2 9 1 6 d,5 7 2 10 d,5 7 2 2 g,4 17 3 3 d,11 17 3 3 d';
const PI_CAGE='4 2 16 3 g,4 2 16 1 s,4 19 16 3 g,4 21 16 1 d,6 5 2 14 d,16 5 2 14 d,6 5 1 14 g,17 5 1 14 g';
const PI_BELL='11 5 10 14 g,11 5 10 2 s,11 17 10 2 d,14 7 2 10 d,18 7 1 10 d,8 7 3 10 s,8 15 3 2 g,5 6 3 12 g,5 6 3 2 s,5 16 3 2 d';
const PI_ART={
  /* ---- weapons: lances ---- */
  'w.lance':PI_GUN+',3 5 4 3 s,3 5 4 1 w,9 10 10 4 s,9 10 10 1 w,9 13 10 1 g,12 9 2 6 g,16 9 1 6 g,19 8 3 8 g,20 9 2 6 b,21 10 1 4 c,3 11 4 2 b,3 11 1 1 w',
  'w.arc':PI_GUN+',3 11 4 2 T,9 5 9 3 s,9 5 9 1 w,9 7 9 1 g,9 16 9 3 s,9 18 9 1 g,7 6 2 4 g,7 15 2 4 g,18 4 4 5 T,18 15 4 5 T,19 5 2 2 w,19 17 2 2 w,20 9 1 2 w,18 11 3 1 T,18 12 1 1 w,17 12 2 1 T,19 13 2 1 w,20 13 1 2 T,9 11 5 2 T,10 11 1 2 w,12 11 1 2 w',
  'w.scorch':PI_GUN+',3 11 4 2 T,9 9 8 6 d,9 9 8 1 g,9 6 2 12 T,9 6 2 2 y,12 6 2 12 T,12 6 2 2 y,15 5 2 14 r,15 5 2 2 T,17 7 3 10 T,17 7 3 1 y,18 9 3 6 y,20 10 3 4 w',
  'w.needle':'1 9 7 7 g,1 9 7 2 s,1 14 7 2 d,2 16 3 3 d,3 6 3 3 s,3 6 3 1 w,3 11 3 2 T,8 11 15 2 s,8 11 15 1 w,9 9 2 6 T,9 9 2 1 U,13 10 2 4 T,17 10 1 4 T,21 11 2 2 U',
  'w.heavy':'1 4 7 16 g,1 4 7 2 s,1 17 7 3 d,2 7 5 2 k,2 12 5 2 k,2 7 4 2 T,2 12 3 2 T,8 7 10 10 s,8 7 10 2 w,8 15 10 2 g,10 5 3 14 T,10 5 3 1 U,10 16 3 3 G,17 3 5 18 g,17 3 5 2 s,17 19 5 2 d,17 5 1 14 s,19 7 3 10 k,20 8 2 8 T,21 10 1 4 w',
  /* ---- weapons: tubes ---- */
  'w.torp':'1 7 13 10 g,1 7 13 2 s,1 15 13 2 d,1 9 1 6 d,4 7 2 10 d,4 7 2 2 g,3 17 3 3 d,10 17 3 3 d,14 6 2 12 s,14 6 2 2 w,14 16 2 2 g,16 9 4 6 w,16 13 4 2 s,20 10 2 4 r,16 9 1 6 r,8 10 5 4 k,8 11 4 2 y',
  'w.ion':PI_TUBE+',15 8 1 8 d,9 10 5 4 k,9 11 4 2 T,17 7 4 10 T,16 8 6 8 T,16 9 1 6 b,17 15 4 1 b,18 9 3 4 w,15 5 2 1 w,21 4 1 2 T,22 18 1 2 w,17 19 2 1 T,20 11 3 1 U',
  'w.burn':PI_TUBE+',15 8 2 8 r,8 9 6 6 k,9 11 4 3 T,10 9 2 3 T,10 12 2 2 y,17 9 3 6 T,18 8 2 2 T,19 14 2 2 T,17 10 3 4 y,20 10 2 3 T,17 11 3 2 w,21 7 1 2 T,20 5 1 2 y',
  'w.seek':'2 19 17 2 d,2 19 17 1 g,5 16 2 3 g,14 16 2 3 g,4 9 13 6 s,4 9 13 1 w,4 14 13 1 g,1 6 5 3 T,1 15 5 3 T,2 11 2 2 y,1 11 1 2 w,8 9 2 6 T,17 9 2 6 T,19 10 2 4 T,18 11 2 2 w,16 3 6 1 T,21 3 1 4 T,16 3 1 2 T',
  'w.flak':'3 3 18 18 g,3 3 18 2 s,3 19 18 2 d,3 5 1 14 s,20 5 1 14 d,5 6 6 6 T,13 6 6 6 T,5 13 6 6 T,13 13 6 6 T,6 7 4 4 k,14 7 4 4 k,6 14 4 4 k,14 14 4 4 k,7 8 2 2 w,15 8 2 2 y,7 15 2 2 y,15 15 2 2 w,5 11 6 1 G,13 11 6 1 G,5 18 6 1 G,13 18 6 1 G',
  /* ---- reactors ---- */
  'react.std':PI_CAGE+',9 7 6 10 T,7 9 10 6 T,8 8 8 8 T,9 9 6 6 U,10 10 4 4 w,8 15 8 1 V,9 16 6 1 V',
  'react.storm':PI_CAGE+',9 7 6 10 b,7 9 10 6 b,8 8 8 8 T,10 9 4 6 w,9 10 6 4 w,3 6 2 3 T,1 9 3 2 T,3 11 2 3 w,2 14 2 3 T,19 6 2 3 T,20 9 3 2 T,19 11 2 3 w,20 14 2 3 T,11 5 2 2 w,11 17 2 2 w',
  'react.ember':'3 5 18 16 g,3 5 18 2 s,3 19 18 2 d,5 1 4 4 d,5 1 4 1 g,15 1 4 4 d,15 1 4 1 g,6 2 2 1 T,16 2 2 1 T,6 8 12 10 k,7 13 10 5 r,7 11 2 4 T,10 9 3 6 T,14 10 2 5 T,8 14 8 4 T,8 15 3 3 y,12 13 3 5 y,9 17 6 1 w,6 8 12 1 d,4 12 1 2 y,19 12 1 2 y',
  /* ---- shields ---- */
  'sh.std':'2 8 6 9 g,2 8 6 2 s,2 15 6 2 d,8 10 2 5 s,4 11 2 3 T,11 7 2 2 T,12 9 2 2 T,13 11 2 3 T,12 14 2 2 T,11 16 2 2 T,14 3 3 2 T,16 5 2 2 T,18 7 2 3 T,19 10 2 5 U,18 15 2 3 T,16 18 2 2 T,14 20 3 2 T',
  'sh.storm':'1 8 6 9 g,1 8 6 2 s,1 15 6 2 d,7 10 2 5 s,3 11 2 3 T,13 2 4 2 T,16 4 3 2 T,18 6 3 3 T,20 9 2 7 U,18 16 3 3 T,16 19 3 2 T,13 21 4 1 T,13 6 3 3 w,11 9 4 2 w,10 11 7 2 w,14 13 3 2 w,12 15 3 2 w,11 17 2 2 w,14 6 2 1 T,16 11 1 2 T',
  'sh.wall':'4 2 16 11 g,5 13 14 3 g,7 16 10 3 g,9 19 6 2 g,11 21 2 1 g,4 2 16 2 s,4 4 2 9 s,18 4 2 9 d,17 13 2 3 d,15 16 2 3 d,7 5 10 8 T,8 13 8 2 T,10 15 4 2 T,11 17 2 1 T,7 5 10 1 U,7 5 1 7 U,11 6 2 10 G,8 9 8 2 G',
  /* ---- plating ---- */
  'pl.std':'2 3 14 12 g,2 3 14 2 s,2 13 14 2 d,4 6 1 1 w,13 6 1 1 w,4 11 1 1 w,13 11 1 1 w,8 9 14 12 s,8 9 14 2 w,8 19 14 2 g,10 12 1 1 d,19 12 1 1 d,10 17 1 1 d,19 17 1 1 d',
  'pl.wall':'1 2 13 10 g,1 2 13 1 s,1 11 13 1 d,3 4 1 1 w,5 6 13 10 s,5 6 13 1 w,5 15 13 1 g,7 8 1 1 d,9 10 13 12 T,9 10 13 2 U,9 20 13 2 G,11 13 1 1 G,19 13 1 1 G,11 18 1 1 G,19 18 1 1 G,14 13 3 6 G,13 15 5 2 G',
  'pl.ember':'3 3 18 18 g,3 3 18 2 s,3 19 18 2 d,3 5 1 14 s,20 5 1 14 d,5 6 1 1 w,18 6 1 1 w,5 17 1 1 w,18 17 1 1 w,14 3 3 4 T,12 6 4 3 T,10 8 4 3 T,11 11 4 3 T,9 13 4 3 T,8 15 3 6 T,15 12 3 2 T,17 13 4 2 T,4 10 6 2 T,15 3 1 4 y,13 7 2 1 y,11 9 2 1 y,12 12 2 1 w,10 14 2 1 y,9 16 1 5 y,15 12 2 1 y,7 10 3 1 y,8 21 3 2 y',
  /* ---- drives: the bell faces aft, to the left ---- */
  'drive.std':PI_BELL+',2 8 3 8 T,1 10 3 4 U,2 11 2 2 w,17 8 1 1 w',
  'drive.storm':PI_BELL+',2 9 3 6 T,2 11 2 2 w,12 3 2 18 T,16 3 2 18 T,20 3 2 18 T,12 3 2 2 w,16 3 2 2 w,20 3 2 2 w,14 4 2 1 b,18 4 2 1 b,14 19 2 1 b,18 19 2 1 b',
  'drive.ember':'13 5 9 14 g,13 5 9 2 s,13 17 9 2 d,16 7 2 10 d,19 7 1 10 r,10 6 3 12 s,10 16 3 2 g,8 5 2 14 r,8 5 2 2 T,5 6 3 12 T,3 8 2 9 T,1 7 2 2 T,1 11 2 3 T,2 16 1 2 T,5 8 3 8 y,3 10 2 4 y,6 10 2 4 w',
  'drive.ghost':'10 4 12 16 d,10 4 12 2 g,10 18 12 2 k,8 6 2 12 g,6 8 2 8 g,5 9 1 6 d,12 7 8 2 T,12 11 8 2 T,12 15 8 2 T,18 7 2 2 p,18 11 2 2 p,18 15 2 2 p,3 10 2 1 T,2 13 2 1 T,1 11 1 1 U',
  /* ---- thrusters ---- */
  'thr.std':'7 9 10 7 g,7 9 10 2 s,7 14 10 2 d,10 5 4 4 s,10 5 1 4 w,8 4 8 1 g,10 16 4 3 s,8 19 8 1 g,11 11 2 2 b,9 1 6 3 y,10 1 4 2 w,9 20 6 2 y,10 21 4 1 w',
  'thr.ghost':'9 9 6 6 g,9 9 6 2 s,11 11 2 2 T,10 6 4 3 s,10 15 4 3 g,6 10 3 4 s,15 10 3 4 g,8 5 8 1 d,8 18 8 1 d,5 8 1 8 d,18 8 1 8 d,9 2 6 3 T,10 1 4 2 U,9 19 6 3 T,10 21 4 1 U,2 9 3 6 T,1 10 2 4 U,19 9 3 6 T,21 10 1 4 U',
  'thr.wall':'10 5 4 14 s,10 5 1 14 w,13 5 1 14 g,9 1 6 2 g,8 2 2 4 g,14 2 2 4 g,9 5 6 1 g,6 8 12 2 s,6 8 12 1 w,2 12 3 5 T,19 12 3 5 T,1 13 1 2 T,22 13 1 2 T,4 16 3 3 g,17 16 3 3 g,6 18 12 3 g,6 18 12 1 s,10 20 4 2 d,2 12 3 1 U,19 12 3 1 U',
  /* ---- sensors ---- */
  'sen.std':'9 17 6 4 g,6 20 12 2 d,6 20 12 1 g,11 12 2 6 s,2 4 3 3 s,4 7 3 3 s,6 9 4 3 s,9 10 6 3 s,14 9 4 3 s,17 7 3 3 s,19 4 3 3 s,3 4 1 2 w,5 7 1 2 w,11 4 2 7 g,10 1 4 4 T,11 2 2 2 U,10 11 4 1 g',
  'sen.storm':'7 18 10 4 g,7 18 10 1 s,7 21 10 1 d,11 7 2 11 s,8 14 8 2 T,8 14 8 1 w,9 11 6 2 T,9 11 6 1 w,9 1 6 6 T,10 2 4 4 w,7 8 10 2 s,3 2 3 2 T,5 4 3 1 w,2 6 2 3 T,4 8 2 2 w,18 2 3 2 T,16 4 3 1 w,20 6 2 3 T,18 8 2 2 w',
  'sen.ghost':'10 1 3 9 p,8 1 2 2 T,8 8 2 2 T,8 3 1 5 T,10 1 3 1 T,10 9 3 1 T,13 3 4 1 T,13 7 4 1 T,17 4 3 1 T,17 6 3 1 T,20 5 2 1 T,11 4 5 3 p,16 5 3 1 p,1 11 3 3 s,1 19 3 3 g,1 14 2 5 g,3 12 6 9 s,3 12 6 1 w,3 20 6 1 g,9 13 5 7 s,9 13 5 1 w,9 19 5 1 g,14 15 4 3 s,14 15 4 1 w,18 16 3 1 s,10 15 3 3 b,10 15 2 1 c,4 15 3 2 d',
  /* ---- cargo bays ---- */
  'bay.std':'2 11 11 10 s,2 11 11 2 w,2 19 11 2 g,6 11 3 10 b,6 11 3 2 c,12 13 1 7 g,12 3 9 8 g,12 3 9 2 s,12 9 9 2 d,15 3 3 8 s,14 13 8 8 y,14 13 8 1 w,14 19 8 2 o,17 13 2 8 o',
  'bay.ember':'4 3 11 2 g,3 5 13 8 d,3 5 13 1 g,5 13 9 2 d,4 4 11 2 T,5 4 8 1 y,15 5 3 2 T,17 7 2 8 T,17 7 1 8 y,1 6 2 3 g,1 6 2 1 s,11 17 12 5 g,11 17 12 1 s,11 21 12 1 d,13 15 8 3 T,14 15 6 1 y,17 14 2 2 w,2 17 7 5 s,2 17 7 1 w,2 21 7 1 g,5 7 4 3 T,6 8 2 2 y',
  'bay.ghost':'2 6 20 15 g,2 6 20 2 s,2 19 20 2 d,2 8 1 11 s,21 8 1 11 d,6 2 12 4 d,6 2 12 1 g,8 4 8 2 k,5 10 14 7 k,6 11 5 3 T,13 11 5 3 T,8 12 2 2 w,14 12 2 2 w,7 14 3 1 T,14 14 3 1 T,11 11 2 2 p,4 18 3 1 T,17 18 3 1 T',
  /* ---- sickbays ---- */
  'sick.std':'8 1 8 3 g,9 2 6 2 k,2 4 20 17 w,2 18 20 3 s,2 4 1 17 s,21 4 1 17 s,10 6 4 12 r,6 10 12 4 r,11 7 2 10 o,7 11 10 2 o',
  'sick.wall':'2 2 2 5 s,7 2 2 5 s,2 2 1 5 w,2 7 7 3 s,2 9 7 1 g,4 10 3 8 s,4 10 1 8 w,3 17 5 5 s,3 17 5 1 w,3 21 5 1 g,5 19 1 1 k,14 7 5 14 G,10 11 13 5 G,14 7 4 13 T,10 11 12 4 T,14 7 4 1 U,10 11 4 1 U',
  'sick.train':'11 2 2 2 w,8 4 8 2 s,5 6 14 2 s,2 8 20 2 s,5 10 14 2 g,8 12 8 1 g,8 4 8 1 w,6 12 12 5 d,6 12 12 1 k,7 13 10 3 B,19 9 1 7 y,18 15 3 4 y,18 18 3 1 o,3 18 13 4 w,3 21 13 1 s,9 18 1 4 r,4 19 4 1 s,11 19 4 1 s'
};
const PI_CACHE={};
function r2PartIcon(id){
  if(PI_CACHE[id])return PI_CACHE[id];
  const c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d',{willReadFrequently:true}),p=window.RunParts&&RunParts.byId[id],C=p&&p.team?PI_TEAM[p.team]:PI_STD;
  const spec=PI_ART[id]||(p&&PI_ART[Object.keys(PI_ART).find(k=>RunParts.byId[k]&&RunParts.byId[k].slot===p.slot)])||'4 4 16 16 g,4 4 16 2 s,4 18 16 2 d,10 7 4 3 w,12 10 2 3 w,11 15 2 2 w';
  spec.split(',').forEach(b=>{const q=b.trim().split(' ');x.fillStyle=q[4]==='T'?C[0]:q[4]==='U'?C[1]:q[4]==='V'?C[2]:PI_PAL[q[4]];x.fillRect(+q[0],+q[1],+q[2],+q[3]);});
  const d=x.getImageData(0,0,24,24).data,on=(i,j)=>i>=0&&j>=0&&i<24&&j<24&&d[(j*24+i)*4+3]>0;x.fillStyle='#0a0c1a';
  for(let j=0;j<24;j++)for(let i=0;i<24;i++)if(!on(i,j)&&(on(i-1,j)||on(i+1,j)||on(i,j-1)||on(i,j+1)))x.fillRect(i,j,1,1);
  return PI_CACHE[id]=c;
}
function r2PartEl(id,px){
  const c=document.createElement('canvas');c.width=c.height=24;c.className='pi';c.dataset.part=id;c.setAttribute('aria-hidden','true');
  if(px){c.style.width=c.style.height=px+'px';}c.getContext('2d').drawImage(r2PartIcon(id),0,0);return c;
}
