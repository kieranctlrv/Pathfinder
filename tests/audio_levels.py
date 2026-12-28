#!/usr/bin/env python3
"""Renders every piece of Run music, the drive and every one-shot sound offline in the browser and prints peak and RMS (dBFS)
at the default volume, plus a check that crossfades make no click. Nothing is played aloud.

    python3 build.py && python3 tests/audio_levels.py [folder for wav files]
"""
import os, sys, struct, wave
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else None
MUSIC = [("lanes", {}), ("shoals", {"round": 1}), ("murk", {}), ("dead", {}), ("sill", {}), ("lanes", {"lay": {"tens": 1}}), ("fight", {"round": 1}), ("fight", {"round": 1, "lay": {"tens": 1}}),
         ("guardian", {}), ("kael", {}), ("kael", {"lay": {"ph2": 1}}), ("kael", {"round": 1, "lay": {"ph2": 1, "ph3": 1}}), ("port", {}), ("people", {}), ("win", {}), ("loss", {})]
OLD = ["shieldHit", "hullHit", "phaser", "torp", "tap", "ok", "win", "alert", "klaxon", "arrive"]


def main():
    bad = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.add_init_script("window.__NOLAUNCH__=1;window.__MODE__='run';window.__FRESH__=1;window.__RUNOPT__={seed:'SMOKE'};")
        pg.goto("file://" + os.path.join(ROOT, "dist", "index.html"))
        pg.wait_for_timeout(1200)

        def go(kind, name, sec, o=None):
            r = pg.evaluate("([k,n,s,o])=>__R2.t.audio.render(k,n,s,o)", [kind, name, sec, dict(o or {}, pcm=bool(OUT))])
            tag = str(name) + ("" if not o else " " + " ".join(k for k in (o.get("lay") or {})) + (" > " + o["to"] if "to" in o else ""))
            print("%-8s %-20s peak %6.1f  rms %6.1f  loudest .3s %6.1f  above 200 Hz %6.1f  biggest step %.3f" % (kind, tag, r["peak"], r["rms"], r["loudest"], r["above200"], r["jump"]))
            if r["peak"] > -1:
                bad.append(tag + " peaks at %.1f" % r["peak"])
            if OUT:
                os.makedirs(OUT, exist_ok=True)
                w = wave.open(os.path.join(OUT, kind + "_" + tag.replace(" ", "_").replace(">", "to") + ".wav"), "wb")
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
                w.writeframes(struct.pack("<%dh" % len(r["pcm"]), *[max(-32767, min(32767, v)) for v in r["pcm"]])); w.close()
            return r

        music = [go("music", n, 14 if n in ("win", "loss") else 10, o)["rms"] for n, o in MUSIC]
        go("music", "lanes", 8, {"to": "fight", "at": 5.02})
        for w in (1, 3, 6, 9):
            go("drive", w, 3)
        fx = [go("fx", n, 2.6)["loudest"] for n in pg.evaluate("()=>__R2.t.audio.sounds()") + OLD]
        b.close()
    print("music rms %.1f to %.1f, effects (loudest .3 s) %.1f to %.1f" % (min(music), max(music), min(fx), max(fx)))
    if bad:
        print("TOO LOUD: " + "; ".join(bad)); sys.exit(1)


if __name__ == "__main__":
    main()
