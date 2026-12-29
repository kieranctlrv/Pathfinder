/* ==== COMBAT GRAPHICS, part 3: tells, arcs and ship character ====
   Everything that lives on the combat stage is drawn here, in the same 320 x 180 pixel buffer as the weapon effects:
   both ships, the Pathfinder's four shield arcs, the enemy's screen, the wind-up of the enemy's next move, damage and the
   break-up. ui-combatfx.js calls tlDraw first, then paints its shots over the top.

   What a tell may show: the KIND of the next move is always visible. The ARC it will hit is only ever taken from
   RC.view (null unless scanned), so without a scan there is nothing here to leak: no drawing, text, title or direction
   depends on the arc. tlTell is the one place that reads the engine's raw intent.

   A new enemy move needs nothing here: its kind is guessed from the intent and attack ids (TL_GUESS), an unknown one gets
   the generic power-up, and either can carry tell:'lance' (or any key of TL_KIND) in run-data to say it outright. */
const TL={f:null,sc:null,key:'',t0:0,foe:null,pf:null,broke:false,lost:false,wreck:[],hit:0,phit:0,mite:[],pops:0,arcKey:'',lun:null,yaw:0,arcFx:{},last:null,wait:0};
const TL_G=1.45,TL_PITCH=-1.15;

/* ---- kinds: what it says (t, and s for the small tag), icon, and whether it lands on one of our arcs ---- */
const TL_KIND={
  lance:{t:'CHARGING ITS LANCE',s:'LANCE',hit:1,col:'#f0506e',ic:['....#....','....#....','....#....','.#..#..#.','..#.#.#..','#########','..#.#.#..','.#..#..#.','....#....']},
  broadside:{t:'TURNING BROADSIDE',s:'BROADSIDE',hit:1,col:'#ef7d57',ic:['.........','##..##..#','##..##..#','.........','#########','#########','.........','##..##..#','##..##..#']},
  guns:{t:'RUNNING OUT ITS GUNS',s:'GUNS',hit:1,col:'#ef7d57',ic:['.........','......###','########.','########.','......###','.........','###......','###..#..#','.........']},
  hold:{t:'HOLDING STATION',s:'HOLDING',col:'#94b0c2',ic:['.........','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.........']},
  repair:{t:'REBUILDING ITS SCREEN',s:'REPAIRING',col:'#73eff7',ic:['..#####..','.#.....#.','#...#...#','#...#...#','#.#####.#','#...#...#','#...#...#','.#.....#.','..#####..']},
  close:{t:'CLOSING IN',s:'CLOSING IN',col:'#ffcd75',ic:['...#...#.','..#...#..','.#...#...','#...#....','#...#....','#...#....','.#...#...','..#...#..','...#...#.']},
  open:{t:'PULLING BACK',s:'PULLING BACK',col:'#ffcd75',ic:['.#...#...','..#...#..','...#...#.','....#...#','....#...#','....#...#','...#...#.','..#...#..','.#...#...']},
  board:{t:'READYING A BOARDING RUN',s:'BOARDING RUN',hit:1,col:'#a7f070',ic:['....#....','...#.#...','....#....','..#####..','....#....','#...#...#','##..#..##','.#######.','...###...']},
  cloak:{t:'GOING DARK',s:'GOING DARK',col:'#9be7ff',ic:['.........','..#####..','.#.....#.','#...#..##','#..###..#','##..#...#','.#.....#.','..#####..','.........']},
  lock:{t:'SPINNING UP A SNARE',s:'SNARE',hit:1,col:'#c98bff',ic:['..#####..','..#...#..','..#...#..','#########','#...#...#','#..###..#','#...#...#','#...#...#','#########']},
  swarm:{t:'DRONES MASSING',s:'DRONES',hit:1,col:'#4fd1c5',ic:['#...#...#','.#.###.#.','....#....','#.......#','.#.#.#.#.','...###...','....#....','.#.....#.','#.......#']},
  grapple:{t:'THROWING A LINE',s:'GRAPPLE',col:'#c89a6a',ic:['.......##','......##.','.....##..','....##...','...##....','#.##.....','##.......','###......','....#....']},
  ambush:{t:'STRIKING FROM THE DARK',s:'AMBUSH',hit:1,col:'#f0506e',ic:['.........','..#####..','.#.....#.','#..#.#..#','#...#...#','#..#.#..#','.#.....#.','..#####..','.........']},
  shut:{t:'BEHIND ITS SHUTTERS',s:'SHUTTERS',col:'#94b0c2',ic:['#########','#.......#','#########','#.......#','#########','#.......#','#########','#.......#','#########']},
  overload:{t:'DRIVE OVERLOADING',s:'OVERLOAD',col:'#ffcd75',ic:['.....##..','....##...','...##....','..#####..','....##...','...##....','..##.....','.##......','.#.......']},
  toll:{t:'WAITING ON ITS TOLL',s:'TOLL',col:'#ffcd75',ic:['...###...','..#.#.#..','.#..#....','..#.#....','...###...','....#.#..','....#..#.','..#.#.#..','...###...']},
  unknown:{t:'POWERING UP',s:'POWERING UP',col:'#f4f4f4',ic:['....#....','...###...','...###...','...###...','....#....','....#....','.........','....#....','....#....']}
};
/* moves known by name: which kind draws them, and their own words */
const TL_ID={
  grapple:{k:'grapple'},ambush:{k:'ambush'},shutters:{k:'shut'},charge:{k:'overload'},
  relay:{k:'repair',t:'CHARGING ITS RELAY',s:'RELAY'},rebuild:{k:'repair',t:'CUTTING NEW DRONES',s:'REBUILDING'},reform:{k:'hold',t:'RE-FORMING',s:'RE-FORMING'},
  fullside:{k:'broadside',t:'RUNNING OUT EVERY GUN',s:'FULL BROADSIDE'},longshot:{k:'lance',t:'LINING UP AN AIMED SHOT',s:'AIMED SHOT'},lastlight:{k:'lance',t:'OVERLOAD READY TO FIRE',s:'LAST LIGHT',big:1}
};
const TL_GUESS=[[/cloak|veil|dark|hide|vanish/,'cloak'],[/lock|snare|tether|pin/,'lock'],[/board|grapple|harpoon|hook|claw/,'board'],[/swarm|drone|mass/,'swarm'],[/toll|demand|bribe/,'toll'],
  [/repair|mend|screen|regrow|rebuild/,'repair'],[/^close|^ram/,'close'],[/^open|retreat|withdraw/,'open'],[/hold|guard|wait|defend|brace/,'hold'],[/broadside/,'broadside'],[/lance|beam|strike/,'lance']];
function tlKind(f,raw){
  const E=RD.ENEMIES[f.enemyId]||{},atk=raw.atk?(E.attacks||[]).find(a=>a.id===raw.atk):null,def=(f.enemy.intents||E.intents||[]).find(i=>i.id===raw.id)||{};
  const own=TL_ID[raw.id];if(own)return own.k;
  const say=[def.tell,atk&&atk.tell].find(k=>k&&TL_KIND[k]);if(say)return say;
  if(raw.atk){const g=TL_GUESS.find(q=>q[0].test(raw.atk));if(g)return g[1];}
  const g=TL_GUESS.find(q=>q[0].test(String(raw.id)));if(g&&!(raw.atk&&(g[1]==='hold'||g[1]==='close'||g[1]==='open')))return g[1];
  if(atk)return atk.arcs==='side'?'broadside':atk.kind==='kinetic'?'guns':'lance';
  return 'unknown';
}
/* the next move as the player may know it */
function tlTell(f,v){
  const raw=f.enemy&&f.enemy.intent;if(!raw||f.over)return null;
  const k=tlKind(f,raw),K=TL_KIND[k],O=TL_ID[raw.id]||{},read=v.enemy.intent,hit=!!raw.atk||!!K.hit,arc=read&&read.arc?read.arc:null;
  /* the engine may word its own advice; it is only passed on if it names no arc we have not read */
  let say=v.enemy.tell||'';if(!arc&&/\b(fore|aft|port|starboard|stbd)\b/i.test(say))say='';
  return {k,hit,t:O.t||K.t+(k==='unknown'?': '+r2U(String(raw.id)):''),s:O.s||K.s,big:!!O.big,arc,read:!!read,turns:v.enemy.scanned||0,say};
}
/* one line under the tell: what is still hidden, or what the scan read */
const tlSub=T=>T.arc?'AIMED AT YOUR '+r2U(T.arc)+' ARC':T.hit?(T.read?'NO SINGLE ARC':'AIM HIDDEN · SCAN TO READ IT'):'NO ATTACK THIS TURN';
/* kept from before a round resolves, so the round plays out on what was true when it started */
function tlPre(f,s,v){return {tell:tlTell(f,v),brace:s&&s.type==='brace'?s.arc:null,lock:tlLocks(f),phase:f.enemy.phase||0,cloak:tlCloaked(f),drones:tlDrones(f,f.enemy.hull)};}
/* a locked shield arc: a string, a list, {arc,turns} or {fore:2}, on the fight, its flags or the enemy */
function tlLocks(f){const out={};[f.arcLock,f.flags&&f.flags.arcLock,f.enemy&&f.enemy.arcLock].forEach(q=>{if(!q)return;
  if(typeof q==='string')out[q]=1;else if(Array.isArray(q))q.forEach(a=>{out[a]=1;});else if(q.arc){if(q.turns==null||q.turns>0)out[q.arc]=1;}else Object.keys(q).forEach(a=>{if(q[a]===true||q[a]>0)out[a]=1;});});return out;}
