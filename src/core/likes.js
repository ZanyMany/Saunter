// Specific things people can tap instead of rating broad interests.
// Each one does two jobs: it sets the broad interests (w), and it points straight at
// matching places (is), so "Fresh seafood" finds seafood and not just any restaurant.
const text = p => `${p.name} ${p.cuisine || ''}`.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const kind = (...k) => p => k.includes(p.kind), eats = re => p => (p.cat === 'food' || p.cat === 'cafe') && re.test(text(p));
const L = (id, group, name, say, w, is, icon, hue) => ({ id, group, name, say, w, is, icon, hue });
export const LIKES = [
  L('beach',    'By the water', 'Beach days',         'beach days',            { swim: 1, relax: .7 }, kind('beach'), 'beach', 'beach'),
  L('pool',     'By the water', 'Pool time',         'lounging by a pool',    { pools: 1, relax: .9 }, kind('pool'), 'pool', 'pool'),
  L('boat',     'By the water', 'Boats',         'boats and harbours',    { adventure: .5, unique: .6, views: .5 }, kind('boat', 'marina'), 'do', 'do'),
  L('sunset',   'Outdoors', 'Sunsets and views',          'sunsets and viewpoints', { views: 1, photo: .6 }, p => p.kind === 'viewpoint' || !!p.sunset, 'sunset', 'view'),
  L('hike',     'Outdoors', 'Hikes',               'hikes and trails',      { adventure: 1, nature: .8 }, kind('trail', 'waterfall'), 'hike', 'nature'),
  L('falls',    'Outdoors', 'Waterfalls',                     'waterfalls',            { nature: .9, photo: .5 }, kind('waterfall'), 'falls', 'beach'),
  L('gardens',  'Outdoors', 'Gardens and parks',        'gardens and parks',     { nature: .6, relax: .8 }, kind('garden', 'park', 'reserve'), 'nature', 'nature'),
  L('animals',  'Outdoors', 'Wildlife',           'wildlife',              { nature: .8 }, kind('zoo', 'aquarium', 'reserve'), 'paw', 'cafe'),
  L('coffee',   'Food', 'Good coffee',                        'good coffee',           { food: .6, relax: .4 }, kind('cafe'), 'cafe', 'cafe'),
  L('street',   'Food', 'Tacos and street food',              'tacos and street food', { food: .6, towns: .4 }, eats(/taco|taquer|street.?food|torta|antojit|burrito|mexican|kebab|falafel|food truck/), 'taco', 'view'),
  L('seafood',  'Food', 'Fresh seafood',                      'fresh seafood',         { food: .6 }, eats(/seafood|\bfish|marisc|oyster|crab|lobster|poke\b|ceviche|pescad|shrimp/), 'fish', 'beach'),
  L('asian',    'Food', 'Sushi and noodles',        'Asian food',            { food: .6 }, eats(/sushi|ramen|noodle|japan|korean|thai|vietnam|chinese|asian|dim sum|udon|izakaya|pho\b|indian/), 'bowl', 'food'),
  L('italian',  'Food', 'Pizza and pasta',                    'pizza and pasta',       { food: .6 }, eats(/pizz|pasta|italian|trattoria|ristorante/), 'pizza', 'food'),
  L('sweet',    'Food', 'Sweet treats',             'something sweet',       { food: .5 }, kind('sweet'), 'cone', 'shop'),
  L('old',      'Around town', 'Old buildings',   'old buildings and history', { culture: .9, photo: .7, towns: .6 }, kind('historic'), 'culture', 'culture'),
  L('museum',   'Around town', 'Museums',       'museums and galleries', { culture: 1 }, kind('museum'), 'frame', 'culture'),
  L('art',      'Around town', 'Street art',    'street art',            { photo: .8, culture: .6, towns: .5 }, kind('artwork'), 'brush', 'shop'),
  L('market',   'Around town', 'Local markets',               'local markets',         { shop: .5, towns: .8, culture: .5 }, p => p.kind === 'market' || /market|mercado|tianguis|bazaar/.test(text(p)), 'stall', 'view'),
  L('shops',    'Around town', 'Browsing shops',              'browsing shops',        { shop: 1, towns: .4 }, kind('mall', 'store', 'bookshop'), 'shop', 'shop'),
  L('quiet',    'Around town', 'Hidden gems',      'places most people miss', { hidden: 1 }, p => !p.notable && !p.brand && (p.t.hidden || 0) >= .4, 'gem', 'do'),
  L('bars',     'Evenings', 'Cocktail bars',           'bars',                  { night: .9 }, kind('bar'), 'glass', 'fun'),
  L('live',     'Evenings', 'Live music',         'live music and shows',  { night: 1, culture: .4 }, kind('theatre', 'club', 'luau'), 'note', 'fun'),
  L('spa',      'Evenings', 'Spa and massage',             'a spa',                 { relax: 1 }, kind('spa'), 'spa', 'do'),
];
export const like = id => LIKES.find(l => l.id === id);
export const likesFor = (p, picked) => picked?.length ? LIKES.filter(l => picked.includes(l.id) && l.is(p)) : [];

// Turning a pick on raises the interests behind it. Turning it off only undoes what
// that pick did, so anything set by hand on the sliders is left alone.
export function toggleLike(profile, id) {
  const l = like(id), on = !profile.likes.includes(id), w = { ...profile.weights }, likes = on ? [...profile.likes, id] : profile.likes.filter(x => x !== id);
  for (const k in l.w) {
    if (on) w[k] = Math.max(w[k] || 0, l.w[k]);
    else if ((w[k] || 0) <= l.w[k] + .001) { const rest = Math.max(0, ...likes.map(x => like(x)?.w[k] || 0)); if (rest) w[k] = rest; else delete w[k]; } // back to no opinion
  }
  return { likes, weights: w };
}
