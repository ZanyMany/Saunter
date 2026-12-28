// Everything you can swap or switch on lives here.
export const config = {
  appName: 'Saunter',                 // working title
  snapshot: 'data/honolulu.json',
  snapshotMap: 'data/honolulu-map.json',

  weather:   { url: 'https://api.open-meteo.com/v1/forecast' },            // no key; free tier is non-commercial
  geocoder:  { url: 'https://geocoding-api.open-meteo.com/v1/search' },    // towns, worldwide
  hotels:    { url: 'https://photon.komoot.io' },                           // hotels, worldwide; free for light use
  world:     'data/world.json',                                            // countries and main towns, works offline
  places:    { urls: ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], radius: 5000, cacheDays: 7 }, // use your own Overpass server for a public launch
  tiles:     { url: 'https://tiles.openfreemap.org/planet', glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' },
  routing:   { foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/', car: 'https://routing.openstreetmap.de/routed-car/route/v1/driving/' },
  photos:    { url: 'https://commons.wikimedia.org/w/api.php' },

  // Optional. Adds ratings, reviews and live hours to the place page.
  // Restrict the key to your own web address in Google Cloud before using it here.
  googlePlacesKey: '',
};
