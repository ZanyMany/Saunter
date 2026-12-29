// Live data sources. Each one is a small adapter that returns the app's own shapes,
// so a source can be replaced without touching the engine or the screens.
import { config } from '../config.js';
import { metres } from '../core/geo.js';
import { edgePoints } from '../core/shore.js';

const get = async (url, opt = {}, ms = 12000) => {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
};

// Can this page reach the outside world at all? Some hosts block it.
export async function canGoLive() {
  try { await Promise.any([get(`${config.weather.url}?latitude=0&longitude=0&current=temperature_2m`, {}, 7000), get(config.tiles.url, {}, 7000)]); return true; } catch { return false; }
}

// ---- Weather: Open-Meteo ----
const skyOf = c => c >= 95 ? 'storm' : (c >= 51 && c <= 67) || (c >= 71 && c <= 86) ? 'rain' : c === 3 || c === 45 || c === 48 ? 'cloudy' : c === 2 ? 'partly' : 'clear';
export async function weather({ lat, lon }) {
  const d = await get(`${config.weather.url}?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code,wind_speed_10m,precipitation&hourly=temperature_2m,weather_code,wind_speed_10m&forecast_days=2&timezone=auto&timeformat=unixtime`);
  const row = (t, w, v) => ({ temp: t, sky: skyOf(w), wind: v });
  return { ...row(d.current.temperature_2m, d.current.weather_code, d.current.wind_speed_10m), tz: d.timezone, source: 'live', from: 'Open-Meteo', at: Date.now(),
    hours: d.hourly.time.map((t, i) => ({ t: t * 1000, ...row(d.hourly.temperature_2m[i], d.hourly.weather_code[i], d.hourly.wind_speed_10m[i]) })) };
}

// ---- Finding where someone is: hotels (Photon), towns (Open-Meteo), countries (bundled) ----
let world = null;
export const countries = async () => world ||= await (await fetch(config.world)).json();
const plain = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
const town = (k, [name, lat, lon]) => ({ kind: 'town', name, detail: k.n, lat, lon, cc: k.c });
export const townsIn = k => k.t.slice(0, 14).map(t => town(k, t));
export async function searchLocal(q, cc) { // instant, and still works if the services are down
  const w = await countries(), n = plain(q), begins = t => plain(t).startsWith(n), out = [];
  if (!cc) for (const k of w) if (begins(k.n) || k.c.toLowerCase() === n || k.a.some(begins)) out.push({ kind: 'country', name: k.n, detail: 'Country', cc: k.c });
  for (const k of w) if (!cc || k.c === cc) for (const t of k.t) if (begins(t[0])) out.push(town(k, t));
  return out.slice(0, 6);
}
export async function searchTowns(q, cc) {
  const d = await get(`${config.geocoder.url}?count=6&language=en&name=${encodeURIComponent(q)}${cc ? '&countryCode=' + cc : ''}`, {}, 7000);
  return (d.results || []).filter(r => /^PPL|^ADM|^ISL/.test(r.feature_code || 'PPL')).map(r => ({ kind: 'town', name: r.name, detail: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone, cc: r.country_code }));
}
export async function searchHotels(q, cc, near) {
  const tags = ['hotel', 'resort', 'hostel', 'motel', 'guest_house', 'apartment'].map(t => '&osm_tag=tourism:' + t).join('');
  const d = await get(`${config.hotels.url}/api/?q=${encodeURIComponent(q)}&limit=10&lang=en${tags}${cc ? '&countrycode=' + cc : ''}${near ? `&lat=${near.lat.toFixed(1)}&lon=${near.lon.toFixed(1)}` : ''}`, {}, 7000);
  return (d.features || []).filter(f => f.properties.name).map(({ properties: p, geometry: g }) => ({ kind: 'hotel', id: String(p.osm_type || 'N')[0].toLowerCase() + p.osm_id, name: p.name, detail: [...new Set([p.city || p.district || p.county, p.state, p.country])].filter(Boolean).join(', '), lat: g.coordinates[1], lon: g.coordinates[0], cc: p.countrycode }));
}
export async function townName({ lat, lon }) {
  const p = (await get(`${config.hotels.url}/reverse?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&lang=en`, {}, 5000)).features?.[0]?.properties;
  return p?.city || p?.district || p?.county || p?.name || null;
}

