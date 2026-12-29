// How a place is shown: pictures, facts, cards.
import { html, ic, nm, raw } from './bits.js';
import { A, wx, units } from '../app.js';
import { S } from '../store.js';
import { explain, headline, cautions } from '../core/engine.js';
import { highlights } from '../core/deck.js';
import { COST_WORDS, KINDS } from '../core/taxonomy.js';
import { clock } from '../core/hours.js';

export const temp = c => units() === 'us' ? `${Math.round(c * 9 / 5 + 32)}°F` : `${Math.round(c)}°C`;
export const dist = m => units() === 'us' ? (m < 320 ? `${Math.round(m * 3.281 / 50) * 50} ft` : `${(m / 1609).toFixed(m < 16090 ? 1 : 0)} mi`) : m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
export const tripText = t => t.mode === 'walk' ? `${t.mins} min walk` : `${t.mins} min drive`;
const mine = p => !!p.hotel && p.hotel === S.profile.stay;
export const costText = p => mine(p) ? 'Included with your stay' : p.dayPass ? `Day pass from $${p.dayPass.from}` : p.costFrom === 'guest' ? 'Included for guests' : p.cost == null ? 'Price not listed' : p.costFrom === 'listed' || p.cost === 0 ? COST_WORDS[p.cost] : `Usually ${COST_WORDS[p.cost].toLowerCase()}`;
export const openText = o => o.state === 'open' ? (o.allDay ? 'Open 24 hours' : `Open until ${clock(o.until)}`) : o.state === 'closed' ? 'Closed now' : null;

export function access(p) {
  if (mine(p)) return { k: 'open', name: 'Yours to use', note: 'Hotels normally include the pool for guests. Ask about hours, towels and any resort fee.' };
  if (p.access === 'pass') return { k: 'pass', name: `Day pass from $${p.dayPass.from}`, note: 'Non-guests can buy access. Prices change by date, so check before you go.' };
  if (p.access === 'guests') return { k: 'guests', name: 'Hotel guests only', note: p.accessFrom === 'listed' ? 'Listed as for guests on OpenStreetMap.' : 'Assumed, because most hotels keep their pool for guests. Ask the hotel if you’re not staying there.' };
  if (p.access === 'customers') return { k: 'guests', name: 'For customers', note: 'Listed as for customers on OpenStreetMap.' };
  if (p.reserve === 'required') return { k: 'pass', name: 'Needs a reservation', note: p.price || 'Book before you go.' };
  return { k: 'open', name: 'Open to the public', note: p.access === 'yes' ? 'Listed as public on OpenStreetMap.' : 'Nothing on the map suggests access is restricted.' };
}
export const badge = p => { const a = access(p); return html`<span class="badge ${a.k}">${a.name}</span>`; };

