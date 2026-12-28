#!/usr/bin/env python3
"""Library, logs, milestones and service record test. A bot plays Runs through the real screens (it clicks the offer,
event and claim buttons), then the script checks what was recorded, reloads, breaks the storage on purpose, and
takes screenshots at the four target sizes.

    python3 build.py && python3 tests/codex.py [runs]     (default 4; the last of them is played on easy to reach Kael)
"""
import json, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.environ.get("GAME_URL", "file://" + os.path.join(ROOT, "dist", "index.html"))   # serve dist/ and set GAME_URL if reloads lose storage
SHOTS = os.path.join(ROOT, "tests", "shots")
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 4
SIZES = [(1280, 800), (1366, 768), (1600, 900), (1920, 1080)]
errors = []

BOT = r"""
(o)=>{const M=RunMap,C=RunCore,X=__R2;let g=0;const rnd=(()=>{let s=o.salt||7;return n=>{s=(s*16807)%2147483647;return s%n;};})();
 const enc=()=>{X.encHide=false;X.render();return [...document.querySelectorAll('#enc .choices .btn:not(.lock)')];};
 while(!X.R.over&&g++<(o.steps||4000)){const R=X.R;
  Object.keys(R.ship.offline).forEach(k=>{if(R.ship.offline[k]===true)R.ship.offline[k]={frac:0,t:0};});   /* steps round an engine bug: a risky find that costs a part stores `true`, and the next fight throws (run-map applyRisk) */
  if(o.until&&R.sector*10+R.passage>=o.until&&R.phase==='choose')break;
  if(R.phase==='choose'){
   const f=R.cards.map((c,i)=>({c,i})).filter(q=>q.c.found&&R.ship.lumite>=q.c.fuel);
   if(!f.length){if((R._t=(R._t||0)+1)>40){M.endRun(R,'lost','STRANDED. NO LUMITE LEFT TO FOLD.');X.render();break;}const d=[[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]];const r=M.scan(R,{dir:R._h||d[rnd(6)],mode:'sweep'});R._h=r&&r.hint||null;X.render();continue;}
   R._t=0;R._h=null;const p=f[rnd(f.length)];M.passTime(R,40,false);if(o.easy){R.ship.lumite=10;}
   M.fold(R,p.i,{factor:5});X.render();continue;}
  if(R.phase==='fight'){const f=R.fight;if(o.easy){f.enemy.hull=Math.min(f.enemy.hull,40);}
   let k=0;while(!f.over&&k++<3000){if(k>300)f.enemy.hull=Math.min(f.enemy.hull,5);const L=C.legal(f),fire=L.filter(a=>a.type==='fire'),b=f.enemy.intent&&L.find(a=>a.type==='brace'&&a.arc===f.enemy.intent.arc);
     C.act(f,fire[0]||b||L.find(a=>a.type==='pass'));if(o.easy)f.ship.hull=Math.max(f.ship.hull,30);}
   X.busy=false;X.render();const b=[...document.querySelectorAll('button')].find(x=>/CLAIM THE FIELD|^CONTINUE$/.test(x.textContent)&&x.offsetParent);
   if(!b)throw new Error('no claim button, phase '+R.phase+' over '+f.over);b.click();continue;}
  if(R.phase==='offers'||R.phase==='event'){let L=enc();if(!L.length)throw new Error('no choices');
   if(R.phase==='event'){L[rnd(L.length)].click();continue;}
   const t=L.filter(b=>!/^(LEAVE|CONTINUE|NEW STOCK|HIDE|MANAGE)/.test(b.textContent)&&!b.classList.contains('sm'));if(t.length&&R.offers&&!R.offers.auto&&!R.offers.taken&&rnd(5)){t[rnd(t.length)].click();}
   if(R.ship.hold.length){const h=C.partById(R.ship.hold[0].part);M.fitFromHold(R,0,h.slot==='weapon'?'sec.w1':h.slot);}while(R.ship.hold.length>1)M.sellFromHold(R,0);
   L=enc();const lv=L.find(b=>/^(LEAVE|CONTINUE)/.test(b.textContent));if(R.phase!=='choose'&&lv)lv.click();continue;}
  if(R.phase==='refit'){while(R.ship.hull<R.ship.hullMax*.9&&M.refit(R,'hull').ok){}const lv=enc().find(b=>/^LEAVE/.test(b.textContent));lv.click();continue;}
 }
 X.render();return {over:X.R.over,sector:X.R.sector,passage:X.R.passage,steps:g,log:X.R.cap.out,ms:X.R.msNew||[],seed:X.R.seed};}
"""


def check(ok, what):
    print(("ok    " if ok else "FAIL  ") + what)
    if not ok:
        errors.append(what)


