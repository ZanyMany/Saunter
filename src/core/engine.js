// The recommendation engine. Pure functions, no network, no AI: the same inputs
// always give the same answer, and every answer can be explained.
//
//   evaluate()  scores one place for one person at one moment
//   recommend() ranks everything, then picks a varied set
//   learn()     turns saves, visits, ratings and dismissals into taste
import { KINDS, INTEREST_IDS, interest, FILTERS } from './taxonomy.js';
import { likesFor } from './likes.js';
import { estimateTrip, metres } from './geo.js';
import { parseHours, openState, clock } from './hours.js';
import { sunTimes, sunAltitude } from './sun.js';
import { local } from './clock.js';

// How much each question matters. Taste (preference + history) carries 48 of 113;
// popularity carries 3. A factor with no data is skipped and its weight is shared
// out among the rest, so missing information is never filled in with a guess.
export const WEIGHTS = { taste: 40, history: 8, weather: 14, time: 12, travel: 12, open: 8, cost: 6, crowd: 5, rating: 5, popular: 3 };
export const FACTOR_NAMES = { taste: 'Matches what you enjoy', history: 'Like places you rated well', weather: 'Suits the weather', time: 'Good time of day', travel: 'Easy to get to', open: 'Open and available', cost: 'Fits your budget', crowd: 'Right atmosphere', rating: 'Public rating', popular: 'Well known' };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); } return pts.at(-1)[1]; };

const CLOCKS = {
  beach: [[5, 0], [6.5, .4], [8, .8], [10, 1], [15, 1], [17, .85], [18.5, .3], [20, 0]],
  pool: [[7, .1], [9, .7], [11, 1], [16, 1], [18, .5], [19.5, .1], [21, 0]],
  hike: [[5, .1], [6, 1], [10, 1], [13, .6], [15, .4], [16.5, .1], [18, 0]],
  park: [[5, 0], [7, .7], [9, 1], [16, 1], [18, .5], [20, .05]],
  museum: [[8.5, .1], [10, 1], [15, 1], [16.3, .45], [17.5, .05]],
  meal: [[0, .15], [6, .1], [8, .3], [10.5, .4], [11.5, 1], [13.5, 1], [15, .45], [16.5, .55], [17.7, 1], [20.5, 1], [22, .35], [24, .15]],
  cafe: [[5.5, .2], [7, 1], [10.5, 1], [14, .85], [16, .6], [18, .15]],
  sweet: [[8, .15], [11, .5], [13.5, 1], [17, .95], [20, .75], [22, .15]],
  bar: [[0, .7], [2, .2], [3, 0], [11, .05], [15, .35], [17, .9], [22, 1], [24, .75]],
  shop: [[8.5, .05], [10, .9], [18, .9], [20.5, .6], [22, 0]],
  show: [[12, .1], [16, .4], [17.5, 1], [21, .9], [23.5, .15]],
};
const MINUTE = 6e4;

// Everything about "right now" that is the same for every place.
export function makeMoment({ now, tz, origin, weather }) {
  const at = local(now, tz), sun = sunTimes(now, origin.lat, origin.lon);
  const toMin = d => d ? local(d, tz).mins : null;
  return { now, tz, origin, weather, at, sun, sunMin: { rise: toMin(sun.rise) ?? 360, set: toMin(sun.set) ?? 1080 }, alt: sunAltitude(now, origin.lat, origin.lon), toSunset: sun.set ? (sun.set - now) / MINUTE : null };
}

export function tasteWeights(profile, learned = {}) {
  const w = {};
  for (const i of INTEREST_IDS) w[i] = clamp((profile.weights?.[i] ?? 0) + (learned[i] ?? 0));
  return w;
}

function tasteFit(t, w) {
  let a = 0, b = 0, peak = 0;
  for (const i in t) { const u = w[i] ?? 0; a += u * t[i] ** 2; b += t[i] ** 2; peak = Math.max(peak, u * t[i]); }
  return b ? .62 * a / b + .38 * peak : .2;
}

