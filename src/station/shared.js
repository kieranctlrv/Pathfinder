
function clog(text){
  S.clog.push({sd:fmt(stardate(),1),text:text});if(S.clog.length>200)S.clog.shift();
  queueSave();if(curView==='missions'&&viewUpd)viewUpd();
}
/* ---- seeded generation, separate from the game's random stream ---- */
function hashStr(s){let h=2166136261>>>0;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
const runLinked=id=>!!(S.run&&S.run.cur&&SYS[S.run.cur]&&SYS[S.run.cur].links.indexOf(id)>=0);
function remountView(name){
  if(viewClean){viewClean();viewClean=null;}
  viewUpd=null;const v=$('#view');v.innerHTML='';v.style.gridTemplateColumns='';VIEWS[name](v);
}
/* ---- cargo screens ---- */
const cargoTabs=()=>'<div class="rowbtn" style="gap:4px"><button class="mini'+(S.cargoTab==='hold'?' on':'')+'" data-ct="hold">HOLD</button><button class="mini'+(S.cargoTab==='req'?' on':'')+'" data-ct="req" id="ct-req">REQUISITION</button></div>';
function cargoWire(root){$$('[data-ct]',root).forEach(b=>b.addEventListener('click',()=>{S.cargoTab=b.dataset.ct;SND.tap();remountView('cargo');}));}
/* how to play: the page itself is thHowto (ui-teach.js) */
function lcGuide(main){main.appendChild(Object.assign(el('h2'),{textContent:'HOW TO PLAY'}));thHowto(main);}
