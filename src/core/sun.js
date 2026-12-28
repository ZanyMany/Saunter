// Sun position from date and place (NOAA approximation, good to about a minute).
const rad = Math.PI / 180;
function calc(date, lat, lon) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + .98560028 * d) * rad, q = 280.459 + .98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, e = (23.439 - .00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = ((gmst * 15 + lon) * rad - ra);
  return { alt: Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad };
}
export const sunAltitude = (date, lat, lon) => calc(date, lat, lon).alt;
// Sunrise and sunset around a given moment: scan for the horizon crossing, then bisect.
export function sunTimes(date, lat, lon) {
  const out = { rise: null, set: null }, noon = solarNoon(date, lat, lon), H = 3600e3;
  const cross = (a, b) => { // altitude passes -0.833 between a and b
    const fa = calc(new Date(a), lat, lon).alt + .833, fb = calc(new Date(b), lat, lon).alt + .833;
    if (fa * fb > 0) return null;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; (calc(new Date(m), lat, lon).alt + .833) * fa > 0 ? a = m : b = m; }
    return new Date(b);
  };
  out.rise = cross(noon - 12 * H, noon); out.set = cross(noon, noon + 12 * H);
  return out;
}
function solarNoon(date, lat, lon) {
  const t = date.getTime(); let best = t, top = -99;
  for (let m = -720; m <= 720; m += 5) { const a = calc(new Date(t + m * 6e4), lat, lon).alt; if (a > top) { top = a; best = t + m * 6e4; } }
  return best;
}
export function phase(date, lat, lon) {
  const a = sunAltitude(date, lat, lon);
  return a > 9 ? 'day' : a > -0.8 ? 'golden' : a > -8 ? 'dusk' : 'night';
}
