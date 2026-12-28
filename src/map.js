// The map. MapLibre draws it either from the bundled Honolulu data or, when the page
// can reach the internet, from OpenFreeMap tiles anywhere in the world.
import { config } from './config.js';
import { icon } from './ui/bits.js';
const LIGHT = { land: '#f3f1ee', water: '#a9d6e5', pool: '#6fc3de', wood: '#c9ddbd', grass: '#dbe8cd', sand: '#f6e3b4', bldg: '#e4dfda', st: '#ffffff', mid: '#ffffff', main: '#ffffff', hwy: '#f3cdb8', path: '#b9a896', text: '#5b5262', halo: '#f7f5f2', dot: '#8a7f91' };
const DARK = { land: '#221c29', water: '#16384a', pool: '#2a6f8b', wood: '#25352b', grass: '#28362c', sand: '#4d4430', bldg: '#2f2838', st: '#3a3244', mid: '#443b50', main: '#51465f', hwy: '#6a4a47', path: '#5d5267', text: '#c9bfd2', halo: '#1a1520', dot: '#8f849c' };
export const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const Z = (a, b, c, d) => ['interpolate', ['exponential', 1.5], ['zoom'], a, b, c, d];

function style(live) {
  const c = dark() ? DARK : LIGHT, src = live ? 'omt' : 'base', L = [];
  const sel = live ? { water: ['water', ['!=', ['get', 'class'], 'swimming_pool']], pool: ['water', ['==', ['get', 'class'], 'swimming_pool']], wood: ['landcover', ['==', ['get', 'class'], 'wood']], grass: ['landcover', ['==', ['get', 'class'], 'grass']], sand: ['landcover', ['==', ['get', 'class'], 'sand']], bldg: ['building'], path: ['transportation', ['all', ['==', ['get', 'class'], 'path'], ['!=', ['get', 'subclass'], 'footway']]], st: ['transportation', ['==', ['get', 'class'], 'minor']], mid: ['transportation', ['==', ['get', 'class'], 'tertiary']], main: ['transportation', ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]]], hwy: ['transportation', ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]] } : null;
  const lay = (k, type, paint, more = {}) => { const [sl, f] = live ? sel[k] : [null, ['==', ['get', 'k'], k]]; L.push({ id: k, type, source: src, ...(sl ? { 'source-layer': sl } : {}), ...(f ? { filter: f } : {}), paint, ...more }); };
  L.push({ id: 'bg', type: 'background', paint: { 'background-color': c.land } });
  for (const k of ['grass', 'wood', 'sand', 'water', 'pool']) lay(k, 'fill', { 'fill-color': c[k] });
  lay('bldg', 'fill', { 'fill-color': c.bldg }, { minzoom: 14 });
  const round = { layout: { 'line-cap': 'round', 'line-join': 'round' } };
  lay('path', 'line', { 'line-color': c.path, 'line-width': Z(12, .5, 18, 3), 'line-dasharray': [2, 1.6] }, { minzoom: 12.5 });
  lay('st', 'line', { 'line-color': c.st, 'line-width': Z(12, .4, 18, 12) }, { minzoom: 12, ...round });
  lay('mid', 'line', { 'line-color': c.mid, 'line-width': Z(11, .6, 18, 16) }, round); lay('main', 'line', { 'line-color': c.main, 'line-width': Z(10, .8, 18, 22) }, round); lay('hwy', 'line', { 'line-color': c.hwy, 'line-width': Z(9, 1, 18, 26) }, round);
  const txt = (id, extra, layout, minzoom = 0) => L.push({ id, type: 'symbol', source: src, minzoom, ...extra, layout: { 'text-font': [live ? 'Noto Sans Regular' : 'Figtree'], ...layout }, paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } });
  txt('names', live ? { 'source-layer': 'transportation_name' } : { filter: ['==', ['get', 'k'], 'name'] }, { 'symbol-placement': 'line', 'text-field': ['get', live ? 'name' : 'n'], 'text-size': 11.5 }, 14);
  txt('areas', live ? { 'source-layer': 'place' } : { filter: ['==', ['get', 'k'], 'area'] }, { 'text-field': ['get', live ? 'name' : 'n'], 'text-size': 13, 'text-max-width': 7 }, 11);
  return { version: 8, ...(live ? { glyphs: config.tiles.glyphs } : {}), sources: { [src]: live ? { type: 'vector', url: config.tiles.url, attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>' } : { type: 'geojson', data: baseData } }, layers: L };
}
let baseData = null;
export async function loadBase() { baseData ||= await (await fetch(config.snapshotMap)).json(); return baseData; }

export class Atlas {
  constructor(el, { centre, live, bounds, onPick, onMove, onHold }) {
    Object.assign(this, { el, live, onPick }); this.pins = new Map();
    const m = this.m = new maplibregl.Map({ container: el, style: style(live), center: [centre.lon, centre.lat], zoom: 13.6, minZoom: live ? 3 : 10.6, maxZoom: 18.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, ...(live || !bounds ? {} : { maxBounds: [[bounds[0][0] - .02, bounds[0][1] - .03], [bounds[1][0] + .02, bounds[1][1] + .02]] }) });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: (live ? '' : '<a href="https://www.openmaptiles.org/">© OpenMapTiles</a> ') + '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>' }), 'bottom-left');
    m.on('load', () => { this.dots(this._dots || []); this.ready = true; });
    m.on('click', e => { const f = m.getLayer('dots') && m.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['dots'] })[0]; if (f) onPick(f.properties.id); });
    m.on('moveend', e => e.originalEvent && onMove?.(m.getBounds()));
    let t; m.on('touchstart', e => { if (e.points?.length > 1) return clearTimeout(t); t = setTimeout(() => onHold?.(e.lngLat), 650); }); for (const x of ['touchend', 'touchmove', 'drag']) m.on(x, () => clearTimeout(t)); m.on('contextmenu', e => onHold?.(e.lngLat));
    this.obs = new MutationObserver(() => this.restyle()); this.obs.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    this.mq = matchMedia('(prefers-color-scheme: dark)'); this.mq.addEventListener('change', this._rs = () => this.restyle());
  }
  restyle() { this.m.setStyle(style(this.live)); this.m.once('styledata', () => this.dots(this._dots || [])); }
  dots(places) {
    this._dots = places; const m = this.m; if (!m.isStyleLoaded() && !m.getSource('dots')) { m.once('idle', () => this.dots(this._dots)); return; }
    const data = { type: 'FeatureCollection', features: places.map(p => ({ type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })) };
    if (m.getSource('dots')) m.getSource('dots').setData(data);
    else { m.addSource('dots', { type: 'geojson', data }); m.addLayer({ id: 'dots', type: 'circle', source: 'dots', minzoom: 12.5, paint: { 'circle-radius': Z(12, 1.6, 17, 5), 'circle-color': (dark() ? DARK : LIGHT).dot, 'circle-stroke-color': (dark() ? DARK : LIGHT).halo, 'circle-stroke-width': 1 } }); }
  }
  setPins(places, active) {
    const keep = new Set(places.map(p => p.id));
    for (const [id, k] of this.pins) if (!keep.has(id)) { k.remove(); this.pins.delete(id); }
    for (const p of places) if (!this.pins.has(p.id)) {
      const b = document.createElement('button'); b.className = 'pin c-' + p.cat; b.innerHTML = icon(p.cat); b.setAttribute('aria-label', p.name); b.type = 'button';
      b.addEventListener('click', e => { e.stopPropagation(); this.onPick(p.id); });
      this.pins.set(p.id, new maplibregl.Marker({ element: b, anchor: 'center' }).setLngLat([p.lon, p.lat]).addTo(this.m));
    }
    this.activate(active);
  }
  activate(id) { for (const [k, v] of this.pins) { const e = v.getElement(); e.classList.toggle('on', k === id); e.style.zIndex = k === id ? 5 : ''; } }
  you(pos) { if (!this.me) { const d = document.createElement('div'); d.className = 'you'; d.title = 'You start here'; this.me = new maplibregl.Marker({ element: d }); } this.me.setLngLat([pos.lon, pos.lat]).addTo(this.m); }
  fly(p, zoom) { this.m.easeTo({ center: [p.lon, p.lat], zoom: Math.max(zoom || 0, this.m.getZoom()), offset: [0, innerWidth < 900 ? -70 : 0], duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 }); }
  frame(places) { if (!places.length) return; const b = new maplibregl.LngLatBounds(); for (const p of places) b.extend([p.lon, p.lat]); this.m.fitBounds(b, { padding: innerWidth < 900 ? { top: 150, bottom: 250, left: 40, right: 40 } : 70, maxZoom: 15.5, duration: 0 }); }
  destroy() { this.obs.disconnect(); this.mq.removeEventListener('change', this._rs); this.m.remove(); }
}

