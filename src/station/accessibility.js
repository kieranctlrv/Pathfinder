/* ---- accessibility and comfort ---- */
const TS_LEVELS=[['STANDARD',1],['LARGE',1.15],['EXTRA LARGE',1.3]];
const noFlash=()=>S.set.noflash==null?REDUCED:!!S.set.noflash;
const tsName=()=>{const v=+S.set.ts||1;return (TS_LEVELS.find(x=>x[1]===v)||TS_LEVELS[0])[0];};
function cycleTextSize(){const i=TS_LEVELS.findIndex(x=>x[1]===(+S.set.ts||1));S.set.ts=TS_LEVELS[(i+1)%TS_LEVELS.length][1];saveSettings();applyA11y();}
/* a big window has room to spare, so its text starts a step larger; the player's own setting multiplies that */
const tsWin=()=>innerWidth>=1760&&innerHeight>=940?1.14:1;
function applyA11y(){
  const ts=(+S.set.ts||1)*tsWin();document.documentElement.style.setProperty('--ts',String(ts));document.documentElement.style.setProperty('--tsh',String(1+(ts-1)*.45));
  document.body.classList.toggle('noflash',noFlash());
  if(typeof placeLog==='function')try{placeLog();}catch(e){}
}
window.addEventListener('resize',()=>{const v=String((+S.set.ts||1)*tsWin());if(document.documentElement.style.getPropertyValue('--ts')!==v)applyA11y();});
const ARIA_LABELS=[['#hmap','Sector map. Use the course buttons on the Helm screen to set a course with the keyboard.'],['#hstars','Forward viewer'],['#wf','Fold field output display'],['#planet','Planet display'],['#spark','Power output history graph'],['#smap','Sector map'],['#stars','Forward viewer'],['#radar','Sensor radar'],['#sa','Scan analysis display']];
function applyAria(){
  ARIA_LABELS.forEach(x=>{const e=$(x[0]);if(e&&!e.getAttribute('aria-label')){e.setAttribute('role','img');e.setAttribute('aria-label',x[1]);}});
  const set=(sel,at)=>{const e=$(sel);if(e&&!e.getAttribute('data-aria')){Object.keys(at).forEach(k=>e.setAttribute(k,at[k]));e.setAttribute('data-aria','1');}};
  set('#oplog',{role:'log','aria-live':'polite','aria-label':'Ship log'});
  set('#toast',{role:'alert'});set('#enc',{role:'dialog','aria-modal':'true'});set('#fres',{role:'status'});
}
let ariaT=null;
function initAria(){
  applyAria();
  if(window.MutationObserver)new MutationObserver(()=>{if(ariaT)return;ariaT=setTimeout(()=>{ariaT=null;applyAria();},400);}).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.classList&&e.target.classList.contains('arc')&&S.fight){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}
  });
}

