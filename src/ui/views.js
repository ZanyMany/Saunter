// The screens. Each returns markup; app.js handles the taps.
import { html, nm, raw, ic, esc, link, safeUrl } from './bits.js';
import { A, MOODS, context, deckContext, deck, HAND, yeses, judge, now, origin, wx, units, after } from '../app.js';
import { googleKey } from '../providers/live.js';
import { S } from '../store.js';
import { recommend, explain, headline, cautions, WEIGHTS, FACTOR_NAMES, learn } from '../core/engine.js';
import { FILTERS, CATS, KINDS, INTEREST_IDS } from '../core/taxonomy.js';
import { like, LIKES } from '../core/likes.js';
import { metres } from '../core/geo.js';
import { clock } from '../core/hours.js';
import { time, day, local } from '../core/clock.js';
import { sunTimes } from '../core/sun.js';
import { config } from '../config.js';
import { card, listItem, row, mini, facts, pic, heart, access, badge, temp, dist, tripText, costText, openText } from './cards.js';
import * as F from './profileform.js';
import { Atlas } from '../map.js';

const SKY = { clear: 'Clear', partly: 'Some cloud', cloudy: 'Overcast', rain: 'Rain', storm: 'Storm' };
export const hourText = h => clock(Math.round(h * 60));
const part = h => h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
let onscreen = []; export const shown = () => onscreen;

