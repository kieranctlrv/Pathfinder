/* The player inside the page for tests/soak.py. It acts through the real buttons and keys (tap refuses anything hidden, disabled
   or covered), looks at every screen it meets, and reports what a person would call a bug. window.SOAK.run(o) plays until the Run
   ends, a stop is asked for, or nothing changes for too long. */
(() => {
const K = window.SOAK = { bugs: {}, seen: {}, n: 0, log: [] };
const R = () => __R2.R, S = () => __R2.t.S(), RM = window.RunMap, RC = window.RunCore;
const $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
const nap = ms => new Promise(f => setTimeout(f, ms));
const where = () => { const r = R(); return r ? r.phase + ' s' + r.sector + 'p' + r.passage + (r.event ? ' ' + r.event.id : '') + (r.fight ? ' ' + r.fight.enemyId + ' t' + r.fight.turn : '') : '?'; };
const bug = (k, d) => { if (!K.bugs[k]) K.bugs[k] = { n: 0, at: where(), d: d == null ? '' : String(d).slice(0, 300) }; K.bugs[k].n++; };
const saw = k => { K.seen[k] = (K.seen[k] || 0) + 1; };
K.bug = bug; K.saw = saw; K.nap = nap;
const vis = e => { if (!e || !e.isConnected) return false; const b = e.getBoundingClientRect(), c = getComputedStyle(e); return b.width > 2 && b.height > 2 && c.visibility !== 'hidden' && !!e.offsetParent | c.position === 'fixed'; };
const say = e => (e.textContent || '').trim().replace(/\s+/g, ' ');
const btn = (re, root) => $$('button', root).find(b => vis(b) && !b.disabled && !b.classList.contains('lock') && re.test(say(b)));
/* press what a person could press: on screen (after scrolling to it), enabled, nothing on top of it */
function tap(e, name) {
  if (!vis(e) || e.disabled || getComputedStyle(e).visibility === 'hidden') return false;
  e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2, t = document.elementFromPoint(x, y);
  if (!t) { bug('off screen: ' + (name || say(e)).slice(0, 40), Math.round(x) + ',' + Math.round(y)); return false; }
  if (t !== e && !e.contains(t)) {
    if (t.closest('.arrive')) { t.closest('.arrive').click(); }                                   /* the arrival card goes when clicked */
    else if (t.closest('.cf-cut,.say')) return false;                                                  /* the caught-on-the-way moment: any key or click skips it */
    else if (t.closest('.th')) { $('.th-ok').click(); saw('tip over a button'); }
    else { bug('covered: ' + (name || say(e)).slice(0, 40), 'by ' + (t.id || t.className.baseVal || t.className || t.tagName) + ' ' + String(t.textContent).slice(0, 30)); return false; }
  }
  e.click(); return true;
}
const key = k => { const o = { key: k, bubbles: true, cancelable: true }; (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', o)); (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keyup', o)); };
const tab = n => { const t = $('.tab[data-go="' + n + '"]'); if (!t) return false; saw('tab ' + n); return tap(t, 'tab ' + n); };
const on = () => { const t = $('.tab.on'); return t && t.dataset.go; };
K.tap = tap; K.key = key; K.tab = tab; K.btn = btn; K.vis = vis; K.on = on;

/* ---- looking ---- */
const BAD = /\bNaN\b|\bundefined\b|\[object|\{[a-zA-Z]+\}|\bInfinity\b|\bnull\b/;
K.look = (tag) => {
  const r = R(); K.n++;
  if (r) {
    const sh = r.ship; ['hull', 'lumite', 'salvage'].forEach(k => { if (!(sh[k] >= 0) || !isFinite(sh[k])) bug('bad number: ' + k, sh[k]); });
    if (!(r.data >= 0)) bug('bad number: data', r.data); if (!(r.threat >= 0 && r.threat <= 100)) bug('bad number: threat', r.threat);
    if (sh.hull > sh.hullMax + .01) bug('hull over its maximum', sh.hull);
    if (r.phase === 'fight' && !r.fight) bug('stuck: fight with nobody in it');
    if (r.phase === 'offers' && !r.offers) bug('stuck: offers without offers');
    if (r.phase === 'choose' && !r.cards.length) bug('stuck: nowhere to go');
  }
  const t = document.body.innerText, m = BAD.exec(t); if (m) bug('bad text: ' + m[0], t.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\n/g, ' | '));
  if (r && r.boss !== 'kael' && !/library|missions/.test(on() || '')) { const q = /KAEL|REARGUARD|UNMOVED|THE WARDEN\b/i.exec(t); if (q) bug('another boss is named: ' + q[0], t.slice(Math.max(0, q.index - 80), q.index + 60).replace(/\n/g, ' | ')); }
  $$('[title],[aria-label]').forEach(e => { const s = (e.title || '') + ' ' + (e.getAttribute('aria-label') || ''), q = BAD.exec(s); if (q && vis(e)) bug('bad text in a label: ' + q[0], s); });
  if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) bug('the page scrolls (' + (tag || on()) + ')', document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight);
  /* boxes that leave the window, and words cut off inside their own box */
  const root = $('#endrun') || ($('#r2-pause')) || (vis($('#enc')) ? $('#enc') : vis($('#home')) ? $('#home') : $('#view'));
  if (root) $$('button,p,h3,h4,h5,b,span,dd,dt,small,em', root).forEach(e => {
    if (e.closest('svg,.fd-stream,.vus,.arrive,.lg-stream,.cx-scroll,.cap-log') || !vis(e) || !say(e)) return;
    const b = e.getBoundingClientRect(), c = getComputedStyle(e);
    let p = e.parentElement, scr = false; while (p && p !== document.body) { const q = getComputedStyle(p); if (/(auto|scroll)/.test(q.overflowY + q.overflowX) && (p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2)) scr = true; p = p.parentElement; }
    if (!scr && (b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.left < -1)) bug('out of the window: ' + (e.className || e.tagName) + ' in ' + (root.id || '?') + ' ' + (tag || on()), say(e).slice(0, 80));
    if (c.textOverflow !== 'ellipsis' && /hidden|clip/.test(c.overflowX) && e.scrollWidth > e.clientWidth + 3 && !e.children.length) bug('cut off: ' + (e.className || e.tagName) + ' in ' + (tag || on()), say(e).slice(0, 80));
  });
};