const tlCloaked=f=>!!(f.enemy.cloaked||f.enemy.cloak>0||f.enemy.cloak===true||(f.flags&&(f.flags.cloak||f.flags.cloaked)));
const TL_FULL=13;
function tlDrones(f,hull){const E=f.enemy;for(const k of['drones','count','swarm'])if(typeof E[k]==='number')return Math.max(0,Math.round(E[k]));return Math.max(hull>0?1:0,Math.ceil(TL_FULL*hull/E.hullMax));}
/* the picture of an enemy as it is now, for combat, viewer and map alike */
function tlArtNow(k){
  if(!bossFoe(k)&&k!=='swarm')return null;const f=R2.R&&R2.R.fight;if(!f||f.enemyId!==k)return null;const d=R2_ARTDEF[k];if(!d)return null;
  if(bossFoe(k))return tlPhaseArt(k,clamp((R2.busy&&R2.pre&&R2.pre.phase)||f.enemy.phase||1,1,3));
  const n=tlDrones(f,f.enemy.hull),b=n>9?13:n>6?9:n>3?6:3;return {kit:d.kit,params:Object.assign({},d.params,{n:b}),skin:d.skin};
}
/* a boss as it looks in phase p, or null for as it arrived */
function tlPhaseArt(k,p){const d=R2_ARTDEF[k];if(!(p>1))return null;if(k==='kael')return {kit:d.kit,params:Object.assign({},d.params,{phase:p}),skin:'warden'+p};const q=(d.ph||{})[p]||{};return {kit:d.kit,params:Object.assign({},d.params,{phase:p},q.params),skin:q.skin||d.skin};}

/* ---- each class: where its nose, engines, guns and fires are on the model, and how it carries itself ---- */
const TL_SHIP={
  cutter:{nose:[1.75,0,0],eng:[[-1.8,0,0]],mv:'dart',lunge:11},
  raider:{nose:[2.6,0,0],eng:[[-2.6,0,-.1]],guns:[-1.4,1.5,0,-.5,5],mv:'roll',lunge:7},
  picket:{nose:[2.15,0,0],eng:[[-1.75,0,0]],mv:'weave',lunge:9},
  lancer:{nose:[2.95,0,0],eng:[[-2.55,0,-.16],[-2.55,0,.16]],mv:'stalk',lunge:4},
  screenship:{nose:[1.9,0,0],eng:[[-1.4,0,-.25],[-1.4,0,.25]],mv:'hover',lunge:2},
  ironclad:{nose:[2.3,.1,0],eng:[[-2.3,0,-.3],[-2.3,0,.3]],guns:[-1.5,1.5,0,-.68,5],mv:'heavy',lunge:3},
  kael:{nose:[3.05,0,0],eng:[[-2.75,0,-.24],[-2.75,0,.24]],guns:[-1.5,1.6,.1,-.5,6],mv:'stately',lunge:4,fires:[[-1.5,.35,.1],[.3,.6,-.15],[1.3,.25,.2],[-.6,.5,-.1]]},
  hook:{nose:[1.35,0,0],eng:[[-2.2,0,-.3],[-2.2,0,.35]],mv:'swing',lunge:13},
  corsair:{nose:[2.0,0,0],eng:[[-1.8,0,-.3],[-1.8,0,.3]],guns:[-.9,1.1,0,-1.3,4],mv:'bank',lunge:8},
  veil:{nose:[2.6,0,0],eng:[[-2.1,0,0]],mv:'glide',lunge:5},
  snare:{nose:[1.7,0,0],eng:[[-2.4,0,0]],mv:'turn',lunge:3},
  swarm:{nose:[2.3,0,0],eng:[],mv:'cloud',lunge:16}
};
const tlShip=id=>TL_SHIP[id]||TL_SHIP.raider;
const TL_MOVE={   /* idle drift in buffer pixels, by class: [x,y] at time t */
  dart:t=>{const k=Math.floor(t/1.1),r=n=>{const q=Math.sin(n*91.7)*4373.1;return q-Math.floor(q)-.5;},u=Math.min(1,(t/1.1-k)*5);return [(r(k-1)+(r(k)-r(k-1))*u)*9,(r(k+40)+(r(k+41)-r(k+40))*u)*6];},
  roll:t=>[Math.sin(t*.7)*2.5,Math.sin(t*1.4)*2],weave:t=>[Math.sin(t*1.7)*6,Math.sin(t*3.4)*2.6],stalk:t=>[Math.sin(t*.6)*5,Math.sin(t*.3)*1],
  hover:t=>[0,Math.sin(t*.9)*1.6],heavy:t=>[Math.sin(t*.35)*1.4,0],stately:t=>[Math.sin(t*.3)*3,Math.sin(t*.22)*1.4],swing:t=>[Math.sin(t*1.2)*3.5,Math.abs(Math.cos(t*1.2))*-2.4+1.2],
  bank:t=>[Math.sin(t*1.1)*5,Math.cos(t*1.1)*2.6],glide:t=>[Math.sin(t*.45)*6,Math.sin(t*.9)*1.4],turn:t=>[Math.sin(t*.5)*1.6,Math.cos(t*.5)*1.6],cloud:t=>[Math.sin(t*.8)*2,Math.cos(t*.6)*2]
};

/* ---- sprites: the enemy at the buffer's own pixel size, at a heading ---- */
const tlW=id=>Math.round(104*(R2_FOESZ[id]||1));
function tlDef(id,yaw,art){
  const d=art||tlArtNow(id)||R2_ARTDEF[id]||R2_ARTDEF.raider,w=Math.round(tlW(id)*TL_G),still=yaw||REDUCED;
  return Object.assign({},d,{pitch:TL_PITCH,res:[w,Math.round(w*.625)],grow:TL_G,yaw0:yaw||0,frames:still?1:3,sweep:still?360:12,spin:700});
}
function tlSpr(id,yaw){
  const def=tlDef(id,yaw),cv=mdCanvas(def,performance.now());if(!cv){const c=mdGet(def),i=MQ.indexOf(c);if(i>0){MQ.splice(i,1);MQ.unshift(c);}TL.wait=1;return null;}   /* not rendered yet: jump the queue */
  const c=mdGet(def),fr=mdFrame(c,performance.now()),i=Math.max(0,c.frames.indexOf(fr)),sw=c.sweep>=360?0:(-c.sweep/2+i*c.sweep/Math.max(1,c.N-1))*Math.PI/180;
  return {cv,fr,yaw:(yaw||0)+sw,W:c.W,H:c.H,k:c.H/(c.model.r*2.05)};
}
/* a point on the model to an offset from the sprite's centre, as drawn (the enemy faces left) */
function tlP(s,m){const c=Math.cos(s.yaw),n=Math.sin(s.yaw),px=m[0]*c+m[2]*n,z=-m[0]*n+m[2]*c,py=m[1]*Math.cos(TL_PITCH)-z*Math.sin(TL_PITCH);return [-px*s.k,-py*s.k];}
const TL_BROAD=-.7;   /* nose up and away, the near flank square on to us */

/* ---- the scene: what the stage shows this render (called by cfFront) ---- */
function tlScene(f,v,D,fx,ep,fsz){
  if(TL.f!==f){TL.f=f;TL.foe=null;TL.broke=false;TL.lost=false;TL.wreck=[];TL.key='';TL.lun=null;TL.mite=[];TL.arcFx={};TL.yaw=0;CF.live=[];CF.decoy=null;CF.blink=CF.flare=-9;CFK.tube={};TL.arcs0=null;TL.cur=null;}
  const pre=R2.busy&&R2.pre?R2.pre:null,feed=R2.feed.slice(0,R2.feedN),moved=pre&&feed.some(l=>l.ev&&l.ev.t==='enemy'),now=pre?{lock:Object.assign({},pre.lock),phase:pre.phase,cloak:pre.cloak,drones:D.eh>=pre.eh?pre.drones:tlDrones(f,D.eh)}:{lock:tlLocks(f),phase:f.enemy.phase||0,cloak:tlCloaked(f),drones:tlDrones(f,D.eh)},firing=!!(pre&&fx&&fx.beam==='foe');
  if(pre)feed.forEach(l=>{const e=l.ev;if(!e||e.t!=='special')return;if(e.id==='cloak')now.cloak=true;else if(e.id==='decloak')now.cloak=false;else if(e.id==='phase')now.phase=e.phase||now.phase;else if(e.id==='lock')now.lock[e.arc]=1;else if(/^lock(Broken|Ends)$/.test(e.id))delete now.lock[e.arc];else if(e.n!=null&&/drone|rebuild/.test(e.id))now.drones=e.n;});
  const tell=pre?(moved&&!firing?null:pre.tell):tlTell(f,v),k=(tell?tell.k:'-')+'|'+(pre?pre.turn:v.turn);
  if(TL.key!==k){TL.key=k;TL.t0=CF.clk;}
  const lk=now.lock,sel=R2.sel,arcs={};
  v.arcs.forEach(a=>{arcs[a.arc]={p:clamp((D.arcs[a.arc]||0)/100,0,1),lock:!!lk[a.arc],brace:pre?(pre.brace===a.arc?2:0):(f.brace&&f.brace.arc===a.arc)?2:sel&&sel.type==='brace'&&sel.arc===a.arc?1:0,
    aim:pre?!!(fx&&fx.beam==='foe'&&fx.arc===a.arc):!!(tell&&tell.arc===a.arc)};});
  if(TL.arcs0)Object.keys(arcs).forEach(a=>{if(arcs[a].p<=0&&TL.arcs0[a]>0)TL.arcFx[a]=CF.clk;});TL.arcs0={};Object.keys(arcs).forEach(a=>{TL.arcs0[a]=arcs[a].p;});
  const pips=D.es==null?v.enemy.screenPips:Math.ceil(D.es/RC.PIP),hit=fx&&fx.beam==='you'&&!fx.miss&&fx.d;
  TL.sc={f,v,D,fx,tell,firing,arcs,cap:typeof RC.arcCap==='function'?RC.arcCap(f)/RC.ARC_CAP:RC.stat(f,'screenCap',1),pips,burn:D.burn,ko:v.offline.filter(q=>!pre||(pre.off||[]).indexOf(q)>=0||feed.some(l=>l.ev&&l.ev.t==='offline'&&l.ev.slot===q)),pipsMax:Math.max(v.enemy.screenPipsMax,pips),pipsWas:hit&&fx.d.es?Math.ceil((D.es+fx.d.es)/RC.PIP):pips,
    ep:[ep[0]/CF_U,ep[1]/CF_U],id:f.enemyId,fsz,cloak:now.cloak,found:now.cloak&&v.enemy.scanned>0,shut:!!f.enemy.hardened&&!pre,phase:now.phase||0,
    drones:now.drones,hp:D.eh/v.enemy.hullMax,php:D.ph/v.hullMax,dead:v.over==='won'&&D.eh<=0,gone:!!f.over&&f.over!=='lost'&&f.over!=='fled'&&f.enemy.hull>0&&!R2.busy,lost:v.over==='lost'&&D.ph<=0,busy:!!R2.busy};
  if(fx&&R2.busy){const n=R2.feedN+'|'+(pre?pre.turn:0);if(TL.lunKey!==n){TL.lunKey=n;if(fx.beam)TL.lun={who:fx.beam,t:CF.clk,kin:!!fx.kin};if(fx.dip)TL.lun={who:'dip',t:CF.clk};}}
}

