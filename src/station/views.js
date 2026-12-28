/* ---------- views ---------- */
const VIEWS={};
let curView='home',viewUpd=null,viewClean=null;
function onView(upd,clean){viewUpd=upd;viewClean=clean||null;if(upd)upd();}
function go(name){
  if(name===curView)return;
  SND.nav();
  if(viewClean){viewClean();viewClean=null;}
  viewUpd=null;curView=name;
  $$('.tab').forEach(t=>t.classList.toggle('on',t.dataset.go===name));
  const home=$('#home'),view=$('#view');
  if(name==='home'){home.hidden=false;view.hidden=true;view.innerHTML='';}
  else{home.hidden=true;view.hidden=false;view.innerHTML='';view.style.gridTemplateColumns='';view.classList.remove('r2-tac','yd','v3c','hl','sc','cg','tr','cm','ml','cx');
    if(name==='comms'){S.unread=0;updateBadge();}
    VIEWS[name](view);}
  refreshHome();
  if(window.matchMedia&&window.matchMedia('(max-width:1000px)').matches){
    const c=$('#content'),sb=$('#side');
    window.scrollTo({top:Math.max(0,c.getBoundingClientRect().top+window.scrollY-(sb?sb.offsetHeight:0)-6),behavior:REDUCED?'auto':'smooth'});
  }
}

/* helm */
let STARS=null;
function initStars(){STARS=[];for(let i=0;i<180;i++)STARS.push({x:vrnd(-1,1),y:vrnd(-1,1),z:vrnd(.05,1)});}
const SYS={
  sb74:{name:'ANCHORAGE 74',tag:'NAVY ANCHORAGE',x:20,y:16,cls:null,base:true},
  tau:{name:'CORVANE PRIME',tag:'AGRICULTURAL COLONY',x:27,y:23,cls:'TYPE A',base:true,depot:{stock:{dil:12,parts:2,torp:2},mul:1.25}},
  bet:{name:'LANTERN',tag:'QUIET WORLD',x:12,y:25,cls:'TYPE A'},
  risa:{name:'SOLACE',tag:'RESORT WORLD',x:32,y:11,cls:'TYPE A',base:true,depot:{stock:{dil:10,parts:2,torp:2},mul:1.4}},
  deneb:{name:'BRANDT’S REST',tag:'MINING COLONY',x:23,y:5,cls:'TYPE B',base:true,depot:{stock:{dil:20,parts:1,torp:1},mul:1.25,dilMul:.5}},
  halcyon:{name:'HALCYON',tag:'UNCHARTED WORLD',x:6,y:30,cls:'TYPE A'},
  zone:{name:'THE DEAD ZONE',tag:'SENSOR DEAD ZONE',x:35,y:29,cls:null},
  wreck:{name:'SALVAGE SITE',tag:'DEBRIS FIELD',x:29,y:17,cls:null},
  oryn:{name:'ORYN',tag:'HIDDEN COLONY',x:5,y:9,cls:'TYPE C'},
  aster:{name:'ASTER FIELD',tag:'ASTEROID BELT',x:15,y:3,cls:null},
  selar:{name:'THESSA PRIME',tag:'THESSINE SURVEY WORLD',x:34,y:4,cls:'TYPE A'},
  shroud:{name:'THE SHROUD',tag:'ANOMALY HIDEOUT',x:37,y:31,cls:null}
};
const MAPW=40,MAPH=34;
function distTo(id){const s=SYS[id];return Math.hypot(S.pos.x-s.x,S.pos.y-s.y);}
function setCourse(id){
  const s=SYS[id];if(!s||!S.known[id])return false;
  const d=distTo(id);
  if(d<0.3){SND.err();log('ALREADY AT '+s.name,'warn');return false;}
  if(S.run&&!runLinked(id)){SND.err();log('NO ROUTE FROM HERE TO '+s.name,'warn');return false;}
  S.from={x:S.pos.x,y:S.pos.y};S.dest={id:id,name:s.name,dist:d};S.distTotal=S.distLeft=d;S.homeSel=id;
  SND.ok();log('COURSE SET FOR '+s.name+', '+fmt(d)+' LIGHT YEARS');
  return true;
}
function mapXY(c,x,y){
  const d=c.dpr||1,m=34*d,sc=Math.max(0.5,Math.min((c.width-2*m)/MAPW,(c.height-2*m)/MAPH)),ox=(c.width-sc*MAPW)/2,oy=(c.height-sc*MAPH)/2;
  return [ox+x*sc,oy+y*sc,sc];
}
VIEWS.helm=root=>{
  return r2HelmView(root);
};
function fmtEta(s){if(!isFinite(s))return '--:--';s=Math.max(0,Math.round(s));return pad(Math.floor(s/60))+':'+pad(s%60);}
/* ---------- the viewer's world: a dithered retro planet ---------- */
const VPAL={'TYPE A':{sea:['#14305C','#1F4E8C','#2F6FB8','#5FA3E0'],land:['#2D5A2B','#3E7A3B','#6AA84F','#A4C96A'],ice:'#E8EEF7',rim:'#7FB8F0',night:'#07101E'},
  'TYPE B':{sea:null,land:['#3A2418','#5B3A29','#8A5A3B','#B98657'],ice:'#D9AE7C',rim:'#B98657',night:'#0E0907'},
  'TYPE C':{sea:['#1B2A47','#2F4A78','#4F6F9F','#8FB4E0'],land:['#3A4C70','#566E98','#8FA9CF','#C9D9F0'],ice:'#E8EEF7',rim:'#8FB4E0',night:'#080D18'}};
const vwRGB=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
Object.keys(VPAL).forEach(k=>{const p=VPAL[k];p.sea=p.sea&&p.sea.map(vwRGB);p.land=p.land.map(vwRGB);p.ice=vwRGB(p.ice);p.rim=vwRGB(p.rim);p.night=vwRGB(p.night);});
function viewerLabel(){
  if(S.engaged)return 'FOLD '+fmt(S.warpEff)+(S.dest?'\n'+S.dest.name:'');
  const at=homeAt();return at&&SYS[at]?'CRUISE\nAT '+SYS[at].name:'CRUISE';
}

