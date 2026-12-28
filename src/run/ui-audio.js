/* ==== RUN AUDIO: music, the drive, and the sounds a Run was missing ====
   All synthesized, no files. The title theme (title.js) sets the sound: square lead, triangle bass, square arpeggio, noise drums,
   A minor and its neighbours. Its opening figure, E D C D C A, turns up slowed, lowered or answered in most of the pieces here.
   - MU, the music player: a 16-step sequencer with lookahead. muWant() picks the piece from the state of the Run; pieces change on a
     bar line (on a half bar going into a fight) with a crossfade. Layers inside a piece (tension, Kael's phases) fade on their own.
   - DRV, the fold drive: follows S.warpEff.
   - AU_FX: extra one-shot sounds, added to core.js's FX and SND.
   Volumes: Music, Effects and Voices sit under the master volume.
   auTick runs ten times a second from r2Travel. Nothing here changes a rule. */

/* ---- volumes, kept on this device ---- */
const AUV={m:1,f:1,v:1};
try{const j=JSON.parse(localStorage.getItem('pf-audio')||'null');if(j)['m','f','v'].forEach(k=>{if(typeof j[k]==='number')AUV[k]=clamp(j[k],0,1);});}catch(e){}
function auSave(){try{localStorage.setItem('pf-audio',JSON.stringify(AUV));}catch(e){}}
const auFxMul=()=>R2.live?AUV.f:1;
/* the voices' own channel: same shape as BUS, so vox() takes it */
let AUVB=null;
function auVoice(){
  if(!BUS)return BUS;
  if(!AUVB||AUVB.c!==BUS.c){const g=BUS.c.createGain();g.connect(BUS.comp||BUS.c.destination);AUVB={c:BUS.c,master:g,send:BUS.send};}
  AUVB.master.gain.value=.9*VOL()*AUV.v;return AUVB;
}

/* ---- the pieces ----
   ch: one chord a bar [bass note, three arpeggio notes]. A, B: lead lines, eight eighths a bar, 0 holds (up to sus eighths) or rests.
   form: which lead each time round ('-' is a round without one), so a sector's music breathes instead of repeating every 20 seconds.
   k, s, h: kick, snare and hat, 16 steps. */
