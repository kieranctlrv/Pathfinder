

let fpKey='';

function drawMap(c){
  c=c||$('#smap');r2Space(c);
}
/* fold panel: a big number, the field, and three clean readouts */
function updWarpPanel(){
  r2WarpPanel();
}
/* the ship log lives in the middle of the header on wide screens */
let headerLog=false;
function placeLog(){
  const mid=$('#hdr-mid');if(!mid)return;
  const want=innerWidth>=1240&&(+S.set.ts||1)<=1.15;
  if(want===headerLog&&mid.dataset.init)return;
  headerLog=want;mid.dataset.init='1';
  const log=$('#oplog'),chips=$('#ob-chips'),head=$('.ob-head'),bar=$('#opsbar');
  if(want){mid.hidden=false;mid.appendChild(chips);mid.insertBefore(log,chips);}
  else{mid.hidden=true;head.appendChild(chips);bar.appendChild(log);}
  bar.classList.toggle('hl',want);document.body.classList.toggle('hlog',want);$('#ob-toggle').hidden=want;mid.classList.toggle('open',want&&opsOpen);
  lastChips='';renderOps();renderChips();
}