/* ---- pixel helpers ---- */
const tlR=(x,X,Y,w,h,c)=>{x.fillStyle=c;x.fillRect(Math.round(X),Math.round(Y),w,h);};
function tlLine(x,a,b,c,step,on,off){const n=Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1]));x.fillStyle=c;for(let i=0;i<=n;i+=step||1){if(on&&((((i-(off||0))%on)+on)%on)>=on/2)continue;x.fillRect(Math.round(a[0]+(b[0]-a[0])*i/n),Math.round(a[1]+(b[1]-a[1])*i/n),1,1);}}
function tlChev(x,p,d,s,c){const n=[-d[1],d[0]];x.fillStyle=c;for(let i=-s;i<=s;i++){const q=-Math.abs(i);x.fillRect(Math.round(p[0]+n[0]*i+d[0]*q),Math.round(p[1]+n[1]*i+d[1]*q),2,2);}}
function tlIcon(x,k,X,Y,c){const g=(TL_KIND[k]||TL_KIND.unknown).ic;x.fillStyle=c;g.forEach((r,j)=>{for(let i=0;i<9;i++)if(r[i]==='#')x.fillRect(X+i,Y+j,1,1);});}

/* ---- the Pathfinder's four arcs, with the range rings: drawn once, redrawn when something changes ---- */
const TL_ARC={fore:[-33,33],port:[43,137],aft:[147,213],stbd:[223,317]};
function tlArcs(x){
  const sc=TL.sc,bl=Math.floor(CF.clk*3)%2,key=JSON.stringify([sc.arcs,sc.D.range,bl,sc.cap]);if(!TL.ac){TL.ac=document.createElement('canvas');TL.ac.width=CF_W;TL.ac.height=CF_H;}
  if(TL.arcKey!==key){TL.arcKey=key;const c=TL.ac.getContext('2d'),S0=R2_ST,cx=S0.cx/CF_U,cy=S0.cy/CF_U,rx=S0.rx/CF_U,ry=S0.ry/CF_U;c.clearRect(0,0,CF_W,CF_H);
    const rg={close:0,standard:1,long:2}[sc.D.range];
    S0.rings.forEach((r,i)=>{const n=Math.round((r[0]+r[1])/CF_U*3.1/(i===rg?5:8));c.fillStyle=i===rg?'rgba(239,125,87,.6)':'rgba(86,108,134,.4)';for(let q=0;q<n;q++){const a=q/n*Math.PI*2;c.fillRect(Math.round(cx+Math.cos(a)*r[0]/CF_U),Math.round(cy+Math.sin(a)*r[1]/CF_U),i===rg?2:1,1);}});
    Object.keys(TL_ARC).forEach(a=>{const A=sc.arcs[a];if(!A)return;const lo=TL_ARC[a][0],hi=TL_ARC[a][1],N=(a==='fore'||a==='aft')?5:7,p=A.p,lit=p<=0?0:Math.max(1,Math.round(p*N)),T=3+Math.round(p*4)+(sc.cap>=1.3?1:0);
      const at=(deg,r)=>{const t=deg*Math.PI/180;return [Math.round(cx+Math.cos(t)*(rx+r)),Math.round(cy-Math.sin(t)*(ry+r*.8))];};
      const pal=A.lock?['#6b3fa0','#b56be8','#ecd0ff']:p>=.6?['#257179','#41c8dc','#c2fbff']:p>=.35?['#8a5a2a','#ffcd75','#fff1c2']:['#7a2238','#ef5d57','#ffd0c8'];
      for(let s=0;s<N;s++){const on=[...Array(N).keys()].sort((i,j)=>Math.abs(i-(N-1)/2)-Math.abs(j-(N-1)/2)).indexOf(s)<lit,a0=lo+(hi-lo)*s/N+1.6,a1=lo+(hi-lo)*(s+1)/N-1.6;
        if(on)for(let r=-1;r<T;r++){c.fillStyle=r===T-1?pal[2]:r<=0?pal[0]:pal[1];for(let g=a0;g<=a1;g+=.5){const q=at(g,r);c.fillRect(q[0],q[1],1,1);}}
        else{c.fillStyle=p<=0?'#7a2238':'#3b4a6b';for(let g=a0;g<=a1;g+=p<=0?7:3){const q=at(g,1);c.fillRect(q[0],q[1],p<=0?2:1,1);}}}
      if(p<=0)[lo,hi].forEach((e,i)=>{for(let r=-1;r<4;r++){const q=at(e+(i?-1:1)*(r%2?1.2:0),r);c.fillStyle=r%2?'#ef5d57':'#7a2238';c.fillRect(q[0],q[1],2,1);}});   /* the torn ends of a broken arc */
      if(A.lock){c.fillStyle='#ecd0ff';for(let g=lo+4;g<hi;g+=9)for(let r=-3;r<=T+2;r++){const q=at(g+r*.7,r);c.fillRect(q[0],q[1],1,1);}
        const m=at((lo+hi)/2,-11);c.fillStyle='#1a1c2c';c.fillRect(m[0]-6,m[1]-6,13,13);tlIcon(c,'lock',m[0]-4,m[1]-4,'#ecd0ff');}
      if(A.brace){const W=A.brace>1,B=T+2;for(let g=lo;g<=hi;g+=.5){if(!W&&Math.floor((g-lo)/5)%2)continue;for(let r=0;r<(W?3:2);r++){const q=at(g,B+r);c.fillStyle=r===(W?2:1)?'#fff1c2':'#ffcd75';c.fillRect(q[0],q[1],1,1);}}
        [lo,hi].forEach(e=>{for(let r=-3;r<=B+4;r++){const q=at(e,r);c.fillStyle='#ffcd75';c.fillRect(q[0]-1,q[1]-1,3,2);}});}
      if(A.aim){const g=(lo+hi)/2,side=a==='fore'||a==='aft';(side?[-4,9,22]:[-34,-22,22,34]).forEach(i=>{const e=g+(a==='aft'?-i:i),q=at(e,T+(A.brace?9:5)+(bl?2:0)),o=at(e,0),l=Math.hypot(o[0]-q[0],o[1]-q[1])||1;tlChev(c,q,[(o[0]-q[0])/l,(o[1]-q[1])/l],3,bl?'#f0506e':'#ffd0c8');});}
    });}
  x.drawImage(TL.ac,0,0);
  Object.keys(TL.arcFx).forEach(a=>{const A=TL_ARC[a];for(let i=0;i<16;i++){const g=(A[0]+(A[1]-A[0])*i/15)*Math.PI/180;cfSparks([R2_ST.cx+Math.cos(g)*R2_ST.rx,R2_ST.cy-Math.sin(g)*R2_ST.ry],2,['#c2fbff','#41c8dc','#257179'],.7,.7);}delete TL.arcFx[a];});   /* an arc that just went down flies apart */
}
/* the enemy's screen: four arcs with a segment a pip */
function tlScreen(x,X,Y,id,n,max,boost){
  if(!max)return;const rx=tlW(id)*.55,ry=tlW(id)*.37,N=Math.min(8,max);
  [-45,45,135,225].forEach(b=>{for(let s=0;s<N;s++){const on=s<n,a0=b+6+78*s/N+1,a1=b+6+78*(s+1)/N-1.5;for(let g=a0;g<=a1;g+=on?1.2:7){const t=g*Math.PI/180;for(let r=0;r<(on?3+boost:1);r++){x.fillStyle=on?(r===2+boost?'#c2fbff':r?'#41c8dc':'#257179'):'#3b4a6b';x.fillRect(Math.round(X+Math.cos(t)*(rx+r)),Math.round(Y-Math.sin(t)*(ry+r)),1,1);}}}});
}

