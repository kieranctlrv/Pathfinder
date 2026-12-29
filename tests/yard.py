#!/usr/bin/env python3
"""Engineering (ui-yard.js), Cargo and the loot window with the new parts: swaps by drag, click and keyboard, power, upgrades,
repairs, then random clicks. Fails on any script error or impossible state.

    python3 build.py && python3 tests/yard.py [clicks, default 1000]

Uses tests/yard_shim.py for the 12-slot ship until the rules have landed. Screenshots go to tests/shots/yard_*.png."""
import json, os, random, sys, tempfile
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yard_shim import shimmed, ROOT, JS

CLICKS = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
SHOTS = os.path.join(ROOT, "tests", "shots")
os.makedirs(SHOTS, exist_ok=True)
SIZES = [(1280, 800), (1500, 900), (1623, 781), (1920, 1080), (390, 844)]
bad = []

STATE = """()=>{const R=__R2.R,s=R.ship,P=RunParts,out=[],n=[];
Object.keys(s.fitted).forEach(k=>{const f=s.fitted[k];if(!P.byId[f.part])out.push('unknown part '+f.part);else if(!P.fits(f.part,k))out.push(f.part+' in '+k);const sl=P.slotById(k);if(sl&&sl.unlock&&!s.unlocked.includes(k))out.push('locked slot filled '+k);n.push(f.part);});
s.hold.forEach(h=>{if(!h||!P.byId[h.part])out.push('bad spare');else n.push(h.part);});
['drive','thrusters','bay','reactor','shields','plating','sensors','sickbay'].forEach(k=>{if(!s.fitted[k])out.push(k+' is empty');});
if(!Object.keys(s.fitted).some(k=>/^w/.test(k)))out.push('no weapon left');
Object.keys(s.offline).forEach(k=>{if(!s.fitted[k])out.push('offline but empty '+k);});
const p=R.power,t=p.propulsion+p.shields+p.sensors+p.weapons;if(t!==100)out.push('power adds to '+t);Object.values(p).forEach(v=>{if(!(v>=0&&v<=60)||v%5)out.push('power '+v);});
if(s.salvage<0)out.push('salvage '+s.salvage);if(__YD.err)out.push('drawing failed');
if(!__YD.anim&&document.querySelector('#yd-top')){const b=document.querySelectorAll('#yd-top .yd-t,#yd-bot .yd-t');if(b.length!==12)out.push('labels '+b.length);document.querySelectorAll('.pw-ch').forEach(w=>{if(+w.querySelector('.pw-b b').textContent!==p[w.dataset.c])out.push('block shows the wrong level');});}
return {out,parts:n.sort().join(),n:n.length};}"""


def check(ok, what):
    print(("  ok   " if ok else "  FAIL ") + what)
    if not ok:
        bad.append(what)