function weatherFit(p, w) {
  if (!w || !w.sky) return null;
  const s = w.sky, k = p.kind;
  let f = p.env === 'in' ? { clear: .6, partly: .65, cloudy: .85, rain: 1, storm: 1 }[s]
    : p.env === 'mix' ? { clear: .88, partly: .88, cloudy: .85, rain: .62, storm: .4 }[s]
    : { clear: 1, partly: .95, cloudy: .68, rain: .1, storm: 0 }[s];
  if (p.env === 'out') {
    if (w.wind > 38) f *= .65;
    if ((k === 'beach' || k === 'pool') && w.temp != null) f *= clamp((w.temp - 12) / 11, .15, 1);
    if (KINDS[k].clock === 'hike' && w.temp > 32) f *= .6;
    if (k === 'viewpoint' && s === 'cloudy') f *= .85;
  }
  return f;
}

function timeFit(p, m) {
  const c = KINDS[p.kind].clock, h = m.at.h, dark = m.alt < -4;
  if (c === 'view') {
    if (m.toSunset != null && m.toSunset > 0 && m.toSunset < 75) return 1;
    if (m.alt > 0) return m.alt < 12 ? .95 : .72;
    return m.alt > -5 ? .6 : .18;
  }
  let f = lerp(CLOCKS[c], h);
  if (dark && p.env === 'out') f = Math.min(f, .05);
  return f;
}

// How someone gets around: 'walk', 'both' or 'drive'. Older profiles only stored a car yes/no.
export const byOf = u => u.by || (u.car === false ? 'walk' : 'both');
function travelFit(p, trip, u) {
  const by = byOf(u), far = by === 'drive' ? Math.min(6, u.walkMins) : u.walkMins;
  const mins = Math.min(trip.walk <= far ? trip.walk : 1e9, by !== 'walk' ? trip.drive : 1e9);
  // Nobody drives four minutes to save an easy stroll.
  const stroll = trip.walk <= far && (trip.walk <= 14 || trip.walk <= trip.drive * 2.4);
  const mode = stroll || mins === trip.walk ? 'walk' : 'drive';
  const reach = Math.max(u.travel, 5), best = stroll || mins === 1e9 ? trip.walk : mins;
  if (mins === 1e9) return { f: clamp(.35 - (trip.walk - u.walkMins) / 90, 0, .35), mode: 'walk', mins: trip.walk, far: trip.walk > u.walkMins * 1.6 };
  return { f: stroll ? 1 - .3 * trip.walk / u.walkMins : best <= reach ? 1 - .55 * (best / reach) ** 1.4 : clamp(.4 - (best - reach) / reach, 0, .4), mode, mins: best, far: best > reach * 1.5 };
}

const cosine = (a, b) => { let d = 0, x = 0, y = 0; for (const i of INTEREST_IDS) { const p = a[i] || 0, q = b[i] || 0; d += p * q; x += p * p; y += q * q; } return x && y ? d / Math.sqrt(x * y) : 0; };

