/* ===== What a place on the chart is called, coloured and drawn as, and where the ship is. The chart itself is ui-chart.js,
   the scan rules are in run-map.js. ===== */
const SP={anim:null};
const SP_TCOL={contact:'salmon',guardian:'salmon',wreck:'lav',outpost:'blue',shop:'blue',anomaly:'violet',trace:'salmon',gate:'yellow'};
/* encounters are one card type with a kind: each kind has its own colour and its own icon (SCA_ICON), the same on the map, the cards and the encounter window */
const SP_KCOL={anomaly:'violet',distress:'peach',colony:'green',signal:'peri',person:'orange'};
const spCol=c=>(c.type==='anomaly'&&SP_KCOL[c.kind])||SP_TCOL[c.type]||'orange';
const spIcon=c=>(c.type==='anomaly'&&SCA_ICON[c.kind])||SCA_ICON[c.type]||SCA_ICON.wreck;
const SP_CLS={contact:'ENERGY SIGNATURE',guardian:'ENERGY SIGNATURE',outpost:'ENERGY SIGNATURE',shop:'ENERGY SIGNATURE',gate:'ENERGY SIGNATURE',wreck:'MASS READING',anomaly:'FAINT SIGNAL',trace:'FAINT SIGNAL'};
const spUnit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
const spAng=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])))*180/Math.PI;
function spNose(){const R=R2.R;return (R&&R.nose)||[1,0,0];}
function spBlipName(c){return SP_CLS[c.type]||'CONTACT';}
/* where the ship is drawn: the centre, or partway along the fold line while under way */
function spShipPos(){
  const R=R2.R;if(!S.engaged||!S.dest||!/^c\d$/.test(S.dest.id)){const o=R&&R.origin,p=R&&R.pos;return o&&p?[p[0]-o[0],p[1]-o[1],p[2]-o[2]]:[0,0,0];}   /* after arriving the ship stays where it stopped (saved with the Run) until the next passage */
  const c=R.cards[+S.dest.id.slice(1)];if(!c||!c.p)return [0,0,0];
  const t=clamp(1-S.distLeft/Math.max(.01,S.distTotal),0,1);return c.p.map(x=>x*t);
}
function spHex(n){const v=(COL[n]||'#ffffff').replace('#','');const h=v.length===3?v.split('').map(q=>q+q).join(''):v;return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)].join(',');}