/* ---- wind-ups. X,Y: the sprite's centre; s: the sprite; u: 0..1 how far wound up; t: seconds since it began ---- */
const TL_DIR=[-.82,.57];   /* towards us: the same for every move, so it says nothing about the arc */
function tlWind(x,k,id,s,X,Y,t,u,now){
  const A=tlShip(id),P=m=>{const q=tlP(s,m);return [X+q[0],Y+q[1]];},N=P(A.nose),st=REDUCED,ph=st?.4:now,wr=(RD.ENEMIES[id]||{}).faction==='Wreckers',col=wr?['#ffd0c8','#f0506e','#8a2844']:['#ffffff','#b9a8ff','#6a4fd0'];
  if(k==='lance'||k==='ambush'){
    const tail=P([-A.nose[0]*.8,0,0]);for(let i=0;i<6;i++){const q=i/6,on=st||Math.floor(ph*9)%6===i;tlR(x,tail[0]+(N[0]-tail[0])*q-1,tail[1]+(N[1]-tail[1])*q-1,on?3:2,on?3:2,on?col[0]:col[1]);}
    for(let i=0;i<10;i++){const a=i*2.4,q=st?.5:1-((ph*1.5+i*.37)%1),r=4+q*13;tlR(x,N[0]+Math.cos(a)*r,N[1]+Math.sin(a)*r*.8,q>.5?1:2,q>.5?1:2,i%3?col[1]:col[0]);}
    const r=Math.round((TL.sc.tell&&TL.sc.tell.big?6:3)+u*4+(st?0:Math.sin(ph*11)));for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const d=(Math.abs(i)+Math.abs(j))/r;if(d>1)continue;if(d>.75&&(i+j)&1)continue;tlR(x,N[0]+i,N[1]+j,1,1,d<.4?'#ffffff':d<.7?col[0]:col[1]);}
    const L=Math.round(u*(st?9:9+Math.sin(ph*17)*3));tlR(x,N[0]-r-L,N[1],L*2+r*2,1,col[0]);tlR(x,N[0],N[1]-r-L*.6,1,Math.round(L*1.2+r*2),col[1]);
  }else if(k==='broadside'||k==='guns'){
    const G=A.guns||[-1.2,1.2,0,-.5,4],n=G[4],wave=st?-1:Math.floor(ph*8)%(n+3);
    for(let i=0;i<n;i++){const p=P([G[0]+(G[1]-G[0])*i/(n-1),G[2],G[3]]),hot=st||wave===i||wave===i+1,l=Math.round(2+u*5);
      for(let q=0;q<l;q++)tlR(x,p[0]+TL_DIR[0]*q-1,p[1]+TL_DIR[1]*q-1,3,3,q>l-3?(hot?'#fff1c2':'#ef7d57'):'#333c57');
      const m=[p[0]+TL_DIR[0]*(l+1),p[1]+TL_DIR[1]*(l+1)];if(hot){tlR(x,m[0]-3,m[1]-3,6,6,'rgba(239,125,87,.55)');tlR(x,m[0]-2,m[1]-2,4,4,'#ffcd75');tlR(x,m[0]-1,m[1]-1,2,2,'#ffffff');}else tlR(x,m[0]-1,m[1]-1,3,3,'#b13e53');}
  }else if(k==='repair'){
    if(id==='screenship'){   /* its whole trade: the bubble comes up round it */
      const rx=tlW(id)*.6*(.35+.65*u),ry=tlW(id)*.41*(.35+.65*u);for(let j=-Math.ceil(ry);j<=ry;j++)for(let i=-Math.ceil(rx);i<=rx;i++){const d=(i/rx)**2+(j/ry)**2;if(d>1)continue;const hx=((i+(Math.floor(j/5)&1)*5)%10+10)%10,hy=((j%5)+5)%5,edge=d>.86,cell=hy===0||hx===0;if(edge?((i+j)&1)||d>.93:cell&&((i+j)&1)===0){x.fillStyle=edge?(d>.93?'#c2fbff':'#41c8dc'):'rgba(115,239,247,'+(.25+.5*d).toFixed(2)+')';x.fillRect(Math.round(X+i),Math.round(Y+j),1,1);}}
      for(let i=0;i<6;i++){const p=P([0,Math.cos(i*Math.PI/3)*1.05,Math.sin(i*Math.PI/3)*1.05]);tlR(x,p[0]-1,p[1]-1,3,3,'#ffffff');}
    }else{const rx=tlW(id)*.55,ry=tlW(id)*.37,h=st?1:ph*2.2;for(let g=0;g<26;g++){const a=h-g*.05;for(let r=0;r<4;r++)tlR(x,X+Math.cos(a)*(rx+r-1),Y+Math.sin(a)*(ry+r-1),1,1,g<4?'#ffffff':'rgba(115,239,247,'+(1-g/26).toFixed(2)+')');const b=a+Math.PI;for(let r=0;r<4;r++)tlR(x,X+Math.cos(b)*(rx+r-1),Y+Math.sin(b)*(ry+r-1),1,1,g<4?'#ffffff':'rgba(115,239,247,'+(1-g/26).toFixed(2)+')');}
      [[.7,.35,.1],[-.8,.35,-.2]].forEach((m,i)=>{const p=P(m),o=st?0:Math.sin(ph*2+i*3)*4;tlR(x,p[0]+o-1,p[1]-4,3,2,'#94b0c2');tlR(x,p[0]+o,p[1]-2,1,2,'#73eff7');if(st||Math.floor(ph*14+i*3)%3){tlR(x,p[0]+o-1,p[1],3,3,'#c2fbff');if(!st)cfSparks([(p[0]+o)*CF_U,p[1]*CF_U],1,['#c2fbff','#ffffff'],.6,.25);}});}
  }else if(k==='hold'){
    const w=tlW(id)*.46,h=tlW(id)*.29,on=st||Math.floor(ph*1.6)%2;[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(c=>{const cx=X+c[0]*w,cy=Y+c[1]*h,q=on?'#f4f4f4':'#94b0c2';tlR(x,c[0]<0?cx:cx-6,cy,7,2,q);tlR(x,cx,c[1]<0?cy:cy-5,2,7,q);});
    [A.nose].concat(A.eng).forEach((m,i)=>{const p=P(m);if(st||Math.floor(ph*4+i)%3===0)tlR(x,p[0]-1,p[1]+(i&1?3:-5),2,3,'#94b0c2');});
  }else if(k==='close'||k==='open'){
    const fwd=k==='close';(fwd?(A.eng.length?A.eng:[[-1.8,0,0]]):[[A.nose[0],0,.2],[A.nose[0],0,-.2]]).forEach((m,i)=>{const p=P(m),L=Math.round((8+u*11)*(st?1:.8+.4*Math.sin(ph*23+i)));for(let q=0;q<L;q++){const hh=Math.max(1,Math.round((1-q/L)*5));tlR(x,p[0]+(fwd?q:-q),p[1]-(hh>>1),1,hh,q<L*.3?'#ffffff':q<L*.65?'#ffcd75':'#ef7d57');}});
    const d=fwd?TL_DIR:[-TL_DIR[0],-TL_DIR[1]],r0=tlW(id)*(fwd?.34:.3);for(let i=0;i<3;i++){const q=st?i/3:(ph*1.3+i/3)%1,c=[X+d[0]*(r0+q*24),Y+d[1]*(r0+q*24)];tlChev(x,c,d,4,q<.7?'#ffcd75':'#8a5a2a');}
  }else if(k==='board'||k==='grapple'){
    const sw=st?.3:Math.sin(ph*2.4)*.6,L=10+u*14,H=[N[0]+Math.cos(Math.PI*.8+sw*.5)*L,N[1]+Math.sin(Math.PI*.8+sw*.5)*L*.9];tlLine(x,N,H,'#c89a6a',1);tlLine(x,[N[0],N[1]+1],[H[0],H[1]+1],'#5c3a28',1,4);
    [[0,-2],[0,-1],[0,0],[0,1],[0,2],[-1,3],[-2,3],[1,3],[2,3],[-3,2],[3,2],[-4,1],[4,1],[-4,0],[4,0]].forEach(q=>tlR(x,H[0]+q[0],H[1]+q[1],2,2,'#f4f4f4'));
    if(k==='board')for(let i=0;i<3;i++){const p=[X-6+i*12,Y+tlW(id)*.27+(st?0:Math.sin(ph*5+i)*1.4)],on=st||Math.floor(ph*5)%3===i;tlR(x,p[0]-4,p[1]-2,8,5,'#3e4a36');tlR(x,p[0]-3,p[1]-1,6,3,'#94b0c2');tlR(x,p[0]-6,p[1],2,1,'#f4f4f4');tlR(x,p[0]+4,p[1]-1,on?5:2,3,on?'#ffcd75':'#ef7d57');tlR(x,p[0]-1,p[1]-1,2,2,on?'#a7f070':'#38b764');}   /* boarding pods, engines lit */
  }else if(k==='cloak'){
    const rx=tlW(id)*.52,ry=tlW(id)*.33;for(let i=0;i<22;i++){const q=st?(i*.37)%1:(ph*.7+i*.37)%1,a=i*1.9;tlR(x,X+Math.cos(a)*rx*(1-q*.7),Y+Math.sin(a)*ry*(1-q*.7),q<.5?2:1,1,q<.4?'#9be7ff':'#46547a');}
  }else if(k==='lock'){
    const c=id==='snare'?P([1.6,0,0]):N;for(let i=0;i<3;i++){const q=st?(i+1)/3:(ph*.9+i/3)%1,r=Math.round(4+(1-q)*13),z=st?0:Math.floor(ph*6)%2;x.fillStyle=q>.6?'#ecd0ff':'#b56be8';for(let j=-r;j<=r;j++){if((j+z)&1&&q<.6)continue;x.fillRect(Math.round(c[0]+j),Math.round(c[1]-r*.8),1,1);x.fillRect(Math.round(c[0]+j),Math.round(c[1]+r*.8),1,1);x.fillRect(Math.round(c[0]-r),Math.round(c[1]+j*.8),1,1);x.fillRect(Math.round(c[0]+r),Math.round(c[1]+j*.8),1,1);}}
    tlR(x,c[0]-6,c[1]-6,12,12,'#1a1c2c');tlIcon(x,'lock',Math.round(c[0])-4,Math.round(c[1])-4,'#ecd0ff');
    if(id==='snare')[-.6,.6].forEach(z=>{const p=P([2.3,0,z]);tlLine(x,p,c,'#b56be8',1,3,ph*10);tlR(x,p[0]-2,p[1]-2,4,4,'#ffffff');});
  }else if(k==='shut'){   /* plates slide shut over it, row by row */
    const w=tlW(id)*.4*u,h=tlW(id)*.2;for(let j=-3;j<=3;j++){const y=Y+j*h/3,l=w*(1-Math.abs(j)*.09);tlR(x,X-l,y-1,Math.round(l*2),3,j&1?'#566c86':'#94b0c2');tlR(x,X-l,y-1,Math.round(l*2),1,'#f4f4f4');tlR(x,X-l-1,y-2,3,5,'#333c57');tlR(x,X+l-2,y-2,3,5,'#333c57');}
  }else if(k==='overload'){
    (A.eng.length?A.eng:[[-1.8,0,0]]).forEach((m,i)=>{const p=P(m),r=Math.round(4+u*7+(st?0:Math.sin(ph*13+i)*2));for(let j=-r;j<=r;j++)for(let q=-r;q<=r;q++){const d=Math.hypot(q,j)/r;if(d>1||(d>.6&&(q+j)&1))continue;tlR(x,p[0]+q,p[1]+j,1,1,d<.35?'#ffffff':d<.65?'#ffcd75':'#ef7d57');}});
    const a=P([-2,0,0]);for(let i=0;i<9;i++){const q=st?i/9:(ph*1.4+i/9)%1;tlR(x,a[0]+(N[0]-a[0])*q,a[1]+(N[1]-a[1])*q+Math.sin(i*2.1+ph*6)*3,2,2,i%2?'#fff1c2':'#ef7d57');}
  }else if(k==='toll'){
    const p=P([.3,.5,0]),on=st||Math.floor(ph*2)%2;if(on){tlR(x,p[0]-2,p[1]-2,5,5,'#ffcd75');tlR(x,p[0]-1,p[1]-1,3,3,'#ffffff');}for(let i=1;i<4;i++)if(st||Math.floor(ph*4)%4>=i){for(let g=-.7;g<=.7;g+=.18)tlR(x,p[0]+Math.cos(2.5+g)*(4+i*5),p[1]+Math.sin(2.5+g)*(4+i*5),2,1,'#ffcd75');}
  }else if(k==='swarm'){
    for(let i=0;i<3;i++){const q=st?i/3:(ph*1.6+i/3)%1,c=[N[0]+TL_DIR[0]*(6+q*16),N[1]+TL_DIR[1]*(6+q*16)];tlChev(x,c,TL_DIR,3,'#4fd1c5');}
  }else{
    for(let i=0;i<3;i++){const q=st?(i+1)/3:(ph*.8+i/3)%1,r=8+q*tlW(id)*.42;for(let a=0;a<48;a++){const g=a/48*4,e=Math.floor(g),w=g-e,c=[[1-w,w],[-w,1-w],[w-1,-w],[w,w-1]][e];if((a+i)%3)tlR(x,X+c[0]*r,Y+c[1]*r*.7,2,1,q<.6?'#f4f4f4':'#566c86');}}
    const on=st||Math.floor(ph*3)%2;tlR(x,N[0]-2,N[1]-2,5,5,on?'#ffffff':'#ffcd75');
  }
}