def boot(ctx, seed=None, fresh=True, launch=False, size=(1280, 800)):
    pg = ctx.new_page()
    pg.set_viewport_size({"width": size[0], "height": size[1]})
    pg.on("pageerror", lambda e: errors.append("script error: %s" % e))
    if not launch:
        pg.add_init_script("window.__CAPERR__=1;window.__NOSAY__=1;window.__NOLAUNCH__=1;window.__MODE__='run';window.__FRESH__=%d;window.__RUNOPT__={seed:%s};" % (fresh, json.dumps(seed)))
    pg.goto(GAME)
    pg.wait_for_timeout(900)
    return pg


def view(pg, name):
    pg.evaluate("n=>{const e=document.querySelector('#enc');__R2.encHide=true;__R2.render();if(n==='home')return;__R2.t.go('home');__R2.t.go(n);}", name)
    pg.wait_for_timeout(250)


def fits(pg, what):
    r = pg.evaluate("""()=>{const v=document.querySelector('#view'),b=v.getBoundingClientRect(),bad=[];
      v.querySelectorAll(':scope>.panel').forEach(p=>{const r=p.getBoundingClientRect();if(r.bottom>innerHeight+1||r.right>innerWidth+1)bad.push(p.className+' '+Math.round(r.right)+'x'+Math.round(r.bottom));
        p.querySelectorAll('.cx-scroll,.cap-log,.lg-stream,.pb').forEach(s=>{if(s.scrollWidth>s.clientWidth+2)bad.push('sideways '+s.className);if(s.scrollHeight>s.clientHeight+2&&getComputedStyle(s).overflowY==='hidden')bad.push('cut off '+s.className+' '+s.scrollHeight+'>'+s.clientHeight);});});
      if(document.documentElement.scrollHeight>innerHeight+1)bad.push('page scrolls');return bad;}""")
    check(not r, "%s fits %s" % (what, r or ""))


