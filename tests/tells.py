#!/usr/bin/env python3
"""Leak check for enemy tells: without a scan, a fight must look and read exactly the same whichever arc the enemy aims at.
Freezes the page clock, renders each attacking move once per arc on Tactical and Home, and compares the DOM and the stage pixels.

    python3 build.py && python3 tests/tells.py [path/to/index.html]"""
import os
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "dist", "index.html"))
SET = """([id,i,a,arc,view])=>{if(window.__pn)performance.now=window.__pn;const R=__R2.R;
 if(!R.fight){const k=R.cards.findIndex(c=>c.type==='contact');R.cards[k].found=R.cards[k].id=true;RunMap.fold(R,k);}
 const f=RunCore.start(R.ship,R.officers,id,7,R.power,{});f.meta={};f.enemy.intent={id:i,atk:a,arc};f.enemy.scanned=0;
 R.fight=f;__R2.sel=null;__R2.busy=false;__R2.feed=[];__R2.feedN=0;__R2.t.go(view);__R2.render();}"""
FREEZE = "()=>{window.__pn=window.__pn||performance.now.bind(performance);performance.now=()=>5e6;}"
READ = """()=>{const s=document.querySelector('.r2-stage'),q=c=>(document.querySelector(c)||{}).outerHTML||'';
 return [s.outerHTML+q('.tl-es')+q('.fd-fight')+q('#view'),s.querySelector('.cf-fx').toDataURL()];}"""
MOVES = "()=>Object.values(RunData.ENEMIES).flatMap(E=>E.attacks.map(a=>[E.id,(E.intents.find(i=>i.atk===a.id)||{id:a.id}).id,a.id,a.arcs]))"

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce").new_page()
    err = []
    pg.on("pageerror", lambda e: err.append(str(e)))
    pg.add_init_script("window.__NOSAY__=1;window.__NOLAUNCH__=1;window.__MODE__='run';window.__FRESH__=1;window.__RUNOPT__={seed:'SMOKE'};")
    pg.goto("file://" + GAME)
    pg.wait_for_timeout(1500)
    for eid, iid, atk, arcs in pg.evaluate(MOVES):
        for view in ("tactical", "home"):
            seen = []
            for arc in ["port", "stbd"] if arcs == "side" else ["fore", "aft", "port", "stbd"]:
                pg.evaluate(SET, [eid, iid, atk, arc, view])
                pg.wait_for_timeout(250 if seen else 2200)
                pg.evaluate(FREEZE)
                pg.wait_for_timeout(300)
                seen.append(pg.evaluate(READ))
            for k, what in enumerate(("text", "picture")):
                if any(s[k] != seen[0][k] for s in seen):
                    err.append("%s %s on %s: the %s gives the arc away" % (eid, iid, view, what))
    b.close()
print("FAILED\n  " + "\n  ".join(err) if err else "tells: nothing gives the arc away without a scan")
sys.exit(1 if err else 0)
