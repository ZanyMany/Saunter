// Ties everything together: state of the moment, navigation, and every tap.
import { config } from './config.js';
import * as store from './store.js';
import { S } from './store.js';
import * as live from './providers/live.js';
import { makeMoment, recommend, evaluate, tasteWeights, learn, likedPlaces } from './core/engine.js';
import { INTEREST_IDS } from './core/taxonomy.js';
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
  view: 'discover', step: 0, draft: null, filters: new Set(), cats: new Set(), q: '', mode: 'you', mood: 'any',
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
const MOODS = {
  any: {}, slow: { w: { relax: .5, views: .2, adventure: -.5 } }, active: { w: { adventure: .6, nature: .3, relax: -.5, pools: -.4 } },
  eat: { w: { food: .8 }, cats: ['food', 'cafe'] }, see: { w: { views: .45, culture: .45, photo: .45, unique: .3 } }, close: { travel: 12 },
};
export function context(at = now()) {
  const mood = MOODS[A.mood] || {}, L = learn(S.events, A.byId), profile = { ...S.profile, ...(mood.travel ? { travel: Math.min(mood.travel, S.profile.travel) } : {}) }, weights = tasteWeights(profile, L.delta);
  for (const k in mood.w || {}) weights[k] = Math.max(0, Math.min(1, weights[k] + mood.w[k]));
  if (INTEREST_IDS.every(k => !weights[k])) for (const k of ['views', 'relax', 'food', 'culture', 'nature']) weights[k] = .5;
  const today = new Date().toDateString(), hidden = new Set([...S.never, ...Object.keys(S.today).filter(k => S.today[k] === today)]);
  return { moment: makeMoment({ now: at, tz: A.db.tz, origin: origin(), weather: wx(at.getTime()) }), profile, weights, learned: L, liked: likedPlaces(S.log, A.byId), hidden, trips, free: S.free || null, moodCats: mood.cats ? new Set(mood.cats) : null };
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

// ---- Sheets ----
const sheet = $('#sheet');
export function openSheet(content, kind = '') { $('#sheet-in').innerHTML = content; sheet.className = kind && 'is-' + kind; if (!sheet.open) sheet.showModal(); $('#sheet-in').scrollTop = 0; after($('#sheet-in')); }
export function closeSheet() { A.stack = []; A.sel = null; if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); }); sheet.addEventListener('close', () => { A.stack = []; if (S.onboarded) draw(); });
export function openPlace(id, push = true) {
  const p = A.byId.get(id) || S.kept[id]; if (!p) return; if (push && A.sel && sheet.open) A.stack.push(A.sel); A.sel = id;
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
  const me = ++run, first = !S.onboarded; let raw = [], any = false, at = Date.now(), error;
  if (sheet.open) closeSheet(); A.busy.area = pos.name; A.preview = null; A.sky = null; draw(); scrollTo(0, 0);
  let w = null; const wx = live.weather(pos).then(x => { w = x; if (any && me === run) { A.weather = x; A.db.tz = x.tz; draw(); } }).catch(() => {});
  if (pos.gps) live.townName(pos).then(n => { if (n && me === run) { pos.name = n; store.save(s => { if (s.place) s.place.name = n; }); if (any) { A.db.name = n; if (!sheet.open) draw(); } } }).catch(() => {});
  const add = r => {
    if (me !== run) return; raw = raw.concat(r.elements); at = Math.min(at, r.at);
    // Detailed records win over the quick ones for the same place.
    const m = new Map(); for (const e of raw) { const k = e.type + e.id, o = m.get(k); if (!o || Object.keys(e.tags || {}).length >= Object.keys(o.tags || {}).length) m.set(k, e); }
    if (pos.hotel) { const t = { n: 'node', w: 'way', r: 'relation' }[pos.hotel.id[0]], k = t + pos.hotel.id.slice(1); if (!m.has(k)) m.set(k, { type: t, id: +pos.hotel.id.slice(1), lat: pos.lat, lon: pos.lon, tags: { name: pos.hotel.name, tourism: 'hotel' } }); }
    const list = normalize([...m.values()]).filter(p => metres(p, pos) < 30000); if (!list.some(p => p.kind !== 'hotel')) return;
    A.weather = w; A.db = { id: 'live', name: pos.name, tz: w?.tz || pos.tz || (pos.gps ? Intl.DateTimeFormat().resolvedOptions().timeZone : zoneFor(pos)), centre: pos, photos: {}, taken: new Date(at).toISOString().slice(0, 10) }; use(list);
    const hotels = A.places.filter(p => p.kind === 'hotel'), h = pos.hotel && (A.byId.get(pos.hotel.id) || hotels.filter(p => metres(p, pos) < 200).sort((a, b) => metres(a, pos) - metres(b, pos))[0]);
    store.save(s => { s.place = pos; if (h) s.profile.stay = h.id; else if (!hotels.some(p => p.id === s.profile.stay)) s.profile.stay = null; s.onboarded = true; });
    if (!any) { any = true; delete A.busy.area; A.seen.clear(); if (A.atlas) { A.atlas.destroy(); A.atlas = null; } if (first) A.view = 'discover'; }
    if (!sheet.open) draw();
  };
  await Promise.race([wx, new Promise(r => setTimeout(r, 1500))]); // a moment for the weather and time zone
  await Promise.allSettled([live.quickPlaces(pos).then(add), live.places(pos).then(add)].map(p => p.catch(e => { error = e; })));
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
  open: d => openPlace(d.id), close: closeSheet, back: () => { const id = A.stack.pop(); id ? openPlace(id, false) : closeSheet(); },
  save: (d, el) => { const p = find(d.id), on = store.toggleSave(p); document.querySelectorAll(`[data-act=save][data-id="${CSS.escape(d.id)}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const t = b.querySelector('span'); if (t) t.textContent = on ? 'Saved' : 'Save'; }); toast(on ? 'Saved' : 'Removed from saved'); if (A.view === 'saved' && !sheet.open) draw(); },
  nottoday: d => { store.save(s => { s.today[d.id] = new Date().toDateString(); }); toast('Hidden until tomorrow'); if (sheet.open) closeSheet(); draw(); },
  never: d => { const p = find(d.id); store.save(s => { s.never.push(d.id); }); store.event('notme', p); toast('Got it. You’ll see fewer places like this.'); closeSheet(); draw(); },
  been: d => { const p = find(d.id), on = S.log[d.id]?.been; on ? store.notBeen(p) : store.been(p); redrawPlace(p); if (!sheet.open) draw(); },
  rate: d => { const p = find(d.id); store.been(p, +d.n); toast(+d.n >= 4 ? 'More like this from now on' : +d.n <= 2 ? 'Fewer like this from now on' : 'Rating saved'); redrawPlace(p); if (!sheet.open) draw(); },
  again: () => { V.shown().forEach(id => A.seen.add(id)); A.seed++; draw(); $('#picks')?.scrollIntoView({ block: 'start' }); },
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
  else if (t.id === 'free') { store.save(s => { s.free = +t.value; }); draw(); } else if (t.id === 'mood') { A.mood = t.value; A.seen.clear(); draw(); }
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
document.addEventListener('keydown', e => { const s = e.target.closest?.('.strip'); if (s && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { s.scrollBy({ left: (e.key === 'ArrowLeft' ? -1 : 1) * 260, behavior: 'smooth' }); e.preventDefault(); } });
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
  setInterval(() => { if (A.db && !sheet.open && A.view === 'discover' && !document.hidden && S.onboarded && !document.activeElement?.matches('select,input,textarea')) draw(); }, 5 * 6e4);
})();