// A licensed photo if there is one, otherwise a small real map of the spot.
export function pic(p, cls = '', big = false) {
  const k = p.photos?.[0], c = k && A.db.photos?.[k];
  if (c) return html`<div class="pic ${cls}"><img src="photos/${k}.jpg" alt="${c.cap}" loading="${big ? 'eager' : 'lazy'}" decoding="async">${big ? html`<span class="by">Photo: ${c.who}, ${c.lic}</span>` : ''}</div>`;
  return html`<div class="pic plate c-${p.cat} ${cls}" ${['food', 'cafe', 'fun'].includes(p.cat) ? '' : raw(`data-live="${p.id}"`)}><canvas data-lat="${p.lat}" data-lon="${p.lon}" data-span="${p.cat === 'nature' && p.kind !== 'park' ? .022 : .0062}"></canvas><span class="spot">${ic(p.cat)}</span></div>`;
}
export const heart = p => { const on = S.log[p.id]?.saved; return html`<button class="ib heart ${on ? 'on' : ''}" data-act="save" data-id="${p.id}" aria-pressed="${!!on}" aria-label="${on ? 'Remove from saved' : 'Save'} ${p.name}">${ic('heart')}</button>`; };
export function facts(e) {
  const o = openText(e.open);
  return html`<ul class="facts"><li>${ic(e.travel.mode === 'walk' ? 'walk' : 'car')}${tripText(e.travel)}</li>${o ? html`<li class="${e.open.state === 'closed' ? 'shut' : ''}">${ic('clock')}${o}</li>` : ''}<li>${ic('ticket')}${costText(e.p)}</li></ul>`;
}
const stars = g => g?.rating ? html`<b class="gr">${ic('star')}${g.rating} <span>(${(g.count || 0).toLocaleString()}) Google Maps</span></b>` : '';
const money = g => ({ PRICE_LEVEL_INEXPENSIVE: '$', PRICE_LEVEL_MODERATE: '$$', PRICE_LEVEL_EXPENSIVE: '$$$', PRICE_LEVEL_VERY_EXPENSIVE: '$$$$' })[g?.price];
const what = p => p.cuisine && (p.cat === 'food' || p.cat === 'cafe') ? p.cuisine[0].toUpperCase() + p.cuisine.slice(1) : KINDS[p.kind].label;
// One line of the scrolling list. A picture only when there's a real photo of the place.
export function listItem(e, ctx, yes) {
  const p = e.p, g = A.gr[p.id], o = openText(e.open), hl = highlights(e, ctx).slice(0, 4), shot = g?.photo ? html`<img src="${g.photo.url}" alt="" loading="lazy"><span class="by">Photo: ${g.photo.who}, Google Maps</span>` : A.db.photos?.[p.photos?.[0]] ? html`<img src="photos/${p.photos[0]}.jpg" alt="" loading="lazy"><span class="by">Photo: ${A.db.photos[p.photos[0]].who}, ${A.db.photos[p.photos[0]].lic}</span>` : '';
  return html`<article class="li ${yes ? 'yep' : ''}" data-row="${p.id}">${shot ? html`<div class="pic">${shot}</div>` : ''}<button class="lmain" data-act="open" data-id="${p.id}"><h3>${nm(p.name)}</h3><p class="kind">${what(p)}${stars(g)}</p><p class="lf">${[tripText(e.travel), o, money(g) || costText(p)].filter(Boolean).join(', ')}</p>${hl.length ? html`<ul class="hl">${hl.map(h => html`<li>${h}</li>`)}</ul>` : ''}</button>
    <div class="lyn"><button class="n" data-act="lno" data-id="${p.id}" aria-label="No to ${p.name}">${ic('x')}</button><button class="y" data-act="lyes" data-id="${p.id}" aria-pressed="${yes}" aria-label="Yes to ${p.name}">${ic('check')}</button></div></article>`;
}
// One card of the yes/no deck: a picture, the name, and what someone needs to decide.
export function card(e, ctx, used) {
  const p = e.p, g = A.gr[p.id], hl = highlights(e, ctx), o = openText(e.open), c = cautions(e, ctx).filter(x => !/hours aren/.test(x));
  // Travel time and hours are already on the card, so only a reason that adds something is worth a line.
  const why = explain(e, ctx, { temp }).find(x => !/^It’s (about|open)/.test(x)), eat = p.cat === 'food' || p.cat === 'cafe', say = e.wild ? `Not your usual, but it’s ${e.travel.mode === 'walk' ? 'an easy walk' : 'an easy drive'}${p.notable ? ' and well known' : ''}.` : [eat ? /\s/.test(p.desc || '') && p.desc : nm(headline(e, ctx, A.places, used)) + '.', why].filter(Boolean).join(' ');
  return html`<article class="card" data-id="${p.id}"><button class="hit" data-act="open" data-id="${p.id}" aria-label="More about ${p.name}">${g?.photo ? html`<div class="pic"><img src="${g.photo.url}" alt="${p.name}" draggable="false"><span class="by">Photo: ${g.photo.who}, Google Maps</span></div>` : pic(p, '', true)}${e.wild ? html`<span class="flag">Something different</span>` : ''}</button>
    <div class="body"><h2>${nm(p.name)}</h2><p class="kind">${what(p)}${stars(g)}</p>
    <ul class="facts"><li>${ic(e.travel.mode === 'walk' ? 'walk' : 'car')}${tripText(e.travel)}</li>${o ? html`<li>${ic('clock')}${o}</li>` : ''}<li>${ic('ticket')}${money(g) || costText(p)}</li></ul>
    ${hl.length ? html`<ul class="hl">${hl.map(h => html`<li>${h}</li>`)}</ul>` : ''}<p class="because">${say}${c[0] ? ' ' + c[0] : ''}</p></div>
    <span class="stamp y" aria-hidden="true">Yes</span><span class="stamp n" aria-hidden="true">No</span></article>`;
}
export function row(e, ctx, { why = true, used } = {}) {
  const p = e.p, c = cautions(e, ctx);
  return html`<article class="row"><button class="hit" data-act="open" data-id="${p.id}" aria-label="Open ${p.name}">${pic(p)}</button><div class="body">${why ? html`<p class="why">${nm(headline(e, ctx, A.places, used))}</p>` : ''}<h3><button data-act="open" data-id="${p.id}">${p.name}</button></h3>${why ? html`<p class="small">${explain(e, ctx, { temp })[0]}${c[0] ? ' ' + c[0] : ''}</p>` : ''}${facts(e)}</div>${heart(p)}</article>`;
}
export const mini = e => html`<article class="mini" data-id="${e.p.id}"><button class="hit" data-act="open" data-id="${e.p.id}">${pic(e.p)}<span class="body"><b>${e.p.name}</b><span>${tripText(e.travel)}${openText(e.open) ? ', ' + openText(e.open).toLowerCase() : ''}</span><span>${costText(e.p)}</span></span></button>${heart(e.p)}</article>`;
