// The vocabulary shared by every part of the app: what people enjoy, what kinds
// of place exist, and how each kind relates to those interests.

export const INTERESTS = [
  { id: 'relax',     name: 'Relaxing and lounging',        enjoy: 'relaxed places' },
  { id: 'views',     name: 'Scenery and viewpoints',       enjoy: 'beautiful views' },
  { id: 'swim',      name: 'Beaches and swimming',         enjoy: 'beaches and swimming' },
  { id: 'pools',     name: 'Resort pools and amenities',   enjoy: 'time by the pool' },
  { id: 'nature',    name: 'Nature and wildlife',          enjoy: 'nature' },
  { id: 'towns',     name: 'Exploring towns and streets',  enjoy: 'wandering a neighbourhood' },
  { id: 'food',      name: 'Restaurants and cafés',        enjoy: 'eating out' },
  { id: 'shop',      name: 'Shopping',                     enjoy: 'shopping' },
  { id: 'adventure', name: 'Adventure and the outdoors',   enjoy: 'getting active outdoors' },
  { id: 'photo',     name: 'Architecture and photography', enjoy: 'photogenic places' },
  { id: 'culture',   name: 'Local culture and history',    enjoy: 'local culture' },
  { id: 'unique',    name: 'One-of-a-kind experiences',    enjoy: 'one-of-a-kind experiences' },
  { id: 'hidden',    name: 'Quiet spots and hidden gems',  enjoy: 'quieter, lesser-known spots' },
  { id: 'night',     name: 'Entertainment and nightlife',  enjoy: 'a night out' },
];
export const INTEREST_IDS = INTERESTS.map(i => i.id);
export const interest = id => INTERESTS.find(i => i.id === id);

// Marker categories, in the order they appear in the map legend.
export const CATS = {
  beach:   { name: 'Beaches',         one: 'Beach' },
  pool:    { name: 'Pools',           one: 'Pool' },
  view:    { name: 'Viewpoints',      one: 'Viewpoint' },
  nature:  { name: 'Nature',          one: 'Nature' },
  food:    { name: 'Restaurants',     one: 'Restaurant' },
  cafe:    { name: 'Cafés and treats', one: 'Café' },
  culture: { name: 'Culture',         one: 'Culture' },
  shop:    { name: 'Shopping',        one: 'Shopping' },
  fun:     { name: 'Entertainment',   one: 'Entertainment' },
  do:      { name: 'Activities',      one: 'Activity' },
};