const MUP={
  lanes:{bpm:96,sus:4,lead:'p25',lv:.075,echo:1,form:['A','-','B','-','A','B','-'],bass:'walk',arp:[0,1,2,1],av:.03,pad:.02,h:'..x...x...x...x.',hv:.03,
    ch:[[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62],[45,57,60,64],[41,57,60,65],[43,55,59,62],[48,55,60,64]],
    A:[[76,0,0,74,72,0,74,0],[72,0,0,69,0,0,0,0],[76,0,0,79,0,76,74,0],[74,0,0,0,0,0,71,0],[72,0,0,74,76,0,0,0],[77,0,76,0,72,0,69,0],[71,0,74,0,79,0,0,74],[76,0,0,0,0,0,0,0]],
    B:[[69,0,0,72,0,0,71,0],[69,0,0,65,0,0,0,0],[67,0,0,72,0,0,76,0],[74,0,71,0,67,0,0,0],[69,0,72,0,76,0,0,0],[81,0,0,79,77,0,76,0],[74,0,0,76,74,0,71,0],[72,0,0,0,0,0,0,0]]},
  shoals:{bpm:88,sus:3,lead:'triangle',lv:.17,echo:1,form:['-','A','-','B','A','-'],bass:'lope',arp:[0,2,1,2],av:.026,pad:.02,k:'x.........x.....',kv:.22,h:'....x.......x..x',hv:.04,
    ch:[[38,57,62,65],[43,55,59,62],[38,57,62,65],[36,55,60,64],[38,57,62,65],[41,57,60,65],[43,55,59,62],[38,57,62,65]],
    A:[[74,0,77,0,76,0,74,0],[71,0,0,74,0,0,0,0],[69,0,74,0,77,0,81,0],[79,0,76,0,72,0,0,0],[74,0,77,0,76,0,74,0],[72,0,0,69,0,65,0,0],[67,0,71,0,74,0,71,0],[74,0,0,0,0,0,0,0]],
    B:[[81,0,0,0,79,0,77,0],[79,0,0,74,0,0,0,0],[77,0,0,76,74,0,69,0],[72,0,0,0,76,0,0,0],[74,0,0,0,69,0,0,0],[77,0,76,0,72,0,0,0],[71,0,0,74,0,0,67,0],[69,0,0,0,0,0,0,0]]},
  murk:{bpm:76,sus:5,lead:'sine',lv:.15,echo:2,form:['A','-','B','-'],bass:'long',arp:[0,-1,2,-1,1,-1,-1,-1],av:.034,pad:.034,
    ch:[[45,57,60,64],[46,58,62,65],[45,57,60,64],[43,55,58,62],[45,57,60,64],[46,58,62,65],[41,57,60,65],[40,56,59,64]],
    A:[[76,0,0,0,0,0,77,0],[74,0,0,0,0,0,0,0],[72,0,0,0,76,0,0,0],[70,0,0,0,0,0,0,0],[69,0,0,0,72,0,0,0],[74,0,0,0,0,0,77,0],[76,0,0,0,72,0,0,0],[71,0,0,0,0,0,0,0]],
    B:[[0,0,0,0,0,0,0,0],[82,0,0,0,81,0,0,0],[0,0,0,0,0,0,0,0],[79,0,0,0,74,0,0,0],[0,0,0,0,0,0,0,0],[77,0,0,0,74,0,0,0],[72,0,0,0,69,0,0,0],[68,0,0,0,0,0,0,0]]},
  dead:{bpm:70,sus:6,lead:'triangle',lv:.2,echo:2,form:['A','-','B','-','-'],bass:'long',arp:[0,-1,-1,-1,1,-1,-1,-1],av:.03,pad:.04,
    ch:[[33,57,60,64],[33,57,60,64],[41,57,60,65],[41,57,60,65],[38,57,62,65],[38,57,62,65],[40,57,59,64],[40,56,59,64]],
    A:[[64,0,0,0,0,62,60,0],[62,0,0,0,60,0,57,0],[60,0,0,0,0,0,0,0],[0,0,0,0,57,0,60,0],[62,0,0,0,65,0,0,0],[64,0,62,0,57,0,0,0],[59,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]],
    B:[[69,0,0,0,0,0,0,0],[0,0,0,0,67,0,64,0],[65,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[62,0,0,0,0,0,65,0],[69,0,0,0,0,0,0,0],[69,0,0,0,0,0,0,0],[68,0,0,0,71,0,0,0]]},
  sill:{bpm:104,sus:4,lead:'p25',lv:.075,echo:1,form:['A','-','B','A','-'],bass:'walk',arp:[0,1,2,1],av:.028,pad:.026,k:'x.......x.......',kv:.28,s:'....x..x....x...',sv:.05,
    ch:[[45,57,60,64],[45,57,60,64],[41,57,60,65],[43,55,59,62],[45,57,60,64],[48,55,60,64],[38,57,62,65],[40,56,59,64]],
    A:[[76,0,74,72,74,0,72,69],[0,0,0,0,0,0,0,0],[72,0,69,65,69,0,0,0],[71,0,74,0,79,0,0,0],[76,0,74,72,74,0,72,69],[67,0,72,0,76,0,0,0],[77,0,76,0,74,0,72,0],[71,0,0,0,68,0,0,0]],
    B:[[81,0,0,0,76,0,0,0],[79,0,76,0,72,0,0,0],[77,0,0,0,72,0,0,0],[74,0,0,0,71,0,0,0],[72,0,76,0,81,0,0,0],[79,0,0,0,76,0,72,0],[74,0,77,0,81,0,0,0],[80,0,0,0,76,0,0,0]]},
  fight:{bpm:148,sus:2,lead:'p25',lv:.1,form:['-','A','B','A','A','-','B'],bass:'drive',arp:[0,1,2,1],av:.032,hot:1,k:'x...x...x...x.x.',kv:.55,s:'....x.......x...',sv:.26,h:'x.x.x.x.x.x.x.xx',hv:.07,
    ch:[[45,57,60,64],[45,57,60,64],[41,57,60,65],[43,55,59,62],[45,57,60,64],[48,55,60,64],[38,57,62,65],[40,56,59,64]],
    A:[[81,0,76,79,0,76,74,76],[72,74,76,0,69,0,72,74],[77,0,76,72,0,69,72,0],[74,0,71,74,79,0,74,71],[81,0,76,79,0,76,84,0],[79,0,76,72,76,0,79,0],[77,76,74,0,69,0,74,77],[76,0,0,71,0,68,71,74]],
    B:[[69,0,72,0,76,0,79,0],[76,0,0,0,74,72,74,0],[77,0,0,72,0,0,69,0],[71,0,74,0,79,0,83,0],[81,0,0,0,79,0,76,0],[72,0,76,0,79,0,0,0],[77,0,74,0,69,0,65,0],[68,0,71,0,76,0,80,0]]},
  guardian:{bpm:132,sus:3,lead:'square',lv:.09,form:['A','B','-','A','B'],bass:'gallop',arp:[0,2,1,2],av:.028,hot:1,k:'x..x..x.x..x..x.',kv:.6,s:'....x.......x..x',sv:.28,h:'..x...x...x...x.',hv:.08,
    ch:[[38,57,62,65],[38,57,62,65],[34,58,62,65],[33,57,61,64],[38,57,62,65],[41,57,60,65],[43,58,62,67],[33,57,61,64]],
    A:[[62,0,0,65,0,0,69,0],[68,0,69,0,65,0,62,0],[70,0,0,69,0,65,0,0],[64,0,0,61,0,0,64,0],[62,0,0,65,0,0,69,0],[72,0,69,0,65,0,0,0],[70,0,67,0,74,0,70,0],[73,0,0,0,69,0,64,0]],
    B:[[74,0,0,77,0,0,81,0],[80,0,81,0,77,0,74,0],[82,0,81,0,77,0,74,0],[76,0,73,0,69,0,0,0],[74,0,0,77,0,0,81,0],[84,0,81,0,77,0,72,0],[79,0,82,0,79,0,74,0],[73,0,76,0,81,0,0,0]]},
  /* Kael: his figure (A, then C B) in the first half, ours thrown back at him in the second. ph2 and ph3 come in with his phases */
  kael:{bpm:138,step:[0,6,14],sus:3,lead:'saw',lv:.085,form:['A','B'],bass:'gallop',arp:[0,1,2,1],av:.028,hot:1,k:'x.....x.x.....x.',kv:.62,s:'....x.......x...',sv:.3,h:'x...x...x...x...',hv:.07,
    ch:[[33,57,60,64],[41,57,60,65],[38,57,62,65],[40,56,59,64],[33,57,60,64],[41,57,60,65],[38,59,62,65],[40,56,59,64]],
    A:[[69,0,0,72,71,0,0,0],[69,0,0,65,0,0,69,0],[74,0,0,77,76,0,74,0],[71,0,0,68,0,0,64,0],[69,0,0,72,71,0,76,0],[77,0,0,76,72,0,69,0],[74,0,72,0,71,0,69,0],[68,0,0,71,0,0,76,0]],
    B:[[76,0,74,72,74,0,72,69],[72,0,69,65,69,0,0,0],[77,0,74,0,81,0,77,0],[80,0,0,76,0,0,71,0],[81,0,79,76,79,0,76,74],[77,0,76,72,74,0,72,69],[74,0,77,0,81,0,83,0],[84,0,0,83,0,0,80,0]]},
  port:{bpm:104,swing:.17,sus:3,lead:'triangle',lv:.19,echo:1,form:['A','B','-','A','-'],bass:'stroll',arp:[-1,0,-1,2,-1,1,-1,2],av:.032,pad:.018,k:'x.......x.......',kv:.2,s:'....x.......x...',sv:.05,h:'..x...x...x...x.',hv:.035,
    ch:[[48,55,60,64],[45,57,60,64],[41,57,60,65],[43,55,59,62],[48,55,60,64],[40,55,59,64],[41,57,60,65],[48,55,60,64]],
    A:[[67,0,72,0,76,0,74,72],[69,0,72,0,76,0,0,0],[77,0,76,0,72,0,69,0],[71,0,74,0,79,0,0,0],[76,0,79,0,76,0,72,0],[71,0,67,0,71,0,0,0],[69,0,72,0,74,0,71,0],[72,0,0,0,0,0,0,0]],
    B:[[79,0,0,76,0,0,72,0],[76,0,0,72,0,0,69,0],[72,0,74,0,77,0,0,0],[74,0,71,0,67,0,0,0],[76,0,74,72,74,0,72,0],[71,0,0,74,0,0,0,0],[77,0,76,0,74,0,72,0],[72,0,0,0,0,0,0,0]]},
  people:{bpm:84,sus:5,lead:'triangle',lv:.17,echo:1,form:['A','-','B','-'],bass:'long',arp:[0,-1,1,-1,2,-1,1,-1],av:.034,pad:.032,
    ch:[[41,57,60,65],[48,55,60,64],[38,57,62,65],[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62],[48,55,60,64]],
    A:[[72,0,0,0,69,0,0,0],[67,0,0,72,0,0,0,0],[74,0,0,0,69,0,65,0],[64,0,0,0,0,0,0,0],[69,0,0,0,72,0,77,0],[76,0,0,0,72,0,0,0],[74,0,0,0,71,0,67,0],[72,0,0,0,0,0,0,0]],
    B:[[77,0,0,76,0,0,72,0],[72,0,0,0,0,0,67,0],[69,0,0,0,74,0,0,0],[72,0,0,71,0,0,69,0],[65,0,0,69,0,0,72,0],[76,0,0,0,0,0,0,0],[74,0,0,72,0,0,71,0],[72,0,0,0,0,0,0,0]]},
  win:{bpm:112,once:1,sus:6,lead:'p25',lv:.11,echo:1,form:['A'],bass:'walk',arp:[0,1,2,1],av:.034,pad:.03,k:'x...x...x...x...',kv:.35,s:'....x.......x...',sv:.12,h:'..x...x...x...x.',hv:.05,
    ch:[[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62],[41,57,60,65],[43,55,59,62],[48,55,60,64],[48,55,60,64]],
    A:[[76,0,74,72,74,0,76,0],[77,0,76,72,0,0,0,0],[79,0,76,0,72,0,76,0],[74,0,0,0,79,0,0,0],[81,0,79,77,79,0,81,0],[83,0,79,0,74,0,83,0],[84,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]]},
  loss:{bpm:66,once:1,sus:6,lead:'triangle',lv:.22,echo:2,form:['A'],bass:'long',arp:[0,-1,1,-1,2,-1,-1,-1],av:.03,pad:.04,
    ch:[[45,57,60,64],[41,57,60,65],[48,55,60,64],[40,56,59,64],[41,57,60,65],[45,57,60,64]],
    A:[[76,0,0,74,72,0,0,0],[74,0,0,72,69,0,0,0],[67,0,0,0,72,0,0,0],[71,0,0,0,68,0,0,0],[69,0,0,67,65,0,0,0],[69,0,0,0,0,0,0,0]]}
};
const MUP_SECTOR=['lanes','shoals','murk','dead','sill'];
const MU_LEVEL=.115;                          /* the whole music channel, before the Music volume: keeps it under the effects */
const MU_AHEAD=.22;
const MU={cur:null,old:[],want:null,timer:0,bus:null,round:{},done:null,prev:0,lay:{tens:0,ph2:0,ph3:0,drum:1}};

/* one note: an oscillator with a chip envelope. 'p25' is a 25% pulse */
function muWave(c){if(!c._p25){const n=32,re=new Float32Array(n),im=new Float32Array(n);for(let i=1;i<n;i++){re[i]=Math.sin(Math.PI*i*.5)/(Math.PI*i)*2;im[i]=(1-Math.cos(Math.PI*i*.5))/(Math.PI*i)*2;}c._p25=c.createPeriodicWave(re,im);}return c._p25;}
function muNote(c,out,type,midi,t,dur,vol,o){
  o=o||{};const os=c.createOscillator(),g=c.createGain(),f=440*Math.pow(2,(midi-69)/12),att=o.att||.004,end=t+Math.max(dur,att+.02);
  if(type==='p25')os.setPeriodicWave(muWave(c));else os.type=type==='saw'?'sawtooth':type;
  os.frequency.setValueAtTime(o.from||f,t);if(o.to)os.frequency.exponentialRampToValueAtTime(o.to,end);
  if(o.det)os.detune.value=o.det;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);
  if(o.pad){g.gain.setValueAtTime(vol,Math.max(t+att,end-.25));g.gain.linearRampToValueAtTime(0,end);}
  else{g.gain.setTargetAtTime(vol*.55,t+att,.09);g.gain.setValueAtTime(vol*.55,Math.max(t+att+.01,end-.03));g.gain.linearRampToValueAtTime(0,end);}
  let n=os;if(o.lp){const q=c.createBiquadFilter();q.type='lowpass';q.frequency.value=o.lp;os.connect(q);n=q;}
  n.connect(g);g.connect(out);os.start(t);os.stop(end+.02);
}
function muHit(c,out,t,dur,vol,hp){const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=noiseBuf(c);f.type='highpass';f.frequency.value=hp;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(out);s.start(t,(t*7)%1.4);s.stop(t+dur+.02);}
const muDrum=(c,out,t,vol)=>muNote(c,out,'triangle',40,t,.13,vol,{from:150,to:42,att:.002});

