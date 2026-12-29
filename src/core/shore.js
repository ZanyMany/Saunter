// Where the sand actually is. A beach on the map is one point in its middle, which can be
// a long way from the stretch outside someone's hotel. This moves each beach to its nearest
// bit of sand, and spots when a hotel is on the beach.
import { metres } from './geo.js';
export function snapBeaches(list, from, sand, hotel = null) {
  if (!sand?.length) return list;
  const named = list.filter(p => p.kind === 'beach'), near = new Map(); let mine = null;
  for (const q of sand) {
    let b = null, d = 1500; for (const p of named) { const m = metres(p, q); if (m < d) { d = m; b = p; } }
    const f = metres(from, q); if (b && f < (near.get(b)?.f ?? 1e9)) near.set(b, { f, q });
    if (hotel) { const g = metres(hotel, q); if (g < (mine?.g ?? 230)) mine = { g, q, b }; }
  }
  const out = list.map(p => { const n = near.get(p), here = !!mine && mine.b === p; return n && n.f < metres(from, p) ? { ...p, lat: n.q.lat, lon: n.q.lon, here } : here ? { ...p, here } : p; });
  if (mine && !mine.b) out.push({ id: 'shore:' + hotel.id, name: `The beach by ${hotel.name}`, kind: 'beach', cat: 'beach', lat: mine.q.lat, lon: mine.q.lon, env: 'out', mins: 120, cost: 0, costFrom: 'estimate', busy: .45, notable: false, brand: false, here: true, alwaysOpen: true, facts: 1, photos: [], sources: [], desc: 'The stretch of sand closest to your hotel.', caution: 'Check surf and lifeguard conditions before you swim.', t: { swim: 1, relax: .9, views: .65, photo: .3, nature: .3 } });
  return out;
}
// Points along the edges of beach shapes, close enough together to measure from.
export function edgePoints(rings, step = 40) {
  const out = []; for (const r of rings) for (let i = 1; i < r.length; i++) { const a = { lon: r[i - 1][0], lat: r[i - 1][1] }, b = { lon: r[i][0], lat: r[i][1] }, n = Math.min(40, Math.max(1, Math.ceil(metres(a, b) / step))); for (let k = 0; k < n; k++) out.push({ lat: a.lat + (b.lat - a.lat) * k / n, lon: a.lon + (b.lon - a.lon) * k / n }); }
  return out;
}
