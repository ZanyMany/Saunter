// Turns raw OpenStreetMap elements into the app's own Place shape.
// The bundled snapshot and the live provider both use this, so they behave the same.
import { KINDS } from './taxonomy.js';
import { metres } from './geo.js';

const has = (v, ...o) => o.includes(v);
export function kindOf(t) {
  const { tourism: T, natural: N, leisure: L, amenity: A, shop: S, historic: H, waterway: W } = t, n = t.name || '';
  if (/lu[ʻ'’]?au|lūʻau/i.test(n)) return 'luau';
  if (T === 'hotel' || T === 'resort') return 'hotel';
  if (L === 'swimming_pool') return 'pool';
  if (N === 'beach' || L === 'beach_resort') return 'beach';
  if (W === 'waterfall') return 'waterfall';
  if (T === 'viewpoint') return /falls$/i.test(n) ? 'waterfall' : 'viewpoint';
  if (N === 'peak') return null; // A summit point says nothing about the route up, so it is not suggested unless a note vouches for it.
  if (N === 'bay') return null;
  if (T === 'zoo') return 'zoo';
  if (T === 'aquarium') return 'aquarium';
  if (T === 'theme_park' || L === 'water_park') return 'themepark';
  if (T === 'museum' || T === 'gallery' || A === 'arts_centre') return 'museum';
  if (T === 'artwork') return 'artwork';
  if (L === 'garden' || /botanical garden|arboretum/i.test(n)) return 'garden';
  if (L === 'nature_reserve') return 'reserve';
  if (L === 'marina') return 'marina';
  if (A === 'theatre') return 'theatre';
  if (A === 'cinema') return 'cinema';
  if (A === 'nightclub') return 'club';
  if (A === 'spa' || L === 'spa') return 'spa';
  if (A === 'marketplace') return 'market';
  if (has(A, 'bar', 'pub')) return 'bar';
  if (A === 'cafe') return 'cafe';
  if (A === 'ice_cream' || S === 'bakery') return 'sweet';
  if (A === 'restaurant') return 'restaurant';
  if (has(S, 'mall', 'department_store')) return 'mall';
  if (S === 'books') return 'bookshop';
  if (S) return 'store';
  if (T === 'attraction') return /sail|tour|submarine|cruise|pedal/i.test(n) ? 'boat' : /beach|cove/i.test(n) ? 'beach' : /lookout|blowhole|arch$/i.test(n) ? 'viewpoint' : /tower|palace|house|stones|lighthouse/i.test(n) ? 'historic' : 'activity';
  if (H) return 'historic';
  if (L === 'park' || t.place === 'square') return 'park';
  if (t.route === 'hiking' || has(t.highway, 'path', 'footway')) return 'trail';
  return null;
}

const title = s => s.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
const cuisine = c => c ? c.split(/[;,]/).slice(0, 2).map(x => title(x.trim()).toLowerCase()).map(x => x.replace(/\b(japanese|hawaiian|italian|mexican|chinese|korean|thai|vietnamese|american|french|indian|greek|spanish|filipino|mediterranean|asian)\b/g, m => m[0].toUpperCase() + m.slice(1))).join(' and ') : '';

// When the map gives no cuisine but the name says it ("Tacos Rigo"), use the name.
const SAYS = [[/\b(tacos?|taquer[ií]a|mexican[ao]?|cantina)\b/i, 'Mexican'], [/\b(sushi|ramen|izakaya|teppanyaki)\b/i, 'Japanese'], [/\b(pizz\w*|trattoria|osteria|italian[oa]?|pasta)\b/i, 'Italian'], [/\b(shawarma|kebabs?|falafel)\b/i, 'Middle Eastern'], [/\b(chin[ao]|chinese|dim sum)\b/i, 'Chinese'], [/\b(mariscos?|marisquer[ií]a|seafood|pescad\w*|lobster|oysters?)\b/i, 'seafood'], [/\b(burgers?|hamburgues\w*)\b/i, 'burgers'], [/\b(steakhouse|steaks?|grill|parrilla|asador|bbq)\b/i, 'grill'], [/\bthai\b/i, 'Thai'], [/\b(curry|tandoori)\b/i, 'Indian']];
const fromName = (n, kind) => kind === 'restaurant' ? SAYS.find(x => x[0].test(n))?.[1] : null;
function describe(t, kind) {
  const street = t['addr:street'] ? ` on ${t['addr:street']}` : '', c = cuisine(t.cuisine);
  if (t.description && t.description.length < 220) return t.description;
  const base = { restaurant: c ? `${c[0].toUpperCase() + c.slice(1)} restaurant` : 'Restaurant', cafe: c && !/coffee/.test(c) ? `Café serving ${c}` : 'Café', sweet: t.shop === 'bakery' ? 'Bakery' : 'Ice cream and cold treats', bar: 'Bar' }[kind] || KINDS[kind].label;
  const out = t.outdoor_seating === 'yes' ? ' with outdoor seating' : '';
  return base + out + street + (t._area ? `${street ? ',' : ' in'} ${t._area}` : '') + '.';
}

// Map tiles carry no brand tag, so the names people already know from home are listed here.
const CHAIN = /^(starbucks|mcdonald.?s|burger king|kfc|subway|domino.?s|pizza hut|wendy.?s|taco bell|dunkin|hooters|hard rock caf|bubba gump|chili.?s|applebee|tgi ?friday|denny.?s|ihop|outback steak|olive garden|johnny rockets|carl.?s jr|five guys|costa coffee|tim hortons|krispy kreme|baskin|h[äa]agen|dairy queen|little caesars|papa john|cinemex|cin[ée]polis|walmart|costco|oxxo|7.eleven|circle k|zara$|h&m|vips$|sanborns)/i;
// Hotel names carry long chain suffixes that get in the way on a phone.
const tidy = s => s.replace(/,? (Autograph|Tapestry) Collection.*$|, LXR.*$| (Hotel and Residences|Beach Resort (and|&) Spa|Resort (and|&) Spa)$/i, '').replace(/\s+/g, ' ').trim();
const drop = /amphitheater|auditorium|response (vessel|barge)|community garden|trailhead$|cemetery|room \d|MLCD|fisheries|management area|marine life|neighborhood park|playground|dog park|mini park|community park|recreation center|school|triangle|tennis|parking|condominium/i;
export function normalize(elements, { notes = {} } = {}) {
  const at = e => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon });
  const parks = elements.filter(e => has(e.tags?.tourism, 'zoo', 'theme_park', 'aquarium')).map(at);
  let out = [], pools = [];
  for (const e of elements) {
    const t = e.tags || {}, id = e.type[0] + e.id, note = notes[id] || {}, kind = note.kind || kindOf(t), pos = at(e);
    if (!kind || pos.lat == null || note.hide) continue;
    if (has(t.access, 'private', 'no') || t.disused || t.abandoned || t['disused:amenity']) continue;
    if (kind === 'pool') { pools.push({ id, t, ...pos }); continue; }
    if (!t.name || (drop.test(t.name) && !t.wikidata)) continue;
    // Enclosures inside a zoo are mapped as attractions of their own. Leave them out.
    if (t.tourism === 'attraction' && !t.wikidata && parks.some(p => metres(p, pos) < 420)) continue;
    const k = KINDS[kind], notable = !!(t.wikidata || t.wikipedia) && !t['brand:wikidata'];
    // Quality rules. A bare name on the map is not a reason to send someone there.
    const known = notable || t.website || t['contact:website'] || t.opening_hours;
    if (!notes[id] && ((kind === 'historic' && !notable) || (has(kind, 'reserve', 'activity', 'club', 'artwork') && !known))) continue;
    if (kind === 'trail' && t.sac_scale && !has(t.sac_scale, 'hiking', 'mountain_hiking')) continue;
    const p = {
      id, name: tidy(/[\u3040-\u9fff\uac00-\ud7af]/.test(t.name) && t['name:en'] ? t['name:en'] : t.name), kind, cat: k.cat, ...pos, env: k.env, mins: k.mins,
      cost: t.fee === 'no' ? 0 : t.fee === 'yes' && k.cost === 0 ? 1 : k.cost, costFrom: t.fee ? 'listed' : 'estimate',
      busy: Math.max(0, Math.min(1, k.busy + (notable ? .15 : -.12))), notable, brand: !!t['brand:wikidata'] || !!t.brand || CHAIN.test(t.name),
      hours: t.opening_hours || null, reserve: t.reservation || null, access: t.access || null,
      phone: t.phone || t['contact:phone'] || null, web: t.website || t['contact:website'] || null,
      desc: describe(t, kind), cuisine: cuisine(t.cuisine) || fromName(t.name, kind) || null, wiki: t.wikidata || null,
      t: { ...k.t }, facts: ['opening_hours', 'website', 'cuisine', 'outdoor_seating', 'wikidata', 'phone', 'fee'].filter(x => t[x]).length, photos: [], sources: [],
    };
    if (t.outdoor_seating === 'yes') { p.env = 'mix'; p.t.relax = Math.max(p.t.relax || 0, .4); }
    if (!notable && has(kind, 'beach', 'viewpoint', 'garden', 'trail', 'waterfall', 'historic', 'museum')) p.t.hidden = Math.max(p.t.hidden || 0, .55);
    if (notable && k.cat !== 'food') p.t.unique = Math.max(p.t.unique || 0, .35);
    p.alwaysOpen = !p.hours && has(kind, 'beach', 'viewpoint', 'artwork', 'marina');
    if (kind === 'trail' || kind === 'waterfall') p.caution = 'Check that the trail is open and the weather is safe before you set out.';
    if (has(kind, 'theatre', 'club', 'cinema')) p.caution = 'It depends what’s on, so check the programme.';
    if (kind === 'beach') p.caution = 'Check surf and lifeguard conditions before you swim.';
    const Y = v => /^(yes|only|designated)$/.test(v || '');
    p.hl = [t.outdoor_seating === 'yes' && 'Outdoor seating', Y(t.live_music) && 'Live music', (Y(t.microbrewery) || t.craft === 'brewery') && 'Brews its own beer', Y(t.cocktails) && 'Cocktails', (Y(t.reservation) || t.reservation === 'recommended') && 'Takes reservations', t['diet:vegan'] === 'only' ? 'All vegan' : Y(t['diet:vegan']) ? 'Vegan options' : Y(t['diet:vegetarian']) && 'Vegetarian options', Y(t.breakfast) && 'Breakfast', Y(t.air_conditioning) && 'Air conditioned', Y(t.takeaway) && 'Takeaway', Y(t.internet_access === 'wlan' ? 'yes' : t.internet_access) && 'Wi-Fi', Y(t.wheelchair) && 'Step-free'].filter(Boolean);
    merge(p, note); out.push(p);
  }
  // Same place mapped twice (a node and an outline): keep the better-documented one.
  out.sort((a, b) => (b.photos.length - a.photos.length) || b.notable - a.notable || b.facts - a.facts);
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '').replace(/^(the)/, '').replace(/(hotel|beachpark|lookout|beach|summit)$/, '');
  const kept = [];
  for (const p of out) {
    const n = plain(p.name);
    if (p.kind === 'trail' && kept.some(q => q.kind === 'trail' && plain(q.name) === n)) continue; // one trail, many mapped segments
    if (!kept.some(q => metres(p, q) < 260 && (plain(q.name) === n || (metres(p, q) < 60 && q.cat === p.cat && n.length > 5 && (plain(q.name).includes(n) || n.includes(plain(q.name))))))) kept.push(p);
  }
  // Named corners of a larger garden are parts of it, not separate outings.
  const bigGardens = kept.filter(p => p.kind === 'garden' && (p.notable || p.web));
  out = kept.filter(p => p.kind !== 'garden' || bigGardens.includes(p) || !bigGardens.some(g => metres(g, p) < 700));
  // "By the water": worked out from distance to a mapped beach or harbour.
  const shore = out.filter(p => has(p.kind, 'beach', 'marina'));
  for (const p of out) if (!has(p.kind, 'beach', 'marina', 'hotel')) {
    const m = Math.min(...shore.map(s => metres(s, p)), 9e9);
    if (m < 170) { p.byWater = true; if (has(p.cat, 'food', 'cafe', 'fun')) { p.t.views = Math.max(p.t.views || 0, .4); p.t.relax = Math.max(p.t.relax || 0, .4); } }
  }
  // Pools belong to a hotel. Private home and condo pools are left out.
  const hotels = out.filter(p => p.kind === 'hotel');
  for (const h of hotels) {
    const mine = pools.filter(q => metres(q, h) < 130 && hotels.reduce((a, b) => metres(q, a) <= metres(q, b) ? a : b) === h);
    const names = [...new Set(mine.map(q => q.t.name).filter(Boolean))], k = KINDS.pool, pass = h.dayPass;
    if (!mine.length && !pass) continue;
    const own = notes['pool:' + h.id] || {};
    const pos = mine.length ? { lat: mine[0].lat, lon: mine[0].lon } : { lat: h.lat, lon: h.lon };
    const p = { id: 'pool:' + h.id, hotel: h.id, hotelName: h.name, kind: 'pool', cat: 'pool', ...pos,
      name: names.length === 1 ? names[0].replace(/ pool$/i, '') + ' Pool' : `${mine.length > 1 ? 'Pools' : 'Pool'} at ${h.name.replace(/^the /i, 'the ')}`,
      env: 'out', mins: 120, cost: pass ? (pass.from >= 60 ? 3 : 2) : 0, costFrom: pass ? 'listed' : 'guest', busy: .45, notable: false, brand: false, hours: null, reserve: pass ? 'required' : null,
      access: pass ? 'pass' : 'guests', accessFrom: mine.some(q => has(q.t.access, 'customers', 'private')) ? 'listed' : pass ? 'listed' : 'assumed', dayPass: pass || null,
      desc: `${names.length > 1 ? names.join(', ') + '. ' : ''}${mine.length > 1 ? `${mine.length} pools are mapped at` : 'Swimming pool at'} ${h.name}.`,
      t: { ...k.t }, facts: names.length + 1 + (pass ? 1 : 0), photos: [], sources: pass ? [pass.src] : [], web: h.web, phone: h.phone };
    if (/infinity|edge/i.test(names.join())) { p.t.views = .8; p.t.photo = .5; }
    merge(p, own); out.push(p);
  }
  return out;
}
function merge(p, n) {
  const { t, kind, hide, ...rest } = n; Object.assign(p, rest);
  if (t) p.t = { ...p.t, ...t };
  if (n.cost != null) p.costFrom = n.costFrom || 'listed';
}
