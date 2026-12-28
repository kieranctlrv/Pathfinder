"""Test only: gives a page a ship with chosen parts (window.__newShip), so tests/yard.py can start from a known state."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = r"""
window.__newShip=(R,o)=>{const RP=RunParts;o=o||{};const s=R.ship;s.fitted={};Object.keys(RP.START).forEach(k=>s.fitted[k]={part:RP.START[k],xp:0,up:null});Object.assign(s.fitted,o.fit||{});s.offline=o.off||{};s.unlocked=['w1','w2'].concat(o.open||[]);s.salvage=o.sal==null?24:o.sal;s.hold=(o.hold||['sh.storm','w.arc','w.burn','sh.wall','drive.ghost']).map(p=>typeof p==='string'?{part:p,xp:0,up:null}:p);};
"""


def shimmed():
    html = open(os.path.join(ROOT, "dist", "index.html"), encoding="utf-8").read()
    i = html.rindex("</script>")
    return html[:i] + "</script><script>" + JS + html[i:]
