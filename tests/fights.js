/* Helpers inside the page for tests/fights.py: every way a fight can start, and (with window.__SHIMPARTS) the new parts list played
   by the old engine, so the fight screen can be tested before the rules exist. Test code only: nothing here ships. */
(() => {
const FT = window.FT = {};
const R = () => __R2.R, M = () => RunMap, C = () => RunCore;
/* back to an ordinary moment on the map */
FT.fresh = (sector) => {
  const r = R(); r.over = null; r.fight = null; r.event = null; r.offers = null; r.intercept = null; r.resume = null; r.cur = null; r.phase = 'choose'; r.marks = 0; r.threat = 5;
  if (sector) r.sector = sector; r.ship.hull = r.ship.hullMax; r.ship.lumite = 10; r.ship.offline = {};
  if (r.cards.length < 2) r.cards = JSON.parse(FT.cards); FT.cards = FT.cards || JSON.stringify(r.cards);
  r.cards.forEach(c => { c.found = c.id = true; c.visited = false; });
  Object.assign(__R2, { busy: false, sel: null, feed: [], feedN: 0, pop: null, encHide: false, encKey: '' });
  const S = __R2.t.S(); S.engaged = false; S.dest = null; S.warpEff = 0; S.homeSel = null;
  __R2.render();
};
FT.spot = () => { const i = R().cards.findIndex(c => c.type !== 'contact' && c.type !== 'guardian'); return i < 0 ? 0 : i; };
FT.place = () => { const r = R(); let i = r.cards.findIndex(c => c.type === 'contact'); if (i < 0) { i = 0; r.cards[0].type = 'contact'; r.cards[0].foe = 'raider'; } r.cards[i].foe = r.cards[i].foe || 'raider'; const S = __R2.t.S(); S.homeSel = 'c' + i; __R2.render(); FT.fly(i); };
/* off: through the button a player presses where there is one (the Home button redraws the map after the fight has begun, which is what broke), else the engine's own way */
FT.fly = i => { const S = __R2.t.S(); S.warpSet = 6; const on = (document.querySelector('.tab.on') || { dataset: {} }).dataset.go, b = on === 'home' ? '#ch-go' : on === 'helm' ? '#hl-go' : null;
  if (b) { S.homeSel = 'c' + i; __R2.render(); const e = document.querySelector(b); if (!e || e.disabled) throw new Error('no button ' + b); e.click(); return; }
  if (!__R2.t.setCourse('c' + i)) throw new Error('no course'); if (!__R2.t.engage()) { if (R().phase !== 'fight') throw new Error('no fold'); return; } __R2.render(); };
FT.icept = kind => { const r = R(); r.intercept = { idx: 0, foe: 'picket', p: [-6, 0, 1], warned: true, at: 0, grace: 0, graceMax: 0 };
  if (kind === 'scan') { const b = [...document.querySelectorAll('#home button')].find(x => /^SCAN AGAIN/.test(x.textContent) && x.offsetParent); if (b) b.click(); else __R2.t.scan(); } else FT.fly(FT.spot()); };
FT.encounter = async () => { const r = R(), nap = ms => new Promise(f => setTimeout(f, ms)); let ix = -1; const ev = RunEvents.EVENTS.find(e => (ix = (e.choices || []).findIndex(c => c.fight && !c.risk && !Object.keys(c.cost || {}).length)) >= 0);
  r.cur = { type: 'anomaly', kind: ev.kind, card: { type: 'anomaly', kind: ev.kind } }; M().openEvent(r, ev.id); __R2.encHide = false; __R2.encKey = ''; __R2.render(); __R2.encHide = false; __R2.render(); await nap(150);
  document.querySelectorAll('#enc .rv-ch')[ix].click(); await nap(300); const g = document.querySelector('.rv-go'); if (!g) throw new Error('the encounter had no way on'); g.click(); await nap(100); };
FT.guardian = s => { const r = R(); r.sector = s; const id = s === 5 ? 'kael' : 'screenship'; r.cards[0] = Object.assign(r.cards[0], { type: 'guardian', foe: id, found: true, id: true }); __R2.render(); FT.fly(0); };
FT.start = (id, o) => { o = o || {}; const r = R(); r.sector = o.sector || r.sector; const f = C().start(r.ship, r.officers, id, o.seed || 7, r.power, Object.assign({ hp: o.hp || 1 }, o.opts)); f.meta = o.meta || { intro: 1 }; r.cur = { type: 'contact', card: {} }; r.fight = f; r.phase = 'fight'; __R2.lastPh = ''; __R2.render(); return f; };
FT.act = a => { __R2.sel = a; __R2.t.commit(); };

/* ---- text boxes: every piece of text on the fight screen, line by line, and which of them touch, are cut off or leave their panel ---- */
FT.boxes = () => {
  const root = document.querySelector('#view'), out = [], T = [], vis = e => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && +c.opacity > .05; };
  const covers = [...document.querySelectorAll('.r2-end,.cf-phase,.cf-cut,.hail-ov')].filter(e => e.offsetParent || e.id === 'cf-cut');
  const hit = (a, b, m) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const s = n.textContent.trim(), e = n.parentElement; if (!s || e.closest('title,.r2-feed,.cf-log,[class^="bl-"]') || !vis(e)) continue;
    const svg = e.closest('svg'), rs = svg ? [e.getBoundingClientRect()] : (() => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; })();
    /* VT323's boxes are taller than its letters: take the part with ink in it */
    rs.forEach(r => { if (r.width < 2 || r.height < 2) return; const k = r.height * (svg ? .24 : .16), b = { left: r.left, right: r.right, top: r.top + k, bottom: r.bottom - k }; const cv = covers.find(c => !c.contains(e) && hit(b, c.getBoundingClientRect(), 1)); if (!cv) T.push({ b, s, e }); });
  }
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (T[i].e !== T[j].e && hit(T[i].b, T[j].b, 1.5)) out.push('touching: "' + T[i].s.slice(0, 40) + '" and "' + T[j].s.slice(0, 40) + '"');
  T.forEach(t => { const st = t.e.closest('.r2-box'), p = (st || t.e.closest('.panel') || root).getBoundingClientRect(); if (t.b.left < p.left - 1 || t.b.right > p.right + 1 || t.b.top < p.top - 1 || t.b.bottom > p.bottom + 1) out.push('outside its panel: "' + t.s.slice(0, 50) + '"');
    let q = t.e; while (q && q !== root) { const c = getComputedStyle(q); if (/hidden|clip/.test(c.overflowX + c.overflowY) && !q.closest('svg')) { const r = q.getBoundingClientRect(); if (t.b.right > r.right + 1.5 || t.b.bottom > r.bottom + 1.5) { out.push('cut off: "' + t.s.slice(0, 60) + '"'); break; } } q = q.parentElement; } });
  const rp = document.querySelector('#view.r2-tac>.panel:last-child>.pb'); if (rp && rp.scrollHeight > rp.clientHeight + 1) out.push('the moves need scrolling, by ' + (rp.scrollHeight - rp.clientHeight) + ' px');
  return [...new Set(out)];
};
/* ---- a fight in any state asked for ---- */
FT.LONG = 'Commodore Ansgar Vell of the Tithe Barge';
FT.setup = o => { patch();
  FT.fresh(o.sector || 5); const r = R(), s = r.ship, sl = i => (RunData.SLOTS.some(q => q.id === 'w1') ? 'w' : 'sec.w') + i, neu = sl(1) === 'w1';
  s.unlocked = [1, 2, 3, 4].map(sl); (o.weapons || []).forEach((p, i) => { if (p) s.fitted[sl(i + 1)] = neu ? { part: p, xp: 0, up: null } : { part: p, tier: 3 }; else delete s.fitted[sl(i + 1)]; });
  if (o.fit && neu) Object.keys(o.fit).forEach(k => { s.fitted[k] = { part: o.fit[k], xp: 0, up: null }; });
  if (o.power) RunMap.setPower(r, o.power);
  const hz = Object.values(RunData.HAZARDS)[(o.hz || 1) - 1];
  const f = FT.start(o.foe, { sector: o.sector, seed: o.seed, meta: { intro: 1, hull0: 200, guardian: !!o.guardian, hunt: o.hunt == null ? null : o.hunt }, opts: { traits: o.traits || [], hz: o.hz ? hz.id : null, sig: o.sig || null, name: o.name || null } });
  if (o.big) { f.enemy.hull = f.enemy.hullMax = 1888; f.ship.hull = 1234; f.ship.hullMax = 1888; f.enemy.screen = f.enemy.screenMax = 160; f.enemy.armour = 8; }
  if (o.turn) f.turn = o.turn; if (o.range) f.range = o.range; if (o.scan) f.enemy.scanned = 3;
  if (o.burn) FT.burn = o.burn; else FT.burn = null;
  (o.off || []).forEach(k => { const id = Object.keys(s.fitted).find(q => (RunParts.OLD_SLOT[q] || q) === k); if (id) f.ship.offline[id] = neu ? { t: 0 } : { frac: k === 'sensors' ? .5 : 0, t: 0, first: false }; });
  if (o.over) { f.over = o.over; if (o.over === 'won') f.enemy.hull = 0; if (o.over === 'lost') f.ship.hull = 0; f.log.push({ t: 'hit', slot: sl(1), hull: 1888, screen: 0, turn: f.turn }, { t: o.over, turn: f.turn }); }
  __R2.sel = o.sel || null; __R2.pop = o.pop ? { o: o.pop } : null; __R2.t.go(o.view || 'tactical'); __R2.render(); return f;
};
/* view() with a fire on it, for an engine that has none yet */
const patch = () => { if (RunCore.ftView) return; const v0 = RunCore.ftView = RunCore.view; RunCore.view = f => { const v = v0(f); if (FT.burn && !v.enemy.burn) v.enemy.burn = FT.burn; return v; }; };
/* a round made of exactly these log entries, stepped by hand */
FT.round = evs => { const f = R().fight, act = RunCore.act; RunCore.act = g => { evs.forEach(e => g.log.push(Object.assign({ turn: g.turn }, e))); return { ok: true, events: [] }; }; __R2.sel = { type: 'pass' }; try { __R2.t.commit(); } finally { RunCore.act = act; } __R2.t.step(1); return __R2.feed.length; };
FT.EVENTS = (slot, part) => [{ t: 'first', who: 'enemy' }, { t: 'enemy', intent: 'strike', atk: 'broadside', arc: 'stbd' }, { t: 'braced', arc: 'stbd' }, { t: 'arcBreak', arc: 'stbd' }, { t: 'hitTaken', arc: 'stbd', screen: 188, hull: 288, dmg: 476 }, { t: 'arcBreak', arc: 'port' }, { t: 'hitTaken', arc: 'port', screen: 45, hull: 118 }, { t: 'hitTaken', arc: 'fore', screen: 45, hull: 118 }, { t: 'hitTaken', arc: 'aft', screen: 45, hull: 0 }, { t: 'offline', slot: part }, { t: 'linkLost', team: 'bulwark', n: 3, left: 2, text: 'Bulwark link broken' },
  { t: 'order', name: 'alpha' }, { t: 'hit', slot, screen: 188, hull: 1288 }, { t: 'screenBreak' }, { t: 'miss', slot }, { t: 'link', team: 'storm', n: 2, text: 'Storm: the first lance shot fires twice' }, { t: 'link', team: 'storm', n: 3, arc: 'fore', shield: 8, text: 'Storm: the hit feeds our starboard shield' },
  { t: 'ignite', turns: 5, dmg: 27, stacks: 3 }, { t: 'link', team: 'ember', n: 2, text: 'Ember: this fire will last 5 turns' }, { t: 'link', team: 'ember', n: 3, text: 'Ember: too busy with the fire to bring its screen back' }, { t: 'burn', dmg: 127, turns: 4 }, { t: 'link', team: 'ghost', n: 2, text: 'Ghost: we slipped theirs, and this one can\'t miss' }, { t: 'link', team: 'bulwark', n: 2, hull: 8, text: 'Bulwark: braced and mending' }, { t: 'link', team: 'bulwark', n: 3, text: 'Bulwark: the hit goes straight back at them' },
  { t: 'mend', hull: 18, by: 'bulwark' }, { t: 'mend', arc: 'port', shield: 12 }, { t: 'back', by: 'bulwark', screen: 40, hull: 188 }, { t: 'walled', arc: 'fore' }, { t: 'enemyMiss', why: 'decoy' }, { t: 'enemyMiss' }, { t: 'dodge', by: 'slip' }, { t: 'charged', by: 'surge', all: 1 }, { t: 'heldDown', why: 'held', text: 'It tries to bring its screen back, and nothing happens' }, { t: 'recover', slot: part }, { t: 'casualty', dept: 'engineering' }, { t: 'range', range: 'long' },
  { t: 'special', id: 'lock', text: 'Your starboard arc is locked for two turns: no brace, no regeneration. Open the range to break it', arc: 'stbd' }, { t: 'special', id: 'phase', phase: 3, name: 'Drive exposed', text: 'Phase 3: Drive exposed', detail: 'The armour is off and his drive is burning in the open. Every hit lands harder, his and yours.' }, { t: 'somethingnew', text: 'Something the engine learned to say later' }];
})();
