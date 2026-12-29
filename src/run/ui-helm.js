/* ==== HELM in a Run: the pilot's station (the operations post) ====
   Left: the same chart and viewer as the Bridge (ui-chart.js), as large as the screen allows.
   Right: the officer at the post, and the same plan as under the Bridge chart.
   Each station belongs to a role, not a person: the header shows whoever holds the post this Run, or UNMANNED. */

/* ---- the officer at a post (shared by every station screen) ---- */
function r2Post(host,d,line){
  const R=R2.R;if(!R||!host)return;
  const o=R.officers[d],up=!!(o&&o.alive),of=up?r2Officer(d):null,lv=clamp(o?o.level:0,0,3),pk=r2PerkList(d);
  const key=[d,up,lv,of&&of.nm,pk.map(p=>p.on?1:0).join(''),line].join('|');if(host.dataset.k===key)return;host.dataset.k=key;
  host.className='post'+(up?'':' unmanned');host.style.setProperty('--dc','var(--'+(R2_DCOL[d]||'peri')+')');
  host.innerHTML='<div class="post-who"><b></b><span></span></div><p class="post-say"></p><ul class="post-pk"></ul>';
  host.querySelector('b').textContent=RD.DEPT[d];
  host.querySelector('span').textContent=up?R2_RSHORT[lv]+' '+(of?of.nm.toUpperCase():'')+(o.vet?' ★':''):'UNMANNED';
  host.querySelector('.post-say').textContent=up?(line||''):'Nobody holds this post. What they knew is off until somebody does.';
  const ul=host.querySelector('ul');pk.forEach(p=>{const li=el('li',p.on?'on':'');li.textContent=p.on?capUp(p.t.toLowerCase()).replace(/\bly\b/g,'LY'):capRank(p.l)+': '+p.t.toLowerCase().replace(/\bly\b/g,'LY');ul.appendChild(li);});
}

function r2HelmView(root){
  root.classList.add('hl');root.style.gridTemplateColumns='';
  root.innerHTML='<section class="panel hl-route" style="--pc:var(--peach)"><div class="ph"><h3 id="hl-title">HELM</h3></div><div class="pb"><canvas id="smap" class="fill"></canvas><canvas id="stars" class="fill" hidden></canvas></div></section>'+
    '<section class="panel hl-plan" style="--pc:var(--orange)"><div class="ph"><h3>FOLD PLAN</h3></div><div class="pb vcol"><div id="hl-post"></div><div id="hl-bar"></div></div></section>';
  const upd=()=>{
    const R=R2.R;if(!R)return;const chart=R.phase==='choose'&&!R.over&&!S.engaged,ix=chart?chIx():null;
    S.helmMode=chart?'map':'view';$('#smap',root).hidden=!chart;$('#stars',root).hidden=chart;
    $('#hl-title').textContent='SECTOR '+R.sector+' OF 5 · PASSAGE '+r2PassN(R);
    r2Post($('#hl-post',root),'operations',hlSay(R,ix!=null?R.cards[ix]:null));chBar($('#hl-bar',root));
  };
  onView(upd);
}
/* the operations officer's line, from what is going on */
function hlSay(R,c){
  if(R.intercept)return bt('{Hunter} is right behind us. They catch us whatever we do next, so get ready first.');
  if(S.engaged)return 'Holding course. I\'ll call it when we drop out.';
  if(c&&c.type==='gate')return 'The gate\'s on the chart. One clean fold and we\'re there.';
  if(c&&RM.routes(R,R.cards.indexOf(c)).length>1)return 'There\'s something in the way. I can take us through it or round it. Your call.';
  if(c&&c.old)return 'Going back costs us. Make sure what\'s there is worth it.';
  if(R.ship.lumite<2)return 'Lumite\'s thin. Slow folds until we find more.';
  return 'Passage '+r2PassN(R).toLowerCase()+'. Every fold takes us nearer the gate.';
}