// A small real map of where a place sits, used when there is no licensed photo of it.
let grid = null;
function index(d) { grid = d.features.filter(f => f.properties.k !== 'name' && f.geometry.type !== 'Point').map(f => { let a = 999, b = 999, c = -999, e = -999; const w = q => { if (typeof q[0] === 'number') { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); e = Math.max(e, q[1]); } else q.forEach(w); }; w(f.geometry.coordinates); return { k: f.properties.k, g: f.geometry, a, b, c, e }; }); }
export function plate(cv, lat, lon, span = .0062) {
  if (!baseData) return false; if (!grid) index(baseData);
  return sketch(cv, lat, lon, span, grid);
}
// The same small map, drawn from live tiles anywhere in the world.
export function livePlate(cv, lat, lon, span, shapes) {
  const Z = 2 ** 14, g = shapes.map(({ k, f, a, b }) => { const e = f.extent * Z, c = f.loadGeometry().map(r => r.map(q => [(a * f.extent + q.x) / e * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (b * f.extent + q.y) / e))) * 180 / Math.PI])); return { k, r: c, a: -999, b: -999, c: 999, e: 999 }; });
  return sketch(cv, lat, lon, span, g);
}
function sketch(cv, lat, lon, span, grid) {
  const r = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth * r, H = cv.clientHeight * r; if (!W || !H) return false; cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), c = dark() ? DARK : LIGHT, s = Math.max(W, H) / span, cy = Math.cos(lat * Math.PI / 180), X = q => W / 2 + (q - lon) * s, Y = q => H / 2 - (q - lat) * s / cy;
  const dx = W / 2 / s, dy = H / 2 / s * cy, vis = grid.filter(f => f.c > lon - dx && f.a < lon + dx && f.e > lat - dy && f.b < lat + dy); if (!vis.length) return false;
  x.fillStyle = c.land; x.fillRect(0, 0, W, H);
  const ring = p => p.forEach((q, i) => i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1])));
  for (const k of ['grass', 'wood', 'sand', 'water', 'pool', 'bldg']) { x.fillStyle = c[k]; for (const f of vis) if (f.k === k) { x.beginPath(); (f.r || f.g.coordinates).forEach(ring); x.fill('evenodd'); } }
  x.lineCap = x.lineJoin = 'round';
  for (const [k, w] of [['path', 1], ['st', 3.4], ['mid', 5], ['main', 6.5], ['hwy', 8]]) { x.strokeStyle = c[k]; x.lineWidth = w * r; for (const f of vis) if (f.k === k) { x.beginPath(); f.r ? f.r.forEach(ring) : ring(f.g.coordinates); x.stroke(); } }
  return true;
}
