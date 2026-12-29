#!/usr/bin/env python3
"""Fights, checked where players found them broken.

    python3 build.py && python3 tests/fights.py [routes] [boxes] [cut] [-v]

routes  a fight started from every tab and by every route (a place on the map, an intercept on a fold or a scan, an encounter,
        the gate, Kael), and a reload in the middle of one: the stage the player sees must have both ships on it.
boxes   many fight states at four window sizes: no two pieces of text may touch, and none may be cut off.
cut     an intercept on the way somewhere: the fold is cut, the fight, and the trip carries on. Skipped, and played through.
"""
import functools
import http.server
import os
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.abspath(os.environ.get("GAME", os.path.join(ROOT, "dist", "index.html")))
SHOTS = os.path.join(ROOT, "tests", "shots")
SIZES = [(1280, 800), (1500, 900), (1623, 781), (1920, 1080)]
TABS = ["home", "helm", "science", "engineering", "tactical", "comms", "library", "missions", "cargo", "settings"]
VERB = "-v" in sys.argv


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


SERVER = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.dirname(GAME)))
threading.Thread(target=SERVER.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/%s" % (SERVER.server_port, os.path.basename(GAME))
BAD = []


def bad(what, detail=""):
    BAD.append("%s %s" % (what, detail))
    print("  BAD  " + BAD[-1][:400])


def ok(what):
    if VERB:
        print("  ok   " + what)


def open_page(b, size=(1280, 800), seed="FIGHTS", parts=False, first=False, still=False):
    ctx = b.new_context(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce" if still else "no-preference")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: bad("page error", (e.stack or str(e))[:300]))
    pg.on("console", lambda m: bad("console", m.text[:300]) if m.type == "error" or "combat fx" in m.text else None)
    pg.add_init_script("window.__NOSAY__=1;window.__NOLAUNCH__=1;window.__MODE__='run';if(!localStorage.getItem('lcars-slot-run'))window.__FRESH__=1;"
                       "window.__RUNOPT__={seed:'%s'};window.__R2K=8;%s" % (seed, "" if first else "try{localStorage.setItem('pf-cut-seen','9')}catch(e){}"))
    if parts:
        pg.add_init_script("window.__SHIMPARTS=1")
    pg.add_init_script(path=os.path.join(ROOT, "tests", "fights.js"))
    pg.goto(URL)
    ready(pg)
    return pg


def ready(pg):
    pg.wait_for_function("()=>window.__R2&&__R2.R")
    pg.evaluate("()=>{const x=document.querySelector('.sec');if(x)x.click();}")
    pg.wait_for_timeout(300)


SEEN = """()=>{const st=[...document.querySelectorAll('.r2-stage')].filter(s=>s.offsetParent&&s.clientWidth>50);
 if(st.length!==1)return 'stages on screen: '+st.length;const c=st[0].querySelector('.cf-fx');if(!c||c.width<50)return 'the effects layer is '+(c&&c.width)+' px wide';
 const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,w=c.width,h=c.height;let foe=0,us=0;
 for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){if(d[(y*w+x)*4+3]<40)continue;if(x>w*.58&&y<h*.55)foe++;if(x>w*.2&&x<w*.55&&y>h*.4&&y<h*.72)us++;}
 return foe>60&&us>100?'':'nothing drawn on the stage: foe '+foe+', us '+us;}"""


def seen(pg, what):
    """both ships are on the stage the player is looking at, and still are after the next redraw"""
    got = "?"
    for _ in range(24):
        pg.wait_for_timeout(250)
        got = pg.evaluate(SEEN)
        if not got:
            break
    if not got:
        pg.evaluate("()=>{const R=__R2.R;if(R.fight)R.fight.ship.hull-=1;__R2.render();}")
        pg.wait_for_timeout(500)
        got = pg.evaluate(SEEN)
    if got:
        bad(what, got)
        pg.screenshot(path=os.path.join(SHOTS, "fights_bad_%d.png" % len(BAD)))
    else:
        ok(what)


ROUTES = {
    "place": "FT.place()",
    "intercept on a fold": "FT.icept('fold')",
    "intercept on a scan": "FT.icept('scan')",
    "encounter": "FT.encounter()",
    "gate": "FT.guardian(2)",
    "Kael": "FT.guardian(5)",
}


def routes(b):
    pg = open_page(b)
    for name, code in ROUTES.items():
        for tab in TABS if VERB or name in ("intercept on a fold", "place") else ["home", "helm", "tactical", "library"]:
            pg.evaluate("t=>{FT.fresh();__R2.t.go(t);__R2.render();}", tab)
            pg.wait_for_timeout(120); print("  ", name, tab, flush=True)
            pg.evaluate("async()=>{await %s}" % code)
            pg.wait_for_function("()=>__R2.R.phase==='fight'&&(!document.querySelector('#cf-cut')||(dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true})),false))", timeout=30000)
            seen(pg, "%s from %s" % (name, tab))
    # there and back again: Home draws its own stage, and Tactical must get its own back
    pg.evaluate("()=>{FT.fresh();__R2.t.go('home');FT.icept('fold');}")
    pg.wait_for_function("()=>__R2.R.phase==='fight'&&(!document.querySelector('#cf-cut')||(dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true})),false))", timeout=30000)
    for tab in ["home", "tactical", "cargo", "home", "library", "tactical"]:
        pg.evaluate("t=>{__R2.t.go(t);__R2.render();}", tab)
        if tab in ("home", "tactical"):
            seen(pg, "back on " + tab)
    # a turn played on Home, then Tactical
    for tab in ["home", "tactical"]:
        pg.evaluate("t=>{__R2.t.go(t);__R2.render();FT.act({type:'brace',arc:'fore'});}", tab)
        pg.wait_for_timeout(400)
        seen(pg, "mid round on " + tab)
        pg.wait_for_function("()=>!__R2.busy", timeout=30000)
    # Tactical open and quiet, then a fight: the readiness layout must let go of the screen
    pg.evaluate("()=>{FT.fresh();__R2.t.go('home');__R2.t.go('tactical');}")
    pg.evaluate("async()=>{await FT.place()}")
    pg.wait_for_function("()=>__R2.R.phase==='fight'", timeout=30000)
    if pg.evaluate("()=>document.querySelector('#view .r2-stage').clientWidth<innerWidth*.4"):
        bad("Tactical already open", "the stage is squeezed into a corner")
    # reload in the middle of the fight
    pg.evaluate("()=>window.dispatchEvent(new Event('pagehide'))")
    a = pg.evaluate("()=>[__R2.R.fight.enemyId,__R2.R.fight.turn,__R2.R.phase]")
    pg.reload()
    ready(pg)
    if pg.evaluate("()=>[__R2.R.fight.enemyId,__R2.R.fight.turn,__R2.R.phase]") != a:
        bad("reload", "the fight came back different")
    seen(pg, "after a reload")
    pg.evaluate("()=>{__R2.t.go('home');__R2.render();}")
    seen(pg, "Home after a reload")
    pg.context.close()


HEAVY = ["w.lance", "w.torp", "w.heavy", "w.spread"]
NEW = ["w.arc", "w.burn", "w.scorch", "w.flak"]
LONG = "The Commodore Ansgar Vell"   # a third longer than any name in the game
POWER = {"propulsion": 0, "shields": 60, "sensors": 10, "weapons": 30}
STATES = [
    ("a first turn", {"foe": "cutter", "sector": 1, "weapons": ["w.lance", "w.torp"]}),
    ("Kael, turn 13", {"foe": "kael", "guardian": 1, "turn": 13, "weapons": HEAVY, "scan": 1, "off": ["sensors", "shields"], "hz": 4}),
    ("a long name, big numbers", {"foe": "ironclad", "name": LONG, "big": 1, "turn": 113, "weapons": HEAVY, "traits": ["heavy", "marksman", "menders"], "sig": 3, "guardian": 1, "hz": 2, "burn": {"turns": 11, "dmg": 188, "stacks": 3}, "power": POWER}),
    ("everything broken", {"foe": "swarm", "weapons": HEAVY, "turn": 22, "off": ["drive", "thrusters", "sensors", "shields", "plating", "sickbay", "w2"], "hz": 3, "range": "long"}),
    ("bracing", {"foe": "lancer", "weapons": HEAVY, "scan": 1, "sel": {"type": "brace", "arc": "stbd"}, "sig": 2, "traits": ["fast"]}),
    ("a weapon armed", {"foe": "screenship", "weapons": HEAVY, "sel": {"type": "fire", "slot": "W2"}, "traits": ["armoured", "ghost"], "hunt": 2}),
    ("alpha strike", {"foe": "veil", "weapons": HEAVY, "sel": {"type": "alpha"}, "range": "close"}),
    ("weak point", {"foe": "kael", "guardian": 1, "weapons": HEAVY, "pop": "weakpoint", "turn": 9}),
    ("overcharge", {"foe": "hook", "weapons": ["w.lance", None, "w.torp", None], "pop": "reroute"}),
    ("repairing", {"foe": "snare", "weapons": HEAVY, "off": ["reactor"], "sel": {"type": "repair"}}),
    ("won", {"foe": "raider", "over": "won", "name": LONG, "weapons": HEAVY, "turn": 27}),
    ("lost", {"foe": "kael", "guardian": 1, "over": "lost", "weapons": HEAVY, "turn": 16}),
    ("fled", {"foe": "corsair", "over": "fled", "weapons": HEAVY}),
]


def setup(pg, o):
    pg.evaluate("""o=>{const n=RunData.SLOTS.some(q=>q.id==='w1');if(o.sel&&o.sel.slot)o.sel.slot=(n?'w':'sec.w')+o.sel.slot.slice(1);
      if(n&&o.weapons)o.weapons=o.weapons.map(p=>({'w.spread':'w.flak','w.pulse':'w.needle','w.guided':'w.seek'}[p]||p));FT.setup(o);}""", o)


def boxes(b):
    for size in SIZES:
        pg = open_page(b, size, still=True)
        tag = "%dx%d" % size
        n = 0
        for name, o in STATES:
            for view in (["tactical", "home"] if name in ("Kael, turn 13", "a long name, big numbers") else ["tactical"]):
                setup(pg, dict(o, view=view))
                pg.wait_for_timeout(180)
                for x in pg.evaluate("v=>v==='tactical'?FT.boxes():[]", view):
                    bad("%s, %s:" % (tag, name), x)
                n += 1
                if view == "tactical" and VERB or size == (1623, 781):
                    pg.screenshot(path=os.path.join(SHOTS, "fight_%s_%s_%s.png" % (tag, view, name.replace(" ", "_").replace(",", ""))))
        # every kind of step a round can hold, over a full stage
        for name, o in [STATES[1], STATES[2]]:
            setup(pg, o)
            pg.wait_for_timeout(150)
            steps = pg.evaluate("()=>{const f=__R2.R.fight,k=Object.keys(f.ship.fitted);return FT.round(FT.EVENTS(k.find(q=>/w3$/.test(q)),k.find(q=>/plating|hull/.test(q))));}")
            for i in range(1, steps + 1):
                t = pg.evaluate("i=>{__R2.t.step(i);return __R2.feed[i-1].t}", i)
                pg.wait_for_timeout(60)
                for x in pg.evaluate("()=>FT.boxes()"):
                    bad("%s, %s, during \"%s\":" % (tag, name, t[:40]), x)
                n += 1
            pg.keyboard.press(" ")
        ok("%s: %d states" % (tag, n))
        pg.context.close()


def cut(b):
    """caught on the way: the moment shows, a key skips it, the end credits each weapon, and the trip goes on from the cut"""
    pg = open_page(b, first=True)
    pg.evaluate("async()=>{FT.fresh();__R2.t.go('home');await FT.icept('fold')}")
    pg.wait_for_function("()=>document.querySelector('#cf-cut')", timeout=30000)
    if not pg.evaluate("()=>/STILL AHEAD/.test(document.querySelector('#cf-cut').textContent)&&__R2.R.phase==='fight'"):
        bad("cut", "the moment does not say the destination is still ahead")
    pg.wait_for_timeout(7000)
    if not pg.evaluate("()=>!!document.querySelector('#cf-cut')"):
        bad("cut", "it closed by itself")
    pg.mouse.click(500, 300); pg.keyboard.press("x"); pg.wait_for_timeout(100)
    if not pg.evaluate("()=>!!document.querySelector('#cf-cut')"):
        bad("cut", "a stray click or key closed it")
    pg.keyboard.press(" ")
    pg.wait_for_timeout(400)
    if pg.evaluate("()=>!!document.querySelector('#cf-cut')||__R2.busy"):
        bad("cut", "a key did not skip it, or it reached the fight as well")
    pg.evaluate("()=>{const f=__R2.R.fight,k=Object.keys(f.ship.fitted).filter(q=>/w[12]$/.test(q));f.turn=13;f.log.push({t:'order',name:'alpha',turn:13},{t:'hit',slot:k[0],hull:120,screen:0,turn:13},{t:'hit',slot:k[1],hull:146,screen:0,turn:13});f.over='won';f.enemy.hull=0;__R2.render();}")
    pg.wait_for_timeout(700)
    pg.keyboard.press(" ")
    say = pg.evaluate("()=>(((__R2.R.endNote||{}).rows||[]).find(r=>r.t===13)||{}).by||{}")
    if sorted(say.values()) != [120, 146]:
        bad("damage credit", say)
    ok(say)
    for _ in range(12):
        pg.wait_for_timeout(500)
        if pg.evaluate("()=>!!document.querySelector('#cf-on')"):
            break
        pg.evaluate("()=>{const e=[...document.querySelectorAll('#enc button')].find(x=>/CONTINUE|LEAVE/.test(x.textContent));if(e)e.click();}")
    else:
        bad("cut", "nothing offers to carry the trip on")
    pg.screenshot(path=os.path.join(SHOTS, "fight_back_on_course.png"))
    pg.wait_for_timeout(500)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(100)
    s = pg.evaluate("()=>{const S=__R2.t.S();return [S.engaged,S.distLeft/S.distTotal]}")
    if not s[0] or not .5 < s[1] < .85:
        bad("cut", "the trip did not carry on from the cut: %s" % s)
    # power: keys and a drag move a block, and the four still add up to 100
    pg.evaluate("()=>{FT.fresh();FT.setup({foe:'raider',sector:1,weapons:['w.lance','w.torp']})}")
    pg.wait_for_timeout(300)
    p0 = pg.evaluate("()=>Object.assign({},__R2.R.power)")
    pg.keyboard.press("d")
    p1 = pg.evaluate("()=>Object.assign({},__R2.R.power)")
    bb = pg.locator('.cf-ch[data-ch="shields"] .cf-bk').bounding_box()
    pg.mouse.move(bb["x"] + 20, bb["y"] + 12)
    pg.mouse.down()
    pg.mouse.move(bb["x"] + 60, bb["y"] + 12, steps=5)
    pg.mouse.up()
    p2 = pg.evaluate("()=>Object.assign({},__R2.R.power)")
    if p1["weapons"] != p0["weapons"] + 5 or p2["shields"] <= p1["shields"] or abs(sum(p2.values()) - 100) > .1:
        bad("power", "%s %s %s" % (p0, p1, p2))
    pg.context.close()


ALL = {"routes": routes, "boxes": boxes, "cut": cut}


def main():
    os.makedirs(SHOTS, exist_ok=True)
    want = [a for a in sys.argv[1:] if a in ALL] or list(ALL)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w in want:
            print(w)
            ALL[w](b)
        b.close()
    print("FAILED, %d" % len(BAD) if BAD else "fights: all good")
    sys.exit(1 if BAD else 0)


if __name__ == "__main__":
    main()
