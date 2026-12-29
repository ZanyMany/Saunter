// Ties everything together: state of the moment, navigation, and every tap.
import { config } from './config.js';
import * as store from './store.js';
import { S } from './store.js';
import * as live from './providers/live.js';
import { makeMoment, recommend, evaluate, tasteWeights, learn, likedPlaces, nearestOf } from './core/engine.js';
import { INTEREST_IDS } from './core/taxonomy.js';
import { buildDeck } from './core/deck.js';
import { snapBeaches } from './core/shore.js';
import { toggleLike } from './core/likes.js';
import { normalize } from './core/normalize.js';
import { metres } from './core/geo.js';
import { readTaste } from './core/taste.js';
import { phase } from './core/sun.js';
import { local } from './core/clock.js';
import { html, toast, ic } from './ui/bits.js';
import { loadBase, plate, livePlate } from './map.js';
import { LEVELS, fromLevel, foundList } from './ui/profileform.js';
import * as V from './ui/views.js';

const $ = s => document.querySelector(s), main = $('#main');
export const A = {
  db: null, places: [], byId: new Map(), live: false, sample: true, world: [], cc: '', found: [],
  view: 'discover', step: 0, draft: null, filters: new Set(), cats: new Set(), q: '', mode: 'you', mood: 'any', list: null, deck: null, gr: {},
  seen: new Set(), seed: 0, preview: null, sky: null, area: null, atlas: null, sel: null, busy: {}, savedTab: 'saved', stack: [],
};
export const units = () => S.units || (/^en-(US|LR)|^my/.test(navigator.language) ? 'us' : 'metric');

// ---- The moment ----
export function wx(at = Date.now()) {
  if (A.sky) return { ...(A.weather || { temp: 26, wind: 14 }), temp: A.sky.temp ?? A.weather?.temp ?? 26, sky: A.sky.sky, source: 'preview' };
  const w = A.weather; if (!w) return null;
  if (w.hours && at - Date.now() > 45 * 6e4) { const h = w.hours.reduce((a, b) => Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a); return { ...w, ...h, source: w.source }; }
  return w;
}
export function origin() {
  if (A.live && S.place) return S.place;
  const h = S.profile.stay && A.byId.get(S.profile.stay); if (h) return { lat: h.lat, lon: h.lon, name: h.name };
  return A.db.centre;
}
export function now() { if (A.preview == null) return new Date(); const d = new Date(), h = local(d, A.db.tz).h; return new Date(d.getTime() + (A.preview - h) * 36e5); }
// What someone's in the mood for. Each opens a list to scroll. `cats` says what's in it; `w` leans the taste for now only.
export const MOODS = {
  eat: { name: 'Restaurants', title: 'Restaurants', icon: 'food', w: { food: .8 }, cats: ['food'] }, coffee: { name: 'Coffee', title: 'Cafés and treats', icon: 'cafe', w: { food: .6, relax: .3 }, cats: ['cafe'] },
  swim: { name: 'Swim', title: 'Places to swim', icon: 'beach', w: { swim: .7, pools: .7, relax: .3 }, cats: ['beach', 'pool'] }, see: { name: 'See sights', title: 'Sights', icon: 'culture', w: { views: .5, culture: .5, photo: .5, unique: .3 }, cats: ['culture', 'view'] },
  active: { name: 'Get active', title: 'Get active', icon: 'hike', w: { adventure: .7, nature: .5 }, cats: ['nature', 'do'] }, shop: { name: 'Shop', title: 'Shops and markets', icon: 'shop', w: { shop: .8 }, cats: ['shop'] }, out: { name: 'Go out', title: 'Going out', icon: 'glass', w: { night: .8 }, cats: ['fun'] },
};
export function context(at = now()) {
  const mood = MOODS[A.mood] || {}, L = learn(S.events, A.byId), profile = S.profile, weights = tasteWeights(profile, L.delta);
  for (const k in mood.w || {}) weights[k] = Math.max(0, Math.min(1, weights[k] + mood.w[k]));
  if (INTEREST_IDS.every(k => !weights[k])) for (const k of ['views', 'relax', 'food', 'culture', 'nature']) weights[k] = .5;
  const today = new Date().toDateString(), hidden = new Set([...S.never, ...Object.keys(S.today).filter(k => S.today[k] === today)]);
  return { moment: makeMoment({ now: at, tz: A.db.tz, origin: origin(), weather: wx(at.getTime()) }), profile, weights, learned: L, liked: likedPlaces(S.log, A.byId), hidden, trips, free: S.free || null, nearest: nearestOf(A.places, origin(), profile.stay), moodCats: mood.cats ? new Set(mood.cats) : null };
}
export const judge = (p, c = context()) => evaluate(p, c);

