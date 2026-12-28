"""Test only. Puts the new ship shape (12 slots, {part, xp, up}) on a page before the rules for it have landed.
It patches the built file's text in memory, never the game's source. Once RunMap.partReady exists the shim steps aside."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

EDITS = [  # the old rules look up every fitted part in their own list: let them shrug at a part they have never heard of
    ("if (!PART_KEYS[f.ship.fitted[sl].part][key]) return;", "if (!(PART_KEYS[f.ship.fitted[sl].part] || {})[key]) return;"),
    ("if (!sf || !PART_KEYS[sf.part][key]) return base || 0;", "if (!sf || !(PART_KEYS[sf.part] || {})[key]) return base || 0;"),
]
JS = r"""
(()=>{const RM=window.RunMap,RP=window.RunParts;if(RM.partReady)return;window.__SHIM=1;
const st=RM.stat,BASE={holdSlots:6,lumiteCap:20,dodge:10,speed:6,screenRegen:1,satShields:40,repairCost:3,accuracy:75};
const has=(R,id,up)=>Object.keys(R.ship.fitted).some(s=>{const f=R.ship.fitted[s];return f.part===id&&!R.ship.offline[s]&&(up==null||f.up===up);});
RM.stat=(R,k,b)=>{let v=st(R,k,b);if(BASE[k]!=null&&!Object.keys(R.ship.fitted).some(s=>s.indexOf('.')>0))v=BASE[k]+(k==='holdSlots'&&has(R,'bay.std',0)?2:0);return v;};
const FT=f=>({ok:false,why:f});
RM.partReady=f=>!!(f&&f.xp>=1&&f.up==null);RM.repairCost=()=>3;
RM.fitFromHold=(R,ix,sl)=>{if(R.phase==='fight')return FT('not during a fight');const h=R.ship.hold[ix];if(!h)return FT('no such item');const s=RP.slotById(sl);if(!s||!RP.fits(h.part,sl)||(s.unlock&&R.ship.unlocked.indexOf(sl)<0))return FT('does not fit that slot');
  const o=R.ship.fitted[sl];R.ship.hold.splice(ix,1);R.ship.fitted[sl]=h;if(o)R.ship.hold.push(o);delete R.ship.offline[sl];return {ok:true};};
RM.takeOff=(R,sl)=>{if(!/^w[1-4]$/.test(sl)||!R.ship.fitted[sl])return FT('not possible');if(Object.keys(R.ship.fitted).filter(s=>/^w/.test(s)).length<2)return FT('she needs one weapon');if(R.ship.hold.length>=RM.stat(R,'holdSlots',0))return FT('hold full');R.ship.hold.push(R.ship.fitted[sl]);delete R.ship.fitted[sl];delete R.ship.offline[sl];return {ok:true};};
RM.sellHold=(R,ix)=>{if(!R.ship.hold[ix])return FT('no such item');R.ship.hold.splice(ix,1);R.ship.salvage+=4;return {ok:true,value:4};};
RM.upgradePart=(R,sl,n)=>{const f=R.ship.fitted[sl];if(!RM.partReady(f)||(n!==0&&n!==1))return FT('not ready');f.up=n;return {ok:true};};
RM.repairPart=(R,sl)=>{if(R.phase==='fight')return FT('not during a fight');if(!R.ship.offline[sl])return FT('not offline');if(R.ship.salvage<3)return FT('not enough salvage');R.ship.salvage-=3;delete R.ship.offline[sl];return {ok:true,cost:3};};
const cl=RM.claim;RM.claim=(R,id)=>{const L=R.offers.free.concat(R.offers.paid),o=L.find(q=>q.id===id);if(!o||o.kind!=='part')return cl(R,id);
  if(o.price>0){if(R.ship.salvage<o.price)return FT('not enough salvage');R.ship.salvage-=o.price;o.sold=true;}else R.offers.taken=true;
  if(R.ship.hold.length>=RM.stat(R,'holdSlots',0))return FT('hold full');R.ship.hold.push({part:o.part,xp:0,up:null});return {ok:true};};
window.__newShip=(R,o)=>{o=o||{};const s=R.ship;s.fitted={};Object.keys(RP.START).forEach(k=>s.fitted[k]={part:RP.START[k],xp:0,up:null});Object.assign(s.fitted,o.fit||{});s.offline=o.off||{};s.unlocked=['w1','w2'].concat(o.open||[]);s.salvage=o.sal==null?24:o.sal;
  s.hold=(o.hold||['sh.storm','w.arc','w.burn','sh.wall','drive.ghost']).map(p=>typeof p==='string'?{part:p,xp:0,up:null}:p);};
})();
"""


def shimmed(path=None):
    s = open(path or os.path.join(ROOT, "dist", "index.html"), encoding="utf-8").read()
    for a, b in EDITS:
        s = s.replace(a, b)
    marker = "const RD=window.RunData,RC=window.RunCore,RM=window.RunMap;"
    i = s.index(marker)
    j = s.rindex("<script>", 0, i)
    return s[:j] + "<script>" + JS + "</script>" + s[j:]
