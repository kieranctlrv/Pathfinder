#!/usr/bin/env python3
"""Soak test: plays whole Runs through the real buttons and keys at 1280x800 and fails on anything a player would call broken.

    python3 build.py && python3 tests/soak.py [scenario ...] [-v]

Scenarios are in SCENES; with no names it plays them all, two pages at a time. tests/soak.js is the player inside the page.
Time in the page runs SPEED times faster than on the wall (timers and clocks only), so nothing in the game is skipped.
Screenshots of each Run's end, and of the page when a Run gets stuck, land in tests/shots/soak_*.png.
"""
import functools
import http.server
import json
import os
import sys
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.abspath(os.environ.get("GAME", os.path.join(ROOT, "dist", "index.html")))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


# served, not opened as a file: Chromium sometimes hands a reloaded file:// page empty storage, which looks like a lost save
SERVER = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.dirname(GAME)))
threading.Thread(target=SERVER.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/%s" % (SERVER.server_port, os.path.basename(GAME))
SHOTS = os.path.join(ROOT, "tests", "shots")
SPEED = 10
CLOCK = """(()=>{const k=%d;window.__SPD=k;const p=performance.now.bind(performance),d=Date.now,t0=d(),st=window.setTimeout,si=window.setInterval;
performance.now=()=>p()*k;Date.now=()=>t0+(d()-t0)*k;window.setTimeout=(f,t,...a)=>st(f,(t||0)/k,...a);window.setInterval=(f,t,...a)=>si(f,Math.max(20,(t||0)/k),...a);
const r=window.requestAnimationFrame;window.requestAnimationFrame=f=>r(()=>f(performance.now()));})();""" % SPEED
BOOT = "if(!localStorage.getItem('lcars-slot-run'))window.__FRESH__=1;window.__NOLAUNCH__=1;window.__MODE__='run';window.__RUNOPT__={seed:'%s',boss:'"+os.environ.get('SOAK_BOSS','kael')+"'};window.__CAPERR__=1;window.__R2K=30;"


PAGES = {}   # the page each thread has open, so a broken scenario still shows its errors


class Page:
    """One game page with its errors kept."""

    def __init__(self, browser, seed, extra="", clock=True):
        self.ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        self.pg = self.ctx.new_page()
        self.errs, self.seen, self.bugs = [], {}, {}
        PAGES[threading.get_ident()] = self
        self.pg.on("pageerror", lambda e: self.errs.append("page error: %s" % (e.stack or e)[:300]))
        self.pg.on("console", lambda m: self.errs.append("console: " + m.text[:200]) if m.type == "error" else None)
        self.pg.add_init_script((CLOCK if clock else "") + BOOT % seed + extra)
        self.pg.goto(URL)
        self.ready()

    def ready(self):
        self.pg.wait_for_function("()=>window.__R2&&__R2.R")
        self.pg.add_script_tag(path=os.path.join(ROOT, "tests", "soak.js"))

    def js(self, code, arg=None):
        return self.pg.evaluate(code, arg)

    def run(self, **o):
        r = self.js("o=>SOAK.run(o)", o)
        if r == "stuck":
            self.shot("stuck_" + self.js("()=>__R2.R.seed"))
        return r

    def do(self, body):
        """js with R, M, C, K at hand"""
        return self.js("async()=>{const R=__R2.R,M=RunMap,C=RunCore,D=RunData,K=SOAK,nap=K.nap;%s}" % body)

    def gather(self):
        s = self.js("()=>({b:SOAK.bugs,s:SOAK.seen})")
        for k, v in s["s"].items():
            self.seen[k] = self.seen.get(k, 0) + v
        for k, v in s["b"].items():
            self.bugs.setdefault(k, v)

    def reload(self):
        """save, reload, and the Run must come back as it was"""
        sig = "()=>{const R=__R2.R;return JSON.stringify([R.phase,R.sector,R.passage,R.ship,R.event&&[R.event.id,R.event.done&&R.event.done.text],R.offers,R.fight&&[R.fight.enemyId,R.fight.turn,R.fight.enemy.hull],R.cards.map(c=>[c.type,c.found,c.visited]),R.people,R.over,R.score])}"
        a = self.js("()=>{window.dispatchEvent(new Event('pagehide'));return (%s)()}" % sig)
        self.gather()
        self.pg.reload()
        self.ready()
        b = self.js(sig)
        if a != b:
            self.bugs["a reload changed the Run"] = {"n": 1, "at": a[:60], "d": a[:150] + " >>> " + b[:150]}
        if not self.js("()=>!__R2.R.fight||__R2.R.fight.ship===__R2.R.ship&&__R2.R.fight.power===__R2.R.power"):
            self.bug("a reload left two copies of the ship")
        self.seen["reload in " + json.loads(b)[0]] = 1

    def shot(self, name):
        self.pg.screenshot(path=os.path.join(SHOTS, "soak_%s.png" % name))

    def bug(self, k, d=""):
        self.bugs[k] = {"n": 1, "at": self.js("()=>__R2.R?__R2.R.phase+' '+__R2.R.sector+'.'+__R2.R.passage:''"), "d": str(d)}

    def end(self, name, over):
        """the end screen: shown, whole, in words, and it reads the right way round"""
        self.pg.wait_for_timeout(250)
        got = self.js("()=>[__R2.R.over,!!document.querySelector('#endrun'),__R2.R.why]")
        if got[0] != over or not got[1]:
            self.bug("the Run did not end as planned (%s)" % name, got)
        self.js("()=>SOAK.look('end')")
        self.seen["end " + over] = 1
        self.shot(name)
        self.gather()


SCENES = {}


def scene(f):
    SCENES[f.__name__] = f
    return f


@scene
def win(b):
    """five sectors to Kael, every screen looked at, tabs switched all the time"""
    p = Page(b, "SOAKWIN")
    print("    run:", p.run(boost=True, tabs=True, toll="pay", stopFold=True))
    p.end("win", "won")
    if p.js("()=>((JSON.parse(localStorage.getItem('pathfinder-service-record'))||{}).runs||[]).length") != 1:
        p.bug("a won Run is not in the service record")
    return p


@scene
def win2(b):
    """another win, refusing tolls, saved and reloaded in every phase"""
    p = Page(b, "SOAKTWO")
    for ph in ["event", "offers", "fight", "choose", "refit"]:
        r = p.run(boost=True, toll="refuse", until="R.phase==='%s'&&R.stats.folds>%d" % (ph, 1 if ph == "event" else 2))
        if r != "until":
            break
        p.reload()
    p.run(boost=True, toll="refuse", until="R.event&&R.event.done")
    p.reload()
    p.run(boost=True, toll="refuse", until="R.fight&&R.fight.over")
    p.reload()
    p.run(boost=True, toll="refuse", until="R.enemy||R.sector===5&&R.fight&&R.fight.enemyId==='kael'&&R.fight.enemy.phase===2")
    p.reload()
    p.run(boost=True, toll="refuse")
    p.end("win2", "won")
    p.reload()
    return p


@scene
def loss(b):
    """an honest Run played badly, then Same Seed, a second loss, and New Run"""
    p = Page(b, "SOAKLOSS")
    p.run(until="R.stats.fights>=2&&R.phase==='choose'", rich=False)
    p.run(reckless=True, rich=False, toll="refuse", want=["contact", "wreck"])
    p.end("loss", "lost")
    p.js("()=>SOAK.tap(SOAK.btn(/^SAME VOYAGE/))")
    p.pg.wait_for_timeout(300)
    if p.js("()=>[__R2.R.seed,!!__R2.R.over,!!document.querySelector('#endrun')]") != ["SOAKLOSS", False, False]:
        p.bug("Same Seed did not start again")
    p.run(reckless=True, want=["contact"], ms=20)
    if p.js("()=>!!__R2.R.over"):
        p.js("()=>SOAK.tap(SOAK.btn(/^(GO|FLY) AGAIN/))")
        p.pg.wait_for_timeout(300)
        if p.js("()=>__R2.R.seed==='SOAKLOSS'||!!__R2.R.over"):
            p.bug("New Run did not start a new one")
    return p


@scene
def strand(b):
    """out of lumite: the way out is offered and the end says so"""
    p = Page(b, "SOAKDRY")
    p.run(until="R.passage>=3&&R.phase==='choose'", boost=True)
    p.do("R.ship.lumite=0.02;__R2.render();")
    p.run(ms=4000)
    p.end("stranded", "lost")
    return p


@scene
def foes(b):
    """every enemy, and every special move seen on the stage"""
    p = Page(b, "SOAKFOES")
    p.do("R.ship.drill={scanRange:9};")
    p.run(boost=True, slow=True, meet=["hook", "corsair", "veil", "snare", "swarm", "lancer", "screenship", "ironclad", "cutter", "raider", "picket"], toll="broke", until="R.sector>=3&&R.phase==='choose'")
    p.gather()
    return p


@scene
def encounters(b):
    """every encounter opened in the window, a different choice each time, second beats and all"""
    p = Page(b, "SOAKEV")
    r = p.do("""
      window.__NOSAY__=1;
      const out={};let i=0;const names=Object.keys(R.officers).map(d=>d);
      for(const e of RunEvents.EVENTS){if(e.boss&&e.boss!==R.boss)continue;
        R.phase='choose';R.event=null;R.sector=Math.max(1,Math.min(5,e.part||e.sectors[0]));R.cur={type:e.kind==='kael'?'trace':'anomaly',kind:e.kind,card:{type:'anomaly',kind:e.kind}};
        R.ship.salvage=99;R.ship.lumite=9;R.data=200;R.ship.hull=R.ship.hullMax;R.threat=10;R.intercept=null;R.ship.hold=[];R.ship.offline={};Object.keys(R.officers).forEach(d=>{R.officers[d].alive=true;R.officers[d].level=i%4;});
        M.openEvent(R,e.id);__R2.encHide=false;__R2.encKey='';__R2.render();__R2.encHide=false;__R2.render();K.look('encounter');K.saw('encounter '+e.kind);
        for(let beat=0;beat<3;beat++){
          const l=[...document.querySelectorAll('#enc .rv-ch')].filter(b=>!b.classList.contains('lock'));if(!l.length)break;
          const was=R.event.stage;K.tap(l[i++%l.length],'choice in '+e.id);
          if(R.event&&!R.event.done&&R.event.stage!==was){K.saw('second beat');K.look('encounter');continue;}break;}
        if(!R.event||!R.event.done){K.bug('encounter did not settle: '+e.id);continue;}
        K.look('encounter done');const fight=R.event.done.fight;K.tap(document.querySelector('.rv-go'),'go on from '+e.id);
        if(fight&&R.phase!=='fight')K.bug('a fight was promised and did not come: '+e.id);
        if(e.kind==='kael'&&R.phase!=='offers')K.bug('no picks after a trace: '+e.id);
        if(R.phase==='fight'){R.fight=null;K.saw('fight from an encounter');}
        R.offers=null;R.passage=2;__R2.busy=false;
      }
      return 1;""")
    p.gather()
    return p


@scene
def menus(b):
    """pause menu, tips, Abandon, the record of it, New Run, Library, Missions"""
    p = Page(b, "SOAKMENU", "window.__TIPS__=1;")
    p.run(until="R.stats.folds>=2&&R.phase==='choose'", boost=True, tour=True)
    p.do("""
      for(const [re,t] of [[/^HOW TO PLAY/,'howto'],[/^SETTINGS/,'settings']]){K.key('p');await nap(100);K.look('pause');if(!document.querySelector('#r2-pause')){K.bug('P does not pause');break;}K.saw('pause menu');K.tap(K.btn(re,document.querySelector('#r2-pause')));await nap(60);K.look(t);K.key('Escape');await nap(60);K.key('Escape');await nap(60);if(__R2.pause)K.bug('Esc does not leave the pause menu');}
      K.tab('library');await nap(100);for(const t of [...document.querySelectorAll('.cx-tabs button')].map(b=>b.dataset.tk)){K.tap(document.querySelector('.cx-tabs [data-tk="'+t+'"]'));await nap(60);K.look('library '+t);}
      K.tab('missions');await nap(80);for(const t of ['ship','cap','crew','orders']){const b=document.querySelector('#view [data-tk="'+t+'"]');if(b){K.tap(b);await nap(60);K.look('missions '+t);}}
      K.saw('library');K.saw('missions');K.tab('home');await nap(80);
      K.key('p');await nap(100);K.tap(K.btn(/^ABANDON/,document.querySelector('#r2-pause')));await nap(60);K.look('abandon');K.tap(K.btn(/^ABANDON/,document.querySelector('#r2-pause')));await nap(200);K.saw('abandoned');""")
    p.end("abandon", "lost")
    rec = p.js("()=>JSON.parse(localStorage.getItem('pathfinder-service-record')||'{}').runs")
    if not rec or "abandon" not in json.dumps(rec[0]).lower():
        p.bug("an abandoned Run is not in the service record as abandoned", rec and rec[0].get("why"))
    p.do("K.tap(K.btn(/^LOOK ROUND/));await nap(200);K.look('looking round');for(const t of ['library','missions','tactical','engineering','home']){K.tab(t);await nap(80);K.look('after the end '+t);}const b=K.btn(/VIEW THE RESULT/);if(!b)K.bug('no way back to the result');else K.tap(b);await nap(100);K.tap(K.btn(/^(GO|FLY) AGAIN/));await nap(200);if(R===__R2.R||__R2.R.over)K.bug('New Run after an abandon did nothing');")
    p.gather()
    return p


@scene
def guardians(b):
    """no way round a guardian, a gate or Kael: not by doubling back and not by running"""
    p = Page(b, "SOAKGUARD")
    p.do("""
      for(const sec of [1,2,3,4,5]){
        R.fight=null;R.event=null;R.offers=null;R.cur=null;R.intercept=null;R.threat=0;R.sector=sec;R.passage=M.guardianAt(R)-2;R.cards=[];R.kinds=[];R.phase='choose';M.leave(R);
        R.cards=[{type:'wreck',p:[2,1,0],d:2.24,found:true,id:true,fuel:.3,threat:1},{type:'wreck',p:[0,3,0],d:3,found:true,id:true,fuel:.3,threat:1}];R.passage=M.guardianAt(R)-1;R.phase='choose';R.ship.lumite=9;
        M.fold(R,0,{noIntercept:true});M.leave(R);
        const g=()=>R.cards.findIndex(c=>c.type==='guardian'&&!c.visited),old=()=>R.cards.findIndex(c=>c.old);
        if(g()<0){K.bug('no guardian at its passage, sector '+sec);continue;}
        if(old()<0){K.bug('nothing left behind to go back to');}else{R.ship.lumite=9;M.fold(R,old(),{noIntercept:true});if(R.phase==='offers')M.leave(R);if(g()<0)K.bug('doubling back skipped the guardian of sector '+sec);K.saw('doubled back at a guardian');}
        __R2.render();await nap(60);K.look('home');
        if(g()>=0){R.ship.lumite=9;const c=R.cards[g()];if(!(c.d>=.3&&c.fuel>=0&&Math.abs(Math.hypot(...c.p)-c.d)<.02))K.bug('the guardian lost its place',JSON.stringify(c));const f=M.fold(R,g(),{noIntercept:true});if(R.phase!=='fight'){K.bug('no guardian fight',JSON.stringify(f));continue;}
          R.fight.over='fled';M.resolveFight(R);if(R.phase!=='choose'||g()<0)K.bug('running from the guardian got past it, sector '+sec,R.phase+' '+R.passage);else K.saw('ran from a guardian');__R2.render();await nap(60);K.look('home');}
      }""")
    p.gather()
    return p


def play(names, out, verbose):
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        while True:
            try:
                n = names.pop(0)
            except IndexError:
                break
            t = time.time()
            try:
                p = SCENES[n](b)
                p.gather()
                out[n] = (p.bugs, p.errs, p.seen, time.time() - t)
                p.ctx.close()
            except Exception as e:
                out[n] = ({"the scenario broke": {"n": 1, "at": "", "d": str(e)[:400]}}, PAGES[threading.get_ident()].errs, {}, time.time() - t)
        b.close()


# what a full pass has to have met; anything missing means the soak is not testing what it says it does
MUST = ["foe " + f for f in "cutter raider picket lancer screenship ironclad hook corsair veil snare swarm kael".split()] + ["guardian %d" % i for i in range(1, 6)] + [
    "kael phase 1", "kael phase 2", "kael phase 3", "intercept", "resumed after an intercept", "event toll", "toll paid", "toll refused", "toll we can't afford", "event person", "event kael", "second beat", "doubled back", "doubled back at a guardian",
    "shop", "trader", "loot", "bought", "new stock", "gate", "refit", "fitted a part", "sold a part", "hail answered", "tab switched during a fold", "tab switched during a round", "tab switched during a hail", "tab switched during an event",
    "special board", "special cloak", "special lock", "special phase", "brace on a locked arc", "order reroute", "order alpha", "repaired a part", "stranded", "abandoned", "end won", "end lost", "pause menu", "library", "missions",
    "reload in choose", "reload in fight", "reload in event", "reload in offers", "reload in refit", "reload in over"]


def main():
    os.makedirs(SHOTS, exist_ok=True)
    want = [a for a in sys.argv[1:] if not a.startswith("-")]
    verbose = "-v" in sys.argv
    names = want or list(SCENES)
    out, t0 = {}, time.time()
    th = [threading.Thread(target=play, args=(names, out, verbose)) for _ in range(min(2, len(names)))]
    [t.start() for t in th]
    [t.join() for t in th]
    seen, bad = {}, 0
    for n, (bugs, errs, s, secs) in out.items():
        print("%-12s %5.0f s  %s" % (n, secs, "ok" if not bugs and not errs else "%d problems" % (len(bugs) + len(set(errs)))))
        for k, v in s.items():
            seen[k] = seen.get(k, 0) + v
        for k, v in bugs.items():
            bad += 1
            print("    %s  (x%d, at %s)  %s" % (k, v["n"], v["at"], v["d"]))
        for e in sorted(set(errs)):
            bad += 1
            print("    %s  (x%d)" % (e, errs.count(e)))
    if verbose:
        print("seen:", ", ".join("%s %d" % (k, seen[k]) for k in sorted(seen)))
    miss = [] if want else [m for m in MUST if not seen.get(m)]
    if miss:
        print("never met:", ", ".join(miss))
    print("soak %s in %.0f s" % ("FAILED" if bad or miss else "passed", time.time() - t0))
    sys.exit(1 if bad or miss else 0)


if __name__ == "__main__":
    main()