/* a playing piece: its own gain, one gain per layer, an echo for the lead */
function muMake(c,dest,name,t){
  const P=MUP[name],M={name,P,c,step:0,next:t,sx:60/P.bpm/4,round:MU.round[name]||0,out:c.createGain(),lay:{}};
  {const v=c.createGain();v.gain.value=P.hot?.78:1;M.out.connect(v);v.connect(dest);}   /* fights are busier, so they sit a little lower */
  ['base','drum','tens','ph2','ph3'].forEach(k=>{const g=c.createGain();g.gain.value=k==='base'?1:(MU.lay[k]||0);g.connect(M.out);M.lay[k]=g;});
  M.lead=M.lay.base;
  if(P.echo){const d=c.createDelay(1.2),fb=c.createGain(),w=c.createGain(),b=60/P.bpm;d.delayTime.value=Math.min(1.1,b*.75);fb.gain.value=P.echo===2?.45:.28;w.gain.value=P.echo===2?.42:.26;
    M.lead=c.createGain();M.lead.connect(M.lay.base);M.lead.connect(d);d.connect(fb);fb.connect(d);d.connect(w);w.connect(M.lay.base);}
  return M;
}
/* everything that sounds on one sixteenth */
function muStep(M){
  const P=M.P,c=M.c,bars=P.ch.length,bar=Math.floor(M.step/16)%bars,s=M.step%16,sx=M.sx,ch=P.ch[bar],B=M.lay.base,D=M.lay.drum,T=M.lay.tens;
  let t=M.next;if(P.swing&&s%4>=2)t+=sx*2*P.swing;
  const on=(k,i)=>P[k]&&P[k][i]==='x',r=ch[0];
  /* lead */
  const L=P[P.form[M.round%P.form.length]];
  if(L&&s%2===0){const e=s/2,n=L[bar][e];if(n){let len=1;while(e+len<8&&L[bar][e+len]===0&&len<P.sus)len++;
    muNote(c,M.lead,P.lead,n,t,sx*2*len*.94,P.lv,{att:P.hot?.004:.02,lp:P.lead==='saw'?2600:0});
    if(P===MUP.kael)muNote(c,M.lay.ph3,'p25',n+12,t,sx*2*len*.9,.05);}}
  /* bass */
  const bv=.2,b=(n,len,v)=>muNote(c,B,'triangle',n,t,sx*len,v||bv);
  if(P.bass==='drive'){if(s%2===0)b(r+(s%4===2?12:0),1.8,.25);}
  else if(P.bass==='gallop'){if(s%4!==1){b(r+(s===14?12:0),s%4===0?1.8:.9,.25);if(s%4===0)muNote(c,B,'saw',r,t,sx*1.6,.06,{lp:520});}}
  else if(P.bass==='walk'){const w={0:0,6:0,8:7,12:12}[s];if(w!=null)b(r+w,s===0?5:3.4);}
  else if(P.bass==='lope'){const w={0:0,6:12,10:7}[s];if(w!=null)b(r+w,s===0?5:3);}
  else if(P.bass==='stroll'){if(s%4===0)b(r+[0,7,12,7][s/4],3);}
  else if(s===0)b(r,15,.2);
  /* arpeggio */
  if(P.hot||s%2===0){const ai=P.hot?s:s/2,a=P.arp[ai%P.arp.length];if(a>=0)muNote(c,B,'square',ch[1+a]+12,t,sx*(P.hot?.8:1.7),P.av*(s===0?1.2:1),{lp:P.hot?0:3200});}
  /* pad: two quiet, slightly detuned notes a bar */
  if(P.pad&&s===0){muNote(c,B,'saw',ch[1],t,sx*16.4,P.pad,{att:.5,pad:1,lp:900,det:-6});muNote(c,B,'saw',ch[3],t,sx*16.4,P.pad,{att:.6,pad:1,lp:1000,det:6});}
  /* drums, with a fill at the end of each round */
  const fill=P.hot&&bar===bars-1&&s>=12;
  if(on('k',s))muDrum(c,D,t,P.kv);
  if(on('s',s)||fill)muHit(c,D,t,fill?.09:.14,(P.sv||.1)*(fill?.7:1),1300);
  if(on('h',s))muHit(c,D,t,.035,P.hv,7000);
  /* tension: a low pulse, a tick, and a high note that leans on its neighbour */
  if(!P.once){
    if(s%4===0||s%4===3)muNote(c,T,'saw',r<40?r+12:r,t,sx*.9,P.hot?.05:.13,{lp:420});
    if(s%4===2)muHit(c,T,t,.025,.05,8000);
    if(s===0&&bar%2===0){muNote(c,T,'sine',88,t,sx*12,.03,{att:.2,pad:1});muNote(c,T,'sine',89,t+sx*12,sx*4,.03,{att:.05,pad:1});}
  }
  if(P===MUP.kael){
    if(s%2===1)muHit(c,M.lay.ph2,t,.03,.08,7600);
    if(s%4===0)muNote(c,M.lay.ph2,'square',ch[1+(s/4)%3],t,sx*3.4,.055,{lp:1800});
    if(s%8===4||s===14)muDrum(c,M.lay.ph3,t,.5);
    if(s%2===0)muNote(c,M.lay.ph3,'saw',r+12,t,sx*1.6,.07,{lp:1100});
  }
}
function muAdvance(M){
  M.step++;M.next+=M.sx;
  if(M.step%(16*M.P.ch.length)===0){M.round++;MU.round[M.name]=M.round;if(M.P.once)M.end=true;}
  if(M.P.step&&M.step%16===0)M.sx=60/(M.P.bpm+M.P.step[MU.lay.ph3>.5?2:MU.lay.ph2>.5?1:0])/4;   /* Kael pushes the pace, a bar at a time */
}