function arc(m) { // the sun's path today, with now marked on it
  const r = m.sunMin.rise, s = m.sunMin.set, t = m.at.mins, x = v => 20 + (v - r) / (s - r) * 320, y = v => 74 - Math.sin(Math.max(0, Math.min(1, (v - r) / (s - r))) * Math.PI) * 58, up = t >= r && t <= s;
  const pts = Array.from({ length: 41 }, (_, i) => r + (s - r) * i / 40).map(v => `${x(v).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return raw(`<svg class="arc" viewBox="0 0 360 96" role="img" aria-label="Sunrise ${clock(r)}, sunset ${clock(s)}"><line x1="0" x2="360" y1="74" y2="74"/><polyline points="${pts}"/>${up ? `<circle cx="${x(t).toFixed(1)}" cy="${y(t).toFixed(1)}" r="9"/>` : ''}<text x="20" y="91">${clock(r)}</text><text x="340" y="91" text-anchor="end">${clock(s)}</text></svg>`);
}
const FREE = [[60, 'an hour'], [210, 'a few hours'], [330, 'half a day'], [0, 'all day']];
const pick = (id, v, o, label) => html`<select id="${id}" aria-label="${label}">${o.map(([k, n]) => html`<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${n}</option>`)}</select>`;
const filterChips = () => { const n = A.filters.size + A.cats.size; return html`<button class="chip ${n ? 'on' : ''}" data-act="filters">${ic('tune')}Filters${n ? ` (${n})` : ''}</button>${[...A.filters].map(id => { const f = FILTERS.find(x => x.id === id); return html`<button class="chip on" data-act="clearone" data-v="${id}">${f.name}</button>`; })}`; };
// When someone's hungry, the first question is what kind of food. Their own picks come first.
const dishes = on => { const l = LIKES.filter(x => x.group === 'Food' && !['coffee', 'sweet'].includes(x.id) && A.places.some(p => p.cat === 'food' && x.is(p) && metres(p, origin()) < 5000)).sort((a, b) => S.profile.likes.includes(b.id) - S.profile.likes.includes(a.id)); return l.length ? html`<div class="chips scroll dishes"><button class="chip ${on ? '' : 'on'}" data-act="dish" data-v="" aria-pressed="${!on}">Any food</button>${l.map(x => html`<button class="chip ${on === x.id ? 'on' : ''}" data-act="dish" data-v="${x.id}" aria-pressed="${on === x.id}">${ic(x.icon)}${x.name}</button>`)}</div>` : ''; };

export function discover() {
  const c = context(), m = c.moment, w = m.weather, o = origin();
  const src = w?.source === 'example' ? 'Example weather' : w?.source === 'preview' ? 'Preview' : '';
  return html`<header class="sky"><div class="wrap"><div class="top"><button class="place" data-act="area">${ic('pin')}<span>${A.db.name === 'you' ? 'Near you' : A.db.name}</span></button><button class="now" data-act="moment"><b>${day(m.now, m.tz)}, ${time(m.now, m.tz)}</b><span>${w ? `${SKY[w.sky]}, ${temp(w.temp)}` : 'Weather unavailable'}${src ? html`<em>${src}</em>` : ''}</span></button></div>
    <h1>I have <span class="nb">${pick('free', S.free, FREE, 'How long you have')}.</span> What sounds good?</h1>
    <div class="moods" role="group" aria-label="What you feel like">${Object.entries(MOODS).map(([k, x]) => html`<button data-act="mood" data-v="${k}" aria-haspopup="dialog"><span>${ic(x.icon)}</span>${x.name}</button>`)}</div></div></header>
  ${A.live ? '' : html`<p class="sample"><span>Sample places in Honolulu. This preview can’t see where you are.</span></p>`}
  <div class="wrap decide"><div class="dhead"><h2>Quick picks</h2><div class="chips scroll">${filterChips()}</div></div><div class="deckrow"><section id="deck" aria-label="Suggestions, one at a time">${deckBox()}</section><section id="yeses">${yesBox()}</section></div></div>
  ${sunset(c)}${hotelBand(c)}
  <footer class="wrap note"><p>Starting from ${o.gps ? 'your location' : o.name}. Travel times are ${A.live ? 'estimates until you open a place' : 'estimates'}. <button class="tl" data-act="source">Where this comes from</button></p></footer>`;
}
function deckBox(from = '') {
  const l = deck(), c = deckContext(), used = new Set(), past = A.deck.past.length; onscreen = l.slice(0, 2).map(e => e.p.id);
  if (l.length && A.deck.left <= 0) return html`<div class="done"><h2>That’s ${HAND}</h2><p>${yeses().length ? 'Your yeses are ready below. Or keep going.' : 'Nothing yet? Try another round, or open a list above.'}</p><div class="acts"><button class="btn" data-act="more">Show ${Math.min(HAND, l.length)} more</button><button class="btn quiet" data-act="undo">Undo the last one</button></div></div>`;
  if (!l.length) return html`<div class="done"><h2>${yeses().length ? 'That’s everything that fits' : 'Nothing left that fits right now'}</h2><p>${yeses().length ? 'Your yeses are ready below.' : 'Open a list above, loosen a filter or give yourself longer.'}</p><div class="acts">${A.filters.size + A.cats.size ? html`<button class="btn quiet" data-act="clear">Clear filters</button>` : ''}${past ? html`<button class="btn quiet" data-act="undo">Undo the last one</button>` : ''}</div></div>`;
  return html`<div class="stack ${from}">${l.slice(0, 2).map(e => card(e, c, used))}</div>
  <div class="ask"><button class="no" data-act="no" data-id="${l[0].p.id}" aria-label="No to ${l[0].p.name}">${ic('x')}No</button><button class="ib undo" data-act="undo" ${past ? '' : 'disabled'} aria-label="Undo the last one">${ic('back')}</button><button class="yes" data-act="yes" data-id="${l[0].p.id}" aria-label="Yes to ${l[0].p.name}">${ic('check')}Yes</button></div>
  <p class="left">${past ? `${HAND - A.deck.left + 1} of ${Math.min(HAND, HAND - A.deck.left + l.length)}` : 'Swipe right for yes, left for no, or tap the card for details'}</p>`;
}
// A pop-up list to scroll: every option with its highlights and a yes and no beside it.
export function listSheet(l) {
  const m = MOODS[l.k], tog = (id, name) => html`<button class="chip ${l.on.has(id) ? 'on' : ''}" data-act="lon" data-v="${id}" aria-pressed="${l.on.has(id)}">${name}</button>`;
  return html`${head(m.title)}<div class="ltools">${l.k === 'eat' ? dishes(l.dish) : ''}<div class="chips scroll"><button class="chip ${l.near ? 'on' : ''}" data-act="lnear" aria-pressed="${l.near}">Closest first</button>${tog('walk', 'Walking distance')}${tog('now', 'Open now')}${tog('low', 'Low cost')}</div></div>
  <div class="lrows">${l.items.length ? l.items.map(e => listRow(e, l)) : html`<div class="empty"><h2>Nothing fits that</h2><p>${l.on.has('now') ? 'Many places here don’t list their opening hours. Turn off Open now to see them.' : l.on.size || l.dish ? 'Turn off one of the options above.' : 'Nothing like this is mapped close enough, or it’s closed right now.'}</p></div>`}</div><div id="picked" aria-live="polite">${picked(l)}</div>`;
}
export function listRow(e, l) {
  const { p } = e; if (l.no.has(p.id)) return html`<article class="li gone" data-row="${p.id}"><span>${p.name}</span><button data-act="lback" data-id="${p.id}" aria-label="Bring back ${p.name}">Undo</button></article>`;
  return listItem(e, deckContext(), yeses().some(q => q.id === p.id));
}
export const picked = () => { const n = yeses().length; return n ? html`<button class="btn wide" data-act="picks">See your ${n === 1 ? 'yes' : `${n} yeses`}</button>` : ''; };
// Everything they've said yes to today, with the last step made easy.
function yesBox() {
  const y = yeses(), c = context(); if (!y.length) return '';
  return html`<h2 class="sec">You said yes to ${y.length === 1 ? 'this' : `these ${y.length}`}</h2>${y.map(p => judge(p, c)).sort((a, b) => b.score - a.score).map(e => html`<article class="yrow"><button data-act="open" data-id="${e.p.id}"><b>${e.p.name}</b><span>${tripText(e.travel)}${openText(e.open) ? ', ' + openText(e.open).toLowerCase() : ''}</span></button><a class="btn" href="${directions(e)}" target="_blank" rel="noopener">Go</a><button class="ib" data-act="unyes" data-id="${e.p.id}" aria-label="Remove ${e.p.name}">${ic('x')}</button></article>`)}${y.length > 1 ? html`<button class="btn quiet wide" data-act="choose">Can’t decide? Choose for me</button>` : ''}`;
}
export function redeck(from) { const d = document.getElementById('deck'); if (!d) return; const f = d.contains(document.activeElement) && document.activeElement.dataset.act; d.innerHTML = deckBox(from); document.getElementById('yeses').innerHTML = yesBox(); if (f) d.querySelector(`[data-act=${f}]`)?.focus({ preventScroll: true }); after(d); }
const directions = e => /iPhone|iPad|Mac/.test(navigator.userAgent) ? `https://maps.apple.com/?daddr=${e.p.lat},${e.p.lon}&dirflg=${e.travel.mode === 'walk' ? 'w' : 'd'}` : `https://www.google.com/maps/dir/?api=1&destination=${e.p.lat},${e.p.lon}&travelmode=${e.travel.mode === 'walk' ? 'walking' : 'driving'}`;
const empty = (h, p, b = '') => html`<div class="empty"><h2>${h}</h2><p>${p}</p><div class="acts">${b}</div></div>`;

function sunset(c) { // plan ahead: what would be best 40 minutes before sunset?
  const m = c.moment; if (!(m.toSunset > 110 && m.toSunset < 900)) return '';
  const at = new Date(m.sun.set - 40 * 6e4), c2 = context(at), list = recommend(A.places, { ...c2, free: null }, { count: 12, cats: new Set(['view', 'beach']), varied: false }).filter(e => !onscreen.includes(e.p.id)), best = list.find(e => e.p.sunset) || list[0]; if (!best || c2.moment.weather?.sky === 'rain' || c2.moment.weather?.sky === 'storm') return '';
  return html`<section class="band dusk"><div class="wrap"><h2>Sunset is at ${time(m.sun.set, m.tz)}</h2>${arc(m)}<div class="split"><button class="hit" data-act="open" data-id="${best.p.id}" aria-label="Open ${best.p.name}">${pic(best.p, 'wide')}</button><div><h3>${nm(best.p.name)}</h3><p>${best.p.desc} Leave by ${time(new Date(at - best.travel.mins * 6e4), m.tz)} to be there in good time.</p>${facts(best)}<div class="acts"><button class="btn" data-act="open" data-id="${best.p.id}">See this place</button></div></div></div></div></section>`;
}
function hotelBand(c) {
  const h = S.profile.stay && A.byId.get(S.profile.stay); if (!h) return '';
  const near = onProperty(h, c).slice(0, 6); if (!near.length) return '';
  return html`<section class="band sea"><div class="wrap"><h2>Without going far from the ${nm(h.name.replace(/^the /i, ''))}</h2><div class="strip-box"><div class="strip" tabindex="0" aria-label="Close to your hotel">${near.map(mini)}</div></div><div class="acts"><a class="btn" href="#stay">Explore where you’re staying</a></div></div></section>`;
}
const onProperty = (h, c) => A.places.filter(p => p.kind !== 'hotel' && (p.hotel === h.id || (!p.hotel && metres(p, h) < 260))).map(p => judge(p, c)).sort((a, b) => (b.p.hotel === h.id) - (a.p.hotel === h.id) || b.score - a.score);

// ---- Stay ----
export function stay() {
  const h = S.profile.stay && A.byId.get(S.profile.stay), c = context(), passes = A.places.filter(p => p.dayPass && p.kind === 'pool' && p.hotel !== h?.id).map(p => judge(p, c)).sort((a, b) => a.trip.metres - b.trip.metres);
  if (!h) return html`<header class="plain"><div class="wrap"><h1>Some days the hotel is the plan</h1><p>Tell us where you’re staying and we’ll show the pools, beaches, food and quiet corners you can reach without really leaving.</p><div class="acts"><button class="btn" data-act="stay">Choose where you’re staying</button></div></div></header>${passBand(passes)}`;
  const near = p => metres(p, h), pool = A.places.find(p => p.kind === 'pool' && p.hotel === h.id), E = list => list.map(p => judge(p, c));
  const eat = E(A.places.filter(p => ['food', 'cafe', 'fun'].includes(p.cat) && near(p) < 170)).sort((a, b) => b.score - a.score).slice(0, 8), beach = E(A.places.filter(p => p.kind === 'beach').sort((a, b) => near(a) - near(b)).slice(0, 3)), green = E(A.places.filter(p => ['park', 'garden', 'reserve', 'trail', 'viewpoint', 'marina'].includes(p.kind) && near(p) < 1500).sort((a, b) => near(a) - near(b)).slice(0, 4)), other = E(A.places.filter(p => ['shop', 'culture', 'do'].includes(p.cat) && near(p) < 350)).sort((a, b) => b.score - a.score).slice(0, 6);
  const strip = (t, l) => l.length ? html`<section class="wrap block"><h2 class="sec">${t}</h2><div class="strip-box"><button class="ib go" data-act="prev" aria-label="Back">${ic('left')}</button><div class="strip" tabindex="0" aria-label="${t}">${l.map(e => html`<div class="cell">${mini(e)}${badge(e.p)}</div>`)}</div><button class="ib go r" data-act="next" aria-label="More">${ic('right')}</button></div></section>` : '';
  const wet = ['rain', 'storm'].includes(c.moment.weather?.sky), dark = c.moment.alt < 0;
  return html`<header class="stayhead">${pic(h, 'wide', true)}<div class="wrap"><h1>${nm(h.name)}</h1><p>${pool ? (wet ? 'It’s a wet one. The pool can wait, but there’s plenty under a roof nearby.' : dark ? 'The sun’s down. Here’s what’s close by tonight.' : 'You could happily not leave today.') : 'No pool is mapped here, but there’s plenty close by.'}</p><button class="btn quiet" data-act="stay">Change hotel</button></div></header>
  <section class="wrap block"><h2 class="sec">On the property</h2>${pool ? html`<div class="poolrow">${row(judge(pool, c), c, { why: false })}<p class="small">${badge(pool)} ${access(pool).note}</p></div>` : html`<p>No pool is mapped at this hotel. That can simply mean nobody has added it yet, so ask at the desk.</p>`}<p class="small">The map doesn’t record gyms, spas, cabanas or towel service. ${h.web ? html`Your hotel’s ${link(h.web, 'own site')} will.` : 'Your hotel’s own site will.'}</p></section>
  ${strip('Eat and drink at the hotel or next door', eat)}${strip('Nearest beaches', beach)}${strip('Gardens, walks and views', green)}${strip('A short wander away', other)}${passBand(passes)}
  <section class="wrap block key"><h2 class="sec">What the labels mean</h2><dl><div><dt><span class="badge open">Open to the public</span></dt><dd>Nothing on the map suggests you need to be a guest or pay to enter.</dd></div><div><dt><span class="badge pass">Day pass or reservation</span></dt><dd>Anyone can go, but you pay or book first.</dd></div><div><dt><span class="badge guests">Hotel guests only</span></dt><dd>We only suggest these if you’re staying there.</dd></div></dl></section>`;
}
const passBand = l => l.length ? html`<section class="band sea"><div class="wrap"><h2>Pools you can visit without staying</h2><p>These hotels sell day passes to non-guests.</p><div class="strip-box"><div class="strip" tabindex="0" aria-label="Hotels with day passes">${l.map(e => html`<div class="cell">${mini(e)}</div>`)}</div></div><p class="small">“From” prices were read from ${link(l[0].p.dayPass.src.url, 'ResortPass')} on ${l[0].p.dayPass.src.checked}. They change by date.</p></div></section>` : '';

// ---- Saved ----
export function saved() {
  const c = context(), all = Object.entries(S.log).map(([id, l]) => ({ p: A.byId.get(id) || S.kept[id], l })).filter(x => x.p), sv = all.filter(x => x.l.saved).sort((a, b) => b.l.at - a.l.at), bn = all.filter(x => x.l.been).sort((a, b) => b.l.beenAt - a.l.beenAt), tab = A.savedTab, list = tab === 'saved' ? sv : bn;
  return html`<header class="plain"><div class="wrap"><h1>Your collection</h1><div class="tabs"><button data-act="tab" data-v="saved" aria-pressed="${tab === 'saved'}">Want to go (${sv.length})</button><button data-act="tab" data-v="been" aria-pressed="${tab === 'been'}">Been (${bn.length})</button></div></div></header><div class="wrap block">${list.length ? html`<div class="rows">${list.map(({ p, l }) => html`<div>${row(judge(p, c), c, { why: false })}${tab === 'been' ? stars(p, l) : ''}</div>`)}</div>` : tab === 'saved' ? empty('Nothing saved yet', 'Tap the heart on any place to keep it here. Each one also tells us what you like.', html`<a class="btn" href="#discover">Find something</a>`) : empty('Nowhere marked yet', 'After you visit somewhere, open it and tap “I’ve been”. Your rating shapes what comes next.', html`<a class="btn" href="#discover">Find something</a>`)}</div>`;
}
const stars = (p, l = {}) => html`<div class="stars" role="group" aria-label="Your rating of ${p.name}">${[1, 2, 3, 4, 5].map(n => html`<button data-act="rate" data-id="${p.id}" data-n="${n}" class="${l.stars >= n ? 'on' : ''}" aria-label="${n} star${n > 1 ? 's' : ''}">${ic('star')}</button>`)}</div>`;

// ---- Profile ----
export function profile() {
  const L = learn(S.events, A.byId), hotels = A.places.filter(p => p.kind === 'hotel'), h = S.profile.stay && A.byId.get(S.profile.stay);
  return html`<header class="plain"><div class="wrap"><h1>What you enjoy</h1><p>${S.example ? 'This is an example traveller. Change anything to make it yours.' : 'Tap to add or remove. Your picks change straight away.'}</p></div></header>
  <div class="wrap block"><h2 class="sec">Things you like</h2>${F.likes(S.profile.likes)}</div>
  <div class="wrap block cols"><section><h2 class="sec">In your words</h2>${words()}<div class="acts"><button class="btn" data-act="reread">Update from this</button></div>
    <h2 class="sec">On a normal day out</h2>${F.practical(S.profile)}
    <h2 class="sec">Where you’re staying</h2><p>${h ? h.name : 'Not set'}</p><div class="acts"><button class="btn quiet" data-act="stay">${h ? 'Change' : 'Choose'}</button></div></section>
  <section><h2 class="sec">Fine-tune it</h2>${F.interests(S.profile.weights, L.delta)}<p class="small">${L.count ? `We’ve learned from ${L.count} of your saves, visits and ratings.` : 'Save, rate or dismiss places and we’ll adjust these for you.'}</p>${L.count ? html`<div class="acts"><button class="btn quiet" data-act="forget">Forget what you’ve learned</button></div>` : ''}
    ${A.live ? html`<h2 class="sec">Restaurant ratings</h2><p class="small">No free source has public ratings. With your own ${link('https://developers.google.com/maps/documentation/places/web-service/get-api-key', 'Google Places key')}, the Eat deck shows Google’s ratings and photos and puts the best rated first. The key stays in this browser.</p><div class="find"><input type="text" id="gkey" placeholder="Paste a Google Places key" value="${googleKey() ? '••••••••' : ''}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Google Places key"></div><div class="acts"><button class="btn quiet" data-act="gkey">Save key</button></div>` : ''}<h2 class="sec">Units</h2><div class="tabs"><button data-act="units" data-v="metric" aria-pressed="${units() === 'metric'}">Kilometres, °C</button><button data-act="units" data-v="us" aria-pressed="${units() === 'us'}">Miles, °F</button></div>
    <h2 class="sec">Your data</h2><p>Your profile stays on this device${window.claude ? ' and in your private Claude storage' : ''}. <button class="tl" data-act="source">Where place information comes from</button></p><div class="acts"><button class="btn quiet" data-act="wipe">Start over</button></div></section></div>`;
}
// Keeps the sliders in step when something is tapped above them.
export function syncTastes() { for (const t of document.querySelectorAll('[data-taste]')) { const l = F.toLevel(S.profile.weights[t.dataset.taste]), o = document.getElementById('o-' + t.dataset.taste); t.value = l; t.style.setProperty('--v', l / 4); t.setAttribute('aria-valuetext', F.LEVELS[l]); o.textContent = F.LEVELS[l]; o.className = l ? '' : 'off'; } }
const words = () => html`<textarea id="words" rows="4" maxlength="1500" aria-label="What you enjoy, in your own words" placeholder="For example: ${F.EXAMPLES[0]}">${S.profile.words}</textarea>`;

// ---- Onboarding ----
export function onboard() {
  const n = Math.min(A.step, 2), bar = html`<div class="steps"><button class="ib" data-act="prevstep" aria-label="Back">${ic('left')}</button><div role="progressbar" aria-valuemin="1" aria-valuemax="2" aria-valuenow="${n}" aria-label="Step ${n} of 2">${[1, 2].map(i => html`<i class="${i <= n ? 'on' : ''}"></i>`)}</div></div>`;
  if (n === 0) return html`<div class="hello"><img src="photos/waikikidusk.jpg" alt="Waikīkī Beach in the evening"><div class="in"><p class="brand">${config.appName}</p><h1>What would you actually enjoy doing right now?</h1><p>Not the most-reviewed thing nearby. The right thing for you, today, in this weather, with the time you have.</p><div class="acts"><button class="btn big" data-act="start">Tell us what you like</button><button class="btn quiet big" data-act="example">Try an example traveller</button></div>${A.live ? '' : html`<p class="small">This is a preview. It can’t see where you are, so it shows sample places in Honolulu.</p>`}</div></div>`;
  const foot = (act, name) => html`<div class="foot"><div class="wrap">${act === 'heard' ? html`<div id="tray" aria-hidden="true">${tray()}</div>` : ''}<button class="btn big" id="next" data-act="${act}">${name}</button></div></div>`;
  if (n === 1) return html`<div class="wrap ob ${A.dir < 0 ? 'back' : 'fwd'}">${bar}<h1>Tap what sounds good</h1><p>Three or four is plenty.</p>${F.likes(S.profile.likes)}<details class="own" ${S.profile.words ? 'open' : ''}><summary>Something else? Say it in your own words</summary>${words()}</details>${foot('heard', nextText())}</div>`;
  return html`<div class="wrap ob ${A.dir < 0 ? 'back' : 'fwd'}">${bar}<h1>${A.live ? 'Where are you?' : 'Pick a sample hotel'}</h1><p>${A.live ? 'Everything we suggest will be close by. Pick your hotel to include its pool and what’s next door.' : 'This preview can’t see your location or search for hotels. These are in Honolulu, just to show how it works.'}</p>${F.quick(S.profile)}${A.live ? F.placePicker(A.world, A.cc) : html`${F.samplePicker(A.places.filter(p => p.kind === 'hotel'), S.profile.stay)}${foot('done', 'Show the sample')}`}</div>`;
}
// The picks so far, as small icons beside the button. The newest one pops in.
export const tray = fresh => { const l = S.profile.likes, few = l.slice(-4); return html`${l.length > 4 ? html`<b>+${l.length - 4}</b>` : ''}${few.map(id => { const x = like(id); return x ? html`<span class="c-${x.hue} ${id === fresh ? 'pop' : ''}">${ic(x.icon)}</span>` : ''; })}`; };
export const nextText = () => { const k = S.profile.likes.length; return k ? 'Next' : S.profile.words.trim() ? 'Next' : 'Skip and surprise me'; };

// ---- Map ----
const MODES = [['you', 'For you'], ['popular', 'Well known'], ['rated', 'Top rated'], ['near', 'Nearby'], ['saved', 'Saved']];
let results = [];
function mapList(c) {
  const q = A.q.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''), plain = s => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}|[ʻ'‘’]/gu, '');
  let pool = A.places.filter(p => p.kind !== 'hotel'); if (q) pool = pool.filter(p => plain(`${p.name} ${KINDS[p.kind].label} ${CATS[p.cat]?.name} ${p.cuisine} ${p.desc}`).includes(q.replace(/[ʻ'‘’]/g, '')));
  const base = { filters: [...A.filters], cats: A.cats.size ? A.cats : null, varied: false };
  if (A.mode === 'you') return q ? recommend(pool, c, { ...base, count: 60 }) : recommend(pool, c, { ...base, count: 30, minimum: .35, varied: true });
  const all = recommend(pool, c, { ...base, count: 9999 });
  if (A.mode === 'popular') return all.filter(e => e.p.notable).sort((a, b) => b.p.facts - a.p.facts || b.score - a.score).slice(0, 36);
  if (A.mode === 'rated') return all.map(e => ({ e, r: S.log[e.p.id]?.stars })).filter(x => x.r).sort((a, b) => b.r - a.r).map(x => x.e);
  if (A.mode === 'near') return all.sort((a, b) => a.trip.metres - b.trip.metres).slice(0, 36);
  return all.filter(e => S.log[e.p.id]?.saved);
}
const NOTE = { you: '', popular: 'Judged by having a Wikipedia or Wikidata entry. Live visitor numbers aren’t connected.', rated: 'Public ratings need a Google Places key. Until then this shows places you’ve rated.', near: '', saved: '' };
export function showMap(only) {
  const el = document.getElementById('map-view'), c = context(); results = mapList(c); const n = A.filters.size + A.cats.size;
  if (!only) document.getElementById('maptop').innerHTML = html`<div class="find">${ic('search')}<input type="search" id="q" placeholder="Search places or food" value="${A.q}" autocomplete="off" aria-label="Search places"><button class="ib ${n ? 'on' : ''}" data-act="filters" aria-label="Filters${n ? `, ${n} on` : ''}">${ic('tune')}</button></div><div class="chips scroll" role="group" aria-label="Show">${MODES.map(([k, t]) => html`<button class="chip ${A.mode === k ? 'on' : ''}" data-act="mode" data-v="${k}" aria-pressed="${A.mode === k}">${t}</button>`)}</div>`;
  const box = document.getElementById('mapcards');
  box.innerHTML = html`${NOTE[A.mode] ? html`<p class="mapnote">${NOTE[A.mode]}</p>` : ''}${results.length ? html`<div class="strip" tabindex="0" aria-label="Results">${results.map(mini)}</div>` : html`<div class="mapempty">${A.mode === 'saved' ? 'Nothing saved yet. Tap a heart to keep a place here.' : A.mode === 'rated' ? 'No ratings yet.' : 'Nothing matches. Try fewer filters.'}</div>`}`;
  import('../app.js').then(m => m.after(box));
  if (!window.maplibregl) { el.classList.add('nomap'); document.getElementById('map').innerHTML = '<p>The map couldn’t load. Your results are still listed below.</p>'; return; }
  try {
    if (!A.atlas) { A.atlas = new Atlas(document.getElementById('map'), { centre: origin(), live: A.live && !A.sample, bounds: A.sample ? A.db.bounds : null, onPick: id => import('../app.js').then(m => { m.openPlace(id); toCard(id); }) }); }
  } catch { el.classList.add('nomap'); return; }
  A.atlas.m.resize(); A.atlas.dots(A.places.filter(p => p.kind !== 'hotel' && (!A.cats.size || A.cats.has(p.cat)))); A.atlas.you(origin()); A.atlas.setPins(results.map(e => e.p), A.focus);
  const f = A.focus && A.byId.get(A.focus); if (f) { if (!results.some(e => e.p.id === f.id)) A.atlas.setPins([f, ...results.map(e => e.p)], f.id); A.atlas.fly(f, 15); toCard(f.id); A.focus = null; }
  else if (!only || A.q) { const key = A.mode + A.q + [...A.filters] + [...A.cats]; if (key !== showMap.key) { showMap.key = key; A.atlas.frame(A.mode === 'saved' || A.q ? results.map(e => e.p) : [origin(), ...results.slice(0, 9).map(e => e.p)]); } }
  const strip = box.querySelector('.strip'); let t; strip?.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth >= 900) return; const x = strip.getBoundingClientRect().left, card = [...strip.children].reduce((a, b) => Math.abs(b.getBoundingClientRect().left - x - 16) < Math.abs(a.getBoundingClientRect().left - x - 16) ? b : a); A.atlas.activate(card.dataset.id); const p = A.byId.get(card.dataset.id); if (p && strip.scrollLeft > 8) A.atlas.fly(p); }, 160); });
}
const toCard = id => document.querySelector(`#mapcards .mini[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ inline: 'start', block: 'nearest' });

// ---- Place page ----
const LV = v => v >= .8 ? 'Strong' : v >= .5 ? 'Fair' : 'Weak';
export function place(p) {
  const c = context(), e = judge(p, c), l = S.log[p.id] || {}, more = A.more[p.id] || {}, a = access(p), g = more.google, own = (p.photos || []).map(x => ({ ...A.db.photos[x], url: `photos/${x}.jpg` })).filter(x => x.who), pics = [...own, ...(more.photos || [])];
  const caut = [...cautions(e, c), p.caution].filter(Boolean), ios = /iPhone|iPad|Mac/.test(navigator.userAgent), dir = ios ? `https://maps.apple.com/?daddr=${p.lat},${p.lon}&dirflg=${e.travel.mode === 'walk' ? 'w' : 'd'}` : `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=${e.travel.mode === 'walk' ? 'walking' : 'driving'}`;
  const sim = A.places.filter(q => q.id !== p.id && q.cat === p.cat && q.kind !== 'hotel' && !(q.access === 'guests' && q.hotel !== S.profile.stay) && metres(p, q) < 4500).map(q => judge(q, c)).sort((x, y) => y.score - metres(p, y.p) / 9000 - (x.score - metres(p, x.p) / 9000)).slice(0, 5);
  const tot = e.parts.reduce((s, x) => s + x.w, 0), miss = Object.keys(WEIGHTS).filter(x => e.f[x] == null && x !== 'crowd' && x !== 'history'), osm = p.id.startsWith('pool:') ? null : `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[p.id[0]]}/${p.id.slice(1)}`;
  const line = (i, t, v) => html`<div>${ic(i)}<dt>${t}</dt><dd>${v}</dd></div>`;
  return html`<div class="bar"><button class="ib" data-act="${A.stack.length || A.list ? 'back' : 'close'}" aria-label="${A.stack.length || A.list ? 'Back' : 'Close'}">${ic(A.stack.length || A.list ? 'left' : 'x')}</button>${heart(p)}</div>
  ${pics.length ? html`<div class="strip-box gal"><div class="strip" tabindex="0" aria-label="Photos">${pics.map(x => html`<figure><img src="${x.url}" alt="${x.cap}"><figcaption>${x.near ? 'Taken nearby. ' : x.cap + '. '}Photo: ${link(x.page, x.who)}, ${x.lic}</figcaption></figure>`)}</div>${pics.length > 1 ? html`<button class="ib go" data-act="prev" aria-label="Previous photo">${ic('left')}</button><button class="ib go r" data-act="next" aria-label="Next photo">${ic('right')}</button>` : ''}</div>` : html`<div class="gal1">${pic(p, 'wide')}<p class="small">No openly licensed photo of this place yet, so here’s where it sits.</p></div>`}
  <div class="pbody"><h1 id="place-title">${nm(p.name)}</h1><p class="kind">${KINDS[p.kind].label}${p.cuisine && p.cat === 'food' ? `, ${p.cuisine}` : ''}</p>${p.desc === KINDS[p.kind].label + '.' ? '' : html`<p class="desc">${p.desc}</p>`}
  <div class="acts"><a class="btn" href="${dir}" target="_blank" rel="noopener">Directions</a><button class="btn quiet" data-act="save" data-id="${p.id}"><span>${l.saved ? 'Saved' : 'Save'}</span></button><button class="btn quiet ${l.been ? 'on' : ''}" data-act="been" data-id="${p.id}">${l.been ? 'You’ve been' : 'I’ve been'}</button><button class="btn quiet" data-act="onmap" data-id="${p.id}">On the map</button></div>
  ${l.been ? html`<div class="rate"><p>How was it?</p>${stars(p, l)}</div>` : ''}
  ${caut.length ? html`<p class="care">${ic('info')}<span>${caut.join(' ')}</span></p>` : ''}
  <section class="fit"><h2>Why this ${e.score >= .7 ? 'fits' : e.score >= .5 ? 'could suit' : 'isn’t an obvious fit for'} you</h2><p>${explain(e, c, { temp }).join(' ')}</p>${e.blocks.length ? html`<p class="small">Held back because ${e.blocks.map(b => ({ closed: 'it’s closed now', closing: 'it closes very soon', weather: 'the weather is wrong for it', time: 'it’s the wrong time of day', far: 'it’s further than you like to go', long: 'it needs more time than you have', taste: 'it isn’t really your thing', guests: 'it’s for hotel guests', chain: 'it’s a chain', closer: 'there’s one closer to you' }[b])).join(' and ')}.</p>` : ''}
    <details><summary>How this was worked out</summary><ul class="bars">${e.parts.map(x => html`<li><span>${FACTOR_NAMES[x.k]}</span><b>${LV(x.v)}</b><i style="--v:${x.v.toFixed(2)};--w:${(x.w / WEIGHTS.taste).toFixed(2)}"></i></li>`)}</ul><p class="small">Longer tracks count for more. Taste makes up ${Math.round(e.parts.filter(x => x.k === 'taste' || x.k === 'history').reduce((s, x) => s + x.w, 0) / tot * 100)}% of this result and being well known ${Math.round(WEIGHTS.popular / tot * 100)}%.${miss.length ? ` Left out because there’s no data: ${miss.map(x => FACTOR_NAMES[x].toLowerCase()).join(', ')}.` : ''}</p></details></section>
  <dl class="info">${line('walk', 'Getting there', html`${e.trip.walk < 150 ? `${e.trip.walk} min on foot, ` : ''}${e.trip.drive} min by car. ${dist(e.trip.metres)} away in a straight line.${e.trip.source === 'estimate' && !A.live ? ' Times are estimates.' : ''}`)}
    ${line('clock', 'Hours', html`${openText(e.open) || (p.alwaysOpen ? 'No set hours are listed' : 'Not listed')}${p.hours ? html`<span class="small">${p.hours}</span>` : ''}${p.hoursNote ? html`<span class="small">${p.hoursNote}</span>` : ''}${g?.week ? html`<span class="small">From Google Maps: ${g.week.join('; ')}</span>` : ''}`)}
    ${line('ticket', 'Cost', html`${p.price || costText(p)}${p.costFrom === 'estimate' && !p.price && p.cost ? html`<span class="small">A guess from the kind of place. No price is listed.</span>` : ''}`)}
    ${line('key', 'Access', html`${a.name}<span class="small">${a.note}</span>`)}
    ${line('ticket', 'Booking', { required: 'Required', yes: 'Accepted', recommended: 'Recommended', no: 'Not taken' }[p.reserve] || (p.cat === 'food' ? 'Not listed. Call ahead for dinner.' : 'Nothing listed'))}
    ${p.phone ? line('info', 'Phone', p.phone.split(';')[0]) : ''}${p.web ? line('info', 'Website', link(p.web, new URL(safeUrl(p.web) || 'https://x.invalid').host.replace(/^www\./, ''))) : ''}</dl>
  <section class="rev"><h2>Ratings and reviews</h2>${g ? html`<p><b>${g.rating}</b> from ${g.count} reviews on ${link(g.url, 'Google Maps')}</p>${g.reviews.map(r => html`<blockquote><p>${r.text}</p><cite>${link(r.link, r.who)}, ${r.when}</cite></blockquote>`)}` : ''}${g ? '' : html`<p>No review source is connected, so there’s nothing to show yet.</p>`}</section>
  ${sim.length ? html`<section><h2>Similar places nearby</h2><div class="strip-box"><div class="strip" tabindex="0" aria-label="Similar places">${sim.map(mini)}</div></div></section>` : ''}
  <p class="small srcs">${p.sources?.length ? html`Checked: ${p.sources.map((s, i) => html`${i ? ', ' : ''}${link(s.url, s.label)} (${s.checked})`)}. ` : ''}Place data from ${osm ? link(osm, 'OpenStreetMap') : 'OpenStreetMap'}, ${A.db.taken}.</p>
  <div class="acts"><button class="btn quiet" data-act="nottoday" data-id="${p.id}">Not today</button><button class="btn quiet" data-act="never" data-id="${p.id}">Not my thing</button></div></div>`;
}

