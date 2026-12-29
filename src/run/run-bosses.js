/* ==== WHO WE ARE HUNTING ====
   Every Run hunts one boss (R.boss). A boss is one record in its own file (boss-<id>.js) and brings everything that belongs to it:
   the ship and its fight, the hunters and gate guards, encounters and traces, hails, log lines and endings. Shared text stays shared:
   it may use {boss} {he} {him} {his} {He} {hunter} {Hunter}, and a line that names somebody else's boss (rec.mine) is never shown.
   No DOM. Node and browser. See README "Bosses" for the record. */
(function (root) {
'use strict';
const node = typeof require !== 'undefined';
const D = node ? require('./run-data.js') : root.RunData, C = node ? require('./run-core.js') : root.RunCore, EV = node ? require('./run-events.js') : root.RunEvents;
const LIST = [], BY = {}, FOE = {};
function add(b) {
  Object.assign(D.ENEMIES, b.enemies || {}); Object.assign(D.INTENTS, b.intents || {}); Object.assign(C.SPECIAL, b.specials || {});
  (b.events || []).forEach(e => { e.boss = b.id; if (!EV.byId(e.id)) EV.EVENTS.push(e); });
  LIST.push(b); BY[b.id] = b; FOE[b.foe] = b; return b;
}
const get = id => BY[id] || BY.kael || LIST[0], of = R => get(R && R.boss || 'kael'), byFoe = id => FOE[id] || null;
function hash(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
/* the target for a seed, never the one you hunted last */
function draw(seed, last) { const L = LIST.filter(b => b.id !== last), P = L.length ? L : LIST; return P[hash(String(seed) + ':boss') % P.length].id; }
/* may this line be said on a hunt for b? */
function ok(t, b) { t = String(t); return LIST.every(x => x === b || !x.mine || !x.mine.test(t)); }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function fill(t, b) {
  return String(t == null ? '' : t).replace(/(^|[.!?]\s+["'\u201c]?)\{hunter\}/g, '$1{Hunter}').replace(/(^|[.!?]\s+["'\u201c]?)\{he\}/g, '$1{He}').replace(/\{(boss|he|him|his|He|His|hunter|Hunter)\}/g, (m, k) => k === 'boss' ? b.short : k === 'hunter' ? b.hunter : k === 'Hunter' ? cap(b.hunter) : k === 'He' ? cap(b.he) : k === 'His' ? cap(b.his) : b[k]);
}
/* which way you went with the things it left behind: the key you chose most, or 'none' */
function leaning(R) { const c = {}, O = of(R).hail.open; (R.keys || R.kael || []).forEach(k => { if (O[k]) c[k] = (c[k] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || 'none'; }
const has = (R, k) => (R.keys || R.kael || []).indexOf(k) >= 0;
/* the last hail, from b.hail {open:{key:[...],none:[...]}, cas:[...], close:[...]}. n: any whole number, stable for a Run */
function lastHail(R, n) {
  const b = of(R), H = b.hail.when && b.hail.when(R) || b.hail, at = (L, k) => L[Math.abs(Math.floor(n / k)) % L.length], o = H.open[leaning(R)] || H.open.none;
  return [at(o, 1), at(H.cas, 3), at(H.close, 13)];
}
const api = { LIST, add, get, of, byFoe, draw, ok, fill, leaning, has, lastHail };
if (node && typeof module !== 'undefined' && module.exports) { module.exports = api; ['kael', 'queen', 'concord'].forEach(id => { try { require('./boss-' + id + '.js')(api); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }); }
else root.RunBosses = api;
})(typeof self !== 'undefined' ? self : this);