/* ---- the Lathe Swarm: every drone is its own sprite; lose hull and the cloud thins ---- */
function tlSwarm(x,X,Y,sc,now,k,dt){
  const def={kit:'hull',params:{arch:'mite',seed:3},skin:'lathe',pitch:TL_PITCH,res:[24,16],frames:8,sweep:360,spin:1e9},cv=mdCanvas(def,0),c=mdGet(def),n=Math.min(30,sc.drones),W=tlW('swarm'),mass=k&&!/hold|repair|shut/.test(k);
  if(c.frames.length<8){const i=MQ.indexOf(c);if(i>0){MQ.splice(i,1);MQ.unshift(c);}TL.wait=1;}
  while(TL.mite.length<n){const i=TL.mite.length;TL.mite.push({i,x:X,y:Y,a:i*2.39996,r:Math.sqrt((i+.5)/TL_FULL),s:.5+((i*37)%10)/14});}
  while(TL.mite.length>n){const m=TL.mite.pop();cfBoom([m.x*CF_U,m.y*CF_U],.45);cfDebris([m.x*CF_U,m.y*CF_U],4);}
  TL.mite.forEach((m,j)=>{const t=REDUCED?1:now,a=m.a+t*m.s*.55;let tx=X+Math.cos(a)*m.r*W*.44,ty=Y+Math.sin(a)*m.r*W*.27+Math.sin(t*2+m.i)*1.5;
    if(mass){const row=Math.floor((Math.sqrt(8*j+1)-1)/2),col=j-row*(row+1)/2-row/2,n1=[-TL_DIR[1],TL_DIR[0]];tx=X+TL_DIR[0]*(20-row*11)+n1[0]*col*12;ty=Y+TL_DIR[1]*(20-row*11)+n1[1]*col*12;}   /* a spearhead when it means harm */
    const lx=tx-m.x,ly=ty-m.y;m.x+=lx*Math.min(1,dt*(mass?5:7));m.y+=ly*Math.min(1,dt*(mass?5:7));
    if(cv&&c.frames.length>=8){const g=mass?Math.PI-.6:Math.atan2(ly,lx+1e-6)||0,fr=((Math.round(g/(Math.PI*2)*8)%8)+8)%8;tlMite(x,c,fr,m.x,m.y);}
    if(mass&&(REDUCED||(Math.floor(now*6)+m.i)%3===0))tlR(x,m.x-1,m.y-1,2,2,'#c2fbff');});
}
function tlMite(x,c,fr,X,Y){TL.mc=TL.mc||[];let q=TL.mc[fr];if(!q||q.fr!==c.frames[fr]){q=document.createElement('canvas');q.width=c.W;q.height=c.H;const X2=q.getContext('2d'),im=X2.createImageData(c.W,c.H);mrBlit(c.frames[fr],'lathe',0,im);X2.putImageData(im,0,0);q.fr=c.frames[fr];TL.mc[fr]=q;}x.drawImage(q,Math.round(X-c.W/2),Math.round(Y-c.H/2));}

/* ---- breaking up: the last picture of a ship, torn into pieces that drift apart ---- */
function tlBreak(cv,X,Y,n,push){
  const w=cv.width,h=cv.height,d=cv.getContext('2d').getImageData(0,0,w,h).data,pts=[];for(let i=0;i<w*h;i++)if(d[i*4+3]>40)pts.push(i);if(pts.length<8)return;
  const seeds=[pts[Math.floor(pts.length/2)]];while(seeds.length<n){let b=pts[0],bd=-1;for(let k=0;k<60;k++){const p=pts[Math.floor(Math.random()*pts.length)],m=Math.min(...seeds.map(s=>Math.hypot(s%w-p%w,(s/w|0)-(p/w|0))));if(m>bd){bd=m;b=p;}}seeds.push(b);}
  const own=new Int8Array(w*h).fill(-1);pts.forEach(p=>{const px=p%w,py=p/w|0,j=Math.sin(px*1.3+py*2.1)*2.4+Math.sin(py*1.9)*1.8;let b=0,bd=1e9;seeds.forEach((s,k)=>{const q=Math.hypot(s%w-px,(s/w|0)-py)+j*(k&1?1:-1);if(q<bd){bd=q;b=k;}});own[p]=b;});
  seeds.forEach((s,k)=>{const c=document.createElement('canvas'),g=document.createElement('canvas');c.width=g.width=w;c.height=g.height=h;const cx=c.getContext('2d'),gx=g.getContext('2d'),im=cx.createImageData(w,h);let mx=0,my=0,m=0;gx.fillStyle='#ffcd75';
    pts.forEach(p=>{if(own[p]!==k)return;for(let e=0;e<4;e++)im.data[p*4+e]=d[p*4+e];mx+=p%w;my+=p/w|0;m++;if([1,-1,w,-w].some(o=>own[p+o]>=0&&own[p+o]!==k)){gx.fillStyle=(p%3)?'#ef7d57':'#fff1c2';gx.fillRect(p%w,p/w|0,1,1);}});
    if(!m)return;cx.putImageData(im,0,0);mx/=m;my/=m;const a=Math.atan2(my-h/2,mx-w/2),v=push*(.6+Math.random()*.7);
    TL.wreck.push({c,g,mx,my,x:X-w/2+mx,y:Y-h/2+my,vx:Math.cos(a)*v*1.3,vy:Math.sin(a)*v,a:0,va:(Math.random()-.5)*1.5,t:0,big:m>60});});
}
function tlKill(quiet){
  if(TL.broke)return;TL.broke=true;const p=TL.foe;if(!p)return;const id=TL.sc.id,X=p.x,Y=p.y,E=[X*CF_U,Y*CF_U];
  if(id==='swarm'){TL.mite.forEach((m,i)=>cfBoom([m.x*CF_U,m.y*CF_U],.6,i*.05));TL.mite=[];cfDebris(E,20);return;}
  if(TL.comp)tlBreak(TL.comp,X,Y,bossFoe(id)?8:['ironclad','screenship','raider','snare','hook'].indexOf(id)>=0?6:4,REDUCED?3:id==='ironclad'||bossFoe(id)?7:12);
  if(!quiet&&bossFoe(id)){for(let i=0;i<9;i++)cfBoom([E[0]+(Math.random()*280-140),E[1]+(Math.random()*90-45)],1+Math.random(),.3+i*.16);}
}
function tlWreck(x,dt){TL.wreck.forEach(q=>{q.t+=dt;const dr=Math.exp(-q.t*.5)*.9+.1;q.x+=q.vx*dt*dr;q.y+=q.vy*dt*dr;q.a+=q.va*dt*dr;x.save();x.translate(Math.round(q.x),Math.round(q.y));x.rotate(q.a);x.imageSmoothingEnabled=false;x.globalAlpha=Math.max(.42,1-q.t*.22);x.drawImage(q.c,-q.mx,-q.my);const h=1-q.t/1.6;if(h>0){x.globalAlpha=h;x.drawImage(q.g,-q.mx,-q.my);}x.restore();
  if(q.big&&!REDUCED&&q.t<3&&Math.random()<dt*9)cfSmoke([q.x*CF_U,q.y*CF_U]);});}