export function evaluate(p, ctx) {
  const { moment: m, profile: u, weights: w, liked = [], ratings = {}, trips = {}, free } = ctx;
  const trip = { ...estimateTrip(m.origin, p), ...trips[p.id] }, tr = travelFit(p, trip, u);
  p._h ??= parseHours(p.hours) || false;
  const open = openState(p._h || null, m.at, m.sunMin);
  const mine = !!p.hotel && p.hotel === u.stay; // your own hotel's pool: no pass, no extra cost
  // A place that is exactly what someone tapped closes most of the gap to a perfect match.
  const hits = likesFor(p, u.likes), base = tasteFit(p.t, w);
  const f = {
    taste: hits.length ? 1 - (1 - base) * .35 : base,
    history: liked.length ? Math.max(...liked.map(l => cosine(l.t, p.t) * (l.kind === p.kind ? 1 : .85))) : null,
    weather: weatherFit(p, m.weather), time: timeFit(p, m), travel: tr.f,
    open: open.state === 'open' ? (open.left < Math.min(50, p.mins * .6) ? .35 : 1) : open.state === 'closed' ? 0 : p.alwaysOpen ? .9 : .5,
    cost: mine || p.costFrom === 'guest' ? null : p.cost == null ? null : p.cost <= u.budget ? 1 : p.cost === u.budget + 1 ? .35 : .05,
    crowd: u.crowd ? clamp(1 - Math.abs((u.crowd > 0 ? .85 : .12) - p.busy) * 1.25) : null,
    rating: null, popular: p.notable ? .9 : .35,
  };
  const r = ratings[p.id] || p.rating; // A 4.9 from six people is worth less than a 4.6 from two thousand.
  if (r?.value) f.rating = clamp(((r.count ? (r.value * r.count + 4.1 * 40) / (r.count + 40) : r.value) - 3.4) / 1.3);
  else if (ctx.boost?.rating) f.rating = .4; // when sorting by rating, an unknown sits below a good one and above a poor one
  if (p.reserve === 'required' && !mine) f.open *= u.plan >= 1 ? .85 : u.plan > 0 ? .7 : .45;

  let sum = 0, tot = 0; const parts = [], W = ctx.boost ? { ...WEIGHTS, ...ctx.boost } : WEIGHTS;
  for (const k in W) if (f[k] != null) { sum += f[k] * W[k]; tot += W[k]; parts.push({ k, v: f[k], w: W[k] }); }
  let score = sum / tot;

  // Hard limits. These multiply, so a perfect taste match cannot hide a closed door.
  const blocks = [];
  const gate = (x, why) => { score *= x; blocks.push(why); };
  const guestOnly = p.access === 'guests' && !mine;
  if (guestOnly) gate(.05, 'guests');
  if (open.state === 'closed') gate(.12, 'closed');
  else if (open.state === 'open' && open.left < 20) gate(.4, 'closing');
  if (f.weather != null && p.env === 'out' && f.weather <= .1) gate(.25, 'weather');
  if (f.time < .12) gate(.35, 'time');
  if (tr.far) gate(.35, 'far');
  if (free && tr.mins * 2 + p.mins * .6 > free) gate(clamp(free / (tr.mins * 2 + p.mins * .6), .2, .8), 'long');
  if (p.brand && p.cat !== 'pool') gate(.86, 'chain'); // you have this at home
  // Why walk 19 minutes to a beach when there's one outside? Only if it's worth seeing.
  const n = ctx.nearest?.[p.kind], extra = n && n.id !== p.id && !mine && !p.here ? trip.walk - n.walk : 0;
  if (extra >= 6) gate(p.notable || p.photos?.length || (p.t.unique || 0) >= .5 ? Math.max(.84, 1 - extra * .004) : Math.max(n.own ? .45 : .6, .88 - extra * .015), 'closer');
  if (f.taste < .22) gate(.6, 'taste');
  return { p, score, f, hits, parts, blocks, open, trip, travel: tr };
}

// The closest one of each everyday kind, so a further one has to earn the trip.
export function nearestOf(places, origin, stay) {
  const out = {};
  for (const p of places) if (['beach', 'pool', 'park', 'cafe', 'sweet'].includes(p.kind)) {
    const own = p.here || (!!p.hotel && p.hotel === stay); if (p.access === 'guests' && !own) continue;
    const walk = own ? 1 : estimateTrip(origin, p).walk; if (!out[p.kind] || walk < out[p.kind].walk) out[p.kind] = { id: p.id, walk, own };
  }
  return out;
}

export function likedPlaces(log, byId) {
  return Object.entries(log).filter(([, l]) => l.stars >= 4 || (l.saved && !(l.stars <= 2))).map(([id]) => byId.get(id)).filter(Boolean);
}

export function recommend(places, ctx, { count = 6, skip = new Set(), filters = [], cats = null, seed = 0, minimum = .3, varied = true } = {}) {
  const tests = filters.map(id => FILTERS.find(f => f.id === id)).filter(Boolean);
  // Two filters of the same sort mean either one: Indoor and Outdoor together shows both.
  const groups = [...new Set(tests.map(t => t.group))].map(g => tests.filter(t => t.group === g));
  let all = places.filter(p => p.kind !== 'hotel' && !ctx.hidden?.has(p.id) && (!cats || cats.has(p.cat))).map(p => evaluate(p, ctx)).filter(e => groups.every(g => g.some(t => t.test(e.p, e, ctx.profile))));
  all.sort((a, b) => b.score - a.score);
  if (!varied) return all.slice(0, count);
  const jitter = id => { if (!seed) return 0; let h = seed * 2654435761; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) / 4294967296 - .5) * .07; };
  const pool = all.filter(e => e.score >= minimum).map(e => ({ e, s: e.score + jitter(e.p.id) - (skip.has(e.p.id) ? .5 : 0) }));
  const picked = [];
  while (picked.length < count && pool.length) {
    let bi = 0, bs = -9;
    for (let i = 0; i < pool.length; i++) {
      const { e, s } = pool[i]; let v = s;
      for (const q of picked) { if (q.p.kind === e.p.kind) v -= .11; else if (q.p.cat === e.p.cat) v -= .05; if (metres(q.p, e.p) < 120) v -= .03; if (e.hits.length && q.hits[0] === e.hits[0]) v -= .07; }
      if (v > bs) { bs = v; bi = i; }
    }
    picked.push(pool.splice(bi, 1)[0].e);
  }
  return picked;
}