// ---- Drawing ----
const VIEWS = ['discover', 'map', 'stay', 'saved', 'profile'];
const trips = {};
let paint = 0;
export function draw() { cancelAnimationFrame(paint); paint = requestAnimationFrame(() => {
  if (!S.onboarded && !A.busy.area) { document.body.dataset.view = 'onboard'; sky(); main.innerHTML = V.onboard(); after(main); return; }
  document.body.dataset.view = A.view; sky();
  if (A.busy.area || !A.db) { $('#map-view').hidden = true; main.hidden = false; main.innerHTML = A.busy.area ? V.finding() : V.where(); return; }
  document.querySelectorAll('#nav a').forEach(a => { const on = a.hash === '#' + A.view; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('#map-view').hidden = A.view !== 'map'; main.hidden = A.view === 'map';
  if (A.view === 'map') V.showMap(); else { main.innerHTML = V[A.view](); after(main); }
  // The marker under the bottom menu slides to the open tab, and a newly opened tab eases in.
  $('#nav').style.setProperty('--at', VIEWS.indexOf(A.view)); if (A.was !== A.view) { if (A.was) { main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); } A.was = A.view; }
}); }
function sky() { if (!A.db) { document.body.dataset.sky = 'day'; return; } const o = origin(), p = phase(now(), o.lat, o.lon), w = wx(now().getTime())?.sky; document.body.dataset.sky = p === 'day' && (w === 'rain' || w === 'storm' || w === 'cloudy') ? 'grey' : p; }
export function after(root) {
  root.querySelectorAll('.plate canvas').forEach(c => { if (!A.live || A.sample) { if (!plate(c, +c.dataset.lat, +c.dataset.lon, +c.dataset.span)) c.remove(); } });
  if (A.live) { livePlates(root); livePhotos(root); }
}
async function livePlates(root) { for (const c of root.querySelectorAll('.plate canvas')) { if (!c.isConnected || !c.clientWidth) continue; const la = +c.dataset.lat, lo = +c.dataset.lon, sp = +c.dataset.span; try { const s = await live.around(la, lo, sp * .55, sp * .55); if (c.isConnected && s.length) livePlate(c, la, lo, sp, s); } catch { /* the plain colour stays */ } } }
async function livePhotos(root) { // one at a time, to be polite to Wikimedia
  for (const el of [...root.querySelectorAll('.plate[data-live]')].slice(0, 8)) {
    const p = A.byId.get(el.dataset.live); if (!p || !el.isConnected) continue; const [f] = await live.photos(p); if (!f || !el.isConnected) continue;
    const i = new Image(); i.alt = 'Photo taken near ' + p.name; i.src = f.url; const s = document.createElement('span'); s.className = 'by'; s.textContent = `${f.who}, ${f.lic}. Taken nearby`; el.classList.add('has'); el.append(i, s);
  }
}

// ---- The yes/no deck ----
const day = () => new Date().toDateString();
export const yeses = () => Object.keys(S.yes).filter(k => S.yes[k] === day()).map(k => A.byId.get(k) || S.kept[k]).filter(Boolean);
const deckKey = () => [A.db.id, A.db.name, A.places.length, [...A.filters], [...A.cats], S.free, A.preview, A.sky?.sky, S.profile.stay, S.profile.likes, S.profile.by, S.profile.budget, S.profile.crowd].join('|');
export function deckContext() { const c = context(); if (A.mood === 'eat' || A.mood === 'coffee') { const r = {}; for (const k in A.gr) if (A.gr[k]?.rating) r[k] = { value: A.gr[k].rating, count: A.gr[k].count }; if (Object.keys(r).length) { c.ratings = r; c.boost = { rating: 26, taste: 30 }; } } return c; }
function deal(keep = null) {
  const c = deckContext(), said = yeses(); for (const p of said) c.hidden.add(p.id);
  const noes = Object.keys(S.today).filter(k => S.today[k] === day()).map(k => A.byId.get(k)).filter(Boolean);
  return buildDeck(A.places, c, { cats: A.cats.size ? A.cats : null, filters: [...A.filters], noes, keep });
}
export const HAND = 10; // cards per round, so swiping never feels endless
export function deck() { const k = deckKey(); if (A.deck?.key !== k) A.deck = { key: k, list: deal(), past: [], left: HAND }; return A.deck.list; }
// With a Google key, look up real ratings for the likeliest few, then put the best first.
async function rate() {
  const l = A.list; if (!l || !A.live || !live.googleKey() || !(A.mood === 'eat' || A.mood === 'coffee')) return;
  const want = l.items.slice(0, 12).map(e => e.p).filter(p => !(p.id in A.gr)); if (!want.length || Object.keys(A.gr).length > 72) return;
  const got = await Promise.all(want.map(p => live.google(p).then(g => [p.id, g], () => [p.id, null]))); for (const [id, g] of got) A.gr[id] = g;
  // Re-sort only if they haven't started reading; otherwise the stars just appear in place.
  if (A.list !== l || A.sel) return; const fresh = !l.touched && $('#sheet-in').scrollTop < 40; if (fresh) fillList(); showList(true); if (fresh && (l.rounds = (l.rounds || 0) + 1) < 3) rate();
}
// One place's answer for today: true, false, or null to take it back.
function mark(p, yes) { store.save(s => {
  const id = p.id, had = s.yes[id] === day(); delete s.yes[id]; delete s.today[id];
  if (had && !yes) { const i = s.events.findLastIndex?.(x => x.id === id && x.type === 'yes') ?? -1; if (i >= 0) s.events.splice(i, 1); }
  if (yes) { s.yes[id] = day(); s.kept[id] = store.slim(p); if (!had) s.events.push({ id, type: 'yes', at: Date.now() }); } else if (yes === false) s.today[id] = day();
}); }

// ---- The list that opens from "Restaurants", "Coffee" and the rest ----
function fillList() {
  const l = A.list, c = deckContext(); let r = buildDeck(A.places, c, { cats: c.moodCats, dish: l.dish, filters: [...l.on], count: 60 });
  if (l.near) r = r.map(e => [e, e.travel.mins + (e.travel.mode === 'drive' ? 100 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  l.items = r; l.no = new Set();
}
function showList(keep) { const l = A.list, t = keep ? ($('#sheet-in').scrollTop || l.top || 0) : 0, x = keep ? $('#sheet .dishes')?.scrollLeft || 0 : 0; A.sel = null; openSheet(V.listSheet(l), 'list'); $('#sheet-in').scrollTop = t; const d = $('#sheet .dishes'); if (d) d.scrollLeft = x; }
function openList(k) { A.mood = k; A.list = { k, dish: null, near: false, on: new Set(), items: [], no: new Set(), touched: false }; fillList(); showList(); rate(); }
function relist() { fillList(); showList(true); $('#sheet-in').scrollTop = 0; rate(); }
function answerRow(id, yes) {
  const l = A.list, e = l.items.find(x => x.p.id === id); if (!e) return; const was = S.yes[id] === day(); l.touched = true;
  mark(e.p, yes && was ? null : yes); yes === false ? l.no.add(id) : l.no.delete(id);
  const f = document.activeElement?.dataset?.act, r = $(`#sheet [data-row="${CSS.escape(id)}"]`); r.outerHTML = V.listRow(e, l); $('#picked').innerHTML = V.picked(l);
  const n = $(`#sheet [data-row="${CSS.escape(id)}"]`); (n.querySelector(`[data-act="${f}"]`) || n.querySelector('[data-act=lback],[data-act=lyes]'))?.focus({ preventScroll: true });
}
// Leaving a place that was opened from the list goes back to the list, where they left off.
const leave = () => { if (A.list && A.sel) { A.stack = []; $('#sheet-in').scrollTop = 0; showList(true); } else closeSheet(); };
let flying = false;
export function answer(id, yes, dx = 0) {
  if (flying || A.deck?.list[0]?.p.id !== id) return; const p = A.deck.list[0].p, card = $('#deck .card'); flying = true;
  mark(p, yes); A.deck.left--;
  A.deck.past.push({ e: A.deck.list[0], yes }); const next = A.deck.list[1]; if (card) { card.style.transition = ''; card.classList.add(yes ? 'goyes' : 'gono'); if (dx) card.style.setProperty('--dx', dx + 'px'); }
  setTimeout(() => { flying = false; if (!A.deck) return; A.deck.list = next ? deal(next) : []; V.redeck(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 230);
}
function undo() { const l = A.deck?.past.pop(); if (!l) return; mark(l.e.p, null); A.deck.left++; A.deck.list = [l.e, ...A.deck.list.filter(e => e.p.id !== l.e.p.id)]; V.redeck(l.yes ? 'fromyes' : 'fromno'); }
// Swiping. Vertical movement still scrolls the page.
let drag = null;
document.addEventListener('pointerdown', e => { const c = e.target.closest?.('#deck .card:first-child'); if (!c || flying || (e.pointerType === 'mouse' && e.button)) return; drag = { c, x: e.clientX, t: e.timeStamp, dx: 0, id: e.pointerId }; });
document.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.dx = e.clientX - drag.x; if (Math.abs(drag.dx) < 7 && !drag.on) return; if (!drag.on) { drag.on = true; drag.c.setPointerCapture?.(e.pointerId); drag.c.style.transition = 'none'; } drag.c.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 22}deg)`; drag.c.style.setProperty('--yes', Math.max(0, Math.min(1, drag.dx / 90))); drag.c.style.setProperty('--no', Math.max(0, Math.min(1, -drag.dx / 90))); });
const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on) return; swiped = Date.now(); const quick = Math.abs(d.dx) / Math.max(1, e.timeStamp - d.t) > .55 && Math.abs(d.dx) > 32; if (e.type === 'pointerup' && (Math.abs(d.dx) > 88 || quick)) return answer(d.c.dataset.id, d.dx > 0, d.dx); d.c.style.transition = ''; d.c.style.transform = ''; d.c.style.setProperty('--yes', 0); d.c.style.setProperty('--no', 0); };
let swiped = 0; document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('click', e => { if (Date.now() - swiped < 350 && e.target.closest?.('#deck')) { e.stopPropagation(); e.preventDefault(); } }, true);

// ---- Sheets ----
const sheet = $('#sheet');
export function openSheet(content, kind = '') { $('#sheet-in').innerHTML = content; sheet.className = kind && 'is-' + kind; if (!sheet.open) sheet.showModal(); $('#sheet-in').scrollTop = 0; after($('#sheet-in')); }
export function closeSheet() { A.stack = []; A.sel = null; if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); }); sheet.addEventListener('close', () => { A.stack = []; if (A.list) { if (A.list.touched && A.deck) A.deck.list = deal(); A.list = null; A.mood = 'any'; } if (S.onboarded) draw(); });
export function openPlace(id, push = true) {
  const p = A.byId.get(id) || S.kept[id]; if (!p) return; if (push && A.sel && sheet.open) A.stack.push(A.sel); if (A.list && !A.sel) A.list.top = $('#sheet-in').scrollTop; A.sel = id;
  openSheet(V.place(p), 'place'); enrich(p);
}
const redrawPlace = p => { if (A.sel === p.id && sheet.open) { const t = $('#sheet-in').scrollTop; $('#sheet-in').innerHTML = V.place(p); after($('#sheet-in')); $('#sheet-in').scrollTop = t; } };
A.more = {};
async function enrich(p) {
  if (!A.live || p._done) return; p._done = true; const o = origin();
  const jobs = [live.route(o, p, 'walk').then(m => (trips[p.id] = { ...trips[p.id], walk: m })), live.route(o, p, 'drive').then(m => (trips[p.id] = { ...trips[p.id], drive: m })), live.photos(p).then(f => ((A.more[p.id] ||= {}).photos = f)), live.google(p).then(g => ((A.more[p.id] ||= {}).google = g))];
  await Promise.allSettled(jobs); redrawPlace(p);
}

// ---- Going somewhere (live only) ----
// Two sources run side by side. The quick one draws first; the detailed one fills in
// opening hours, beaches and trails when it arrives.
let run = 0;
const lonZone = lon => { const h = Math.round(lon / 15); return h ? `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}` : 'UTC'; };
function zoneFor({ cc, lon }) { // only used if the weather service, which knows the time zone, is down
  try { const l = new Intl.Locale('und-' + cc), z = l.getTimeZones?.() || l.timeZones || [], off = t => { const n = new Date(), f = local(n, t), g = local(n, 'UTC'); return ((f.h - g.h + 36) % 24) - 12; }; if (z.length) return z.reduce((a, b) => Math.abs(off(b) - lon / 15) < Math.abs(off(a) - lon / 15) ? b : a); } catch { /* older browser */ }
  return lonZone(lon);
}
async function goTo(pos) {
  const me = ++run, first = !S.onboarded; let raw = [], any = false, at = Date.now(), error, sand = null, last = null;
  if (sheet.open) closeSheet(); A.busy.area = pos.name; A.preview = null; A.sky = null; draw(); scrollTo(0, 0);
  let w = null; const wx = live.weather(pos).then(x => { w = x; if (any && me === run) { A.weather = x; A.db.tz = x.tz; draw(); } }).catch(() => {});
  if (pos.gps) live.townName(pos).then(n => { if (n && me === run) { pos.name = n; store.save(s => { if (s.place) s.place.name = n; }); if (any) { A.db.name = n; if (!sheet.open) draw(); } } }).catch(() => {});
  const add = r => {
    if (me !== run) return; last = r; raw = raw.concat(r.elements); at = Math.min(at, r.at);
    // Detailed records win over the quick ones for the same place.
    const m = new Map(); for (const e of raw) { const k = e.type + e.id, o = m.get(k); if (!o || Object.keys(e.tags || {}).length >= Object.keys(o.tags || {}).length) m.set(k, e); }
    if (pos.hotel) { const t = { n: 'node', w: 'way', r: 'relation' }[pos.hotel.id[0]], k = t + pos.hotel.id.slice(1); if (!m.has(k)) m.set(k, { type: t, id: +pos.hotel.id.slice(1), lat: pos.lat, lon: pos.lon, tags: { name: pos.hotel.name, tourism: 'hotel' } }); }
    let list = normalize([...m.values()]).filter(p => metres(p, pos) < 30000);
    const at0 = pos.hotel ? list.find(p => p.id === pos.hotel.id) || { ...pos.hotel, lat: pos.lat, lon: pos.lon } : list.find(p => p.id === S.profile.stay); list = snapBeaches(list, pos, sand, at0); if (!list.some(p => p.kind !== 'hotel')) return;
    A.weather = w; A.db = { id: 'live', name: pos.name, tz: w?.tz || pos.tz || (pos.gps ? Intl.DateTimeFormat().resolvedOptions().timeZone : zoneFor(pos)), centre: pos, photos: {}, taken: new Date(at).toISOString().slice(0, 10) }; use(list);
    const hotels = A.places.filter(p => p.kind === 'hotel'), h = pos.hotel && (A.byId.get(pos.hotel.id) || hotels.filter(p => metres(p, pos) < 200).sort((a, b) => metres(a, pos) - metres(b, pos))[0]);
    store.save(s => { s.place = pos; if (h) s.profile.stay = h.id; else if (!hotels.some(p => p.id === s.profile.stay)) s.profile.stay = null; s.onboarded = true; });
    if (!any) { any = true; delete A.busy.area; A.seen.clear(); if (A.atlas) { A.atlas.destroy(); A.atlas = null; } if (first) A.view = 'discover'; }
    if (!sheet.open) draw();
  };
  const shore = live.sand(pos).then(x => { sand = x; if (last && x.length) add({ elements: [], at }); }).catch(() => {});
  await Promise.race([wx, new Promise(r => setTimeout(r, 1500))]); // a moment for the weather and time zone
  await Promise.allSettled([live.quickPlaces(pos).then(add), live.places(pos).then(add), shore].map(p => p.catch(e => { error = e; })));
  if (me === run && A.places.filter(p => p.kind !== 'hotel').length < 15) { if (any) toast('Not much is mapped here. Looking a little further out.'); await live.places(pos, 20000).then(add).catch(e => { error = e; }); }
  if (me !== run) return;
  if (!any) { delete A.busy.area; toast(error ? 'The place services aren’t answering. Try again in a minute.' : `Nothing is mapped near ${pos.name}. Try a bigger town.`); draw(); }
}
const position = (ms = 12000) => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(g => ok({ lat: g.coords.latitude, lon: g.coords.longitude, name: 'you', gps: true }), no, { timeout: ms, maximumAge: 12e4 }) : no(new Error('none')));
function use(list) { A.places = list; A.byId = new Map(list.map(p => [p.id, p])); for (const id in S.kept) if (!A.byId.has(id) && !id.startsWith('pool:')) A.byId.set(id, S.kept[id]); }

// ---- Taps ----
const step = d => { A.step = Math.max(0, A.step + d); A.dir = d; draw(); scrollTo(0, 0); };
const find = id => A.byId.get(id) || S.kept[id];
const acts = {
  open: d => openPlace(d.id), close: leave, back: () => { const id = A.stack.pop(); id ? openPlace(id, false) : leave(); },
  save: (d, el) => { const p = find(d.id), on = store.toggleSave(p); document.querySelectorAll(`[data-act=save][data-id="${CSS.escape(d.id)}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const t = b.querySelector('span'); if (t) t.textContent = on ? 'Saved' : 'Save'; }); toast(on ? 'Saved' : 'Removed from saved'); if (A.view === 'saved' && !sheet.open) draw(); },
  nottoday: d => { store.save(s => { s.today[d.id] = new Date().toDateString(); }); toast('Hidden until tomorrow'); if (A.list) { A.list.no.add(d.id); A.list.touched = true; } if (sheet.open) leave(); if (!sheet.open) draw(); },
  never: d => { const p = find(d.id); store.save(s => { s.never.push(d.id); }); store.event('notme', p); toast('Got it. You’ll see fewer places like this.'); if (A.list) { A.list.items = A.list.items.filter(e => e.p.id !== d.id); A.list.touched = true; } leave(); if (!sheet.open) draw(); },
  been: d => { const p = find(d.id), on = S.log[d.id]?.been; on ? store.notBeen(p) : store.been(p); redrawPlace(p); if (!sheet.open) draw(); },
  rate: d => { const p = find(d.id); store.been(p, +d.n); toast(+d.n >= 4 ? 'More like this from now on' : +d.n <= 2 ? 'Fewer like this from now on' : 'Rating saved'); redrawPlace(p); if (!sheet.open) draw(); },
  yes: d => answer(d.id, true), no: d => answer(d.id, false), undo, unyes: d => { mark(find(d.id), null); A.deck = null; draw(); }, more: () => { A.deck.left = HAND; A.deck.past = []; V.redeck(); },
  mood: d => openList(d.v), dish: d => { A.list.dish = d.v || null; relist(); }, lnear: () => { A.list.near = !A.list.near; relist(); }, lon: d => { const o = A.list.on; o.has(d.v) ? o.delete(d.v) : o.add(d.v); relist(); },
  lyes: d => answerRow(d.id, true), lno: d => answerRow(d.id, false), lback: d => answerRow(d.id, null), picks: () => { closeSheet(); requestAnimationFrame(() => requestAnimationFrame(() => $('#yeses')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))); },
  choose: () => { const c = context(), b = yeses().map(p => evaluate(p, c)).sort((a, b) => b.score - a.score)[0]; if (b) { toast('Go with this one'); openPlace(b.p.id); } },
  gkey: () => { const v = $('#gkey').value.trim(); if (/^•+$/.test(v)) return; live.setGoogleKey(v); A.gr = {}; A.deck = null; toast(v ? 'Ratings are on. Tap Restaurants to try them.' : 'Ratings are off'); draw(); },
  moment: () => openSheet(V.momentSheet(), 'short'), filters: () => openSheet(V.filterSheet(), 'short'), area: () => openSheet(V.areaSheet(), 'short'), source: () => openSheet(V.sourceSheet(), 'short'), stay: () => openSheet(V.staySheet(), 'short'),
  sky: d => { A.sky = d.v === 'real' ? null : { sky: d.v, temp: { rain: 23, storm: 23, cloudy: 25 }[d.v] }; openSheet(V.momentSheet(), 'short'); sky(); },
  nowtime: () => { A.preview = null; openSheet(V.momentSheet(), 'short'); sky(); },
  filter: d => { A.filters.has(d.v) ? A.filters.delete(d.v) : A.filters.add(d.v); const t = $('#sheet-in').scrollTop; openSheet(V.filterSheet(), 'short'); $('#sheet-in').scrollTop = t; },
  cat: d => { A.cats.has(d.v) ? A.cats.delete(d.v) : A.cats.add(d.v); if (sheet.open) { const t = $('#sheet-in').scrollTop; openSheet(V.filterSheet(), 'short'); $('#sheet-in').scrollTop = t; } else draw(); },
  clear: () => { A.filters.clear(); A.cats.clear(); if (sheet.open) openSheet(V.filterSheet(), 'short'); else draw(); },
  clearone: d => { A.filters.delete(d.v); draw(); },
  reread: () => { readWords(); toast('Updated from your words'); draw(); },
  mode: d => { A.mode = d.v; draw(); }, tab: d => { A.savedTab = d.v; draw(); },
  prev: (d, el) => el.parentElement.querySelector('.strip').scrollBy({ left: -innerWidth * .7, behavior: 'smooth' }), next: (d, el) => el.parentElement.querySelector('.strip').scrollBy({ left: innerWidth * .7, behavior: 'smooth' }),
  onmap: d => { closeSheet(); A.view = 'map'; A.focus = d.id; location.hash = 'map'; draw(); },
  units: d => { store.save(s => { s.units = d.v; }); draw(); },
  forget: () => { store.save(s => { s.events = []; }); toast('Learning reset. Your own settings are unchanged.'); draw(); },
  wipe: (d, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to erase everything'; return; } store.reset(); A.step = 0; A.draft = null; A.seen.clear(); draw(); scrollTo(0, 0); },
  // onboarding
  start: () => step(1), prevstep: () => step(-1),
  example: () => { store.save(s => { s.profile = { ...store.blankProfile(), likes: ['beach', 'pool', 'sunset'], weights: { relax: 1, views: 1, swim: .7, pools: .7, photo: .35, hidden: .7, food: .35 }, words: 'Ocean views, quiet places and an afternoon by the water.', walkMins: 25, crowd: -1, stay: A.live ? null : A.places.find(p => /^Royal Hawaiian Hotel/.test(p.name))?.id || null }; s.onboarded = true; s.example = true; }); A.view = 'discover'; draw(); scrollTo(0, 0); },
  like: (d, el) => { store.save(s => { Object.assign(s.profile, toggleLike(s.profile, d.v)); }); const on = S.profile.likes.includes(d.v); el.setAttribute('aria-pressed', on); const b = $('#next'); if (b) { b.textContent = V.nextText(); $('#tray').innerHTML = V.tray(on ? d.v : null); } else S.example && store.save(s => { s.example = false; }); if (!b) V.syncTastes(); },
  heard: () => { readWords(); step(1); },
  done: () => { const v = document.querySelector('input[name=stay]:checked')?.value; store.save(s => { if (v !== undefined) s.profile.stay = v || null; s.onboarded = true; s.example = false; }); A.view = 'discover'; draw(); scrollTo(0, 0); },
  locate: async (d, el) => { const t = el.innerHTML; el.disabled = true; el.textContent = 'Finding you…'; try { goTo(await position()); } catch (e) { el.disabled = false; el.innerHTML = t; toast(e.code === 1 ? 'Location is turned off for this site. Allow it in your browser settings, or search for your town.' : 'Couldn’t find you just now. Search for your town instead.'); } },
  pick: async d => { const r = A.found[+d.i]; if (!r) return; if (r.kind === 'country') return country(r.cc); goTo({ lat: r.lat, lon: r.lon, tz: r.tz, cc: r.cc, name: r.kind === 'hotel' ? r.detail.split(', ')[0] || r.name : r.name, ...(r.kind === 'hotel' ? { hotel: { id: r.id, name: r.name } } : {}) }); },
};
function apply(r) { store.save(s => { const w = s.profile.weights; for (const k in r.weights) w[k] = r.weights[k] === 0 ? 0 : Math.max(w[k] || 0, r.weights[k]); const { car, ...rest } = r.practical; Object.assign(s.profile, rest); if (car != null) s.profile.by = car ? 'both' : 'walk'; }); }
export function readWords() { const t = $('#words')?.value.trim() ?? S.profile.words; store.save(s => { s.profile.words = t; }); if (t) apply(readTaste(t)); }
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const f = acts[el.dataset.act]; if (f) { e.preventDefault(); f(el.dataset, el); } });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.type === 'range') t.style.setProperty('--v', (t.value - t.min) / (t.max - t.min));
  if (d.taste) { const l = +t.value; store.save(s => { s.profile.weights[d.taste] = fromLevel(l); }); t.setAttribute('aria-valuetext', LEVELS[l]); const o = $('#o-' + d.taste); o.textContent = LEVELS[l]; o.className = l ? '' : 'off'; }
  else if (d.prac) { const v = d.prac === 'by' ? t.value : +t.value; if (t.type === 'radio') t.closest('.seg').querySelector('div').style.setProperty('--at', [...t.closest('.seg').querySelectorAll('input')].indexOf(t)); store.save(s => { s.profile[d.prac] = v; }); const o = $(`#p-${d.prac}-o`); if (o) o.textContent = `${v} ${d.unit}`; }
  else if (t.id === 'words') { store.save(s => { s.profile.words = t.value; }); const b = $('#next'); if (b) b.textContent = V.nextText(); }
  else if (t.id === 'whereq') lookFor(t.value); else if (t.id === 'country') country(t.value);
  else if (t.name === 'stay' && document.body.dataset.view !== 'onboard') { store.save(s => { s.profile.stay = t.value || null; }); A.seen.clear(); closeSheet(); draw(); }
  else if (t.id === 'free') { store.save(s => { s.free = +t.value; }); draw(); }
  else if (t.id === 'hour') { A.preview = +t.value; $('#hour-o').textContent = V.hourText(A.preview); sky(); }
  else if (t.id === 'q') { A.q = t.value; V.showMap(true); }
});
// Search as you type. The bundled list answers at once; hotels and smaller towns follow.
let lt, turn = 0; const show = o => { const u = $('#found'); if (u) u.innerHTML = foundList(A.found, o); };
async function lookFor(q) {
  q = q.trim(); clearTimeout(lt); const me = ++turn; if (q.length < 2) { if (A.cc) return country(A.cc); A.found = []; return show(); }
  const near = await live.searchLocal(q, A.cc); if (me !== turn) return; A.found = near; show({ q, busy: q.length > 2 }); if (q.length < 3) return;
  lt = setTimeout(async () => {
    let hotels = [], towns = []; const put = busy => { if (me !== turn) return; const c = near.filter(r => r.kind === 'country'), seen = new Set(), all = [...c, ...near.filter(r => r.kind === 'town').slice(0, 2), ...hotels.slice(0, 7), ...towns]; A.found = all.filter(r => { const k = r.kind + r.name.toLowerCase() + Math.round((r.lat || 0) * 5) + Math.round((r.lon || 0) * 5); return !seen.has(k) && seen.add(k); }); show({ q, busy }); };
    const jobs = [live.searchHotels(q, A.cc, S.place).then(r => { hotels = r; put(true); }), live.searchTowns(q, A.cc).then(r => { towns = r; put(true); })];
    await Promise.allSettled(jobs); put(false);
  }, 320);
}
function country(cc) { A.cc = cc; const k = A.world.find(x => x.c === cc), s = $('#country'), i = $('#whereq'); if (s) s.value = cc; if (!k) { A.found = []; return i?.value.trim() ? lookFor(i.value) : show(); } if (i) { i.value = ''; i.placeholder = `Hotel or town in ${k.n}`; } A.found = live.townsIn(k); turn++; show({ head: `Main towns in ${k.n}` }); }
document.addEventListener('keydown', e => { if (e.target.closest?.('#deck') && /^Arrow(Left|Right)$/.test(e.key) && A.deck?.list[0]) { e.preventDefault(); answer(A.deck.list[0].p.id, e.key === 'ArrowRight'); return; } const s = e.target.closest?.('.strip'); if (s && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { s.scrollBy({ left: (e.key === 'ArrowLeft' ? -1 : 1) * 260, behavior: 'smooth' }); e.preventDefault(); } });
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS.includes(v) && v !== A.view) { A.view = v; if (sheet.open) closeSheet(); draw(); scrollTo(0, 0); } });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => after(document), 200); });
new MutationObserver(() => after(document)).observe(document.documentElement, { attributeFilter: ['data-theme'] });

// ---- Start ----
(async () => {
  store.load(); store.onRemote(draw);
  const v = location.hash.slice(1); if (VIEWS.includes(v)) A.view = v;
  // On its own address the app is always live. Only the Claude preview, which can't
  // reach the internet, uses the bundled sample area.
  A.live = !(window.claude || /claude/.test(location.hostname)) || await live.canGoLive(); A.sample = !A.live;
  if (A.live) {
    A.world = await live.countries().catch(() => []); draw();
    if (S.onboarded && S.place) { const old = S.place; goTo({ ...old }); if (old.gps) position(8000).then(p => { if (metres(p, old) > 700) goTo(p); }).catch(() => {}); }
  } else {
    const [db] = await Promise.all([fetch(config.snapshot).then(r => r.json()), loadBase().catch(() => null)]);
    A.db = db; use(db.places); A.weather = { temp: 27, sky: 'clear', wind: 16, source: 'example' }; draw();
  }
  store.connectRemote();
  setInterval(() => { if (A.db && !drag && !flying && !sheet.open && A.view === 'discover' && !document.hidden && S.onboarded && !document.activeElement?.matches('select,input,textarea')) draw(); }, 5 * 6e4);
})();