/* flames and smoke on a hurt ship */
function tlBurn(x,p,now,i,big){const n=big?3:2;for(let j=0;j<n;j++){const h=REDUCED?4:3+Math.abs(Math.sin(now*9+i*2+j*1.7))*(big?6:3),X=p[0]+(j-1)*2,c=['#b13e53','#ef7d57','#ffcd75'];for(let q=0;q<h;q++)tlR(x,X+(q>h*.6?0:0),p[1]-q,q<h*.5?2:1,1,c[Math.min(2,Math.floor((1-q/h)*3))]);}if(!REDUCED&&Math.random()<.05)cfSmoke([p[0]*CF_U,(p[1]-5)*CF_U]);}

/* the ship is on fire: more flames, and taller ones, the hotter it burns. They sit on the picture itself, along its upper edge */
function tlFire(x,X,Y,s,b,now,id){
  const heat=cfHeat(b),n=heat+2,fl=now-CF.flare<.5&&!REDUCED?1.5:1,P=[];
  if(s&&s.fr&&s.fr.idx){const fr=s.fr;if(!fr.top){fr.top=[];for(let i=0;i<s.W;i++)for(let j=0;j<s.H;j++)if(fr.idx[j*s.W+i]){let d=0;while(j+d<s.H&&fr.idx[(j+d)*s.W+i])d++;if(d>3)fr.top.push([i,j,d]);break;}}
    const L=fr.top;for(let i=0;i<n&&L.length;i++){const q=L[Math.floor(((i*.618+.11)%1)*L.length)];P.push([X-s.W/2+s.W-1-q[0],Y-s.H/2+q[1]+2+(i%3)*q[2]*.28]);}}
  else for(let i=0;i<n;i++)P.push([X+Math.cos(i*2.4)*tlW(id)*.3,Y+Math.sin(i*2.4)*tlW(id)*.15]);
  P.forEach((p,i)=>{const a=REDUCED?.6:Math.abs(Math.sin(now*8+i*2.3)),h=Math.round((5+heat*1.5)*(.55+.45*a)*fl*(i%3===0?1.25:.9)),w=2+Math.min(3,Math.floor(heat/3));
    tlR(x,p[0]-w-1,p[1]-1,w*2+3,3,'rgba(239,125,87,.45)');
    for(let q=0;q<h;q++){const u=q/h,ww=Math.max(1,Math.round((w*2)*(1-u*u)*(q===0?.8:1))),sw=REDUCED?0:Math.round(Math.sin(now*11+i+q*.6)*u*2);tlR(x,p[0]-ww/2+sw,p[1]-q,ww,1,u<.28?'#fff1c2':u<.55?'#ffcd75':u<.8?'#ef7d57':'#b13e53');}
    if(!REDUCED&&Math.random()<.02+heat*.012){cfRise([p[0]*CF_U,(p[1]-h)*CF_U],Math.random()<.4?'#ffcd75':'#ef7d57');if(Math.random()<.4)cfSmoke([p[0]*CF_U,(p[1]-h)*CF_U]);}});
}
/* a part that is out: a scorched, sparking hole where it sits */
function tlOut(x,sl,ox,oy,now,i){
  const p=cfAt(sl),X=p[0]/CF_U+ox,Y=p[1]/CF_U+oy;tlR(x,X-4,Y-3,8,6,'#0a0c1a');tlR(x,X-3,Y-4,6,8,'#0a0c1a');tlR(x,X-2,Y-2,4,4,REDUCED||Math.floor(now*3+i)%2?'#b13e53':'#5d2030');
  if(!REDUCED){const k=(now*1.3+i*.37)%1;if(k<.12){tlR(x,X-1+Math.sin(now*50)*3,Y-3,2,2,'#ffffff');if(Math.random()<.3)cfSparks([X*CF_U,Y*CF_U],2,['#ffffff','#ffcd75'],.9,.3);}if(Math.random()<.05)cfSmoke([X*CF_U,Y*CF_U-6]);}
}
/* the decoy: our own outline, thin and flickering, thrown out to one side. It pops when they fall for it */
function tlDecoy(x,now){
  const D=CF.decoy,t=now-D.t,h=D.hit?now-D.hit:0;if(t>3||h>.35){CF.decoy=null;return;}
  const s=mdCanvas(r2ArtDef('pf'),performance.now());if(!s)return;const p=cfDecoyAt(),u=Math.min(1,t/.25),X=R2_ST.cx/CF_U+(p[0]-R2_ST.cx)/CF_U*u,Y=R2_ST.cy/CF_U+(p[1]-R2_ST.cy)/CF_U*u,w=Math.round(s.width*.7),hh=Math.round(s.height*.7);
  x.globalAlpha=h?Math.max(0,.6-h*1.8):(REDUCED||Math.floor(now*20)%3?.5:.25);x.drawImage(s,Math.round(X-w/2),Math.round(Y-hh/2),w,hh);x.globalAlpha=.7;for(let j=0;j<hh;j+=3)tlR(x,X-w/2+((j*7)%9),Y-hh/2+j,w*.9,1,'rgba(179,167,255,.25)');x.globalAlpha=1;
}