// ---- Small sheets ----
const head = t => html`<div class="bar"><h2>${t}</h2><button class="ib" data-act="close" aria-label="Close">${ic('x')}</button></div>`;
export function momentSheet() {
  const h = local(now(), A.db.tz).h, w = wx(), real = A.weather?.source !== 'example';
  return html`${head('What if it were…')}<div class="pbody"><p>See how your picks change with the time and the weather.</p><div class="slide"><label for="hour">Time in ${A.db.name}</label><output id="hour-o">${hourText(h)}</output><input type="range" id="hour" min="6" max="23" step="0.5" value="${Math.max(6, Math.min(23, h))}" style="--v:${Math.max(0, Math.min(1, (h - 6) / 17))}"></div>${A.preview != null ? html`<div class="acts"><button class="btn quiet" data-act="nowtime">Back to the real time</button></div>` : ''}
  <h3>Weather</h3><div class="chips">${Object.entries(SKY).map(([k, n]) => html`<button class="chip ${w?.sky === k ? 'on' : ''}" data-act="sky" data-v="${k}" aria-pressed="${w?.sky === k}">${n}</button>`)}</div><p class="small">${!A.weather ? 'The weather service isn’t answering, so weather is left out for now.' : real ? `Current reading: ${SKY[A.weather.sky]}, ${temp(A.weather.temp)}, from ${A.weather.from}.` : 'This is example weather, not a live reading.'}</p><div class="acts">${A.sky && real && A.weather ? html`<button class="btn quiet" data-act="sky" data-v="real">Use the current reading</button>` : ''}</div><button class="btn wide" data-act="close">Show my picks</button></div>`;
}
export function filterSheet() {
  const c = context(), n = recommend(A.places, c, { filters: [...A.filters], cats: A.cats.size ? A.cats : null, varied: false, count: 9999 }).length, groups = [...new Set(FILTERS.map(f => f.group))];
  return html`${head('Filters')}<div class="pbody"><h3>Kind of place</h3><div class="chips">${Object.entries(CATS).map(([k, v]) => html`<button class="chip ${A.cats.has(k) ? 'on' : ''}" data-act="cat" data-v="${k}" aria-pressed="${A.cats.has(k)}">${ic(k)}${v.name}</button>`)}</div>${groups.map(g => html`<h3>${g}</h3><div class="chips">${FILTERS.filter(f => f.group === g).map(f => html`<button class="chip ${A.filters.has(f.id) ? 'on' : ''}" data-act="filter" data-v="${f.id}" aria-pressed="${A.filters.has(f.id)}">${f.name}</button>`)}</div>`)}</div><div class="foot in"><button class="btn quiet" data-act="clear">Clear</button><button class="btn" data-act="close">${n ? `Show ${n} place${n > 1 ? 's' : ''}` : 'No matches'}</button></div>`;
}
const wherePicker = () => A.live ? F.placePicker(A.world, A.cc) : html`<p>This preview can’t see your location or search for hotels, so everything here is sample data for Honolulu. On its own web address the app finds hotels and places anywhere.</p>`;
export const staySheet = () => html`${head('Where are you staying?')}<div class="pbody">${wherePicker()}${A.live ? '' : F.samplePicker(A.places.filter(p => p.kind === 'hotel'), S.profile.stay)}</div>`;
export const areaSheet = () => html`${head('Where are you?')}<div class="pbody">${wherePicker()}</div>`;
// Nothing is ever suggested until we know where someone is.
export const where = () => html`<header class="plain"><div class="wrap ob0"><h1>Where are you?</h1><p>We only suggest places close to you, so we need a starting point.</p>${F.placePicker(A.world, A.cc)}</div></header>`;
export const finding = () => html`<div class="wrap load"><h1>Finding places near ${nm(A.busy.area)}</h1><p>This takes a few seconds the first time.</p><div class="pulse"><i></i></div></div>`;
export function sourceSheet() {
  const L = A.live, D = !A.sample, st = (k, t) => html`<span class="badge ${k}">${t}</span>`, r = (n, b, t) => html`<li><h3>${n}</h3>${b}<p>${t}</p></li>`;
  return html`${head('Where this comes from')}<div class="pbody"><ul class="srcl">
  ${r('Places, hours and hotels', D ? st('open', 'Live') : st('pass', 'Saved copy'), html`Real places from ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')}, ${A.db.taken}. Volunteers keep it up to date, so hours can be missing or old.`)}
  ${r('Weather', A.weather?.source === 'example' ? st('guests', 'Example') : st('open', 'Live'), L ? html`From ${link('https://open-meteo.com/', 'Open-Meteo')} (CC BY 4.0).` : 'Not a live reading. The hosted version uses real weather.')}
  ${r('Map', L && D ? st('open', 'Live') : st('pass', 'Saved copy'), html`© OpenStreetMap contributors, tiles by ${link('https://openfreemap.org', 'OpenFreeMap')} and ${link('https://www.openmaptiles.org/', 'OpenMapTiles')}.`)}
  ${L ? r('Finding you', st('open', 'Live'), html`Hotels through ${link('https://photon.komoot.io', 'Photon')} and towns through ${link('https://open-meteo.com/en/docs/geocoding-api', 'Open-Meteo')}, with ${link('https://www.geonames.org/', 'GeoNames')} data (CC BY 4.0). Your location is only used to look up places, weather and routes.`) : ''}
  ${r('Travel times', L ? st('open', 'Live') : st('guests', 'Estimated'), L ? 'Routed by OSRM when you open a place. Estimated in lists.' : 'Worked out from distance. Traffic isn’t included.')}
  ${r('Photos', st('open', 'Licensed'), 'Creative Commons photos, credited on each one. Places without one show a map instead.')}
  ${r('Ratings and reviews', googleKey() ? st('open', 'Live') : st('guests', 'Not connected'), 'Needs a Google Places key. Nothing is invented to fill the gap.')}
  ${r('How busy it is', st('guests', 'Not available'), '“Likely quiet” is judged from the kind of place and whether it’s well known. No service offers live crowd data to apps like this.')}
  ${r('Costs', st('guests', 'Mostly estimated'), 'From the kind of place, unless a source gives a price. Checked prices name their source.')}
  </ul></div>`;
}
