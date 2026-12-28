/* ---- Run: the officers' voices (core loop step 6). The computer states facts; officers break in, once per moment, in their own words ---- */
const R2_SURN=['Varro','Adeyemi','Brask','Castellane','Ehrlund','Faraji','Galloway','Haddad','Ishikawa','Jovan','Kestrel','Laurent','Madsen','Novak','Oduya','Pell','Quill','Ravel','Soto','Tavish','Ueda','Varga','Whitlock','Yarrow','Zubiri','Ansel','Mireault','Coyle','Orrin','Nakash','Breen','Halvard','Ibarra','Kade','Lusk','Marchetti','Okoro','Rhee','Sallow','Thorne'];
const R2_RSHORT=['ENS.','LT.','LT CMDR.','CMDR.'];
const R2_DCOL={science:'blue',operations:'peach',engineering:'orange',security:'salmon',medical:'lav'};
/* each officer gets a name the first time it is needed; a replacement gets a new one */
function r2Officer(d){
  const R=R2.R,o=R&&R.officers[d];if(!o)return null;
  if(!o.nm){const used=Object.keys(R.officers).map(k=>R.officers[k].nm).concat(R.lostNames||[]);
    const h=hashStr(R.seed+':'+d+':'+((R.offN=(R.offN||0)+1)));let i=h%R2_SURN.length;for(let k=0;k<R2_SURN.length&&used.indexOf(R2_SURN[i])>=0;k++)i=(i+1)%R2_SURN.length;o.nm=R2_SURN[i];}
  return {nm:o.nm,alive:o.alive,lv:clamp(o.level,0,3),tag:R2_RSHORT[clamp(o.level,0,3)]+' '+o.nm.toUpperCase()};
}
/* line banks: [department, lines]. {x} fills from the call. The picker never repeats the last two lines of a bank */
const R2_VB={
  scanFound:['science',['Contact. {what}, {dist} light years out.','There. {what}. Not much to go on yet, but it\'s real.','Got a return on that one. {what}.','{what}, {dist} out. I\'ll keep refining it.']],
  scanMany:['science',['{n} returns on the board. Take your pick, Captain.','{n} contacts. Somebody\'s been through here.','Busy patch of nothing, this. {n} returns.']],
  scanEmpty:['science',['Nothing. Either it\'s empty or it\'s hiding.','Clean sweep. Clean as in empty.','Nothing on that heading. I\'d try another.','Not a whisper. Turn us and I\'ll go again.']],
  scanHint:['science',['Wait. Faint return, off our bow. I\'ve given helm the bearing.','There\'s something at the edge of the noise. Helm has the heading.','I\'m not sure, Captain, but I\'d look over there. Bearing\'s set.']],
  scanHintFar:['science',['It\'s far out. I\'ve set a focus scan for it.','Faint and a long way off. Focus scan is set, bearing\'s with helm.']],
  scanHostile:['security',['That one\'s armed. {foe}.','{foe}. Weapons warm. I\'d pick our moment.','Hostile on the board. {foe}. Your call, Captain.']],
  gateReading:['operations',['That faint one dead ahead could be the gate. Too far to fold yet.','Long-range reading on that bearing. Smells like the gate.']],
  gateBearing:['operations',['I\'ve worked out the gate\'s bearing. It\'s on the map.','Gate bearing\'s plotted. Doesn\'t mean we\'re there yet.']],
  foldStart:['operations',['Course laid in for {dest}. Fold {f}.','{dest}, fold {f}. Hold onto something.','Plotted. {dest}. We\'ll be there before the tea\'s cold.','Fold {f} to {dest}. Engines answer.']],
  arrive_wreck:['science',['Hull\'s cold. Whoever crewed her isn\'t here anymore.','Salvage, Captain. Some of it\'s even safe to touch.','Dead ship. Her cargo bay\'s still sealed.']],
  arrive_outpost:['operations',['Trader\'s open. Prices are what you\'d expect out here.','They\'re hailing. Polite enough, for people who want our salvage.']],
  arrive_shop:['operations',['Trader\'s open. Prices are what you\'d expect out here.','They\'re hailing. Polite enough, for people who want our salvage.']],
  arrive_anomaly:['science',['I don\'t like this one. Which means I want a closer look.','Readings don\'t add up. Give me a minute, Captain.']],
  arrive_trace:['science',['Kael came through here. Not long ago.','Drive residue. It\'s his. We\'re on the right track.']],
  arrive_gate:['operations',['Gate\'s live. Refit crews are standing by.','There she is. The way out of this sector.']],
  arrive_contact:['security',['{foe}, and they\'ve seen us. Battle stations.','They\'re turning to meet us. {foe}.']],
  arrive_guardian:['security',['That\'s the big one. {foe}. Everything we\'ve got, Captain.','Sector guardian. {foe}. We don\'t get past without going through.']],
  interceptWarn:['security',['Fast mover off our stern. It\'s the Rearguard. They\'ll be on us soon.','Kael\'s dogs have our scent. Aft, closing. Get us ready, Captain.','Contact aft, coming hard. That\'s the Rearguard.']],
  interceptCloser:['security',['They\'re still sniffing about. The jammer\'s buying us time.','They lost us for a moment. Not for long.']],
  interceptSlip:['security',['They went right past us. Don\'t make me do that again.','Gone. They\'re chasing a ghost.']],
  interceptStart:['security',['Here they come. Shields up.','Rearguard\'s on us. Weapons free when you\'re ready.']],
  fightWin:['security',['Target\'s down.','That\'s done. Nice shooting, Captain.','Threat\'s gone. I\'ll take it.']],
  fightWinHurt:['engineering',['We won. The ship\'s not happy about it. Hull\'s at {hull}.','She\'s holding together. Barely. {hull} hull.']],
  fightFled:['operations',['We\'re clear. Nobody\'s following. Yet.','Out of range. Let\'s not do that twice.']],
  casualty:['medical',['We lost {name}. I\'m sorry, Captain. {dept} is short-handed until the new officer settles in.','{name} didn\'t make it. I\'ve moved someone up into {dept}.']],
  promotion:['@',['Thank you, Captain. I won\'t let you down.','Didn\'t think I\'d see the stripe this soon.','Noted, Captain. And appreciated.']],
  rerouteDone:['engineering',['Power\'s where you wanted it.','Reroute\'s in. Everything\'s humming.','Done. She took it well.']],
  rerouteNow:['engineering',['Landed it early. That\'s the one favour this sector.','Forced it through. Don\'t ask me twice before the gate.']],
  lumiteLow:['engineering',['Lumite\'s getting thin, Captain. Plan the next folds carefully.','We\'re running on fumes. Slower folds stretch it.']],
  sectorEnter:['operations',['{sector}. New ground.','{sector}. Charts are thin out here.']],
  backOnStation:['operations',['We\'re clear. The fold\'s ready when you are.','Back on course whenever you say.']],
  partOffline:['engineering',['{part}\'s down. I\'ll need salvage to fix it.','Lost the {part}. It can be repaired, not today.']]
};
/* speak: pick a line, name the officer, write it to the feed. One officer line per moment unless urgent */
function r2Voice(ev,vars,o){
  o=o||{};const R=R2.R,b=R2_VB[ev];if(!R||!b)return false;
  const d=b[0]==='@'?o.dept:b[0];if(!d)return false;
  const of=r2Officer(d);if(!of||!of.alive)return false;   /* an empty station stays quiet; the computer has already said the facts */
  const now=performance.now();if(!o.urgent&&R2.vLast&&now-R2.vLast<1800)return false;R2.vLast=now;
  const L=b[1],seen=(R.vSeen=R.vSeen||{})[ev]||[];let pick=[];L.forEach((_,i)=>{if(seen.indexOf(i)<0)pick.push(i);});if(!pick.length)pick=L.map((_,i)=>i);
  const i=pick[Math.floor(Math.random()*pick.length)];R.vSeen[ev]=[i].concat(seen).slice(0,Math.min(2,L.length-1));
  const t=L[i].replace(/\{(\w+)\}/g,(m,k)=>vars&&vars[k]!=null?vars[k]:'');
  if(R2.voxGrab)return false;
  r2Vox({k:'off',d:d,nm:of.tag,t:t});return true;
}
function r2VoxOff(e){
  const n=el('div','fd-off');n.style.setProperty('--dc','var(--'+(R2_DCOL[e.d]||'peri')+')');
  const h=el('b');h.textContent=e.nm+' · '+(R2_DEPT[e.d]||'');const p=el('p');p.textContent='“'+e.t+'”';n.appendChild(h);n.appendChild(p);return n;
}
/* what a fitted part does for scanning and time, for Engineering */
function r2RoleLines(sl){try{return RM.roleLines(R2.R,sl);}catch(e){return [];}}
/* officer perks, for the crew panel and Engineering */
function r2PerkList(d){const R=R2.R,o=R.officers[d];return RM.OPERK.filter(p=>p.d===d).map(p=>({t:p.t,l:p.l,on:!!(o&&o.alive&&o.level>=p.l)}));}