// ---- Places: OpenStreetMap through Overpass, kept on the device for a week ----
const db = () => new Promise((ok, no) => { const r = indexedDB.open('saunter', 1); r.onupgradeneeded = () => r.result.createObjectStore('areas'); r.onsuccess = () => ok(r.result); r.onerror = no; });
const kv = async (mode, f) => { try { const d = await db(); return await new Promise((ok, no) => { const r = f(d.transaction('areas', mode).objectStore('areas')); r.onsuccess = () => ok(r.result); r.onerror = no; }); } catch { return null; } };
export async function places({ lat, lon }, radius = config.places.radius) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)},${radius}`, old = await kv('readonly', s => s.get(key));
  if (old && Date.now() - old.at < config.places.cacheDays * 864e5) return { elements: old.elements, at: old.at };
  const a = `(around:${radius},${lat.toFixed(4)},${lon.toFixed(4)})`, near = `(around:2500,${lat.toFixed(4)},${lon.toFixed(4)})`;
  const q = `[out:json][timeout:40];(
nwr["tourism"~"^(viewpoint|attraction|museum|gallery|aquarium|zoo|artwork|hotel|resort|theme_park)$"]["name"]${a};
nwr["natural"="beach"]["name"]${a};nwr["waterway"="waterfall"]["name"]${a};
nwr["leisure"~"^(park|garden|nature_reserve|marina|beach_resort|water_park)$"]["name"]${a};
nwr["historic"]["name"]["wikidata"]${a};
nwr["amenity"~"^(theatre|cinema|marketplace|nightclub|arts_centre|spa)$"]["name"]${a};
nwr["amenity"~"^(restaurant|cafe|bar|pub|ice_cream)$"]["name"][~"^(opening_hours|cuisine)$"~"."]${near};
nwr["shop"~"^(mall|books|bakery|department_store|gift|second_hand|antiques|art)$"]["name"]${near};
way["leisure"="swimming_pool"]["access"!="private"]${near};
relation["route"="hiking"]["name"]${a};);out center tags 3000;`;
  let err; for (const url of config.places.urls) try {
    const d = await get(url, { method: 'POST', body: new URLSearchParams({ data: q }) }, 40000);
    if (!d.elements?.length && d.remark) throw new Error('the place service timed out');
    await kv('readwrite', s => s.put({ at: Date.now(), elements: d.elements }, key));
    return { elements: d.elements, at: Date.now() };
  } catch (e) { err = e; }
  if (old) return { elements: old.elements, at: old.at, stale: true };
  throw err;
}

// ---- Places, quickly: the names already inside the map tiles ----
// These have no opening hours or websites, but they arrive in a second or two from a
// fast server, so there is something to show while Overpass thinks or if it is busy.
const T = { tourism: ['hotel', 'hostel', 'motel', 'guest_house', 'viewpoint', 'attraction', 'museum', 'gallery', 'artwork', 'zoo', 'aquarium', 'theme_park'], leisure: ['park', 'garden', 'nature_reserve', 'marina', 'water_park', 'swimming_pool'], amenity: ['restaurant', 'cafe', 'bar', 'pub', 'ice_cream', 'theatre', 'cinema', 'nightclub', 'arts_centre', 'marketplace'], shop: ['mall', 'books', 'bakery', 'department_store'], historic: ['castle', 'ruins', 'monument'] };
const keyOf = Object.fromEntries(Object.entries(T).flatMap(([k, l]) => l.map(v => [v, k])));
const N = 2 ** 14, tx = lon => Math.floor((lon + 180) / 360 * N), ty = lat => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N);
let lib = null; const tiles = new Map();
const tools = () => lib ||= Promise.all([import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.4/+esm'), import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm'), get(config.tiles.url)]).then(([v, p, t]) => ({ VectorTile: v.VectorTile, Pbf: p.default || p.Pbf || p.PbfReader, tpl: t.tiles[0] })).catch(e => { lib = null; throw e; });
function tile(a, b) { // one map tile, downloaded once
  const k = a + '/' + b; if (!tiles.has(k)) { const j = (async () => { const { VectorTile, Pbf, tpl } = await tools(), q = await fetch(tpl.replace('{z}', 14).replace('{x}', a).replace('{y}', b), { signal: AbortSignal.timeout(12000) }); if (!q.ok) throw new Error('tile ' + q.status); return new VectorTile(new Pbf(new Uint8Array(await q.arrayBuffer()))); })(); j.catch(() => tiles.delete(k)); tiles.set(k, j); if (tiles.size > 90) tiles.delete(tiles.keys().next().value); }
  return tiles.get(k);
}
// The shapes around a point, for the small map shown when a place has no photo.
const ROAD = { motorway: 'hwy', trunk: 'hwy', primary: 'main', secondary: 'main', tertiary: 'mid', minor: 'st', path: 'path' }, LAND = { wood: 'wood', grass: 'grass', sand: 'sand' }, shapes = new WeakMap();
export async function around(lat, lon, dx, dy) {
  const out = []; for (let a = tx(lon - dx); a <= tx(lon + dx); a++) for (let b = ty(lat + dy); b <= ty(lat - dy); b++) {
    const t = await tile(a, b).catch(() => null); if (!t) continue;
    if (!shapes.has(t)) { const l = []; for (const [name, kind] of [['landcover', p => LAND[p.class]], ['park', () => 'grass'], ['water', p => p.class === 'swimming_pool' ? 'pool' : 'water'], ['building', () => 'bldg'], ['transportation', p => p.subclass === 'footway' ? null : ROAD[p.class]]]) { const L = t.layers[name]; if (L) for (let i = 0; i < L.length; i++) { const f = L.feature(i), k = kind(f.properties); if (k && f.type !== 1) l.push({ k, f, a, b }); } } shapes.set(t, l); }
    out.push(...shapes.get(t));
  }
  return out;
}
// Every bit of beach sand around a point, taken from the map tiles.
export async function sand({ lat, lon }) {
  const x = tx(lon), y = ty(lat), rings = [];
  await Promise.allSettled([-1, 0, 1].flatMap(i => [-1, 0, 1].map(async j => {
    const a = x + i, b = y + j, l = (await tile(a, b)).layers.landcover; if (!l) return;
    for (let k = 0; k < l.length; k++) { const f = l.feature(k); if (f.properties.subclass !== 'beach') continue; const e = f.extent * N; for (const r of f.loadGeometry()) rings.push(r.map(q => [(a * f.extent + q.x) / e * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (b * f.extent + q.y) / e))) * 180 / Math.PI])); }
  })));
  return edgePoints(rings);
}
export async function quickPlaces({ lat, lon }) {
  await tools(); const n = N, x = tx(lon), y = ty(lat), jobs = [], seen = new Map();
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) jobs.push([((x + i) % n + n) % n, y + j]);
  const done = await Promise.allSettled(jobs.map(async ([a, b]) => {
    const l = (await tile(a, b)).layers.poi; if (!l) return;
    for (let k = 0; k < l.length; k++) {
      const f = l.feature(k), p = f.properties, v = p.subclass === 'hostel' ? 'hotel' : p.subclass, key = keyOf[v]; if (!key || (!p.name && v !== 'swimming_pool')) continue;
      const id = f.id ? Math.floor(f.id / 10) : a * 1e6 + b * 100 + k, type = ['node', 'node', 'way', 'relation'][f.id % 10] || 'node'; if (seen.has(type + id)) continue;
      const [lo, la] = f.toGeoJSON(a, b, 14).geometry.coordinates; if (typeof lo !== 'number') continue;
      seen.set(type + id, { type, id, lat: la, lon: lo, tags: { ...(p.name ? { name: p.name } : {}), ...(p.name_en && p.name_en !== p.name ? { 'name:en': p.name_en } : {}), [key]: v } });
    }
  }));
  if (done.every(d => d.status === 'rejected')) throw new Error('map tiles unavailable');
  // Big cities have thousands of cafés. Keep the nearest of each kind.
  const c = {}; return { at: Date.now(), elements: [...seen.values()].map(e => [metres({ lat, lon }, e), e]).sort((a, b) => a[0] - b[0]).filter(([, e]) => { const k = Object.values(e.tags).at(-1); return (c[k] = (c[k] || 0) + 1) <= (k === 'swimming_pool' ? 600 : 160); }).map(x => x[1]) };
}

// ---- Travel time: OSRM ----
export async function route(from, to, mode) {
  const d = await get(`${mode === 'walk' ? config.routing.foot : config.routing.car}${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`, {}, 8000);
  return Math.max(1, Math.round(d.routes[0].duration / 60)) + (mode === 'walk' ? 0 : 4);
}

// ---- Photos: Wikimedia Commons, taken close to the place ----
const strip = s => { const d = new DOMParser().parseFromString(s || '', 'text/html'); return d.body.textContent.trim(); };
const memo = new Map();
export function photos(p) {
  if (!memo.has(p.id)) memo.set(p.id, (async () => {
    const d = await get(`${config.photos.url}?action=query&format=json&origin=*&generator=geosearch&ggsnamespace=6&ggsradius=180&ggslimit=8&ggscoord=${p.lat}|${p.lon}&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=960&iiextmetadatafilter=Artist|LicenseShortName`);
    return Object.values(d.query?.pages || {}).map(x => ({ x, i: x.imageinfo?.[0] })).filter(({ i }) => i && i.mime === 'image/jpeg' && i.extmetadata?.LicenseShortName)
      .map(({ x, i }) => ({ url: i.thumburl, who: strip(i.extmetadata.Artist?.value).slice(0, 60) || 'Unknown', lic: i.extmetadata.LicenseShortName.value, page: i.descriptionurl, cap: x.title.replace(/^File:|\.\w+$/g, ''), near: true }));
  })().catch(() => []));
  return memo.get(p.id);
}

// ---- Ratings and reviews: Google Places (New). Only runs with a key. ----
// Google's terms: do not store this, credit Google and the review authors, and never
// draw it on a map that isn't Google's. So it appears on the place page only.
// The key stays in this browser. It is never saved with the profile or sent anywhere but Google.
export const googleKey = () => { try { return config.googlePlacesKey || localStorage.getItem('saunter.gkey') || ''; } catch { return config.googlePlacesKey; } };
export const setGoogleKey = k => { try { k ? localStorage.setItem('saunter.gkey', k) : localStorage.removeItem('saunter.gkey'); } catch { /* private mode */ } };
export async function google(p) {
  const key = googleKey(); if (!key) return null;
  const f = ['id', 'location', 'displayName', 'rating', 'userRatingCount', 'priceLevel', 'currentOpeningHours.openNow', 'currentOpeningHours.weekdayDescriptions', 'reservable', 'reviews', 'googleMapsUri', 'editorialSummary', 'photos'].map(x => 'places.' + x).join();
  const d = await get('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': f },
    body: JSON.stringify({ textQuery: p.name, pageSize: 1, locationBias: { circle: { center: { latitude: p.lat, longitude: p.lon }, radius: 250 } } }) });
  const g = d.places?.[0]; if (!g || (g.location && metres(p, { lat: g.location.latitude, lon: g.location.longitude }) > 300)) return null; // a different place with the same name
  const ph = g.photos?.[0], by = ph?.authorAttributions?.[0];
  return { rating: g.rating, count: g.userRatingCount, price: g.priceLevel, openNow: g.currentOpeningHours?.openNow, week: g.currentOpeningHours?.weekdayDescriptions, reservable: g.reservable, summary: g.editorialSummary?.text, url: g.googleMapsUri,
    photo: ph ? { url: `https://places.googleapis.com/v1/${ph.name}/media?maxWidthPx=800&key=${encodeURIComponent(key)}`, who: by?.displayName || 'Google user' } : null,
    reviews: (g.reviews || []).slice(0, 3).map(r => ({ who: r.authorAttribution?.displayName, link: r.authorAttribution?.uri, stars: r.rating, text: r.text?.text, when: r.relativePublishTimeDescription })) };
}