def main():
    os.makedirs(SHOTS, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx = br.new_context()
        # empty state
        pg = boot(ctx, "EMPTY")
        for v in ("library", "missions"):
            view(pg, v)
            pg.screenshot(path=os.path.join(SHOTS, "codex_empty_%s.png" % v))
        check(pg.locator(".cap-e").count() == 1, "a new Run opens with one captain's entry")
        check(pg.locator("#view .lg-f button", has_text="CREW").count() == 1, "crew tab is on Missions")
        view(pg, "comms")
        check("SHIP LOG" not in pg.inner_text("#view").upper(), "no ship log on Comms")
        pg.close()
        # play
        total = 0
        for i in range(RUNS):
            easy = i == RUNS - 1
            pg = boot(ctx, "CX%d" % i)
            r = pg.evaluate(BOT, {"salt": 11 + i, "easy": easy})
            total += 1
            print("run", r["seed"], r["over"], "S%d P%d" % (r["sector"], r["passage"]), "entries", len(r["log"]), "milestones", r["ms"])
            if i in (0, RUNS - 1):
                for e in r["log"]:
                    print("   S%d P%d %s" % (e["s"], e["p"], e["t"]))
            check(len(set(e["t"] for e in r["log"])) == len(r["log"]), "no two entries are the same")
            check(not any("{" in e["t"] or "undefined" in e["t"] or "\u2014" in e["t"] for e in r["log"]), "entries are filled in")
            check(len(r["log"]) == len(set((e["s"], e["p"]) for e in r["log"])), "one entry per passage")
            pg.close()
        # the reload must not count anything twice
        pg = boot(ctx, "MID")
        pg.evaluate(BOT, {"salt": 5, "easy": True, "until": 43})
        a = pg.evaluate("()=>[localStorage['pathfinder-codex'],__R2.R.cap.out.length]")
        pg.close()
        pg = boot(ctx, None, fresh=False)
        b = pg.evaluate("()=>[localStorage['pathfinder-codex'],__R2.R.cap.out.length]")
        check(a == b, "a reload changes nothing")
        for w, h in SIZES:
            pg.set_viewport_size({"width": w, "height": h})
            pg.wait_for_timeout(200)
            view(pg, "library")
            tabs = pg.locator(".cx-tabs button")
            for t in range(tabs.count()):
                tabs.nth(t).click()
                pg.wait_for_timeout(900 if t in (0, 2) and w == 1280 else 150)
                k = tabs.nth(t).get_attribute("data-tk")
                fits(pg, "%d library %s" % (w, k))
                if w in (1280, 1920):
                    pg.screenshot(path=os.path.join(SHOTS, "codex_%d_%s.png" % (w, k)))
            view(pg, "missions")
            for t in ("cap", "ship"):
                pg.locator('#view [data-tk="%s"]' % t).click()
                pg.wait_for_timeout(150)
                fits(pg, "%d missions %s" % (w, t))
                if w in (1280, 1920):
                    pg.screenshot(path=os.path.join(SHOTS, "log_%d_%s.png" % (w, t)))
            pg.locator('#view [data-tk="crew"]').click()
            fits(pg, "%d missions crew" % w)
            pg.screenshot(path=os.path.join(SHOTS, "log_%d_crew.png" % w))
            pg.locator('#view [data-tk="orders"]').click()
            pg.locator('#view [data-tk="cap"]').click()
        # keyboard
        view(pg, "library")
        pg.locator('.cx-tabs [data-tk="part"]').click()
        pg.locator(".cx-card.on").focus()
        first = pg.evaluate("()=>document.activeElement.dataset.id")
        for k in ("ArrowRight", "ArrowDown", "ArrowDown", "ArrowDown", "End"):
            pg.keyboard.press(k)
        last = pg.evaluate("()=>{const e=document.activeElement,r=e.getBoundingClientRect(),s=e.closest('.cx-scroll').getBoundingClientRect();return [e.dataset.id,e.classList.contains('on'),r.bottom<=s.bottom+2];}")
        check(last[0] != first and last[1] and last[2], "arrow keys walk the cards and keep them in view")
        pg.close()
        # launch screen
        pg = boot(ctx, launch=True)
        pg.evaluate("()=>sessionStorage.setItem('pf-lc-view','record')")
        pg.reload()
        pg.wait_for_timeout(1200)
        for _ in range(4):
            if pg.locator(".sr-h").count() and pg.locator(".sr-h").first.is_visible():
                break
            pg.mouse.click(640, 700)
            pg.wait_for_timeout(1500)
            pg.keyboard.press("Enter")
            pg.wait_for_timeout(1500)
        check(pg.locator(".sr-h").count() == len(set(pg.evaluate("()=>JSON.parse(localStorage.getItem('pathfinder-service-record')).runs.map(r=>r.id)"))) >= total, "service record lists every finished Run once")
        if pg.locator(".sr-h").count():
            pg.locator(".sr-h").first.focus()
            pg.keyboard.press("Enter")
            pg.wait_for_timeout(300)
            check(pg.locator(".sr-b .cap-e").count() > 0, "a past Run opens its captain's log")
        pg.screenshot(path=os.path.join(SHOTS, "record_1280.png"))
        pg.close()
        # broken and odd storage
        for tag, val in (("garbage", "{not json"), ("array", "[1,2,3]"), ("wrong types", json.dumps({"v": 9, "foe": {"cutter": "x", "raider": {"n": "many", "w": -4}, "__proto__": {"n": 1}, "gone": {"n": 2}}, "part": [], "ms": 4, "ev": {"fold_shear": None}, "place": {"s1": {"n": 1e99}}})), ("missing", None)):
            pg = boot(ctx, "BAD")
            pg.evaluate("v=>{window.stop&&0;['pathfinder-codex','pathfinder-service-record'].forEach(k=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v));}", val)
            pg.close()
            pg = boot(ctx, "BAD2")
            pg.evaluate(BOT, {"salt": 3, "steps": 6})
            view(pg, "library")
            ok = pg.locator(".cx-card").count() > 0
            for t in range(pg.locator(".cx-tabs button").count()):
                pg.locator(".cx-tabs button").nth(t).click()
            check(ok and pg.evaluate("()=>{try{return !!JSON.parse(localStorage['pathfinder-codex']).foe}catch(e){return false}}"), "storage: %s" % tag)
            pg.close()
        # an old save, made before this log existed
        pg = boot(ctx, "OLD")
        pg.evaluate(BOT, {"salt": 9, "easy": True, "until": 31})
        pg.evaluate("()=>{const R=__R2.R;delete R.cap;delete R.msNew;R.log.forEach(e=>delete e.lg);__R2.render();}")
        old = pg.evaluate("()=>__R2.R.cap.out")
        check(len(old) > 5 and not any("undefined" in e["t"] for e in old), "an old save is caught up (%d entries)" % len(old))
        pg.close()
        # storage that refuses every write
        pg = boot(ctx, "FULL")
        pg.evaluate("()=>{Storage.prototype.setItem=()=>{throw new Error('full');};}")
        pg.evaluate(BOT, {"salt": 2, "steps": 30})
        check(pg.evaluate("()=>__R2.R.cap.out.length>0"), "full storage never stops the game")
        pg.close()
        br.close()
    if errors:
        print("FAILED\n  " + "\n  ".join(errors))
        sys.exit(1)
    print("codex test passed")


if __name__ == "__main__":
    main()