def open_page(b, html, size, ship, reduced=False):
    c = b.new_context(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce" if reduced else "no-preference")
    pg = c.new_page()
    pg.on("pageerror", lambda e: bad.append("script error: %s" % (e.stack or e.message)[:400]))
    pg.on("console", lambda m: m.type == "error" and "ERR_" not in m.text and bad.append("console: " + m.text[:300]))
    pg.add_init_script("window.__NOSAY__=1;window.__NOLAUNCH__=1;window.__MODE__='run';window.__FRESH__=1;window.__RUNOPT__={seed:'YARD'};")
    pg.goto("file://" + html)
    pg.wait_for_timeout(1200)
    pg.evaluate("s=>{__newShip(__R2.R,s);__R2.render();__R2.t.go('engineering')}", ship)
    pg.wait_for_function("()=>Object.keys(__YD.crop).length>0", timeout=60000)
    pg.wait_for_timeout(200)
    return pg


def settle(pg):
    pg.wait_for_function("()=>!__YD.anim&&!(__YD.up&&__YD.up.ph==='slam')", timeout=20000)


def fitted(pg, sl):
    return pg.evaluate("s=>(__R2.R.ship.fitted[s]||{}).part||null", sl)


SHIP = {"open": ["w3"], "sal": 24, "hold": ["sh.storm", "w.arc", "w.burn", "sh.wall", "drive.ghost"],
        "fit": {"reactor": {"part": "react.std", "xp": 1, "up": None}}, "off": {"bay": {"frac": 0, "t": 0}}}


def main():
    f = tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8")
    f.write(shimmed())
    f.close()
    with sync_playwright() as p:
        b = p.chromium.launch()
        print("layout")
        for s in SIZES:
            pg = open_page(b, f.name, s, SHIP)
            m = pg.evaluate("""()=>{const v=document.querySelector('#view').getBoundingClientRect(),d=document.documentElement,o=[];
              document.querySelectorAll('#view .panel').forEach(e=>{const r=e.getBoundingClientRect();if(r.right>innerWidth+1)o.push('off the side');});
              document.querySelectorAll('.yd-t b,.pw-say').forEach(e=>{if(e.scrollWidth>e.clientWidth+1&&e.textContent)o.push('cut: '+e.textContent);});
              return {h:d.scrollHeight,vb:v.bottom,o,range:document.querySelectorAll('#view input[type=range]').length};}""")
            check(not m["o"] and m["range"] == 0 and (s[0] < 1001 or m["h"] <= s[1]), "%dx%d fits%s" % (s[0], s[1], " " + "; ".join(m["o"]) if m["o"] else ""))
            pg.screenshot(path=os.path.join(SHOTS, "yard_%d.png" % s[0]))
            pg.context.close()

        print("swaps")
        pg = open_page(b, f.name, (1500, 900), SHIP)
        c = lambda sel: (lambda r: (r["x"] + r["width"] / 2, r["y"] + r["height"] / 2))(pg.locator(sel).bounding_box())
        whole = pg.evaluate(STATE)["parts"]
        x, y = c('[data-h="0"]'); u, v = c('[data-s="shields"]')
        pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move((x + u) / 2, (y + v) / 2, steps=6); pg.mouse.move(u, v, steps=6)
        pg.screenshot(path=os.path.join(SHOTS, "yard_drag.png")); pg.mouse.up(); pg.wait_for_timeout(700)
        pg.screenshot(path=os.path.join(SHOTS, "yard_swap.png")); settle(pg)
        check(fitted(pg, "shields") == "sh.storm", "drag a spare onto its label")
        i = pg.evaluate("()=>__R2.R.ship.hold.findIndex(h=>h.part==='drive.ghost')")
        x, y = c('[data-h="%d"]' % i); r = pg.locator("#yd-cv").bounding_box()
        q = pg.evaluate("()=>{const p=__YD.t.pos(__YD.t.slots.find(s=>s.id==='drive'));return [p[0]*__YD.t.V.k,p[1]*__YD.t.V.k]}")
        pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(r["x"] + q[0], r["y"] + q[1], steps=8); pg.mouse.up(); settle(pg)
        check(fitted(pg, "drive") == "drive.ghost", "drag a spare onto the ship itself")
        i = pg.evaluate("()=>__R2.R.ship.hold.findIndex(h=>h.part==='w.arc')")
        pg.click('[data-h="%d"]' % i); check(pg.locator(".yd-t.can").count() == 3, "three green weapon slots"); pg.click('[data-s="w3"]')
        settle(pg); check(fitted(pg, "w3") == "w.arc", "click a spare, click a slot")
        pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(SHOTS, "yard_link.png"))
        check(pg.locator(".yd-tm.n2 b").first.text_content() == "STORM", "the Storm link is up")
        i = pg.evaluate("()=>__R2.R.ship.hold.findIndex(h=>h.part==='sh.wall')")
        pg.focus('[data-h="%d"]' % i); pg.keyboard.press("Enter")
        check(pg.evaluate("()=>document.activeElement.id") == "yd-go", "keyboard: picking a spare moves on to FIT IT")
        pg.keyboard.press("Enter"); settle(pg); check(fitted(pg, "shields") == "sh.wall", "keyboard: fit")
        pg.focus('[data-s="shields"]'); pg.keyboard.press("ArrowRight"); check(pg.evaluate("()=>document.activeElement.dataset.s") == "w1", "keyboard: arrows walk the slots")
        pg.focus('[data-h="0"]'); pg.keyboard.press("Enter"); pg.keyboard.press("Escape"); check(pg.evaluate("()=>__YD.pick") is None, "Esc puts a spare back")
        check(pg.evaluate(STATE)["parts"] == whole, "nothing was lost or doubled")

        print("power")
        P = "()=>Object.assign({},__R2.R.power)"
        tr = pg.locator('#yd-pw [data-c="weapons"] .pw-tr').bounding_box(); bl = pg.locator('#yd-pw [data-c="weapons"] .pw-b').bounding_box()
        pg.mouse.move(bl["x"] + bl["width"] / 2, bl["y"] + 20); pg.mouse.down(); pg.mouse.move(tr["x"] + tr["width"], tr["y"] + 20, steps=15)
        a = pg.evaluate(P); check(a["weapons"] == 60 and sum(a.values()) == 100, "drag the block to the end: %s" % a)
        pg.screenshot(path=os.path.join(SHOTS, "yard_power.png"))
        pg.mouse.move(bl["x"] + bl["width"] / 2, bl["y"] + 20, steps=15); pg.mouse.up(); check(pg.evaluate(P) == {"propulsion": 25, "shields": 25, "sensors": 25, "weapons": 25}, "slide it back and the others come back too")
        tr = pg.locator('#yd-pw [data-c="sensors"] .pw-tr').bounding_box(); pg.mouse.click(tr["x"] + tr["width"] * .66, tr["y"] + 20)
        a = pg.evaluate(P); check(35 <= a["sensors"] <= 50 and sum(a.values()) == 100, "click a notch: %s" % a)
        pg.focus('#yd-pw [data-c="sensors"] .pw-tr'); pg.keyboard.press("ArrowLeft"); check(pg.evaluate(P)["sensors"] == a["sensors"] - 5, "arrow keys")
        pg.click("#yd-pre .btn >> nth=0")

        print("upgrade and repair")
        pg.click('[data-s="reactor"]'); pg.click('[data-s="reactor"]'); pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(SHOTS, "yard_upgrade.png"))
        check(pg.locator(".yd-pl").count() == 2, "two choices"); pg.keyboard.press("2"); settle(pg); check(pg.evaluate("()=>__R2.R.ship.fitted.reactor.up") == 1, "chosen with the 2 key")
        s0 = pg.evaluate("()=>{const R=__R2.R;R.flags['freeRepair'+R.sector]=99;__R2.render();return R.ship.salvage}"); pg.click('[data-s="bay"]'); pg.click("#yd-card .yd-btns .btn"); settle(pg)
        check(pg.evaluate("()=>!__R2.R.ship.offline.bay&&__R2.R.ship.salvage") < s0, "repair costs salvage and works")
        pg.click('[data-s="w2"]'); pg.click("#yd-card .yd-btns .btn"); pg.wait_for_timeout(900); st = pg.evaluate(STATE); check(not st["out"], "take a weapon off: %s" % (st["out"] or "clean"))

        print("loot, shop and Cargo")
        for kind, O in (("wreck", {"node": True, "free": [{"id": 1, "kind": "part", "part": "react.storm"}, {"id": 2, "kind": "salvage", "amount": 7}], "paid": []}),
                        ("shop", {"shop": True, "free": [], "paid": [{"id": 3, "kind": "part", "part": "thr.wall", "price": 4}]})):
            pg.evaluate("a=>{const R=__R2.R;R.ship.hold=R.ship.hold.slice(0,3);R.ship.salvage=30;R.phase='offers';R.cur={type:a[0]};R.offers=a[1];__R2.encKey='';__R2.encHide=false;__R2.t.go('home');__R2.render()}", [kind, O]); pg.wait_for_timeout(600)
            pg.screenshot(path=os.path.join(SHOTS, "yard_%s.png" % kind)); pg.click(".of-ch.part"); pg.click(".of-fit"); pg.wait_for_timeout(900)
            check(pg.locator(".yd-th canvas").count() == 1, kind + ": the swap plays over the window"); pg.screenshot(path=os.path.join(SHOTS, "yard_%s_fit.png" % kind))
            pg.wait_for_timeout(9000); check(pg.locator(".yd-th").count() == 1, kind + ": the scene waits for a press"); pg.keyboard.press(" "); pg.wait_for_selector(".yd-th", state="detached", timeout=5000); sl = "reactor" if kind == "wreck" else "thrusters"; check(fitted(pg, sl) == O["free" if kind == "wreck" else "paid"][0]["part"], kind + ": and it is fitted")
        pg.evaluate("()=>{const R=__R2.R;R.phase='choose';R.offers=null;__R2.render();__R2.t.go('cargo')}"); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(SHOTS, "yard_cargo.png"))
        n = pg.evaluate("()=>__R2.R.ship.hold.length"); pg.locator(".hd-c .btn", has_text="SELL").first.click(); check(pg.evaluate("()=>__R2.R.ship.hold.length") == n - 1, "sell from Cargo")
        pg.locator(".hd-c .btn", has_text="FIT").first.click(); pg.wait_for_timeout(700); check(pg.evaluate("()=>!!document.querySelector('#yd-top')&&!!(__YD.anim||__YD.pick!=null)"), "FIT IT leads to Engineering and starts the swap"); settle(pg) if pg.evaluate("()=>!!__YD.anim") else None
        pg.context.close()

        print("reduced motion")
        pg = open_page(b, f.name, (1280, 800), SHIP, True); pg.click('[data-h="0"]'); pg.click("#yd-go"); check(pg.evaluate("()=>!__YD.anim&&__YD.parts.length===0") and fitted(pg, "shields") == "sh.storm", "a swap is instant and still")
        pg.click('[data-s="reactor"]'); pg.click('[data-s="reactor"]'); pg.click(".yd-pl.p0"); check(pg.evaluate("()=>__R2.R.ship.fitted.reactor.up") == 0, "an upgrade is instant"); pg.context.close()

        print("%d random clicks" % CLICKS)
        pg = open_page(b, f.name, (1280, 800), SHIP); rnd = random.Random(7); whole = None
        for i in range(CLICKS):
            if i % 100 == 0:
                pg.evaluate("()=>{const s=__R2.R.ship,k=Object.keys(s.fitted);s.salvage=Math.max(s.salvage,9);[k[%d%%k.length]].forEach(q=>{s.offline[q]={frac:0,t:0};});const f=s.fitted[k[%d%%k.length]];f.xp=1;__R2.render();if(!document.querySelector('#yd-top'))__R2.t.go('engineering');}" % (i // 100 * 3, i // 100 * 5 + 1))
            t = rnd.random()
            pg.evaluate("()=>{if(__R2.pause){__R2.pause=false;__R2.render();}}")
            if t < .72:
                L = pg.evaluate("()=>[...document.querySelectorAll('#view button:not(:disabled),#view .pw-tr,#yd-cv')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}).filter(r=>r[2]>0)")
                if not L:
                    print('   empty at', i, pg.evaluate("()=>[__R2.R.phase,document.querySelector('#view').hidden,document.querySelector('#view').innerHTML.length,document.querySelector('#view').getBoundingClientRect().width,document.body.className,[...document.querySelectorAll('.tab.on')].map(e=>e.textContent).join()]")); pg.screenshot(path=os.path.join(SHOTS, 'yard_empty.png')); pg.evaluate("()=>__R2.t.go('engineering')"); continue
                r = rnd.choice(L); X, Y = r[0] + r[2] * rnd.uniform(.1, .9), r[1] + r[3] * rnd.uniform(.1, .9)
                if rnd.random() < .25:
                    pg.mouse.move(X, Y); pg.mouse.down(); pg.mouse.move(rnd.uniform(200, 1260), rnd.uniform(90, 780), steps=3); pg.mouse.up()
                else:
                    pg.mouse.click(X, Y)
            elif t < .9:
                pg.evaluate("()=>{const a=document.activeElement;if(__R2.pause){__R2.pause=false;__R2.render();}if(a&&a!==document.body&&!a.closest('#view'))a.blur();}")   # Esc and Tab can lead to the pause menu, and that to a new Run
                pg.keyboard.press(rnd.choice(["Enter", "Escape", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "1", "2", "Tab"]))
            elif t < .93:
                pg.evaluate("v=>{__R2.t.go(v);__R2.t.go('engineering')}", rnd.choice(["home", "cargo", "science"]))
            elif t < .96:
                pg.evaluate("()=>__R2.render()")
            else:
                pg.wait_for_timeout(rnd.choice([30, 200, 900]))
            st = pg.evaluate(STATE)
            if whole is None or st["out"] or bad or st["parts"] != whole:
                if whole is not None and st["parts"] != whole:
                    st["out"].append("parts changed: %s -> %s" % (whole, st["parts"]))
                whole = whole or st["parts"]
            if st["out"] or bad:
                bad.extend("click %d: %s" % (i, o) for o in st["out"]); pg.screenshot(path=os.path.join(SHOTS, "yard_fail.png")); break
        check(not bad, "no script errors, no impossible states %s" % bad[:3])
        b.close()
    os.unlink(f.name)
    if bad:
        print("FAILED"); [print("  " + x) for x in bad]; sys.exit(1)
    print("yard test passed" + ("" if JS and "partReady" in open(os.path.join(ROOT, "src/run/run-map.js")).read() else " (with the test shim: the new rules have not landed)"))


main()