/* ---- the player ---- */
const muLevel=()=>.9*VOL()*AUV.m*MU_LEVEL*(HP.h?.45:1);   /* steps back while someone is talking */
function muDrop(M,at,fade){
  const g=M.out.gain,t=Math.max(at,M.c.currentTime);
  try{if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else{g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);}g.linearRampToValueAtTime(0,t+fade);}catch(e){}
  M.stopAt=t+fade;MU.old.push(M);
}
function muStart(name,t,fade){
  const M=muMake(MU.bus.context,MU.bus,name,t),g=M.out.gain;g.setValueAtTime(0,t);g.linearRampToValueAtTime(1,t+fade);MU.cur=M;return M;
}
function muPump(){
  const c=AC;if(!c||!MU.bus)return;const hz=c.currentTime+MU_AHEAD;
  MU.old=MU.old.filter(M=>{if(c.currentTime>M.stopAt+.1){try{M.out.disconnect();}catch(e){}return false;}while(M.next<hz&&M.next<M.stopAt){muStep(M);muAdvance(M);}return true;});
  let M=MU.cur;
  if(!M){if(MU.want&&MU.want!==MU.done){muStart(MU.want,c.currentTime+.06,.5);M=MU.cur;}else{if(!MU.old.length&&!MU.want)muHalt();return;}}
  if(M.next<c.currentTime-.4)M.next=c.currentTime+.05;   /* the machine stalled: pick the beat up again instead of rushing the missed notes */
  while(M&&M.next<hz){
    const hot=MU.want&&MUP[MU.want].hot;
    if(MU.want!==M.name&&M.step%(hot?8:16)===0){
      const at=M.next,bar=M.sx*16;muDrop(M,at,hot?bar*.4:bar);MU.cur=null;M=null;
      if(MU.want&&MU.want!==MU.done)M=muStart(MU.want,at,MUP[MU.want].hot?.05:.6);
      continue;
    }
    if(M.end){MU.done=M.name;M.stopAt=M.next+4;MU.old.push(M);MU.cur=null;M=null;break;}   /* a one-off piece rings out */
    muStep(M);muAdvance(M);
  }
}
function muHalt(){clearInterval(MU.timer);MU.timer=0;}
function muStop(fade){if(MU.cur){muDrop(MU.cur,AC.currentTime,fade||.3);MU.cur=null;}MU.want=null;}
/* what should be playing now */
function muWant(){
  const R=R2.R;
  if(!R2.live||!R||S.mute||document.hidden||AUV.m<=0)return null;
  if(R.over)return R.over==='won'?'win':'loss';
  if(R2.pause&&performance.now()>MU.prev)return null;
  if(R.phase==='fight'&&R.fight){const m=R.fight.meta||{};return bossFoe(R.fight.enemyId)?'kael':m.guardian?'guardian':'fight';}
  const t=R.cur&&R.cur.type,O=R.offers;
  if(R.phase==='refit'||(R.phase==='offers'&&O&&(O.shop||O.trader)))return 'port';
  if(R.phase==='event'&&t!=='anomaly')return 'people';
  return MUP_SECTOR[clamp(R.sector,1,5)-1];
}
function muLayers(){
  const R=R2.R;if(!R)return;const L=MU.lay,f=R.phase==='fight'&&R.fight,ph=f&&f.enemy&&f.enemy.phase||1;
  L.tens=f?(f.ship.hull<f.ship.hullMax*.35?1:0):R.phase!=='choose'?0:R.intercept?1:clamp((R.threat-20)/50,0,.85);
  L.ph2=ph>=2?1:0;L.ph3=ph>=3?1:0;L.drum=1;
}
function muTick(){
  const w=muWant(),c=AC;
  if(w!=='win'&&w!=='loss')MU.done=null;
  if(!c||!BUS)return;
  if(!MU.bus||MU.bus.context!==c){if(!w)return;MU.bus=c.createGain();MU.bus.gain.value=muLevel();MU.bus.connect(BUS.comp||c.destination);}
  const lv=muLevel();if(MU.lv!==lv){MU.lv=lv;MU.bus.gain.setTargetAtTime(lv,c.currentTime,.12);}
  muLayers();
  if(MU.cur)['drum','tens','ph2','ph3'].forEach(k=>{const v=MU.lay[k];if(MU.cur['l'+k]!==v){MU.cur['l'+k]=v;MU.cur.lay[k].gain.setTargetAtTime(v,c.currentTime,k==='tens'?1.2:.4);}});
  if(w)MU.want=w;else if(MU.want||MU.cur)muStop(.3);
  if(!MU.timer&&(MU.want||MU.old.length))MU.timer=setInterval(()=>{try{muPump();}catch(e){}},45);
}

/* ---- the drive: heard from the moment you engage. The old hum sits at 55 Hz, below what laptop and Deck speakers can play,
   so this one lives between 120 and 1800 Hz. Pitch, brightness and beat follow the fold factor ---- */
const DRV={n:null,on:false};
function drvMake(c,dest,t){
  const g=c.createGain();g.gain.setValueAtTime(0,t);g.connect(dest);
  const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=500;lp.Q.value=2;
  const am=c.createGain();am.gain.value=.8;lp.connect(am);am.connect(g);
  const mk=(type,det,v)=>{const o=c.createOscillator(),q=c.createGain();o.type=type;o.detune.value=det;o.frequency.value=110;q.gain.value=v;o.connect(q);q.connect(lp);o.start(t);return o;};
  const os=[mk('sawtooth',-7,.34),mk('sawtooth',8,.34),mk('square',0,.16)];
  const s=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();s.buffer=noiseBuf(c);s.loop=true;bp.type='bandpass';bp.frequency.value=500;bp.Q.value=1.1;ng.gain.value=.5;s.connect(bp);bp.connect(ng);ng.connect(am);s.start(t);
  const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=2;lg.gain.value=.2;lfo.connect(lg);lg.connect(am.gain);lfo.start(t);
  return {c,g,lp,os,bp,ng,lfo,all:os.concat([s,lfo])};
}
/* w: fold factor now, 0 is off */
function drvSet(n,w,t,k){
  const T=(p,v)=>p.setTargetAtTime(v,t,k||.15),x=clamp(w/9.9,0,1);
  T(n.g.gain,w>.05?.034+.042*Math.sqrt(x):0);
  T(n.os[0].frequency,92+w*13);T(n.os[1].frequency,92+w*13);T(n.os[2].frequency,2*(92+w*13));
  T(n.lp.frequency,380+w*170);T(n.bp.frequency,420+w*150);T(n.lfo.frequency,1.6+w*.75);
}
function drvTick(){
  const c=AC;if(!c||!BUS)return;
  const w=S.warpEff>.05&&!R2.pause&&!S.mute&&!document.hidden&&R2.R&&!R2.R.over?S.warpEff:0;
  if(w&&!DRV.n)DRV.n=drvMake(c,BUS.master,c.currentTime);
  if(!DRV.n)return;
  drvSet(DRV.n,w,c.currentTime,w?.15:.25);
  if(w)DRV.idle=0;else if(++DRV.idle>30){const n=DRV.n;DRV.n=null;n.all.forEach(o=>{try{o.stop();}catch(e){}});try{n.g.disconnect();}catch(e){}}   /* silent for three seconds: let it go */
}

