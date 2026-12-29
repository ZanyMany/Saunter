# Saunter

A personal travel guide that answers one question: knowing what I enjoy, what would be best for me to do right now? ("Saunter" is a working title.)

Plain HTML, CSS and JavaScript modules. No build step and no server.

## Run it

```
npm start        # serves the folder at http://localhost:5173
npm test         # engine, opening-hours and learning tests
```

To put it online, upload the folder to any static host, such as GitHub Pages. Location sharing needs an https address.

## Where it works

On its own web address the app is always live and works worldwide. It asks for a location, a hotel, a town or a country first, and only ever suggests places near that point.

Inside a Claude artifact, pages can't reach the internet or read a location. There it shows a clearly labelled sample area (Honolulu) instead.

| | Live | Claude preview |
|---|---|---|
| Where you are | GPS, or search for any hotel, town or country | Sample hotels |
| Places | Map tiles first (1 to 3 seconds), then OpenStreetMap detail fills in | Saved copy |
| Weather | Open-Meteo | Example |
| Map | OpenFreeMap tiles | Saved copy |
| Travel time | OSRM when a place is opened | Estimated |

If one service is down the rest carry on: without weather, the engine leaves weather out; without Overpass, places come from the map tiles, with no opening hours.

## What works now, and what needs a key

Works with no keys: profiles, own-words reading, recommendations, learning, map, search, filters, saved places, hotel section, live weather, live places, routing, and Creative Commons photos.

Needs a Google Places key: public ratings, reviews and Google's hours. Paste one under Profile, Restaurant ratings (it stays in that browser), or set it in `src/config.js`. Restrict the key to your site's address first, because a key in a web page can be read by visitors. With a key, the Restaurants list ranks its closest matches by rating. Without one, it ranks by taste, distance, opening hours and how well documented a place is, and shows no ratings. The adapter is written to Google's documentation but **has not been run against the real service**, because no key was available.

## Data sources: limits and terms (checked 28 December 2026)

| Source | Gives | Limits to know before launch |
|---|---|---|
| OpenStreetMap via Overpass | Places, hours, hotels, pools | Data is ODbL: credit required. Public servers aren't for commercial apps, so host your own Overpass or use extracts. No ratings or crowd levels. |
| Open-Meteo | Weather | Free tier is non-commercial only, under 10,000 calls a day. CC BY 4.0 credit. A business needs a paid plan. |
| Photon | Hotel search worldwide | Free public server for reasonable use, no guarantees. Heavy use is throttled, so host your own for a launch. Built to its documentation; not yet run against the real server. |
| GeoNames (`data/world.json`) | Countries and main towns | CC BY 4.0 credit. |
| OpenFreeMap + MapLibre | Map | Free with no key, provided as is. Self-host if you need guarantees. |
| OSRM (FOSSGIS) | Walk and drive times | Community server, light use only. Self-host for launch. |
| Wikimedia Commons, Flickr | Photos | Credit author and licence on every photo. |
| Google Places (New) | Ratings, reviews, prices, hours | Nearby Search with atmosphere fields: 1,000 free a month, then $40 per 1,000. Results can't be stored (except place IDs), and can't be drawn on a non-Google map. |

Two consequences shaped the design:

1. **Google content only appears on the place page.** Google's rules don't allow it on this map. A Google-first version would swap `src/map.js` for Google Maps.
2. **No source offers live crowd data**, so the app says "likely quiet" and explains that it's a judgement.

## How it's put together

```
index.html, css/app.css
src/config.js              every service address and key
src/app.js                 state, navigation, taps
src/store.js               what's remembered (device, plus private Claude storage when available)
src/map.js                 the map, and the small maps used when there's no photo
src/core/                  no network, no DOM, fully testable
  engine.js                scoring, limits, variety, learning, explanations
  deck.js                  the yes/no cards: order, variety, highlights
  shore.js                 finds the beach in front of a hotel from the map's sand
  taxonomy.js              interests, kinds of place, filters
  normalize.js             OpenStreetMap to the app's Place shape, with quality rules
  likes.js                 the things people tap in the intro
  hours.js, sun.js, clock.js, geo.js, taste.js
src/providers/live.js      weather, places, routing, photos, Google
src/ui/                    screens and cards
data/                      demo area, base map, hand-checked notes with sources
tools/build-snapshot.mjs   rebuilds the demo area from an Overpass response
```

To replace a source, write a function in `src/providers/` that returns the same shape. Nothing in `core/` or `ui/` changes.

## The recommendation engine

Each place is scored 0 to 1 on up to ten questions, then combined by weight:

| Factor | Weight | Factor | Weight |
|---|---|---|---|
| Matches what you enjoy | 40 | Open and available | 8 |
| Suits the weather | 14 | Like places you rated well | 8 |
| Good time of day | 12 | Fits your budget | 6 |
| Easy to get to | 12 | Right atmosphere | 5 |
| | | Public rating | 5 |
| | | Well known | 3 |

- **Missing data is skipped**, and its weight is shared among the rest. It's never guessed.
- **Hard limits multiply the score**, so a perfect match can't hide a closed door, a storm, a guest-only pool or a trip that's too long.
- **Variety**: each extra pick of the same kind loses points, so five beaches don't fill the screen.
- **Closest first**: a beach, pool, park or similar loses points when there's one much closer, unless it's a well-known sight. The beach at your hotel wins.
- **Something different**: about one card in four comes from outside your usual interests. A no only counts for today, so turning things down doesn't wreck your profile.
- **Specific picks**: people tap things like "Fresh seafood" (`likes.js`). Each one sets the broad interests behind it and points straight at matching places.
- **Learning**: saves, visits, ratings and "not my thing" nudge interests by at most 0.45, and never overwrite what you set yourself.
- **No AI anywhere.** Free text is read by word matching (`taste.js`) and the ranking is ordinary code, so the same inputs always give the same answer.

## Known gaps

- OpenStreetMap hours can be missing or out of date. The app says so when they're not listed.
- Costs are estimated from the kind of place unless a source gives a price.
- "Open to the public" means nothing on the map suggests otherwise.
- Trails are limited to a short list of maintained ones in the demo. Live mode suggests named hiking routes and always asks people to check conditions.