/* ---- the frame: called by cfDraw before the shots ---- */
function tlDraw(x,now,dt){
  const sc=TL.sc;if(!sc||!CF.wrap||!document.contains(CF.wrap))return;
  const id=sc.id,A=tlShip(id),S0=R2_ST;x.imageSmoothingEnabled=false;
  try{mdPump(TL.wait?24:6);}catch(_){}TL.wait=0;
  if(!TL.lost)tlArcs(x);else{TL.arcKey='';}
  tlWreck(x,dt);
  const ev=CF.ev,T=ev?now-ev.t0:9,land=sc.fx&&sc.fx.flashAt?T>=sc.fx.flashAt:true;
  /* the Pathfinder */
  {const l=TL.lun,q=l?now-l.t:9;let px=S0.cx/CF_U,py=S0.cy/CF_U;if(!REDUCED){py+=Math.sin(now*.8)*.9;if(l&&l.who==='you'&&q<.45)px+=Math.sin(q/.45*Math.PI)*4;if(l&&l.who==='dip'&&q<.55)py-=Math.sin(q/.55*Math.PI)*10;}
   const hy=sc.fx&&sc.fx.hitYou,s=mdCanvas(r2ArtDef('pf'),performance.now());if(hy&&T<.25&&!REDUCED)px+=(Math.floor(T*40)%2?1:-1)*2;
   if(sc.lost&&!TL.lost&&s&&(!hy||T>.12)){TL.lost=true;const c=document.createElement('canvas');c.width=s.width;c.height=s.height;c.getContext('2d',{willReadFrequently:true}).drawImage(s,0,0);tlBreak(c,px,py,7,9);for(let i=0;i<7;i++)cfBoom([S0.cx+(Math.random()*260-130),S0.cy+(Math.random()*70-35)],1.1+Math.random(),i*.13);cfDebris([S0.cx,S0.cy],24);}
   const bk=now-CF.blink;if(s&&!TL.lost&&bk<.7&&!REDUCED){for(let i=3;i>0;i--){x.globalAlpha=.2*(1-bk/.7);x.drawImage(s,Math.round(px-s.width/2-Math.sin(bk/.7*Math.PI)*i*12),Math.round(py-s.height/2-i*2));}x.globalAlpha=bk<.3?.45:1;}
   if(s&&!TL.lost){x.drawImage(s,Math.round(px-s.width/2),Math.round(py-s.height/2));x.globalAlpha=1;if(hy&&T<.12&&sc.fx.d&&sc.fx.d.ph)tlTint(x,s,px,py,false,.8);
     sc.ko.forEach((k,i)=>tlOut(x,k,px-S0.cx/CF_U,py-S0.cy/CF_U,now,i));
     if(sc.php<.35)[[-34,-3],[6,2]].slice(0,sc.php<.18?2:1).forEach((o,i)=>tlBurn(x,[px+o[0],py+o[1]],now,i,false));}}
  if(CF.decoy)tlDecoy(x,now);
  /* the enemy */
  if(sc.dead&&!TL.broke&&!R2.busy&&!(ev&&T<1))tlKill();   /* the round was skipped, or the Run was loaded on a won fight */
  if(TL.broke)return;
  const F=TL.foe||(TL.foe={bx:sc.ep[0],by:sc.ep[1],x:sc.ep[0],y:sc.ep[1]});F.bx+=(sc.ep[0]-F.bx)*Math.min(1,dt*5);F.by+=(sc.ep[1]-F.by)*Math.min(1,dt*5);
  if(sc.gone){F.off=(F.off||0)+dt*(20+(F.off||0)*2);}
  let X=F.bx+(F.off||0),Y=F.by-(F.off||0)*.25;const tk=sc.tell?sc.tell.k:null,t=now-TL.t0,u=REDUCED?1:Math.min(1,t/.8);
  if(!REDUCED){const m=(TL_MOVE[A.mv]||TL_MOVE.roll)(now),calm=tk==='hold'?.15:tk?.6:1;X+=m[0]*calm;Y+=m[1]*calm;
    if(tk==='broadside'||tk==='lance'||tk==='overload'){X+=Math.sin(now*47)*u*.5;}
    const l=TL.lun,q=l?now-l.t:9;if(l&&l.who==='foe'&&q<.5){const w=Math.sin(Math.min(1,q/.5)*Math.PI),k=l.kin?-A.lunge*.6:id==='lancer'?(q<.12?1:-1.6)*A.lunge:A.lunge;X+=TL_DIR[0]*k*w;Y+=TL_DIR[1]*k*w;}
    if(sc.fx&&sc.fx.beam==='you'&&!sc.fx.miss&&land&&T-(sc.fx.flashAt||0)<.22)X+=(Math.floor(T*40)%2?1:-1)*2;}
  F.x=X;F.y=Y;
  const sEs=land?sc.pips:sc.pipsWas;tlScreen(x,X,Y,id,sEs,sc.pipsMax,tk==='repair'?1:0);
  /* the target line, only ever from a scan */
  if(sc.tell&&sc.tell.arc&&!sc.busy){const a=r2Pt(R2_ARCANG[sc.tell.arc],S0.rx+26,S0.ry+26);tlLine(x,[X+TL_DIR[0]*tlW(id)*.4,Y+TL_DIR[1]*tlW(id)*.28],[a[0]/CF_U,a[1]/CF_U],'#f0506e',1,8,REDUCED?0:now*16);}
  if(sc.burn&&id==='swarm')tlFire(x,X,Y,null,sc.burn,now,id);
  const hot=sc.fx&&sc.fx.beam==='you'&&!sc.fx.miss&&land&&T-(sc.fx.flashAt||0)<.12;
  if(id==='swarm'){tlSwarm(x,X,Y,sc,now,tk,dt);if(tk&&tk!=='swarm')tlWind(x,tk,id,{yaw:0,k:tlW(id)*.625/3.9},X,Y,t,u,now);else if(tk)tlWind(x,'swarm',id,{yaw:0,k:tlW(id)*.625/3.9},X,Y,t,u,now);TL.guns=null;return;}
  /* heading: square on for a broadside, with a step in between */
  const wantB=tk==='broadside',goal=wantB?TL_BROAD:0;if(REDUCED)TL.yaw=goal;else TL.yaw+=(goal-TL.yaw)*Math.min(1,dt*7);
  const step=TL.yaw<TL_BROAD*.75?TL_BROAD:TL.yaw<TL_BROAD*.25?TL_BROAD/2:0;let s=tlSpr(id,step);if(!s&&step)s=tlSpr(id,0);
  if(s)TL.last={id,s};else if(TL.last&&TL.last.id===id)s=TL.last.s;else return;   /* a picture still being rendered: hold the one before it */
  if(!TL.wait){if(A.guns)[TL_BROAD,TL_BROAD/2].forEach(y=>mdGet(tlDef(id,y)));if(bossFoe(id)&&sc.phase<3){const a=tlPhaseArt(id,Math.max(1,sc.phase)+1);[0,TL_BROAD].forEach(y=>mdGet(tlDef(id,y,a)));}}   /* turned views, and Kael's next phase, ready before they are needed */
  if(!TL.comp||TL.comp.width!==s.W||TL.comp.height!==s.H){TL.comp=document.createElement('canvas');TL.comp.width=s.W;TL.comp.height=s.H;}
  const c=TL.comp.getContext('2d',{willReadFrequently:true});c.clearRect(0,0,s.W,s.H);c.save();c.scale(-1,1);c.drawImage(s.cv,-s.W,0);c.restore();
  const w0=[Math.round(X-s.W/2),Math.round(Y-s.H/2)];
  if(tk==='cloak'||(sc.cloak&&!sc.found)){   /* rows drop out in a moving band; once cloaked only a shimmer is left */
    const tt=REDUCED?.6:now;c.globalCompositeOperation='destination-out';for(let y=0;y<s.H;y++){const b=Math.sin(y*.35+tt*4)+Math.sin(y*.13-tt*2.3);if(sc.cloak?((y+Math.floor(tt*7))%5!==0):(y%2===0&&b>1.1-u*1.5))c.fillRect(0,y,s.W,1);}
    c.globalCompositeOperation='source-atop';c.fillStyle='rgba(155,231,255,'+(sc.cloak?.35:.22)+')';c.fillRect(0,0,s.W,s.H);c.globalCompositeOperation='source-over';}
  x.drawImage(TL.comp,w0[0],w0[1]);
  if(sc.cloak&&!sc.found)tlEdge(x,s,w0,now);
  if(hot&&!(sc.fx.d&&!sc.fx.d.eh))tlTint(x,TL.comp,X,Y,true,.85);
  const P=m=>{const q=tlP(s,m);return [X+q[0],Y+q[1]];};
  if(!sc.cloak){const fr=A.fires||[[-.6,.3,0]];if(bossFoe(id)?sc.hp<.5||sc.phase>1:sc.hp<.35)fr.slice(0,bossFoe(id)?(sc.hp<.25||sc.phase>2?4:sc.hp<.5?3:2):1).forEach((m,i)=>tlBurn(x,P(m),now,i,bossFoe(id)));}
  if(sc.burn)tlFire(x,X,Y,s,sc.burn,now,id);
  if(tk&&!(sc.firing&&T>.1))tlWind(x,tk,id,s,X,Y,t,u,now);
  /* where its shots leave from (stage units), for the effects */
  const N=P(A.nose),G=A.guns||[-1.2,1.2,0,-.5,4];TL.guns={nose:[N[0]*CF_U,N[1]*CF_U],g:Array.from({length:6},(_,i)=>{const p=P([G[0]+(G[1]-G[0])*i/5,G[2],G[3]]);return [p[0]*CF_U,p[1]*CF_U];})};
}
function tlTint(x,cv,X,Y,own,al){const t=TL.tint||(TL.tint=document.createElement('canvas'));t.width=cv.width;t.height=cv.height;const c=t.getContext('2d');c.drawImage(cv,0,0);c.globalCompositeOperation='source-in';c.fillStyle='#f4f4f4';c.fillRect(0,0,t.width,t.height);x.globalAlpha=al;x.drawImage(t,Math.round(X-t.width/2),Math.round(Y-t.height/2));x.globalAlpha=1;}
/* a cloaked ship: broken glints along where its edge would be */
function tlEdge(x,s,w0,now){
  const ix=s.fr.idx,t=REDUCED?0:Math.floor(now*5);
  if(!s.fr.edge){const a=(i,j)=>i>=0&&j>=0&&i<s.W&&j<s.H&&ix[j*s.W+i],q=[];for(let j=0;j<s.H;j++)for(let i=0;i<s.W;i++)if(a(i,j)&&!(a(i-1,j)&&a(i+1,j)&&a(i,j-1)&&a(i,j+1)))q.push([i,j]);s.fr.edge=q;}
  x.fillStyle='#9be7ff';s.fr.edge.forEach(e=>{if(((e[0]*7+e[1]*13+t*5)%11)<4)x.fillRect(w0[0]+s.W-1-e[0],w0[1]+e[1],1,1);});
}