/* ---- one-shot sounds ---- */
/* the shove every tube gives */
function auShove(B,t){vox(B,{t,f:176,f2:50,dur:.3,att:.003,vol:.3,rev:.12});nz(B,{t,dur:.05,att:.001,vol:.2,bp:[900,300],q:1});nz(B,{t:t+.03,dur:.34,att:.1,vol:.1,bp:[520,1900],q:1.5});}
const AU_FX={
  /* our weapons: one voice each */
  wLance(B,t){for(let i=0;i<3;i++)vox(B,{t:t+i*.08,f:2100-i*120,f2:520,dur:.15,att:.003,vol:.13,type:'square',lp:3600,lp2:900,rev:.15});},
  wPulse(B,t){for(let i=0;i<5;i++)vox(B,{t:t+i*.05,f:2900,f2:1500,dur:.05,att:.002,vol:.1,type:'square',lp:5200,rev:.1});},
  wHeavy(B,t){vox(B,{t,f:180,f2:900,dur:.16,att:.1,vol:.09,type:'sawtooth',lp:1600});vox(B,{t:t+.17,f:760,f2:90,dur:.6,att:.004,vol:.2,type:'sawtooth',lp:3400,lp2:300,q:2,rev:.3});nz(B,{t:t+.17,dur:.4,att:.003,vol:.16,bp:[2600,300],q:1,rev:.2});},
  wTorp(B,t){vox(B,{t,f:190,f2:55,dur:.3,att:.003,vol:.3,rev:.15});nz(B,{t:t+.02,dur:.5,att:.12,vol:.14,bp:[500,2200],q:1.6,rev:.2});},
  wSpread(B,t){for(let i=0;i<4;i++){vox(B,{t:t+i*.09,f:260+i*24,f2:90,dur:.13,att:.003,vol:.2});nz(B,{t:t+i*.09,dur:.2,att:.02,vol:.09,bp:[900,2600],q:1.5});}},
  wGuided(B,t){vox(B,{t,f:210,f2:80,dur:.22,att:.003,vol:.22});nz(B,{t,dur:.5,att:.08,vol:.08,bp:[700,2000],q:2});[0,.14,.25,.34,.41,.47,.52].forEach(d=>vox(B,{t:t+.05+d,f:1760,dur:.025,att:.002,vol:.07,type:'square',lp:3000}));},
  /* the new guns. Lances sing in their team's voice; tubes all start with the same shove, then say what was in them */
  wArc(B,t){for(let i=0;i<3;i++)vox(B,{t:t+i*.07,f:1900-i*160,f2:480,dur:.13,att:.002,vol:.11,type:'square',lp:3400,lp2:800});for(let i=0;i<7;i++)nz(B,{t:t+.08+i*.035,dur:.02,att:.002,vol:.085,hp:3600});vox(B,{t:t+.1,f:118,dur:.34,att:.01,vol:.12,type:'sawtooth',lp:1300,vib:[53,40]});},
  wScorch(B,t){nz(B,{t,dur:.6,att:.03,vol:.2,bp:[700,2100],q:.8,rev:.15});vox(B,{t,f:880,f2:220,dur:.5,att:.005,vol:.13,type:'sawtooth',lp:2400,lp2:500});vox(B,{t,f:98,f2:70,dur:.5,vol:.16,type:'triangle'});},
  wNeedle(B,t){vox(B,{t,f:4200,f2:2600,dur:.05,att:.001,vol:.13,type:'square',lp:6000});vox(B,{t:t+.045,f:2600,f2:240,dur:.2,att:.001,vol:.13,type:'triangle',rev:.4});vox(B,{t:t+.045,f:180,f2:70,dur:.13,att:.002,vol:.22});},
  wIon(B,t){auShove(B,t);vox(B,{t:t+.05,f:330,f2:990,dur:.42,att:.05,vol:.1,type:'square',lp:2600,vib:[27,90],rev:.3});},
  wBurn(B,t){auShove(B,t);nz(B,{t:t+.06,dur:.7,att:.2,vol:.17,bp:[420,1500],q:.7,rev:.2});for(let i=0;i<5;i++)nz(B,{t:t+.25+i*.09,dur:.03,att:.001,vol:.12,bp:[1900-i*150,900],q:2});},
  wSeek(B,t){auShove(B,t);[0,.13,.23,.31,.37,.42].forEach((d,i)=>vox(B,{t:t+.08+d,f:1480+i*70,dur:.028,att:.002,vol:.075,type:'square',lp:3200}));},
  wFlak(B,t){auShove(B,t);for(let i=0;i<8;i++){nz(B,{t:t+.12+i*.055+(i%3)*.012,dur:.07,att:.001,vol:.15,bp:[1500-i*90,340],q:.9});if(i%2===0)vox(B,{t:t+.12+i*.055,f:140-i*5,f2:58,dur:.08,vol:.13});}},
  /* a tube reloading: the round slides in, the breech shuts, the lamp comes on */
  tubeReady(B,t){nz(B,{t,dur:.15,att:.05,vol:.14,bp:[420,1250],q:1.6});vox(B,{t:t+.17,f:148,f2:46,dur:.26,att:.002,vol:.36});nz(B,{t:t+.17,dur:.07,att:.001,vol:.3,bp:[1300,320],q:1.1});vox(B,{t:t+.19,f:392,f2:370,dur:.16,att:.002,vol:.07,type:'square',lp:1500});vox(B,{t:t+.33,f:1175,dur:.09,vol:.06,type:'square',lp:3000});},
  /* fire on a hull: a whoomp, then crackle. Lighter than any hit, because it comes round every turn */
  burn(B,t){nz(B,{t,dur:.5,att:.07,vol:.22,bp:[260,820],q:.8,rev:.15});vox(B,{t,f:84,f2:52,dur:.36,att:.03,vol:.18});for(let i=0;i<7;i++)nz(B,{t:t+.1+i*.06+Math.random()*.03,dur:.022,att:.001,vol:.13,bp:[2600-i*180,1300],q:2.4});},
  ignite(B,t){nz(B,{t,dur:.09,att:.001,vol:.2,hp:2200});nz(B,{t:t+.05,dur:.6,att:.09,vol:.28,bp:[240,1100],q:.7,rev:.25});vox(B,{t:t+.05,f:66,f2:110,dur:.4,att:.06,vol:.24});},
  /* links firing in a fight, one voice a team: storm cracks, ember roars, ghost slips past, bulwark is a door */
  linkStorm(B,t){for(let i=0;i<6;i++)nz(B,{t:t+i*.028,dur:.018,att:.002,vol:.11,hp:3200});[587,880,1175].forEach((f,i)=>vox(B,{t:t+.1+i*.05,f,dur:.2,att:.002,vol:.09,type:'square',lp:3600,rev:.3}));vox(B,{t:t+.08,f:147,f2:73,dur:.34,vol:.22,type:'triangle'});},
  linkEmber(B,t){nz(B,{t,dur:.6,att:.1,vol:.22,bp:[300,1500],q:.7,rev:.2});[196,247,294].forEach((f,i)=>vox(B,{t:t+.08+i*.07,f,dur:.36-i*.05,att:.01,vol:.1,type:'sawtooth',lp:1500,lp2:700}));vox(B,{t:t+.04,f:73,dur:.4,vol:.2});},
  linkGhost(B,t){vox(B,{t,f:1760,f2:880,dur:.34,att:.05,vol:.08,rev:.9,parts:PURE});vox(B,{t:t+.1,f:1319,f2:659,dur:.34,att:.05,vol:.08,rev:.9,parts:PURE});nz(B,{t,dur:.35,att:.18,vol:.12,bp:[900,3400],q:2,rev:.3});vox(B,{t:t+.34,f:165,f2:82,dur:.16,vol:.2});},
  linkBulwark(B,t){vox(B,{t,f:92,f2:46,dur:.42,att:.002,vol:.36});nz(B,{t,dur:.1,att:.001,vol:.28,bp:[800,240],q:1});[196,294].forEach(f=>vox(B,{t:t+.02,f,dur:.5,att:.003,vol:.1,parts:BELL,rev:.35}));vox(B,{t:t+.2,f:123,f2:62,dur:.3,att:.002,vol:.2});},
  /* ---- the shipyard (Engineering calls these): the clamps let go, the part slams home, power reaches it ---- */
  partOut(B,t){[0,.07].forEach(d=>{nz(B,{t:t+d,dur:.05,att:.001,vol:.24,bp:[1700,620],q:1.8});vox(B,{t:t+d,f:210,f2:120,dur:.07,att:.001,vol:.14,type:'square',lp:900});});nz(B,{t:t+.12,dur:.34,att:.05,vol:.13,bp:[2400,900],q:.9});vox(B,{t:t+.14,f:130,f2:310,dur:.34,att:.05,vol:.1,type:'sawtooth',lp:1100});},
  partIn(B,t){vox(B,{t,f:138,f2:38,dur:.5,att:.002,vol:.52});nz(B,{t,dur:.14,att:.001,vol:.44,bp:[1100,190],q:.8,rev:.2});vox(B,{t:t+.01,f:311,f2:294,dur:.26,att:.002,vol:.09,type:'square',lp:1700,parts:[[1,1],[1.48,.6]]});for(let i=0;i<4;i++)nz(B,{t:t+.11+i*.055,dur:.024,att:.001,vol:.16,bp:[2500,1500],q:4});},
  partPower(B,t){vox(B,{t,f:65,f2:196,dur:.42,att:.16,vol:.18,type:'sawtooth',lp:260,lp2:2100,q:3});vox(B,{t:t+.34,f:392,dur:.3,att:.004,vol:.1,type:'square',lp:2200,rev:.25});vox(B,{t:t+.34,f:98,dur:.34,att:.004,vol:.2,type:'triangle'});},
  partLink(B,t){[196,294,392,587].forEach((f,i)=>vox(B,{t:t+i*.085,f,dur:.5-i*.06,att:.003,vol:.1,type:'square',lp:2700,rev:.25}));[0,.255].forEach(d=>{vox(B,{t:t+d,f:110,f2:55,dur:.26,att:.002,vol:.27});nz(B,{t:t+d,dur:.05,att:.001,vol:.2,bp:[1500,500],q:1.2});});},
  partFull(B,t){[196,294,392,494,587,784].forEach((f,i)=>vox(B,{t:t+i*.07,f,dur:.72-i*.06,att:.003,vol:.085,type:'square',lp:3000,rev:.35}));[98,147].forEach(f=>vox(B,{t:t+.42,f,dur:.9,att:.01,vol:.12,type:'sawtooth',lp:900,rev:.2}));[0,.21,.42].forEach((d,i)=>{vox(B,{t:t+d,f:120,f2:44,dur:.3+i*.1,att:.002,vol:.24+i*.05});nz(B,{t:t+d,dur:.07,att:.001,vol:.18,bp:[1700,420],q:1});});},
  partReady(B,t){vox(B,{t,f:523,dur:.1,vol:.11,type:'square',lp:2800});vox(B,{t:t+.11,f:784,dur:.12,vol:.11,type:'square',lp:2800});vox(B,{t:t+.24,f:1047,dur:.44,vol:.11,parts:BELL,rev:.4});vox(B,{t:t+.24,f:131,dur:.4,vol:.18,type:'triangle'});},
  partKnocked(B,t){nz(B,{t,dur:.4,att:.001,vol:.34,bp:[1500,140],q:.8,rev:.2});vox(B,{t,f:150,f2:40,dur:.4,att:.002,vol:.34});for(let i=0;i<5;i++)nz(B,{t:t+.14+i*.06+Math.random()*.02,dur:.025,att:.001,vol:.15,hp:3000});vox(B,{t:t+.16,f:392,f2:49,dur:.75,att:.01,vol:.12,type:'sawtooth',lp:1500,lp2:180});},
  /* one step of a power block: a heavy ratchet. It plays many times in a second, so it is short */
  powerSlide(B,t){nz(B,{t,dur:.04,att:.001,vol:.34,bp:[1100,480],q:1.3});vox(B,{t,f:176,f2:78,dur:.09,att:.001,vol:.4});vox(B,{t:t+.004,f:620,dur:.022,att:.001,vol:.05,type:'square',lp:1800});},
  /* theirs */
  eRust(B,t){vox(B,{t,f:310,f2:170,dur:.5,att:.01,vol:.16,type:'sawtooth',lp:1700,lp2:600,vib:[31,60],rev:.1});nz(B,{t,dur:.45,att:.01,vol:.09,bp:[1500,700],q:1});},
  eCordon(B,t){vox(B,{t,f:1250,f2:1130,dur:.48,att:.02,vol:.09,type:'triangle',parts:[[1,1],[1.5,.5],[2.01,.35]],rev:.3});vox(B,{t,f:310,f2:280,dur:.48,att:.02,vol:.08,type:'square',lp:1200});},
  eKael(B,t){vox(B,{t,f:420,f2:330,dur:.6,att:.03,vol:.16,type:'sawtooth',lp:2200,lp2:700,parts:[[1,1],[1.5,.6],[.5,.7]],q:2,rev:.35});},
  eBroad(B,t){for(let i=0;i<6;i++){vox(B,{t:t+i*.06,f:150-i*6,f2:52,dur:.13,att:.002,vol:.2});nz(B,{t:t+i*.06,dur:.08,att:.002,vol:.13,bp:[1300,400],q:.9});}},
  eSwarm(B,t){for(let i=0;i<7;i++)vox(B,{t:t+i*.055,f:700+(i%3)*210,f2:1300+(i%2)*300,dur:.07,vol:.13,type:'sawtooth',lp:2600});},
  /* where shots land */
  hScreen(B,t){vox(B,{t,f:1500,f2:620,dur:.3,att:.003,vol:.21,parts:[[1,1],[2.4,.35]],rev:.35});nz(B,{t,dur:.18,att:.002,vol:.16,hp:3200});},
  hHull(B,t){nz(B,{t,dur:.32,att:.002,vol:.34,bp:[800,140],q:1,rev:.2});vox(B,{t,f:130,f2:44,dur:.36,att:.003,vol:.3});vox(B,{t:t+.02,f:430,f2:390,dur:.18,vol:.06,type:'square',lp:1400});},
  hBreak(B,t){nz(B,{t,dur:.4,att:.002,vol:.17,hp:2600,rev:.4});[2637,2093,1760,1319,988].forEach((f,i)=>vox(B,{t:t+i*.045,f,dur:.24,att:.002,vol:.085,parts:BELL,rev:.4}));},
  hArcDown(B,t){[880,660,440].forEach((f,i)=>vox(B,{t:t+i*.13,f,f2:f*.82,dur:.13,vol:.13,type:'square',lp:1700,rev:.15}));nz(B,{t,dur:.35,att:.002,vol:.14,hp:2200});},
  hPart(B,t){for(let i=0;i<6;i++)nz(B,{t:t+i*.05+Math.random()*.02,dur:.03,att:.001,vol:.15,hp:3400});vox(B,{t:t+.05,f:520,f2:70,dur:.5,vol:.13,type:'sawtooth',lp:1300,lp2:200});},
  hMiss(B,t){nz(B,{t,dur:.28,att:.08,vol:.24,bp:[2400,700],q:1.8});},
  hFoeLost(B,t){[0,.16,.3,.5].forEach((d,i)=>{nz(B,{t:t+d,dur:.35+i*.12,att:.002,vol:.24,bp:[1000-i*150,90],q:.8,rev:.4});vox(B,{t:t+d,f:110-i*14,f2:32,dur:.4+i*.1,vol:.2});});},
  hShipLost(B,t){[0,.22,.5,.95].forEach((d,i)=>{nz(B,{t:t+d,dur:.6+i*.25,att:.003,vol:.28,bp:[700-i*120,60],q:.7,rev:.5});vox(B,{t:t+d,f:90-i*12,f2:26,dur:.7+i*.2,vol:.26,rev:.3});});vox(B,{t:t+.3,f:660,f2:60,dur:1.8,att:.05,vol:.09,type:'sawtooth',lp:1400,lp2:160});},
  /* standing by */
  braceUp(B,t){nz(B,{t,dur:.06,att:.001,vol:.18,bp:[2200,1100],q:3});vox(B,{t:t+.03,f:220,f2:440,dur:.26,att:.02,vol:.13,type:'square',lp:1500,rev:.15});vox(B,{t:t+.1,f:880,dur:.22,vol:.07,parts:BELL,rev:.3});},
  braceHold(B,t){vox(B,{t,f:165,f2:120,dur:.24,att:.003,vol:.22,type:'triangle'});nz(B,{t,dur:.07,att:.001,vol:.12,bp:[1400,700],q:3});},
  read(B,t){[1319,1760,1319,2349].forEach((f,i)=>vox(B,{t:t+i*.06,f,dur:.07,vol:.09,type:'square',lp:4000,rev:.2}));},
  /* scanning */
  sweep(B,t){vox(B,{t,f:640,dur:1.1,att:.004,vol:.12,parts:PURE,rev:.9});vox(B,{t:t+.02,f:320,f2:1500,dur:.9,att:.15,vol:.05,rev:.4});nz(B,{t,dur:.9,att:.25,vol:.03,bp:[700,3600],q:3,rev:.2});},
  blip(B,t){vox(B,{t,f:1175,dur:.16,vol:.2,parts:PURE,rev:.5});},
  blipId(B,t){vox(B,{t,f:1175,dur:.07,vol:.12,parts:PURE,rev:.3});vox(B,{t:t+.08,f:1760,dur:.18,vol:.12,parts:PURE,rev:.5});},
  scanNone(B,t){vox(B,{t,f:587,f2:440,dur:.34,vol:.17,type:'triangle',rev:.4});},
  /* hands on tools */
  fix(B,t){for(let i=0;i<5;i++)nz(B,{t:t+i*.06,dur:.025,att:.001,vol:.18,bp:[2600,1700],q:5});vox(B,{t:t+.34,f:523,dur:.1,vol:.11,type:'triangle'});vox(B,{t:t+.44,f:784,dur:.24,vol:.12,type:'triangle',rev:.25});},
  buy(B,t){vox(B,{t,f:988,dur:.06,vol:.12,type:'square',lp:4200});vox(B,{t:t+.07,f:1319,dur:.28,vol:.12,type:'square',lp:4200,rev:.2});},
  fit(B,t){nz(B,{t,dur:.08,att:.001,vol:.24,bp:[700,300],q:1.5});vox(B,{t:t+.09,f:240,f2:620,dur:.24,att:.02,vol:.09,type:'sawtooth',lp:1500});nz(B,{t:t+.36,dur:.05,att:.001,vol:.2,bp:[1800,900],q:2});vox(B,{t:t+.4,f:1047,dur:.24,vol:.09,parts:BELL,rev:.3});},
  rank(B,t){[659,587,523,587,659,880].forEach((f,i)=>vox(B,{t:t+[0,.12,.2,.28,.4,.52][i],f,dur:i===5?.6:.1,vol:.12,type:'square',lp:3400,rev:.25}));vox(B,{t:t+.52,f:440,dur:.6,vol:.09,type:'triangle'});},
  rear(B,t){[0,.42,.84].forEach((d,i)=>{vox(B,{t:t+d,f:196,f2:185,dur:.3,att:.02,vol:.18,type:'sawtooth',lp:1100,parts:[[1,1],[1.06,.7]],rev:.35});vox(B,{t:t+d,f:392+i*46,dur:.12,vol:.08,type:'square',lp:2200,rev:.3});});},
  /* the drive's two ends */
  foldIn(B,t){vox(B,{t,f:110,f2:660,dur:2.1,att:.5,vol:.11,type:'sawtooth',lp:500,lp2:3000,q:2,parts:[[1,1],[1.01,.8]],rev:.25});nz(B,{t:t+.3,dur:1.7,att:1.2,vol:.1,bp:[400,2400],q:1.4,rev:.3});},
  foldOut(B,t){nz(B,{t,dur:.8,att:.01,vol:.2,bp:[2200,160],q:1,rev:.45});vox(B,{t,f:620,f2:70,dur:.9,att:.01,vol:.14,type:'sawtooth',lp:2400,lp2:200,q:2,rev:.3});vox(B,{t:t+.05,f:95,f2:42,dur:.5,vol:.24});}
};
Object.assign(FX,AU_FX);
Object.keys(AU_FX).forEach(n=>{SND[n]=()=>play(n);});
function auLater(n,ms){setTimeout(()=>{if(!R2.pause)r2Snd(n);},ms);}