// cost: 0 free, 1 low, 2 mid, 3 premium. It is an ESTIMATE from the kind of place,
// and is labelled that way in the interface unless a source gives a real price.
// busy: how busy this kind of place tends to be, 0 to 1. Also an estimate.
const K = (cat, label, env, mins, cost, busy, clock, t) => ({ cat, label, env, mins, cost, busy, clock, t });
export const KINDS = {
  beach:      K('beach',  'Beach',              'out', 120, 0, .55, 'beach',  { swim: 1, relax: .9, views: .65, photo: .4, nature: .35 }),
  pool:       K('pool',   'Hotel pool',         'out', 120, 2, .5,  'pool',   { pools: 1, relax: 1, swim: .55, views: .25 }),
  viewpoint:  K('view',   'Viewpoint',          'out', 35,  0, .45, 'view',   { views: 1, photo: .85, nature: .35, hidden: .15 }),
  trail:      K('nature', 'Trail',              'out', 110, 0, .35, 'hike',   { adventure: 1, nature: .85, views: .65, photo: .45 }),
  waterfall:  K('nature', 'Waterfall',          'out', 90,  0, .4,  'hike',   { nature: 1, photo: .75, adventure: .6, unique: .45, views: .4 }),
  peak:       K('nature', 'Summit',             'out', 150, 0, .2,  'hike',   { adventure: 1, views: .9, nature: .8, photo: .5, hidden: .4 }),
  garden:     K('nature', 'Garden',             'out', 75,  1, .25, 'park',   { nature: .95, relax: .7, photo: .6, hidden: .45 }),
  park:       K('nature', 'Park',               'out', 60,  0, .35, 'park',   { relax: .75, nature: .6, views: .2 }),
  reserve:    K('nature', 'Nature reserve',     'out', 100, 0, .25, 'park',   { nature: 1, adventure: .5, views: .5, hidden: .35 }),
  marina:     K('view',   'Harbour',            'out', 35,  0, .3,  'view',   { views: .7, photo: .6, relax: .45, towns: .4 }),
  museum:     K('culture','Museum',             'in',  90,  2, .4,  'museum', { culture: 1, photo: .35, towns: .35, unique: .3 }),
  historic:   K('culture','Historic place',     'out', 45,  0, .35, 'museum', { culture: .95, photo: .75, towns: .5 }),
  artwork:    K('culture','Public art',         'out', 15,  0, .2,  'park',   { culture: .7, photo: .7, towns: .5, hidden: .3 }),
  zoo:        K('do',     'Wildlife',           'out', 150, 2, .6,  'museum', { nature: .85, unique: .5, relax: .3 }),
  aquarium:   K('do',     'Aquarium',           'in',  80,  2, .5,  'museum', { nature: .9, unique: .5, culture: .3 }),
  themepark:  K('fun',    'Theme park',         'out', 240, 3, .7,  'museum', { unique: .7, night: .4, adventure: .4 }),
  activity:   K('do',     'Activity',           'out', 120, 3, .45, 'beach',  { adventure: .75, unique: .8, views: .4 }),
  boat:       K('do',     'On the water',       'out', 120, 3, .4,  'beach',  { adventure: .7, unique: .8, views: .75, photo: .5 }),
  luau:       K('fun',    'Lūʻau',              'mix', 180, 3, .7,  'show',   { culture: .8, unique: .85, food: .7, night: .75 }),
  restaurant: K('food',   'Restaurant',         'in',  75,  2, .5,  'meal',   { food: 1, towns: .2 }),
  bar:        K('fun',    'Bar',                'in',  80,  2, .6,  'bar',    { night: 1, food: .5 }),
  cafe:       K('cafe',   'Café',               'in',  40,  1, .35, 'cafe',   { food: .9, relax: .5, towns: .35 }),
  sweet:      K('cafe',   'Sweet stop',         'in',  20,  1, .45, 'sweet',  { food: .85, towns: .3 }),
  mall:       K('shop',   'Shopping centre',    'mix', 100, 2, .7,  'shop',   { shop: 1, towns: .45, food: .35 }),
  market:     K('shop',   'Market',             'mix', 60,  1, .6,  'shop',   { shop: .8, food: .7, culture: .55, towns: .7 }),
  store:      K('shop',   'Shop',               'in',  30,  2, .35, 'shop',   { shop: .9, towns: .35 }),
  bookshop:   K('shop',   'Bookshop',           'in',  40,  1, .2,  'shop',   { shop: .8, relax: .5, culture: .4, hidden: .4 }),
  theatre:    K('fun',    'Theatre',            'in',  140, 2, .5,  'show',   { night: .9, culture: .7 }),
  cinema:     K('fun',    'Cinema',             'in',  140, 1, .5,  'show',   { night: .7, relax: .5 }),
  club:       K('fun',    'Live music and nightlife', 'in', 140, 3, .75, 'show', { night: 1, unique: .4, culture: .3 }),
  spa:        K('do',     'Spa',                'in',  100, 3, .15, 'pool',   { relax: 1, pools: .5, unique: .3 }),
  hotel:      K('stay',   'Hotel',              'mix', 60,  2, .5,  'pool',   {}),
};

// Every filter in one place. `test(place, ctx)` gets the place and its evaluation.
export const FILTERS = [
  { id: 'now',     group: 'When',    name: 'Open now',        test: (p, e) => e.open.state === 'open' || (e.open.state === 'unknown' && p.alwaysOpen) },
  { id: 'free',    group: 'Cost',    name: 'Free',            test: p => p.cost === 0 },
  { id: 'low',     group: 'Cost',    name: 'Low cost',        test: p => p.cost != null && p.cost <= 1 },
  { id: 'premium', group: 'Cost',    name: 'Premium',         test: p => p.cost === 3 },
  { id: 'walk',    group: 'Getting there', name: 'Walking distance', test: (p, e, u) => e.trip.walk <= u.walkMins },
  { id: 'drive',   group: 'Getting there', name: 'Short drive', test: (p, e) => e.trip.drive <= 20 },
  { id: 'in',      group: 'Indoors or out', name: 'Indoor',          test: p => p.env !== 'out' },
  { id: 'out',     group: 'Indoors or out', name: 'Outdoor',         test: p => p.env !== 'in' },
  { id: 'quiet',   group: 'Atmosphere', name: 'Likely quiet',    test: p => p.busy <= .35 },
  { id: 'popular', group: 'Atmosphere', name: 'Well known',      test: p => p.notable },
  { id: 'gems',    group: 'Atmosphere', name: 'Hidden gems',     test: p => !p.notable && !p.brand && ((p.t.hidden || 0) >= .35) },
  { id: 'nature',  group: 'Interest', name: 'Nature',         test: p => (p.t.nature || 0) >= .55 },
  { id: 'relax',   group: 'Interest', name: 'Relaxation',     test: p => (p.t.relax || 0) >= .65 },
  { id: 'food',    group: 'Interest', name: 'Food and drink', test: p => (p.t.food || 0) >= .5 },
  { id: 'swim',    group: 'Interest', name: 'Swimming',       test: p => (p.t.swim || 0) >= .5 },
  { id: 'shop',    group: 'Interest', name: 'Shopping',       test: p => (p.t.shop || 0) >= .7 },
  { id: 'sights',  group: 'Interest', name: 'Sightseeing',    test: p => Math.max(p.t.views || 0, p.t.photo || 0, p.t.culture || 0) >= .65 },
];
export const COST_WORDS = ['Free', 'Low cost', 'Mid-range', 'Premium'];