/* ---- words: the tag under the enemy and the readout strip beside the stage. Both say what the picture says ---- */
function tlIconEl(k){const c=el('canvas','tl-ic');c.width=c.height=9;c.setAttribute('aria-hidden','true');tlIcon(c.getContext('2d'),k,0,0,(TL_KIND[k]||TL_KIND.unknown).col);return c;}
function tlTag(box,ep,id){
  const sc=TL.sc;if(!sc||!sc.tell||sc.busy||sc.v.over)return;const T=sc.tell,g=el('div','tl-tag'+(T.arc?' read':'')+(T.hit?' hit':''));g.appendChild(tlIconEl(T.k));const s=el('span');s.textContent=T.s+(T.arc?' · '+r2U(T.arc):T.hit&&!T.read?' · ?':'');g.appendChild(s);
  const y=ep[1]/CF_U+tlW(id)*.35+1;g.style.top=Math.min(y/CF_H*100,54).toFixed(2)+'%';box.appendChild(g);
}
function tlReadout(host,f,v,D,opt){
  const E=v.enemy,def=RD.ENEMIES[f.enemyId]||{},home=!!(opt&&opt.home),sc=TL.sc,T=sc?sc.tell:null,n=el('div','tl-es'+(home?' home':''));
  const pip=(a,m)=>m?'◆'.repeat(clamp(a,0,m))+'◇'.repeat(Math.max(0,m-Math.max(0,a))):'NONE',max=E.screenPipsMax,es=D.es==null?E.screenPips:Math.ceil(D.es/RC.PIP),am=Math.max(def.armourPips||0,E.armourMax||0,E.armour||0);
  const A=el('div','a');A.innerHTML='<h3></h3><small></small>';A.children[0].textContent=r2U(def.name||E.name);A.children[0].title=E.name||def.name;
  const ph=sc&&sc.phase,kael=bossFoe(f.enemyId);A.children[1].textContent=(kael?'':r2U(def.faction||'')+' · ')+'SPEED '+v.speed.enemy+(f.enemyId==='swarm'?' · '+sc.drones+' DRONE'+(sc.drones===1?'':'S'):'')+(sc&&sc.cloak?' · CLOAKED':'');
  if(kael)n.classList.add('kael');
  if(ph){const b=el('b','tl-ph');b.textContent='PHASE '+ph+' OF '+(E.phases||3);A.children[1].prepend(b,' · ');}n.appendChild(A);
  const B=el('div','b');B.innerHTML='<div class="r2-bar"><span>HULL</span><div class="qb"><i></i></div><b></b></div><div class="r2-pp"><span>SCREEN</span><b class="sc"></b><span>ARMOUR</span><b class="ar"></b></div>';n.appendChild(B);
  B.querySelector('.ar').textContent=pip(E.armour||0,am);
  (def.phases||[]).slice(1).forEach(q=>{const m=el('u');m.style.left=q.at*100+'%';B.querySelector('.qb').appendChild(m);});   /* where the next phase begins */
  const set=(eh,s)=>{B.querySelector('i').style.width=clamp(eh/E.hullMax*100,0,100)+'%';B.querySelector('.r2-bar b').textContent=Math.round(eh)+' / '+E.hullMax;B.querySelector('.sc').textContent=pip(s,max);};
  /* our shot is still in flight: the readout holds its old values until it lands */
  {const cs=R2.busy&&R2.feedN>0?R2.feed[R2.feedN-1]:null,cx=cs&&cs.fx,left=cx&&cx.flashAt&&cx.d&&(cx.d.eh||cx.d.es)?(cx.flashAt*1000-(performance.now()-(R2.stepT||0))*cfRate())/cfRate():0;
   if(left>30){set(Math.min(E.hullMax,D.eh+(cx.d.eh||0)),D.es==null?es:Math.ceil((D.es+(cx.d.es||0))/RC.PIP));setTimeout(()=>set(D.eh,es),left);}else set(D.eh,es);}
  const C=el('div','c'+(T&&T.arc?' read':'')+(T&&T.hit?' hit':''));
  if(T){C.appendChild(tlIconEl(T.k));const s=el('span');s.innerHTML='<b></b><small></small>';s.children[0].textContent=T.t;s.children[1].textContent=tlSub(T)+(T.turns>0&&T.read&&!R2.busy?' · READ FOR '+T.turns+' TURN'+(T.turns===1?'':'S'):'');C.appendChild(s);}
  else{const s=el('span');s.innerHTML='<b></b>';s.children[0].textContent=v.over&&!R2.busy?(v.over==='won'?'DESTROYED':'THE FIGHT IS OVER'):'THE ROUND PLAYS OUT';C.appendChild(s);}
  n.appendChild(C);
  const row=el('div','d'),add=(n1,t1,c)=>{const p=el('p',c||'');p.innerHTML='<b></b> <span></span>';p.children[0].textContent=r2U(n1);p.children[1].textContent=t1||'';p.title=t1||'';if(!n1)p.children[0].remove();row.append(p,' ');return p;},hz=v.hazard||typeof RM.hazard==='function'?(()=>{try{return RM.hazard(R2.R);}catch(_){return null;}})():null;
  if(D.burn){const b=add('ON FIRE',D.burn.dmg+' A TURN, '+(D.burn.turns===1?'1 MORE TURN':D.burn.turns+' MORE TURNS'),'fire');b.prepend(cfFlameIc(cfHeat(D.burn)));}
  if(T&&T.say)add('',T.say);
  if(E.held&&!v.over&&!R2.busy)E.held.forEach(h=>add('Holds your '+h.name,h.left+' more hull damage and it is ours again.','hz'));   /* our own part on its hook */
  if(E.next&&E.next.name&&!v.over&&!R2.busy)add('NEXT: '+E.next.name,E.next.in===1?'next turn':'in '+E.next.in+' turns');
  if(hz&&hz.next)add(hz.name,(hz.next.text||(typeof hz.next==='string'&&hz.next))||'','hz');
  if(v.strain&&!R2.busy)add('BOTH SHIPS RUNNING HOT','Hits land '+Math.round(v.strain*6)+'% harder.','hz');
  /* what is always true of it goes in small tags beside its name, with the full sentence when you point at one */
  {const tg=el('div','tl-tags'),tag=(t1,say,c)=>{const q=el('span',c||'');q.textContent=r2U(t1);q.title=say||'';tg.appendChild(q);};
   (E.traits||[]).filter(Boolean).forEach(t=>tag(t.name,t.t));if(E.signature)tag(E.signature.name,E.signature.text);if(E.phaseName&&!R2.busy)tag(E.phaseName,'');if(hz&&hz.name)tag(hz.name,hz.text,'hz');if(tg.childElementCount)A.appendChild(tg);}
  n.appendChild(row);
  host.appendChild(n);
}
/* a small flame for words, taller the hotter it burns */
function cfFlameIc(heat){const c=el('canvas','cf-fl');c.width=9;c.height=11;c.setAttribute('aria-hidden','true');const x=c.getContext('2d'),h=clamp(5+Math.floor(heat*.7),5,11);for(let q=0;q<h;q++){const u=q/h,w=Math.max(1,Math.round(7*(1-u*u)*(q?1:.7)));x.fillStyle=u<.3?'#fff1c2':u<.6?'#ffcd75':'#ef7d57';x.fillRect(Math.round((9-w)/2),10-q,w,1);}return c;}
/* the words round our own arcs, for the stage SVG */
function tlLabels(D,v){
  const S0=R2_ST,sc=TL.sc,out=[];[['fore',S0.cx+S0.rx+32,S0.cy+52,'start'],['aft',S0.cx-S0.rx-32,S0.cy+52,'end'],['port',S0.cx,S0.cy-S0.ry-60,'middle'],['stbd',S0.cx,S0.cy+S0.ry+50,'middle']].forEach(l=>{
    const A=sc.arcs[l[0]],p=Math.round(D.arcs[l[0]]),c=p<35?' low':p<60?' mid':'',note=A.lock?'LOCKED':A.brace>1?'BRACED':A.brace?'BRACE':A.aim&&!sc.busy?'TARGET':p<=0?'DOWN':'';
    out.push('<text class="r2-al'+c+(A.brace?' br':'')+(A.lock?' lk':'')+'" x="'+l[1]+'" y="'+l[2]+'" text-anchor="'+l[3]+'">'+r2U(l[0])+(note&&l[3]==='middle'?' · '+note:'')+'</text><text class="r2-av'+c+'" x="'+l[1]+'" y="'+(l[2]+31)+'" text-anchor="'+l[3]+'">'+p+'%</text>'+(note&&l[3]!=='middle'?'<text class="r2-al'+c+(A.brace?' br':'')+(A.lock?' lk':'')+'" x="'+l[1]+'" y="'+(l[2]+54)+'" text-anchor="'+l[3]+'">'+note+'</text>':''));});
  return out.join('');
}

/* ---- the pace: cfRate() in ui-cfkit.js. Holding F plays a round at four times the speed, like a transit on the map ---- */
function r2FeedWait(ms,fn){clearTimeout(R2.feedT);const w=window.__FASTFEED__?0:ms/cfRate();R2.feedFn=fn;R2.feedEnd=performance.now()+w;R2.feedT=setTimeout(fn,w);}
function tlFast(on){on=!!on;if(!!R2.cff===on)return;const was=cfRate(),left=Math.max(0,(R2.feedEnd||0)-performance.now());R2.cff=on;if(R2.busy&&R2.feedFn){const w=left*was/cfRate();R2.feedEnd=performance.now()+w;clearTimeout(R2.feedT);R2.feedT=setTimeout(R2.feedFn,w);}cfPaceCss();document.body.classList.toggle('r2-fast',on);}
document.addEventListener('keydown',e=>{if((e.key==='f'||e.key==='F')&&R2.live&&R2.busy&&!R2.pause&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA')return;tlFast(true);}});
document.addEventListener('keyup',e=>{if(e.key==='f'||e.key==='F')tlFast(false);});
['pointerup','pointercancel','blur'].forEach(t=>window.addEventListener(t,()=>tlFast(false)));
function tlFastBtn(cls){const b=el('button',cls||'tl-ff');b.type='button';b.textContent='HOLD F: ×4';b.title='Hold to play the round faster';b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();tlFast(true);});b.addEventListener('click',e=>e.stopPropagation());return b;}

/* test hook: the enemy art at stage size, and the current scene */
R2.t=Object.assign(R2.t||{},{art:{list:()=>Object.keys(R2_ARTDEF).filter(k=>k!=='pf'),def:(id,y)=>tlDef(id,y?TL_BROAD:0),render:d=>{const c=mdGet(d);while(!c.frames.length)mdPump(50);const s=mdCanvas(d,0),q=document.createElement('canvas');q.width=s.width;q.height=s.height;q.getContext('2d').drawImage(s,0,0);return q;}},tl:TL});