/* a played combat step (r2StepSnd): the shot now, its hit when the picture lands it. True when this handled the step */
const AU_WPN={'w.lance':'wLance','w.torp':'wTorp','w.heavy':'wHeavy','w.arc':'wArc','w.scorch':'wScorch','w.needle':'wNeedle','w.ion':'wIon','w.burn':'wBurn','w.seek':'wSeek','w.flak':'wFlak'};
const AU_LINK={storm:'linkStorm',ember:'linkEmber',ghost:'linkGhost',bulwark:'linkBulwark'};
/* what the officers notice while a round plays: once a fight each, and the feed's own rule keeps them from talking over each other */
function auSaid(f,k,ev,vars){const K='said_'+k,F=f&&f.flags;if(!F||F[K])return;F[K]=1;r2Voice(ev,vars||{});}
/* tubes that finished loading since the last look */
function auTubes(f){let n=0,all=0;const W=f&&f.weapons||{};Object.keys(W).forEach(s=>{const T=W[s]&&W[s].tubes;if(T&&!(f.ship.offline||{})[s]){n+=T.n;all+=T.max;}});return {n,all};}
function auStep(l){
  const e=l&&l.ev,f=R2.R&&R2.R.fight;if(!e)return true;   /* the turn banner is silent */
  const fast=!!window.__FASTFEED__;
  if(e.t==='hit'||e.t==='miss'){
    const w=f&&f.ship.fitted[e.slot],n=AU_WPN[w&&w.part]||(e.kin?'wTorp':'wLance');r2Snd(n);if(fast)return true;
    const at=e.kin?580:n==='wHeavy'?300:250;
    if(e.t==='miss')auLater('hMiss',at);else{if(e.screen)auLater('hScreen',at);if(e.hull)auLater('hHull',at+(e.screen?70:0));}
    return true;
  }
  if(e.t==='link'){r2Snd(AU_LINK[e.team]||'partLink');return true;}
  if(e.t==='burn'){r2Snd('burn');return true;}
  if(e.t==='ignite'){auLater('ignite',fast?0:240);auSaid(f,'burn','foeBurning',{foe:f&&f.enemy&&f.enemy.name||'they'});return true;}
  if(e.t==='reload'){r2Snd('tubeReady');return true;}
  if(e.t==='offline'){r2Snd('partKnocked');const p=r2Part(((f&&f.ship.fitted[e.slot])||{}).part);auSaid(f,'out'+e.slot,'partOffline',{part:p?p.name:'part'});return true;}
  if(e.t==='enemy'){
    if(!e.atk)return true;const def=RD.ENEMIES[f&&f.enemyId]||{};
    r2Snd(/broadside|torp|shell|ram|cut/.test(e.atk)?'eBroad':def.id==='swarm'?'eSwarm':bossFoe(def.id)?'eKael':def.faction==='Wreckers'?'eRust':'eCordon');return true;
  }
  if(e.t==='hitTaken'){if(e.screen)r2Snd('hScreen');if(e.hull)r2Snd('hHull');return true;}
  if(e.t==='special'){r2Snd({phase:'rear',turret:'eBroad',board:'hPart',injured:'hArcDown',grapple:'fit',lock:'hArcDown',relay:'eCordon',strain:'hPart',shear:'foldOut',cloak:'scanNone',decloak:'blipId',charge:'foldIn',dronesLost:'hFoeLost',boardHeld:'braceHold',boardSnapped:'braceHold',lockBroken:'braceUp',lockMissed:'hMiss'}[e.id]||'blip');return true;}   /* the new enemies' moves */
  const n={screenBreak:'hBreak',arcBreak:'hArcDown',back:'hHull',mend:'fix',charged:'partPower',walled:'braceHold',blunted:'braceHold',held:'braceHold',heldDown:'hArcDown',again:'wSeek',linkLost:'hArcDown',dazed:'hArcDown',shred:'hPart',anchored:'braceHold',dodge:'hMiss',enemyMiss:'hMiss',brace:'braceUp',braced:'braceHold',negated:'braceHold',scan:'read',repair:'fix',recover:'fix',instantRestore:'fix',won:'hFoeLost',lost:'hShipLost',casualty:'hArcDown',fleeFailed:'err'}[e.t];
  if(n)r2Snd(n);return true;
}

