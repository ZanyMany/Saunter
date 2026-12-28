const R = 6371000, rad = Math.PI / 180;
export function metres(a, b) {
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// Travel estimate used until a routing service answers. Streets are longer than
// straight lines, so distance is stretched; driving includes parking.
export function estimateTrip(from, to) {
  const m = metres(from, to);
  const walkM = m * 1.28, roadM = m * 1.42;
  const kmh = roadM < 3000 ? 20 : roadM < 9000 ? 29 : 42;
  return { metres: Math.round(m), walk: Math.max(1, Math.round(walkM / 78)), drive: Math.max(3, Math.round(roadM / 1000 / kmh * 60 + 4)), source: 'estimate' };
}
