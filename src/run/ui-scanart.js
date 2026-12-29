/* ===== Shared pixel-art bits for the chart, the viewer and Science: sector moods, the little icons, dots and lines ===== */
const SCA={pat:{}};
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
function saRand(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296;};}
/* dither pattern for cone fills */
function saPat(x,rgb,a){const k=rgb+'|'+a;if(SCA.pat[k])return SCA.pat[k];const c=document.createElement('canvas');c.width=c.height=2;const q=c.getContext('2d');q.fillStyle='rgba('+rgb+','+a+')';q.fillRect(0,0,1,1);q.fillRect(1,1,1,1);return SCA.pat[k]=x.createPattern(c,'repeat');}
function saIcon(x,rows,cx,cy,col,hi){const n=rows.length,o=Math.floor(n/2);rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const ch=r[i];if(ch==='#'){x.fillStyle=col;x.fillRect(cx-o+i,cy-o+j,1,1);}else if(ch==='+'){x.fillStyle=hi;x.fillRect(cx-o+i,cy-o+j,1,1);}}});}
function saDot(x,px,py,col,s){x.fillStyle=col;x.fillRect(Math.round(px-(s||1)/2),Math.round(py-(s||1)/2),s||1,s||1);}
function saLine(x,A,B,col,gap){const dx=B[0]-A[0],dy=B[1]-A[1],n=Math.max(1,Math.round(Math.hypot(dx,dy)));x.fillStyle=col;for(let i=0;i<=n;i+=(gap||1))x.fillRect(Math.round(A[0]+dx*i/n),Math.round(A[1]+dy*i/n),1,1);}