/* ---- the watcher: things that happen to the ship and deserve a sound, whichever screen caused them ---- */
const AUW={R:null,k:null};
function auSnap(R){
  const sh=R.ship,fit=sh.fitted;let lv=0;Object.keys(R.officers).forEach(d=>{if(R.officers[d].alive)lv+=R.officers[d].level;});
  return {ph:R.phase,sal:sh.salvage,off:Object.keys(sh.offline).length,hull:sh.hull,fit:Object.keys(fit).map(s=>s+fit[s].part).join(),up:Object.keys(fit).filter(s=>fit[s].up!=null).map(s=>s+fit[s].part),link:window.RunParts?RunParts.teams(fit,sh.offline):{},lv,dead:Object.keys(R.officers).filter(d=>!R.officers[d].alive).length+(R.lostCrew||[]).length,ic:!!R.intercept};
}
function auWatch(){
  const R=R2.R,b=auSnap(R),a=AUW.R===R?AUW.k:null;AUW.R=R;AUW.k=b;if(!a||R.over)return;
  if(b.ic&&!a.ic)r2Snd('rear');
  if(b.lv>a.lv&&b.dead===a.dead)auLater('rank',b.ph!==a.ph?750:0);     /* after the fight's own fanfare */
  if(b.ph==='fight'){const T=auTubes(R.fight),q=AUW.t;AUW.t=T.n;   /* tubes: a thump as one loads, a word when the last is gone */
    if(a.ph==='fight'&&q!=null&&T.all&&!R2.busy){if(T.n>q)r2Snd('tubeReady');}if(a.ph==='fight'&&T.all&&!T.n&&q>0&&!R.fight.over)auSaid(R.fight,'tubes','tubesEmpty');return;}
  AUW.t=null;if(a.ph==='fight')return;
  /* a new link or a finished upgrade is worth a word from somebody */
  Object.keys(b.link).forEach(t=>{const n=b.link[t].length,o=(a.link[t]||[]).length;if(n>=2&&n>o&&n<=3&&b.fit!==a.fit)setTimeout(()=>r2Voice(n===3?'linkFull':'linkMade',{team:RunParts.TEAMS[t].name}),900);});
  {const u=b.up.find(x=>a.up.indexOf(x)<0);if(u&&b.up.length>a.up.length){const f=Object.values(R.ship.fitted).find(f=>f.up!=null&&u.slice(-f.part.length)===f.part),p=f&&r2Part(f.part);if(p)r2Voice('partUpgrade',{part:p.name,up:p.up&&p.up[f.up]?p.up[f.up].name:''});}}
  if(curView==='engineering')return;   /* the shipyard plays its own sounds as each part moves */
  if(b.fit!==a.fit)r2Snd('fit');
  else if(b.off<a.off||(b.hull>a.hull&&b.sal<a.sal))r2Snd('fix');
  else if(b.sal<a.sal&&(b.ph==='offers'||b.ph==='refit'))r2Snd('buy');
}
/* ten times a second, from r2Travel */
const AUT={eng:false,fx:null};
function auTick(){
  if(!R2.live||!R2.R)return;
  if(AC&&BUS){const m=.9*VOL()*auFxMul();if(AUT.fx!==m){AUT.fx=m;BUS.master.gain.setTargetAtTime(m,AC.currentTime,.05);}}
  if(S.engaged&&!AUT.eng)r2Snd('foldIn');else if(!S.engaged&&AUT.eng&&(S.warpEff>.8||R2.R.phase!=='choose'))r2Snd('foldOut');
  AUT.eng=!!S.engaged;
  auWatch();drvTick();muTick();
}
/* a hidden tab makes no sound and does no work */
document.addEventListener('visibilitychange',()=>{if(!R2.live||!AC)return;auTick();if(document.hidden){if(MU.cur)muStop(.1);setTimeout(()=>{if(document.hidden&&AC)try{AC.suspend();}catch(e){}},260);}else try{AC.resume();}catch(e){}});

