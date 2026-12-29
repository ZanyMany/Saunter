// Specific things people can tap instead of rating broad interests.
// Each one does two jobs: it sets the broad interests (w), and it points straight at
// matching places (is), so "Fresh seafood" finds seafood and not just any restaurant.
const text = p => `${p.name} ${p.cuisine || ''}`.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const kind = (...k) => p => k.includes(p.kind), eats = re => p => (p.cat === 'food' || p.cat === 'cafe') && re.test(text(p));
const L = (id, group, name, say, w, is) => ({ id, group, name, say, w, is });
export const LIKES = [
  L('beach',    'By the water', 'A proper beach day',         'beach days',            { swim: 1, relax: .7 }, kind('beach')),
  L('pool',     'By the water', 'Lounging by a pool',         'lounging by a pool',    { pools: 1, relax: .9 }, kind('pool')),
  L('boat',     'By the water', 'Boats and harbours',         'boats and harbours',    { adventure: .5, unique: .6, views: .5 }, kind('boat', 'marina')),
  L('sunset',   'Outdoors', 'Sunset and viewpoints',          'sunsets and viewpoints', { views: 1, photo: .6 }, p => p.kind === 'viewpoint' || !!p.sunset),
  L('hike',     'Outdoors', 'Hikes and trails',               'hikes and trails',      { adventure: 1, nature: .8 }, kind('trail', 'waterfall')),
  L('falls',    'Outdoors', 'Waterfalls',                     'waterfalls',            { nature: .9, photo: .5 }, kind('waterfall')),
  L('gardens',  'Outdoors', 'Gardens and shady parks',        'gardens and parks',     { nature: .6, relax: .8 }, kind('garden', 'park', 'reserve')),
  L('animals',  'Outdoors', 'Animals and wildlife',           'wildlife',              { nature: .8 }, kind('zoo', 'aquarium', 'reserve')),
  L('coffee',   'Food', 'Good coffee',                        'good coffee',           { food: .6, relax: .4 }, kind('cafe')),
  L('street',   'Food', 'Tacos and street food',              'tacos and street food', { food: .6, towns: .4 }, eats(/taco|taquer|street.?food|torta|antojit|burrito|mexican|kebab|falafel|food truck/)),
  L('seafood',  'Food', 'Fresh seafood',                      'fresh seafood',         { food: .6 }, eats(/seafood|\bfish|marisc|oyster|crab|lobster|poke\b|ceviche|pescad|shrimp/)),
  L('asian',    'Food', 'Sushi, ramen and Asian food',        'Asian food',            { food: .6 }, eats(/sushi|ramen|noodle|japan|korean|thai|vietnam|chinese|asian|dim sum|udon|izakaya|pho\b|indian/)),
  L('italian',  'Food', 'Pizza and pasta',                    'pizza and pasta',       { food: .6 }, eats(/pizz|pasta|italian|trattoria|ristorante/)),
  L('sweet',    'Food', 'Ice cream and bakeries',             'something sweet',       { food: .5 }, kind('sweet')),
  L('old',      'Around town', 'Old buildings and history',   'old buildings and history', { culture: .9, photo: .7, towns: .6 }, kind('historic')),
  L('museum',   'Around town', 'Museums and galleries',       'museums and galleries', { culture: 1 }, kind('museum')),
  L('art',      'Around town', 'Street art and sculpture',    'street art',            { photo: .8, culture: .6, towns: .5 }, kind('artwork')),
  L('market',   'Around town', 'Local markets',               'local markets',         { shop: .5, towns: .8, culture: .5 }, p => p.kind === 'market' || /market|mercado|tianguis|bazaar/.test(text(p))),
  L('shops',    'Around town', 'Browsing shops',              'browsing shops',        { shop: 1, towns: .4 }, kind('mall', 'store', 'bookshop')),
  L('bars',     'After dark', 'Cocktails and bars',           'bars',                  { night: .9 }, kind('bar')),
  L('live',     'After dark', 'Live music and shows',         'live music and shows',  { night: 1, culture: .4 }, kind('theatre', 'club', 'luau')),
  L('spa',      'After dark', 'A spa or massage',             'a spa',                 { relax: 1 }, kind('spa')),
  L('quiet',    'And always', 'Places most people miss',      'places most people miss', { hidden: 1 }, p => !p.notable && !p.brand && (p.t.hidden || 0) >= .4),
];
export const like = id => LIKES.find(l => l.id === id);
export const likesFor = (p, picked) => picked?.length ? LIKES.filter(l => picked.includes(l.id) && l.is(p)) : [];

// Turning a pick on raises the interests behind it. Turning it off only undoes what
// that pick did, so anything set by hand on the sliders is left alone.
export function toggleLike(profile, id) {
  const l = like(id), on = !profile.likes.includes(id), w = { ...profile.weights }, likes = on ? [...profile.likes, id] : profile.likes.filter(x => x !== id);
  for (const k in l.w) {
    if (on) w[k] = Math.max(w[k] || 0, l.w[k]);
    else if ((w[k] || 0) <= l.w[k] + .001) w[k] = Math.max(0, ...likes.map(x => like(x)?.w[k] || 0));
  }
  return { likes, weights: w };
}