// ---- Learning ----------------------------------------------------------------
const SIGNAL = { save: .09, yes: .04, visit: .04, star5: .16, star4: .08, star3: 0, star2: -.09, star1: -.15, notme: -.1 };
export function learn(events, byId) {
  const L = {}; let n = 0;
  for (const ev of events) {
    const p = byId.get(ev.id), s = SIGNAL[ev.type]; if (!p || !s) continue; n++;
    for (const i in p.t) if (p.t[i] >= .3) L[i] = clamp((L[i] || 0) + s * p.t[i] * (1 - Math.abs(L[i] || 0) / .5), -.45, .45);
  }
  return { delta: L, count: n };
}

// ---- Explaining --------------------------------------------------------------
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const SKY = { clear: 'It’s clear', partly: 'There are some clouds', cloudy: 'It’s overcast', rain: 'It’s raining', storm: 'There’s a storm' };

export function explain(e, ctx, fmt = {}) {
  const { p, f, travel, open } = e, { moment: m, weights: w, profile: u } = ctx, s = [];
  const top = Object.keys(p.t).map(i => [i, (w[i] ?? 0) * p.t[i]]).filter(x => x[1] >= .33 && p.t[x[0]] >= .6 && (u.weights?.[x[0]] || 0) >= .3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => interest(x[0]).enjoy);
  if (e.hits?.length) s.push(`You picked ${list(e.hits.slice(0, 2).map(l => l.say))}.`);
  else if (top.length) s.push(`You enjoy ${list(top)}.`);
  const wx = m.weather, deg = wx?.temp != null && fmt.temp ? ` and ${fmt.temp(wx.temp)}` : '';
  if (wx?.sky && f.weather >= .8) {
    if (p.env === 'in' && (wx.sky === 'rain' || wx.sky === 'storm')) s.push(`${SKY[wx.sky]}, and this is indoors.`);
    else if (p.env === 'out') s.push(`${SKY[wx.sky]}${deg}, which suits being outside.`);
  }
  if (KINDS[p.kind].clock === 'view' && m.toSunset > 0 && m.toSunset < 100) s.push(`Sunset is in ${Math.round(m.toSunset)} minutes.`);
  else if (open.state === 'open' && !open.allDay) s.push(`It’s open until ${clock(open.until)}.`);
  if (p.here) s.push('It’s right by your hotel.');
  else if (p.hotel && p.hotel === u.stay) s.push('It’s where you’re staying.');
  else s.push(`It’s about ${travel.mins} minute${travel.mins === 1 ? '' : 's'} ${travel.mode === 'walk' ? 'on foot' : 'by car'}.`);
  if (f.history != null && f.history > .93) s.push('You rated somewhere similar highly.');
  return s;
}
export function cautions(e, ctx) {
  const { p, open } = e, c = [];
  if (p.reserve === 'required' && !(p.hotel && p.hotel === ctx.profile.stay)) c.push(p.access === 'pass' ? 'Buy a day pass before you go.' : 'You need a reservation.');
  if (open.state === 'closed') c.push(open.opens != null ? `Closed now. Opens ${open.inDays ? (open.inDays === 1 ? 'tomorrow' : { Su: 'Sunday', Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday' }[open.day]) + ' at ' : 'at '}${clock(open.opens)}.` : 'Closed now.');
  else if (open.state === 'open' && open.left < 60) c.push(`Closes in ${Math.round(open.left)} minutes.`);
  else if (open.state === 'unknown' && !p.alwaysOpen && p.kind !== 'park') c.push('Opening hours aren’t listed, so check first.');
  return c;
}