/* ---- the sound controls, shared by Settings and the pause menu ---- */
function auPanel(host){
  const upd=()=>{mb.textContent=S.mute?'SOUND: OFF':'SOUND: ON';mb.classList.toggle('on',!S.mute);am.textContent=S.set.amb!==false?'AMBIENCE: ON':'AMBIENCE: OFF';am.classList.toggle('on',S.set.amb!==false);rows.forEach(r=>{const v=Math.round(r.get()*100);r.i.value=v;r.i.style.setProperty('--p',v+'%');r.b.textContent=v+'%';});};
  const mb=el('button','btn sm');mb.type='button';mb.style.setProperty('--bc','var(--blue)');mb.addEventListener('click',()=>{setMute(!S.mute);auTick();upd();});host.appendChild(mb);
  const rows=[['VOLUME','blue',()=>VOL(),v=>{S.set.vol=v;saveSettings();applyAudio();},'ok'],['MUSIC','peri',()=>AUV.m,v=>{AUV.m=v;auSave();},null],['EFFECTS','orange',()=>AUV.f,v=>{AUV.f=v;auSave();},'hScreen'],['VOICES','yellow',()=>AUV.v,v=>{AUV.v=v;auSave();},'v']].map(d=>{
    const l=el('label','srow');l.style.setProperty('--rc','var(--'+d[1]+')');l.innerHTML='<span></span><input type="range" min="0" max="100" step="5"><b></b>';l.children[0].textContent=d[0];const i=l.children[1];i.setAttribute('aria-label',d[0]+' volume');
    i.addEventListener('input',()=>{d[3](+i.value/100);MU.prev=performance.now()+6000;auTick();upd();});
    i.addEventListener('change',()=>{if(d[4]==='v')'Loud and clear.'.split('').forEach((ch,n)=>setTimeout(()=>hbBlip({kind:'outpost',seed:2},ch,n,15),n*50));else if(d[4])r2Snd(d[4]);});
    host.appendChild(l);return {i,b:l.children[2],get:d[2]};});
  const am=el('button','btn sm');am.type='button';am.style.setProperty('--bc','var(--blue)');am.addEventListener('click',()=>{S.set.amb=S.set.amb===false;SND.ok();applyAudio();saveSettings();upd();});host.appendChild(am);
  upd();
}

/* ---- checking levels without ears: renders a piece, the drive or a sound offline and measures it ---- */
R2.t.audio={
  pieces:()=>Object.keys(MUP),sounds:()=>Object.keys(AU_FX),state:()=>({cur:MU.cur&&MU.cur.name,want:MU.want,lay:Object.assign({},MU.lay),old:MU.old.length,drive:!!DRV.n,ctx:AC&&AC.state,time:AC&&AC.currentTime,bus:MU.bus&&MU.bus.gain.value}),
  async render(kind,name,sec,o){
    o=o||{};const was=S.set.vol;if(o.vol!=null)S.set.vol=o.vol;const c=new OfflineAudioContext(2,Math.ceil(44100*sec),44100),B=mkBus(c);
    if(kind==='fx')FX[name](B,.02,{});
    else if(kind==='mix')name.forEach(q=>FX[q[0]](B,.02+(q[1]||0),{}));   /* several at once: [[sound, seconds], ...], with music under it if o.music says so */
    else if(kind==='drive'){const n=drvMake(c,B.master,0);drvSet(n,name,.02,.1);}
    if(kind==='music'||o.music){const nm=o.music||name;
      const bus=c.createGain();bus.gain.value=.9*VOL()*MU_LEVEL;bus.connect(B.comp);
      const lay=Object.assign({},MU.lay),rd=MU.round[nm];Object.assign(MU.lay,{tens:0,ph2:0,ph3:0,drum:1},o.lay||{});MU.round[nm]=o.round||0;
      const M=muMake(c,bus,nm,.02);while(M.next<sec&&!M.end){muStep(M);muAdvance(M);}
      if(o.to){const N=muMake(c,bus,o.to,o.at);M.out.gain.setValueAtTime(1,o.at);M.out.gain.linearRampToValueAtTime(0,o.at+1);while(N.next<sec){muStep(N);muAdvance(N);}}
      Object.assign(MU.lay,lay);MU.round[nm]=rd;
    }
    if(o.vol!=null)S.set.vol=was;
    const b=await c.startRendering(),d=[b.getChannelData(0),b.getChannelData(1)];let pk=0,sq=0,n=0,jump=0,hp=0,hs=0,win=0,ws=0,wn=0;
    for(const x of d){let y=0,px=0;for(let i=0;i<x.length;i++){const a=Math.abs(x[i]);if(a>pk)pk=a;sq+=x[i]*x[i];n++;if(i)jump=Math.max(jump,Math.abs(x[i]-x[i-1]));y=.9718*(y+x[i]-px);px=x[i];hs+=y*y;ws+=x[i]*x[i];if(++wn===13230){win=Math.max(win,ws/wn);ws=0;wn=0;}}}
    const db=v=>Math.round(20*Math.log10(Math.max(1e-6,v))*10)/10;
    return {name,peak:db(pk),rms:db(Math.sqrt(sq/n)),loudest:db(Math.sqrt(win)),above200:db(Math.sqrt(hs/n)),jump:Math.round(jump*1000)/1000,pcm:o.pcm?Array.from(d[0].filter((_,i)=>i%2===0)).map(v=>Math.round(v*32767)):undefined};
  }
};
