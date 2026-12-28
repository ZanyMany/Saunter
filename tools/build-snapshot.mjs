// Builds data/honolulu.json from a saved Overpass response plus the checked notes.
//   node tools/build-snapshot.mjs path/to/overpass.json
import fs from 'node:fs';
import { metres } from '../src/core/geo.js';
import { normalize, kindOf } from '../src/core/normalize.js';
import { notes, hotelNotes, photos, trailOk } from '../data/honolulu-notes.mjs';
const raw = JSON.parse(fs.readFileSync(process.argv[2] || '../raw/osm.json')), all = { ...notes };
for (const e of raw.elements) if (kindOf(e.tags || {}) === 'hotel') for (const [re, n] of hotelNotes) if (re.test(e.tags.name || '')) all[e.type[0] + e.id] = { ...n, ...all[e.type[0] + e.id] };
// Name the neighbourhood, and use proper ʻokina in Hawaiian names.
const areas = JSON.parse(fs.readFileSync(new URL('../data/honolulu-map.json', import.meta.url))).features.filter(f => f.properties.k === 'area').map(f => ({ n: f.properties.n, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
for (const e of raw.elements) if (e.tags?.name) {
  const q = { lat: e.lat ?? e.center.lat, lon: e.lon ?? e.center.lon }, a = areas.map(x => [metres(x, q), x.n]).sort((x, y) => x[0] - y[0])[0];
  if (a && a[0] < 1600) e.tags._area = a[1];
  e.tags.name = e.tags.name.replace(/(^|\s)['‘](?=[A-ZĀĒĪŌŪ][a-zāēīōū])|(?<=[a-zāēīōū])['‘](?=[aeiouāēīōū])/g, (m, s = '') => s + 'ʻ');
}
let places = normalize(raw.elements, { notes: all });
// Local parks with nothing recorded about them add noise, not ideas.
places = places.filter(p => !(p.kind === 'trail' && !trailOk.test(p.name)) && !(p.kind === 'park' && !p.notable && !p.hours) && !(p.kind === 'store' && !p.hours) && !(p.kind === 'restaurant' && !p.hours && !p.cuisine));
places = places.map(p => Object.fromEntries(Object.entries({ ...p, lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) }).filter(([, v]) => v !== null && v !== false && !(Array.isArray(v) && !v.length))));
const out = { id: 'honolulu', name: 'Honolulu', area: 'Waikīkī to Makapuʻu', tz: 'Pacific/Honolulu', centre: { lat: 21.2769, lon: -157.8268, name: 'Central Waikīkī' }, bounds: [[-157.88, 21.245], [-157.64, 21.345]], taken: (raw.osm3s?.timestamp_osm_base || '').slice(0, 10), photos, places };
fs.writeFileSync(new URL('../data/honolulu.json', import.meta.url), JSON.stringify(out).replace('"places":[', '"places":[\n').replace(/\},\{"id"/g, '},\n{"id"') + '\n');
const c = {}; for (const p of places) c[p.kind] = (c[p.kind] || 0) + 1;
console.log(places.length, c, fs.statSync(new URL('../data/honolulu.json', import.meta.url)).size / 1e3 | 0, 'KB');