// The short line above each pick. Situation first, then the kind of place.
// Pass the same `used` set for a whole screen and no line appears twice.
export function headline(e, ctx, places = [], used = null) {
  const o = lines(e, ctx, places), l = (used && o.find(x => !used.has(x))) || o[0]; used?.add(l); return l;
}
function lines(e, ctx, places) {
  const { p, travel } = e, m = ctx.moment, h = m.at.h, sky = m.weather?.sky, wet = sky === 'rain' || sky === 'storm', fine = sky === 'clear' || sky === 'partly';
  const c = KINDS[p.kind].clock, part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening', walk = travel.mode === 'walk', out = [], add = (...x) => out.push(...x);
  if (c === 'view' && m.toSunset > 0 && m.toSunset < 100) add('Be here for sunset', 'Catch the last of the light');
  if (wet && p.env === 'in') { if (p.cat === 'cafe') add('Wait out the rain with something warm', 'A dry corner and a drink'); else if (p.cat === 'culture') add('A good place to be while it rains', 'Let the weather pass over'); else add('Dry, and close to what you like', 'Out of the rain'); }
  if (p.kind === 'pool') p.hotel === ctx.profile.stay ? add(fine ? 'You don’t need to leave the hotel' : 'Right where you’re staying') : add('A pool day without the room', 'Borrow another hotel’s pool', 'Swap your beach towel for a lounger');
  if (!p.notable && (p.kind === 'beach' || p.kind === 'viewpoint')) {
    const big = places.filter(q => q.kind === p.kind && q.notable && metres(p, q) < 3500).sort((a, b) => metres(p, a) - metres(p, b))[0];
    if (big) add(`Likely quieter than ${big.name}`);
  }
  if (p.here) add('It’s right outside');
  if (p.kind === 'beach') add(h < 10 ? 'Swim before it gets busy' : fine ? `A good ${part} for the water` : 'Sand and sea, without the glare', 'Bring a towel and stay a while', 'Salt water and nothing to do');
  if (p.kind === 'waterfall') add('Follow the water up the valley', 'Into the green');
  if (c === 'hike') { if (h < 10) add('Go now, while it’s cool'); if ((p.t.views || 0) >= .9) add('Earn the view'); add('Stretch your legs', 'Swap the street for a trail', 'Up into the trees', 'A proper walk'); }
  if (p.kind === 'viewpoint' || p.kind === 'marina') add('Worth it for the view alone', 'Stop, look, take the photo', 'Big view, little effort');
  if (p.kind === 'garden' || p.kind === 'park' || p.kind === 'reserve') add('Green, calm and easy', 'Shade and somewhere to sit', 'Slow down among the plants');
  if (p.cat === 'cafe') add(p.byWater ? 'A stop close to the water' : walk ? 'Within an easy walk' : 'Worth the detour', p.kind === 'sweet' ? 'Something sweet' : `A slow ${part} coffee`, 'A small treat');
  if (p.cat === 'food') { const meal = h >= 16.5 ? 'Dinner' : h >= 10.5 ? 'Lunch' : 'Breakfast'; add(meal + (p.byWater ? ' close to the water' : walk ? ' within an easy walk' : ' worth the drive'), p.cuisine ? `${meal}, and you’re covered` : `Sit down to ${meal.toLowerCase()}`, 'Come hungry'); }
  if (p.kind === 'artwork') add('A short stop on the way');
  if (p.cat === 'culture') add('Get to know the place', 'A look at how it was', 'An hour well spent');
  if (p.cat === 'shop') add('Browse for an hour', 'Wander the shops', 'See what you find');
  if (p.cat === 'fun') add(h > 15 ? 'Tonight’s plan' : 'Something for later', 'Make a night of it');
  if (p.kind === 'zoo' || p.kind === 'aquarium') add('Meet the locals', 'Wildlife, up close');
  if (p.kind === 'boat') add('Get out on the water', 'See the shore from the sea');
  add('Something you can’t do at home');
  return out;
}