/* ---- one thing a player would do next. Returns ms to wait ---- */
const P = {};   /* what is remembered between steps */
const pickCard = o => {
  const r = R(), known = r.cards.map((c, i) => ({ c, i })).filter(x => x.c.found);
  const old = known.filter(x => x.c.old && x.c.type !== 'gate'), fixed = known.find(x => x.c.type === 'gate' || x.c.type === 'guardian');
  if (old.length && o.back !== false && P.backAt !== r.sector * 10 + r.passage) { P.backAt = r.sector * 10 + r.passage; if (fixed) saw('left a guardian or gate to double back'); saw('doubled back'); return old[0].i; }
  if (fixed && o.stop !== 'guardian') return fixed.i;
  const want = known.filter(x => (o.want || ['anomaly', 'trace', 'wreck', 'shop', 'outpost', 'contact']).includes(x.c.type)).sort((a, b) => (K.seen['place ' + a.c.type] || 0) - (K.seen['place ' + b.c.type] || 0));
  return (want[0] || known[0] || { i: -1 }).i;
};
async function step(o) {
  const r = R();
  /* read what is said, the way a player does: Space finishes a line and turns the page */
  if ($('#say') && !$('#say').hidden) { saw('hail answered'); if (K.n % 5 === 0) K.look('dialogue'); key(' '); await nap(300); return; }
  if ($('#cf-cut')) { key(' '); await nap(350); return; }
  if ($('.yd-th')) { saw('part scene closed'); key(' '); await nap(450); return; }   /* the fitted part waits for a press */
  if (o.boost && !r.over) { const sh = r.ship; sh.hull = sh.hullMax; sh.lumite = Math.max(sh.lumite, 8); if (r.fight && !r.fight.sk) { r.fight.sk = 1; if (r.fight.enemyId !== 'kael' && !o.slow) r.fight.enemy.hull = Math.ceil(r.fight.enemy.hull * .5); Object.keys(r.ship.offline).forEach(k => /^sec\.w/.test(k) && delete r.ship.offline[k]); r.fight.ship.drill = Object.assign({}, r.fight.ship.drill, { accuracy: 40 }); } }
  if (o.reckless && r.fight && !r.fight.sk) { r.fight.sk = 1; r.fight.ship.hull = Math.min(r.fight.ship.hull, 30); }
  const hl = vis($('#enc')) ? $('#enc .hail-ask') : $('.hail-ask') || $('.hail-card.live .mini'); if (hl && vis(hl) && !hl.disabled && !$('.hail-ov') && (K.n % 3 || r.phase === 'choose')) { if (tap(hl, 'hail')) { saw('hail answered'); K.look('hail'); if (o.tabs) { tab('comms'); await nap(200); K.look('hail on comms'); saw('tab switched during a hail'); } await nap(120); for (let i = 0; i < 12 && $('.hail-ov') && $('.hail-ov').isConnected; i++) { key(' '); await nap(30); } if (r.phase === 'fight') tab('tactical'); else tab('home'); return 60; } }
  if (r.phase === 'choose') {
    if (S().engaged) {
      if (o.tabs && P.tabFold !== r.sector * 10 + r.passage) { P.tabFold = r.sector * 10 + r.passage; for (const t of ['helm', 'science', 'cargo', 'home']) { tab(t); await nap(150); K.look('fold ' + t); if (!S().engaged) break; } saw('tab switched during a fold'); if (on() !== 'home') tab('home'); }
      
      if (!__R2.ff) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', bubbles: true })); return 200;
    }
    const pas = r.sector * 100 + r.passage;
    /* see to the ship once a passage */
    if (P.man !== pas) {
      P.man = pas; K.look('home');
      if (Object.keys(r.ship.offline).length && r.ship.salvage >= RM.repairCost(r)) { tab('engineering'); await nap(80); const s = btn(/^STRUCTURE$/); if (s) tap(s); await nap(80); K.look('structure'); const b = btn(/^REPAIR /); if (b) { tap(b); saw('repaired a part'); await nap(80); } else bug('no repair button for an offline part'); }
      let g = 0; while (r.ship.hold.length && g++ < 8 && !o.hoard) { tab('cargo'); await nap(80); const h = btn(/^HOLD|^THE HOLD/); if (h && /REQUISITION/.test(($('#hg-t') || {}).textContent || '')) tap(h); await nap(50); K.look('cargo'); const n0 = r.ship.hold.length, f = btn(/^FIT TO/), s = btn(/^SELL/), was = JSON.stringify(r.ship.hold); const b = f && !P['fit' + pas + g] && g < 3 ? f : s; if (!b) { bug('a part in the hold can be neither fitted nor sold'); break; } tap(b); saw(b === f ? 'fitted a part' : 'sold a part'); await nap(80); if (JSON.stringify(r.ship.hold) === was) { bug('the hold did not change', say(b)); break; } }
      if (o.power !== false && r.passage % 3 === 1) { tab('engineering'); await nap(60); const p = btn(/^POWER$/); if (p) tap(p); await nap(60); K.look('power'); const b = btn(r.passage % 2 ? /^SENSORS$/ : /^BALANCED$/); if (b) { tap(b); saw('set power'); } }
      if (o.tabs || o.tour) { for (const t of ['helm', 'science', 'tactical', 'comms', 'library', 'missions', 'settings']) { if (tab(t)) { await nap(90); K.look(t); } } }
      if (on() !== 'home') tab('home'); return 60;
    }
    if (on() !== 'home') { tab('home'); return 80; }
    if (r.ship.lumite < 0.05 && !o.boost) { const st = btn(/ACCEPT THE STRANDING/); if (st) { tap(st); saw('stranded'); return 200; } }
    const to = $('#toast'); if (vis(to)) { const b = btn(/DISMISS/, to); if (b) tap(b); }
    if (S().homeSel) {
      const ix = +S().homeSel.slice(1), g = $('#ch-go'); if (!vis(g)) { key('Escape'); return 80; }
      const ways = $$('#ch-bar .ch-way'); if (ways.length && P.way !== pas) { P.way = pas; const w = ways[K.n % ways.length]; tap(w); saw('way ' + w.textContent.replace(/[^A-Z ]/g, '').slice(0, 10).trim()); return 40; }
      if (P.spd !== pas) { P.spd = pas; const q = $$('#ch-bar .ch-s').filter(b => !b.classList.contains('short')); if (q.length) { const b = q[K.n % q.length]; tap(b); saw('speed ' + b.querySelector('b').textContent); return 40; } }
      if (g.disabled) { const q = $$('#ch-bar .ch-s').filter(b => !b.classList.contains('short')); if (q.length) { tap(q[0]); return 40; } const w2 = $$('#ch-bar .ch-way').find(b => !b.classList.contains('on')); if (w2 && P.w2 !== pas + '' + ix) { P.w2 = pas + '' + ix; tap(w2); return 40; } P.short = (P.short || 0) + 1; key('Escape'); const st = btn(/ACCEPT THE STRANDING/); if (st) { tap(st); saw('stranded'); return 200; } if (P.short > 4) { P.short = 0; const q2 = $('#ch-scan'); if (q2) tap(q2); } return 100; }
      saw('place ' + r.cards[+S().homeSel.slice(1)].type); if (K.n % 2) key('Enter'); else tap(g); return 150;
    }
    const rs = btn(/^RESUME (FOLD|SCAN)/); if (rs) { tap(rs); saw('resumed after an intercept'); return 200; }
    const foe = o.meet && o.meet.length && r.cards.findIndex(c => c.type === 'contact' && c.found); if (o.meet && o.meet.length && foe < 0) { const i = r.cards.findIndex(c => c.type !== 'guardian' && c.type !== 'gate'); if (i >= 0) { const c = r.cards[i]; c.type = 'contact'; c.foe = o.meet[0]; delete c.ev; delete c.kind; c.found = c.id = true; __R2.render(); return 60; } }
    if (foe >= 0 && o.meet && o.meet.length) { r.cards[foe].foe = o.meet.shift(); r.cards[foe].id = true; __R2.render(); await nap(30); const b = $('.dc[data-ix="' + foe + '"]'); if (b) tap(b, 'card'); return 80; }
    const again = P.scan !== pas && r.cards.filter(c => c.found).length < 2 && !r.cards.some(c => c.type === 'gate' || c.type === 'guardian');
    if (!r.cards.some(c => c.found) || again) { P.scan = pas; const q = $('#ch-scan'); if (q && vis(q) && !q.disabled) { tap(q); saw('scanned'); } return 150; }
    const ix = pickCard(o), b = $('.dc[data-ix="' + ix + '"]'); if (b) tap(b, 'card'); else if (!document.querySelector('.dc')) return 100; return 60;
  }
  if (r.phase === 'fight') {
    const f = r.fight; if (!f) return 100; saw('foe ' + f.enemyId); if (f.meta && f.meta.guardian) saw('guardian ' + r.sector); if (f.meta && f.meta.hunt != null) saw('intercept'); if (f.enemy.phase) saw('kael phase ' + f.enemy.phase);
    f.log.forEach(e => { if (e.t === 'special') saw('special ' + e.id); }); if (f.casualty) saw('officer lost');
    if (on() !== 'tactical') { if (on() === 'home' && !P.homeFight) { K.look('home fight'); P.homeFight = 1; saw('fight on home'); } tab('tactical'); return 60; }
    if (__R2.busy) { if (o.tabs && !P['tf' + r.stats.fights]) { P['tf' + r.stats.fights] = 1; for (const t of ['home', 'comms', 'tactical']) { tab(t); await nap(60); } saw('tab switched during a round'); } key(' '); return 40; }
    if (f.over) { K.look('fight over'); const b = btn(/CLAIM THE FIELD|^CONTINUE$/); if (b) tap(b); else bug('a finished fight has no way out', f.over); return 120; }
    if (f.turn % 4 === 1) K.look('fight');
    if (f.turn > 90) bug('a fight ran past 90 turns');
    const v = RC.view(f), it = v.enemy.intent, w = v.weapons.map((x, i) => ({ x, i })).filter(q => q.x.ready);
    /* free orders, once each */
    if (o.orders !== false && f.turn >= 2) { const od = v.orders.find(x => x.ready && !P['o' + r.stats.fights + x.name]); if (od) { P['o' + r.stats.fights + od.name] = 1; saw('order ' + od.name); key({ reroute: 'z', dodge: 'x', weakpoint: 'c', alpha: 'v', triage: 'b' }[od.name]); await nap(20); if (od.name === 'reroute') { const b = btn(/^WEAPONS$/); if (b) tap(b); else bug('overcharge offers no channel'); } if (od.name === 'weakpoint') { const n = $$('#view .rowbtn .btn.sm').filter(vis); if (n[0]) tap(n[0]); } if (od.name === 'alpha') key(' '); return 30; } }
    if (o.flee && !P['fl' + r.stats.fights]) { if (f.over) return 20; key('f'); key(' '); saw('tried to flee'); return 40; }
    if (f.arcLock && P.lock !== r.stats.fights) { P.lock = r.stats.fights; const n0 = f.turn; for (let i = 0; i < 5; i++) { key('g'); if (__R2.sel && __R2.sel.arc === f.arcLock.arc) break; } if (__R2.sel && __R2.sel.arc === f.arcLock.arc) { key(' '); await nap(20); saw('brace on a locked arc'); if (f.turn !== n0) bug('bracing a locked arc used the turn'); if (__R2.busy) bug('bracing a locked arc plays a round'); } return 30; }
    if (Object.values(f.ship.offline).some(x => x.frac < 1) && f.ship.salvage >= RC.repairCost(f) && K.n % 3 === 0) { key('y'); key(' '); saw('repair in a fight'); return 30; }
    if (f.turn === 1 || v.enemy.cloaked && !v.enemy.scanned) { key('s'); key(' '); return 30; }
    if (it && it.heavy && it.arc) { key('g'); key(' '); saw('braced a blow'); return 30; }
    if (f.turn === 3) { key(v.range === 'close' ? 't' : 'r'); key(' '); return 30; }
    if (w.length) { const q = w[f.turn % w.length], ix = v.weapons.indexOf(q.x); key(String(ix + 1)); if (!__R2.sel && !(window.__SAYT && __SAYT.queue().length)) bug('a ready weapon cannot be picked by its key', ix + 1); key(' '); return 30; }
    key('h'); key(' '); return 30;
  }
  if (r.phase === 'offers' || r.phase === 'event' || r.phase === 'refit') {
    const enc = $('#enc');
    if (!vis(enc)) { if (o.tabs && P.tabEnc !== r.sector * 10 + r.passage + r.phase) { P.tabEnc = r.sector * 10 + r.passage + r.phase; tab('cargo'); await nap(60); K.look('cargo at ' + r.phase); tab('home'); await nap(60); } const to = $('#toast'), b = (vis(to) && $$('button', to)[0]) || btn(/OPEN THE OFFERS|GO INTO|TRADE WITH|SEARCH THE|OPEN THE CHANNEL|HEAR THE|TAKE|ANSWER|GO AND|INVESTIGATE|SEE WHAT|OPEN THE GATE|LOOK/, $('#fd-dock')); if (b) tap(b); else if (on() !== 'home') tab('home'); await nap(60); if (r.phase === 'refit' && !vis(enc) && on() === 'cargo') { K.look('gate requisition'); const lg = btn(/^LEAVE THE GATE/); if (lg) { tap(lg); saw('left a gate from cargo'); } } return 40; }
    K.look(r.phase + (r.event ? (r.event.done ? ' done' : '') : ''));
    if (r.phase === 'event') {
      const E = r.event; saw('event ' + (E.toll ? 'toll' : E.kind)); if (E.stage) saw('second beat');
      if (o.tabs && !P.tabEv) { P.tabEv = 1; for (const t of ['missions', 'library', 'home']) { tab(t); await nap(60); } saw('tab switched during an event'); if (!vis($('#enc'))) return 30; }
      if (E.done) { if (!$('.rv-text').textContent) bug('an outcome with no words', E.id); if (E.done.bad) saw('event went wrong'); const b = $('.rv-go'); if (b) tap(b, 'event continue'); return 60; }
      const ch = $$('.rv-ch', enc); if (E.toll) { if (o.toll === 'broke') { r.ship.salvage = 0; r.data = 0; __R2.render(); await nap(20); const l = $$('.rv-ch', enc); if (!l[0].classList.contains('lock') || !l[1].classList.contains('lock')) bug('a toll we cannot pay is not locked'); l[0].click(); if (r.phase !== 'event') bug('a toll was paid with nothing'); saw("toll we can't afford"); tap(l[2], 'refuse'); saw('toll refused'); return 60; } if (o.toll === 'pay') { r.ship.salvage = Math.max(r.ship.salvage, 40); __R2.render(); await nap(20); tap($$('.rv-ch', enc)[0], 'pay'); saw('toll paid'); return 60; } tap(ch[2], 'refuse'); saw('toll refused'); return 60; }
      const open = ch.filter(c => !c.classList.contains('lock')); if (!open.length) { const b = btn(/MOVE ON/, enc); if (b) tap(b); else bug('an encounter with no way out', E.id); return 40; }
      if (r.intercept) saw('intercept waiting during an event'); const b = open[(r.stats.events + K.n) % open.length]; if (/HOUR/.test(b.textContent)) saw('event took ship time'); tap(b, 'choice'); if (r.intercept) saw('intercept raised by an event'); return 60;
    }
    if (r.phase === 'offers') {
      const O = r.offers, id = r.sector * 100 + r.passage; saw(O.shop ? 'shop' : O.trader ? 'trader' : O.auto ? 'drop' : 'loot');
      if (!O.auto && !O.shop && !O.trader && !O.taken) { const l = $$('.ch', enc).filter(b => vis(b) && !b.classList.contains('lock') && /SAFE|COST/.test(say(b))); const b = l[(K.n + r.passage) % l.length]; if (b) { tap(b, 'loot'); saw(/COST/.test(say(b)) ? 'risky loot' : 'safe loot'); return 60; } }
      if ((O.shop || O.trader) && P.buy !== id + '|' + (O.rerolls || 0)) { P.buy = id + '|' + (O.rerolls || 0); if (o.rich !== false) { r.ship.salvage += 30; __R2.render(); await nap(20); } const l = $$('.ch', enc).filter(b => vis(b) && !b.classList.contains('lock') && /SALVAGE/.test(say(b)) && !/NEW STOCK|SOLD|^LEAVE/.test(say(b))); if (l[0]) { const s0 = r.ship.salvage; tap(l[0], 'buy'); saw('bought'); if (r.ship.salvage >= s0 && !/SALVAGE.*SALVAGE/.test(say(l[0]))) bug('buying cost nothing', say(l[0])); } return 40; }
      if (O.shop && !O.rerolls) { const b = btn(/^NEW STOCK/, enc); if (b) { tap(b); saw('new stock'); return 60; } }
      const m = btn(/^MANAGE$/, enc); if (m && P.mg !== id) { P.mg = id; tap(m); await nap(30); K.look('manage hold'); saw(r.ship.hold.length >= RM.stat(r, 'holdSlots', 0) ? 'hold full' : 'managed the hold'); return 30; }
      const b = btn(/^(LEAVE|CONTINUE)/, enc); if (b) tap(b); else bug('offers with no way out'); return 80;
    }
    saw('gate'); const id = 'g' + r.sector; if (P.gate !== id) { P.gate = id; r.ship.salvage += o.rich === false ? 0 : 30; __R2.render(); await nap(30); for (const re of [/^REPAIR HULL/, /LUMITE/, /^TRAIN /, /^TRAIN /]) { const b = btn(re, enc); if (b) { tap(b); await nap(30); if (/^\/\^TRAIN/.test(String(re))) saw('refit'); } } K.look('gate'); return 30; }
    const b = btn(/^LEAVE THE GATE/, enc); if (b) tap(b); else bug('no way to leave the gate'); return 100;
  }
  return 100;
}
K.step = step;
/* play until the Run ends, o.until(R) is true, or the clock runs out */
K.run = async (o) => {
  o = o || {}; const until = o.until ? new Function('R', 'P', 'return ' + o.until) : null, t0 = Date.now(); let sig = '', same = 0;
  while (true) {
    const r = R(); if (r.over) return 'over'; if (until && until(r, P)) return 'until'; if (Date.now() - t0 > (o.ms || 1e9) * (window.__SPD || 1)) return 'time';
    let w = 50; try { w = await step(o); } catch (e) { bug('the player tripped: ' + e.message, e.stack); }
    const s = [r.phase, r.sector, r.passage, r.stats.scans, r.fight && r.fight.log.length, r.event && (r.event.id + !!r.event.done + r.event.stage), S().engaged && S().distLeft, __R2.feedN, window.__SAYT && __SAYT.queue().length, S().homeSel, r.offers && JSON.stringify(r.offers).length, S().warpEff, r.ship.salvage, r.ship.hold.length, !!$('.hail-ov'), r.over].join('|');
    if (s === sig) { if (++same > 240) { bug('stuck', s + ' | on ' + on() + ' | buttons: ' + $$('button').filter(b => vis(b) && !b.disabled).map(say).join(' / ').slice(-420) + ' | say ' + JSON.stringify([window.__SAYT && __SAYT.queue(), !!$('#say'), !!$('#cf-cut'), __R2.busy, __R2.sel, __R2.pause, S().engaged, __R2.feedN, (__R2.feed||[]).length])); return 'stuck'; } } else { sig = s; same = 0; }
    await nap(w);
  }
};
})();
