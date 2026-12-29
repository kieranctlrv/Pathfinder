#!/usr/bin/env python3
"""Plays through the parts of a Run around the game itself: launch, tips, pause menu, sound state, and both endings.
A small bot plays real fights through the real buttons, so the end screens show what really happened.

    python3 build.py && python3 tests/shell.py [quick]      screenshots land in tests/shots/shell_*.png
"""
import functools, http.server, os, re, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


# served over http: file:// pages can lose their storage on a reload
SERVER = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.join(ROOT, "dist")))
threading.Thread(target=SERVER.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/index.html" % SERVER.server_port
SHOTS = os.path.join(ROOT, "tests", "shots")
SIZES = [(1280, 800), (1500, 900), (1623, 781), (1920, 1080)]
QUICK = "quick" in sys.argv
BOT = """(o)=>{ // travels until the Run ends. o.win: a very sturdy ship. o.stop: end the Run in this sector
  const R=__R2.R,M=RunMap,C=RunCore;let n=0;
  const click=re=>{const b=[...document.querySelectorAll('button')].find(b=>re.test(b.textContent)&&b.offsetParent&&!b.disabled);if(b)b.click();return !!b;};
  while(!R.over&&n++<900){
    if(R.phase==='choose'){ if(o.stop&&R.sector>=o.stop&&R.passage>=o.pass)return n;
      R.ship.lumite=10;let i=R.cards.findIndex(c=>c.type==='gate'||c.type==='guardian');if(i<0)i=n%R.cards.length;R.cards[i].found=R.cards[i].id=true;const f=M.fold(R,i);if(f&&f.ok===false&&!f.intercept)return 'stuck '+f.why; }
    else if(R.phase==='fight'){
      const f=R.fight;if(o.win)f.ship.hull=f.ship.hullMax; let g=0;
      __R2.render();while(!f.over&&g++<300){const v=C.view(f),w=v.weapons.filter(x=>x.ready);if(o.win)f.ship.hull=Math.max(f.ship.hull,120);C.act(f,w.length?{type:'fire',slot:w[g%w.length].slot}:{type:'brace',arc:C.ARCS[g%4]});}
      __R2.busy=false;__R2.render();if(!click(/CLAIM THE FIELD|^CONTINUE$/))return 'no button';
    }
    else if(R.phase==='offers'){const F=(R.offers.free||[]).find(x=>!x.risk);if(F&&!R.offers.auto&&!R.offers.taken)M.claim(R,F.id);M.leave(R);}
    else if(R.phase==='event'){if(R.event.done)M.eventNext(R);else{let i=n%R.event.choices.length;if(M.eventLock(R,R.event.choices[i]))i=R.event.choices.findIndex(c=>!M.eventLock(R,c));if(i<0)M.leave(R);else M.eventChoice(R,i);}}
    else if(R.phase==='refit')M.leaveGate(R);
  }
  __R2.render();return n;}"""


def main():
    os.makedirs(SHOTS, exist_ok=True)
    errs = []
    fails = []

    def check(ok, what):
        print(("ok    " if ok else "FAIL  ") + what)
        if not ok:
            fails.append(what)

    with sync_playwright() as p:
        b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])

        def page(vp, init="", ctx=None):
            pg = (ctx or b.new_context(viewport={"width": vp[0], "height": vp[1]})).new_page()
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.add_init_script("window.__FASTFEED__=1;" + init)
            pg.goto(URL)
            return pg

        def shot(pg, name):
            pg.screenshot(path=os.path.join(SHOTS, "shell_%s_%d.png" % (name, pg.viewport_size["width"])))

        run = "window.__NOSAY__=1;window.__NOLAUNCH__=1;window.__MODE__='run';window.__FRESH__=1;window.__RUNOPT__={seed:'%s'};"
        au = lambda pg: pg.evaluate("()=>__R2.t.audio.state()")

        # saves from other builds: an old Campaign save and an old Run must not break anything, and the Campaign one must not change
        camp = '{"v":2,"mode":"campaign","ts":5,"visited":{"tau":1},"evid":{},"ending":null}'
        ctx = b.new_context(viewport={"width": 1280, "height": 800})
        pg = page((1280, 800), ctx=ctx)
        pg.evaluate("c=>{localStorage.setItem('lcars-slot-campaign',c);localStorage.setItem('lcars-save',c);localStorage.setItem('lcars-slot-run',JSON.stringify({v:3,mode:'run',ts:9,run2:{v:2,seed:'OLD',sector:2,stats:{},ship:{}}}));"
                    "localStorage.setItem('lcars-profile',JSON.stringify({v:1,runs:4,wins:1,best:500,crew:{cm:7},endings:{a:1}}));sessionStorage.setItem('pf-lc-back','1');}", camp)
        pg.reload(); pg.wait_for_timeout(900)
        txt = pg.evaluate("()=>document.querySelector('#launch').innerText")
        check("older Pathfinder" in txt and "CONTINUE" not in txt, "a Run from an older version is refused in plain words"); shot(pg, "old_save")
        check(not re.search("campaign|endless|wreckers story", txt, re.I), "the launch screen never mentions the Campaign")
        for name in ["CHOOSE A SHIP|FLY A SEED", "THE CREW", "SERVICE RECORD", "LIBRARY", "HOW TO PLAY", "SETTINGS"]:
            pg.evaluate("r=>[...document.querySelectorAll('.lx-menu button')].find(b=>new RegExp(r).test(b.textContent)).click()", name); pg.wait_for_timeout(350)
            shot(pg, "launch_" + name.split("|")[0].lower().replace(" ", "_"))
            t = pg.evaluate("()=>document.querySelector('.lx-page').innerText")
            check(len(t) > 40 and not re.search(r"campaign|\bNaN\b|undefined|\bMk [I1]|object Object", t, re.I), "launch page opens clean: " + name)
        n = pg.evaluate("()=>(RunData.SHIPS||[]).length")
        if n > 1:
            pg.evaluate("()=>[...document.querySelectorAll('.lx-menu button')].find(b=>/CHOOSE A SHIP/.test(b.textContent)).click()"); pg.wait_for_timeout(200)
            pick = pg.evaluate("()=>{const b=[...document.querySelectorAll('.lx-sc')];b[1].click();return b[1].dataset.ship}"); pg.wait_for_timeout(200)
            pg.evaluate("()=>document.querySelector('.lx-go').click()"); pg.wait_for_timeout(1500)
            check(pg.evaluate("()=>__R2.R.shipId") == pick, "the Run starts in the ship that was picked: %s" % pick)
            check(pg.evaluate("()=>localStorage.getItem('pf-ship')") == pick, "and the choice is remembered")
        else:
            pg.evaluate("()=>document.querySelector('.lx-b.go').click()"); pg.wait_for_timeout(1500)
        check(pg.evaluate("()=>localStorage.getItem('lcars-slot-campaign')") == camp and pg.evaluate("()=>localStorage.getItem('lcars-save')") == camp, "the Campaign save is byte for byte as it was")
        check(pg.evaluate("()=>JSON.parse(localStorage.getItem('lcars-profile')).crew.cm") == 7, "commendations survive")
        ctx.close()

        # launch: title to a Run by keyboard alone, first time ever
        pg = page((1280, 800))
        pg.wait_for_timeout(900)
        pg.keyboard.press("Enter"); pg.wait_for_timeout(700)
        pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
        pg.keyboard.press("Enter"); pg.wait_for_timeout(700)
        shot(pg, "launch_first")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(1500)
        check(pg.evaluate("()=>!!(window.__R2&&__R2.R&&__R2.R.phase==='choose')"), "first launch: four presses of Enter from START to a Run")
        check(pg.locator("#sector-card").count() == 1, "the Run opens on its orders"); shot(pg, "orders")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
        pg.wait_for_timeout(1700)
        tip = lambda: pg.evaluate("()=>{const t=document.querySelector('.th');return t&&!t.hidden?t.innerText:null}")
        check("run a scan" in (tip() or "").lower(), "first tip is about scanning")
        shot(pg, "tip_scan")
        st = au(pg)
        check(st["cur"] == "lanes", "sector 1 music is playing: %s" % st)
        pg.get_by_text("SCAN AHEAD", exact=False).first.click(); pg.wait_for_timeout(2600)
        pg.evaluate("()=>{const R=__R2.R;R.cards.forEach((c,i)=>{c.found=true;});R.cards[0].id=false;__R2.render()}")
        pg.wait_for_timeout(1800); shot(pg, "tip_pick")
        pg.keyboard.press("2"); pg.wait_for_timeout(2300); shot(pg, "tip_fold")
        check("lumite" in (tip() or "").lower(), "third tip is about lumite and speed")
        # pausing: Enter on a menu button must not reach the map behind it
        pg.keyboard.press("p"); pg.wait_for_timeout(700); shot(pg, "pause")
        check(au(pg)["cur"] is None, "music stops when paused")
        pg.keyboard.press("ArrowDown"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300); shot(pg, "howto")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300); shot(pg, "pause_settings")
        pg.keyboard.press("Escape"); pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
        check(pg.evaluate("()=>!__R2.pause&&!__R2.t.S().engaged&&!document.querySelector('#r2-pause')"), "Esc backs out of the menu, and nothing engaged behind it")
        check(au(pg)["cur"] == "lanes", "music comes back")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(4200)
        check(pg.evaluate("()=>__R2.t.S().engaged") and au(pg)["drive"], "the drive sounds during a fold"); shot(pg, "tip_transit")
        pg.reload(); pg.wait_for_timeout(700)
        for _ in range(3):
            pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
        shot(pg, "launch_continue")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(1200)
        check(pg.evaluate("()=>!!(window.__R2&&__R2.R)&&document.querySelector('#launch').hidden"), "a saved Run continues with one press")
        pg.close()

        # tips in a first fight, at a trader, at the gate, in sector state changes
        pg = page((1366, 768), run % "SMOKE" + "window.__TIPS__=1;")
        pg.wait_for_timeout(900)
        pg.evaluate("()=>{localStorage.setItem('x','1');const R=__R2.R;const i=R.cards.findIndex(c=>c.type==='contact');R.cards[i].found=true;R.cards[i].id=true;RunMap.fold(R,i);__R2.render();}")
        pg.wait_for_timeout(4200); shot(pg, "tip_fight")
        check(au(pg)["cur"] == "fight", "fight music: %s" % au(pg)["cur"])
        check("turn" in (tip() or "").lower(), "fight tip: %s" % (tip() or "").replace("\n", " ")[:60])
        seen = []
        for k in ["1", "1", "s", "g", "1", "h", "h", "h"]:
            if pg.evaluate("()=>__R2.R.phase!=='fight'||!!__R2.R.fight.over"):
                break
            pg.keyboard.press(k); pg.keyboard.press(" "); pg.wait_for_timeout(2100)
            t = tip()
            if t:
                seen.append(t.replace("\n\n","\n").split("\n")[1][:40]); shot(pg, "tip_fight%d" % len(seen))
                pg.keyboard.press("q"); pg.wait_for_timeout(1700)
        print("      tips seen in the fight:", seen)
        pg.close()

        # every state of a Run asks for the right piece, and things that happen make their sound
        pg = page((1280, 800), run % "SOUND")
        pg.wait_for_timeout(800)
        pg.evaluate("()=>{window.__N=[];const F=GAME.audio.FX;Object.keys(F).forEach(k=>{const o=F[k];F[k]=(...a)=>{__N.push(k);return o(...a);};});}")

        def heard(js, wait=500):
            pg.evaluate("()=>{__N.length=0;}"); pg.evaluate("()=>{const R=__R2.R,M=RunMap,C=RunCore;" + js + "}"); pg.wait_for_timeout(wait)
            return pg.evaluate("()=>[...new Set(__N)]")
        pg.get_by_text('FOCUS', exact=True).first.click()   # the first sound wakes the audio context
        for want, js in [("shoals", "R.sector=2;"), ("murk", "R.sector=3;"), ("dead", "R.sector=4;"), ("sill", "R.sector=5;"), ("lanes", "R.sector=1;")]:
            heard(js, 7600 if want in ("shoals", "sill") else 9000)
            check(au(pg)["cur"] == want, "sector piece: " + want)
        check("rear" in heard("R.threat=26;M.checkMarks(R);", 1200), "intercept warning sounds")
        check(au(pg)["lay"]["tens"] == 1, "tension is up with the Rearguard inbound")
        check("fix" in heard("R.ship.offline={sensors:{t:1}};", 300) + heard("R.ship.offline={};"), "a repair sounds")
        check("fit" in heard("R.ship.fitted.w1.part='w.arc';"), "a fitted part sounds")
        heard("R.ship.fitted.shields.part='sh.storm';", 1300)
        check(pg.evaluate("()=>(__R2.R.vox||[]).some(v=>v.k==='off'&&/Storm/i.test(v.t))"), "somebody mentions a new link")
        check("rank" in heard("R.officers.science.level++;"), "a promotion sounds")
        heard("R.intercept=null;const c=R.cards.find(c=>c.type!=='contact')||R.cards[0];c.type='shop';c.found=c.id=true;M.fold(R,R.cards.indexOf(c),{noIntercept:true});R.ship.salvage=90;__R2.render();", 6500)
        check(au(pg)["cur"] == "port", "trader piece: %s" % au(pg)["cur"])
        check("buy" in heard("const o=R.offers.paid.find(o=>!o.sold);M.claim(R,o.id);"), "buying sounds")
        for part, snd in [("w.lance", "wLance"), ("w.heavy", "wHeavy"), ("w.torp", "wTorp"), ("w.arc", "wArc"), ("w.scorch", "wScorch"), ("w.needle", "wNeedle"), ("w.ion", "wIon"), ("w.burn", "wBurn"), ("w.seek", "wSeek"), ("w.flak", "wFlak")]:
            heard("R.phase='choose';R.fight=null;R.offers=null;R.ship.hull=200;R.ship.offline={};R.ship.fitted.w1={part:'%s',xp:0,up:null};R.cur={type:'contact'};const e=C.start(R.ship,R.officers,'raider',5,R.power,{});e.enemy.hull=e.enemy.hullMax=900;R.fight=e;R.phase='fight';__R2.sel={type:'fire',slot:'w1'};__R2.busy=false;__R2.render();" % part, 150)
            pg.evaluate("()=>{window.__FASTFEED__=0;__N.length=0;__R2.sel={type:'fire',slot:'w1'};}"); pg.keyboard.press(" "); pg.wait_for_timeout(4200)
            h = pg.evaluate("()=>[...new Set(__N)]")
            check(snd in h, "%s fires with its own sound; the round had %s" % (part, h))
            pg.evaluate("()=>{__R2.busy=false;}")
        h = heard("const W=R.fight.weapons.w2;if(W.tubes){W.tubes.n=0;}__R2.render();", 400) + heard("const W=R.fight.weapons.w2;if(W.tubes){W.tubes.n=1;}__R2.render();", 400)
        check("tubeReady" in h, "a reloaded tube thumps: %s" % h)
        heard("R.fight.enemyId='kael';", 4000)
        check(au(pg)["cur"] == "kael", "Kael's piece")
        heard("R.fight.enemy.phase=3;", 600); check(au(pg)["lay"]["ph3"] == 1, "Kael's music follows his phases")
        # cost: script time over ten seconds with music, then muted
        cdp = pg.context.new_cdp_session(pg); cdp.send("Performance.enable")
        met = lambda: {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}["ScriptDuration"]
        a = met(); pg.wait_for_timeout(8000); a = met() - a
        pg.evaluate("()=>document.querySelector('.tb-snd').click()"); pg.wait_for_timeout(1500); c = met(); pg.wait_for_timeout(8000); c = met() - c
        check(au(pg)["cur"] is None, "mute stops the music"); print("      script time in 8 s: %.2f with Kael's full music, %.2f muted" % (a, c))
        pg.context.close()

        # both endings, every size
        for vp in ([SIZES[0]] if QUICK else SIZES):
            for name, seed, o in [("loss", "ENDLOSS", {}), ("win", "ENDWIN", {"win": True}), ("stranded", "ENDDRY", {"win": True, "stop": 3, "pass": 4})]:
                pg = page(vp, run % seed)
                pg.wait_for_timeout(700)
                if name == "win":
                    pg.evaluate("()=>{const R=__R2.R;Object.keys(R.officers).forEach((d,i)=>{R.officers[d].level=i%4});}")
                r = pg.evaluate(BOT, o)
                if name == "stranded":
                    pg.evaluate("()=>{__R2.R.ship.lumite=0;RunMap.endRun(__R2.R,'lost','STRANDED. NO LUMITE LEFT TO FOLD.');__R2.render()}")
                pg.wait_for_timeout(1900)
                over = pg.evaluate("()=>[__R2.R.over,__R2.R.sector,__R2.R.stats.won,(__R2.R.lostCrew||[]).length,__R2.R.log.length]")
                check(over[0] == ("won" if name == "win" else "lost") and pg.locator("#endrun").count() == 1, "%s at %s: %s, bot said %s" % (name, vp, over, r))
                fit = pg.evaluate("()=>{const o=document.querySelector('.er-in');if(!o)return [99,-99,[]];const b=o.querySelector('.er-btn').getBoundingClientRect();return [o.scrollHeight-o.clientHeight,Math.round(innerHeight-b.bottom),[...o.querySelectorAll('.er-cols .pb,.er-how')].map(p=>p.scrollHeight-p.clientHeight)]}")
                check(fit[0] <= 1 and fit[1] >= 0 and max(fit[2] or [0]) <= 3, "   fits with nothing to scroll: overflow, room under the buttons, panel scroll = %s" % fit)
                shot(pg, name)
                if vp == SIZES[0] and name == "loss":
                    check(au(pg)["want"] == "loss", "the loss piece plays")
                    pg.keyboard.press("Enter"); pg.wait_for_timeout(700)
                    check(pg.evaluate("()=>!__R2.R.over&&!document.querySelector('#endrun')"), "Enter on the end screen starts a new Run")
                    pg.evaluate("()=>{RunMap.endRun(__R2.R,'lost','ABANDONED');__R2.render()}"); pg.wait_for_timeout(1500); shot(pg, "early")
                pg.context.close()
        b.close()
    if errs:
        fails.extend(errs)
    print("shell test " + ("FAILED: " + "; ".join(fails) if fails else "passed"))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
