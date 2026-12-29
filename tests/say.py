"""The dialogue box, COMMIT and the pace of a round: nothing goes by before it is read, and no accident spends a turn.
   python3 tests/say.py"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHOTS = os.path.join(ROOT, "tests", "shots"); os.makedirs(SHOTS, exist_ok=True)
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.join(ROOT, "dist"))
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/index.html" % srv.server_port
fails = []
def check(ok, what):
    print(("  ok   " if ok else "  BAD  ") + what)
    if not ok: fails.append(what)
ST = "()=>{const e=document.querySelector('#say');return e?{full:e.classList.contains('full'),t:e.querySelector('p').textContent,who:e.querySelector('b').textContent}:null}"

def page(b, seed, w=1500, h=850):
    c = b.new_context(viewport={"width": w, "height": h}); pg = c.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    pg.add_init_script("window.__NOLAUNCH__=1;window.__MODE__='run';window.__FRESH__=1;window.__RUNOPT__={seed:'%s'};" % seed)
    pg.goto(URL); pg.wait_for_timeout(1500); return pg

def arrive(pg, kinds):
    """make the first card a known place of the wanted type and fold to it for real"""
    return pg.evaluate("""(kinds)=>{const R=__R2.R;let c=R.cards.findIndex(c=>kinds.includes(c.type));
      if(c<0){c=0;const t=kinds[0];Object.assign(R.cards[0],{type:t,id:1,foe:t==='contact'?'raider':undefined,kind:undefined});if(t==='anomaly'){const q=RunEvents.EVENTS.find(e=>e.id==='patient_kettle');R.cards[0].ev=q.id;R.cards[0].kind=q.kind;}}
      R.cards[c].id=1;R.cards[c].found=1;if(R.cards[c].type==='contact'&&!R.cards[c].foe)R.cards[c].foe='raider';R.ship.lumite=9;R.threat=0;return __R2.foldCard(c)}""", kinds)

def say(pg, ms=2500):
    for _ in range(ms // 50):
        s = pg.evaluate(ST)
        if s: return s
        pg.wait_for_timeout(50)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = page(b, "SAY1")
    check(pg.evaluate(ST) is None, "nobody speaks before anything has happened")
    check(arrive(pg, ["wreck"]) is not False, "folded to a wreck")
    s = say(pg); check(bool(s), "the box opens on arriving"); first = s and s["t"]
    for _ in range(8): pg.mouse.click(300, 200); pg.keyboard.press("x"); pg.wait_for_timeout(30)
    check((pg.evaluate(ST) or {}).get("t") == first, "mashing clicks outside and other keys does nothing")
    pg.wait_for_timeout(300); secs = pg.evaluate("()=>[__R2.R.secs,__R2.R.shipMin]")
    pg.wait_for_timeout(9000); s = pg.evaluate(ST)
    check(s and s["full"] and s["t"] == first, "nine seconds later the same page is still there, fully typed")
    check(pg.evaluate("()=>[__R2.R.secs,__R2.R.shipMin]") == secs, "ship time waits"); pg.screenshot(path=os.path.join(SHOTS, "say_wreck_1.png"))
    pg.keyboard.press(" "); pg.wait_for_timeout(320); s = pg.evaluate(ST); check(s and not s["full"] and s["t"] != first, "Space turns the page, and the next one types")
    pg.keyboard.press(" "); pg.wait_for_timeout(60); s2 = pg.evaluate(ST); check(s2 and s2["full"] and s2["t"] == s["t"], "a press while it types finishes the line, and stays"); pg.screenshot(path=os.path.join(SHOTS, "say_wreck_2.png"))
    n = 0
    while pg.evaluate(ST) and n < 30: pg.click(".say-tx"); pg.wait_for_timeout(300); n += 1
    check(pg.evaluate(ST) is None and n < 30, "clicking the box reads to the end"); check(pg.evaluate("()=>__R2.R.phase") == "offers", "the wreck is open and nothing was taken by accident")
    check(not pg.errs, "no script errors %s" % pg.errs[:2]); pg.context.close()

    pg = page(b, "SAY2"); arrive(pg, ["contact"]); s = say(pg, 4000); check(bool(s), "an enemy speaks first"); check(all("undefined" not in q and " ." not in q for q in pg.evaluate("()=>__SAYT.queue()")), "and by name"); pg.wait_for_timeout(2500); pg.screenshot(path=os.path.join(SHOTS, "say_foe.png"))
    t0 = pg.evaluate("()=>__R2.R.fight.turn")
    pg.wait_for_timeout(700); pg.keyboard.press("Escape"); pg.wait_for_timeout(300); check(pg.evaluate(ST) is None, "Escape skips all of it"); check(not pg.evaluate("()=>!!__R2.pause"), "and does not pause the game")
    btn = pg.locator(".r2-w:not([disabled])").first
    btn.dblclick(); btn = pg.locator(".r2-w:not([disabled])").first; btn.click(); btn.click(); pg.wait_for_timeout(300)
    check(pg.evaluate("()=>[__R2.R.fight.turn,!!__R2.busy,!!__R2.sel]") == [t0, False, True], "clicking a move four times only picks it")
    pg.screenshot(path=os.path.join(SHOTS, "say_commit.png"))
    pg.locator(".cf-commit").dblclick(); pg.wait_for_timeout(250); check(pg.evaluate("()=>!!__R2.busy"), "a double press on COMMIT plays the round, and does not skip it")
    pg.mouse.click(700, 350); pg.keyboard.press("2"); pg.wait_for_timeout(100); check(pg.evaluate("()=>!!__R2.busy"), "a click on the stage or a move key does not skip the round")
    ms = pg.evaluate("()=>new Promise(r=>{const t=performance.now();const i=setInterval(()=>{if(!__R2.busy){clearInterval(i);r(performance.now()-t)}},40);setTimeout(()=>{clearInterval(i);r(-1)},30000)})"); print("       a round plays for about %.1f s" % (ms / 1000)); check(ms > 2500, "the round has room to breathe")
    check(not pg.errs, "no script errors %s" % pg.errs[:2]); pg.context.close()

    pg = page(b, "SAY3"); arrive(pg, ["anomaly"]); s = say(pg); check(not s, "a place opens quietly: the box is kept for messages"); check(pg.evaluate("()=>/[a-z]/.test((document.querySelector('.fd-stream')||{}).innerText||'')"), "and the crew talk in the feed"); pg.wait_for_timeout(700); pg.keyboard.press("Escape"); pg.wait_for_timeout(120)
    pg.evaluate("()=>{const g=[...document.querySelectorAll('#home button')].find(b=>/ANSWER THE CALL|TAKE A CLOSER|GO AND MEET|INVESTIGATE|TAKE THE CALL/.test(b.textContent)&&b.offsetParent);g&&g.click()}"); pg.wait_for_timeout(700); check(pg.evaluate("()=>document.querySelectorAll('.rv-ch').length") > 0, "the encounter window opens")
    pg.evaluate("()=>{const c=document.querySelector('.rv-ch');c&&c.click()}"); pg.wait_for_timeout(100); check(not pg.evaluate("()=>!!(__R2.R.event&&__R2.R.event.done)"), "an answer can't be given before the words are read")
    pg.wait_for_timeout(12000); pg.screenshot(path=os.path.join(SHOTS, "say_event.png")); pg.evaluate("()=>{const c=document.querySelector('.rv-ch:not(.lock)');c&&c.click()}"); pg.wait_for_timeout(200); check(pg.evaluate("()=>!!(__R2.R.event&&(__R2.R.event.done||__R2.R.event.stage))"), "and can once they are")
    check(not pg.errs, "no script errors %s" % pg.errs[:2]); pg.context.close()

    # variety: how often does the same wreck turn up?
    pg = page(b, "SAY4"); L = pg.evaluate("()=>{const o=[];for(let i=0;i<24;i++)o.push(__SAYT.wreck().who);return o}"); check(all(L[i] != L[j] for i in range(24) for j in range(max(0, i - 8), i)), "no wreck repeats within the last eight (%d different in 24)" % len(set(L)))
    bad = pg.evaluate("()=>__SAYT.audit()"); check(not bad, "every line fills its slots %s" % bad[:4]); pg.context.close(); b.close()
print("FAILED, %d" % len(fails) if fails else "say: all good"); sys.exit(1 if fails else 0)
