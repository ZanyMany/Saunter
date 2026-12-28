// Small building blocks. `html` escapes every value unless it is already html.
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const nm = s => String(s).replace(/ʻ/g, '‘'); // the heading font has no ʻokina; this glyph looks the same
export const raw = s => new Raw(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const one = v => v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(one).join('') : esc(v);
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? one(v[i]) : ''), ''));

const P = {
  beach: '<path d="M3 20h18M12 20 9.5 9.5M4 11.5C5 6.5 10 4 15 6.2c-3 .3-8 2.300-11 5.300ZM15 6.200c3.500 1.500 5 5 4 8.300-1.200-3.600-2.700-6.600-4-8.300Z"/>',
  pool: '<path d="M3 17c1.500 0 1.500 1.200 3 1.200S7.500 17 9 17s1.500 1.200 3 1.200S13.500 17 15 17s1.500 1.200 3 1.200S19.500 17 21 17M8 14.500V6a2 2 0 0 1 4 0M16 14.500V6a2 2 0 0 1 4 0M8 10.500h8"/>',
  view: '<path d="M2.500 19 9 7.500l4 7 2-3.200L21.500 19ZM17 6.500a1.800 1.800 0 1 0 0-.010Z"/>',
  nature: '<path d="M12 21v-8M12 15C7 15 4.500 11.500 5 6c5 .2 7.500 3 7 9ZM12 13c.2-4 2.500-6.500 7-6.500 0 4.500-2.500 7-7 6.500Z"/>',
  food: '<path d="M7 3v7M4.500 3v4.500a2.500 2.500 0 0 0 5 0V3M7 10v11M17 21v-7M17 14c-2.500 0-3-2.500-3-5 0-3.500 1.500-6 3-6Z"/>',
  cafe: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4ZM16 10.500h1.500a2.300 2.300 0 0 1 0 4.600H16M8.500 3v2.500M12.500 3v2.500"/>',
  culture: '<path d="M4 20h16M5.500 17.500v-7M10 17.500v-7M14 17.500v-7M18.500 17.500v-7M4 8.500 12 4l8 4.500Z"/>',
  shop: '<path d="M5.500 8h13l1 12h-15ZM9 10.500V7a3 3 0 0 1 6 0v3.500"/>',
  fun: '<path d="M4 7.500h16v3a1.800 1.800 0 0 0 0 3.500v3H4v-3a1.800 1.800 0 0 0 0-3.500ZM14.500 8v1.500M14.500 11.500V13M14.500 15v1.500"/>',
  do: '<path d="M12 3v11H5.500ZM14 6.500c2 1.500 3.500 4.300 4 7.500h-4ZM3.500 17h17c-1 2.300-2.500 3.500-5 3.500h-7c-2.500 0-4-1.200-5-3.500Z"/>',
  heart: '<path d="M12 20S4 15 4 9.300C4 6.500 6 5 8 5c1.800 0 3.200 1 4 2.600C12.800 6 14.200 5 16 5c2 0 4 1.500 4 4.300C20 15 12 20 12 20Z"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>', search: '<path d="M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 20 20"/>',
  tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 9.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400ZM9 19.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z"/>',
  sun: '<path d="M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>',
  map: '<path d="m3.500 6.500 5.500-2 6 2 5.500-2v13l-5.500 2-6-2-5.500 2ZM9 4.500v13M15 6.500v13"/>',
  bed: '<path d="M3 19V6M3 15.500h18V19M21 15.500V13a3 3 0 0 0-3-3h-7v5.500M7 12.800a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600Z"/>',
  user: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20c.7-3.800 3.600-5.500 7.500-5.500s6.800 1.700 7.500 5.500"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', star: '<path d="m12 3.800 2.500 5.300 5.800.7-4.300 4 1.100 5.800L12 16.800l-5.100 2.800L8 13.800l-4.300-4 5.800-.7Z"/>',
  again: '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4h-4"/>', left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>',
  walk: '<path d="M13 5.500a1.600 1.600 0 1 0 0-3.200 1.600 1.600 0 0 0 0 3.200ZM8 21l2.500-6-.5-5.500-3 1.800V14M10 9.500 12.500 8l2 3 3 1M10.500 15l3 2 1 4"/>',
  car: '<path d="M4 16.500v-4l2-5.500h12l2 5.500v4ZM4 12.500h16M6.500 16.500V19M17.500 16.500V19M7.500 14.500h.010M16.500 14.500h.010"/>',
  clock: '<path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 7.500V12l3 2"/>', ticket: '<path d="M4 7.500h16v3a1.800 1.800 0 0 0 0 3.500v3H4v-3a1.800 1.800 0 0 0 0-3.500Z"/>',
  pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11ZM12 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600Z"/>',
  info: '<path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 11v5M12 8h.010"/>', key: '<path d="M8 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM11.500 12H20v3M16.500 12v2.500"/>', plus: '<path d="M12 5v14M5 12h14"/>',
};
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.pin}</svg>`;
export const ic = (n, cls) => raw(icon(n, cls));
export const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;
export const link = (url, text) => safeUrl(url) ? html`<a href="${url}" target="_blank" rel="noopener">${text}</a>` : html`${text}`;
let tt; export function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
