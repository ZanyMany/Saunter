import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { parseHours, openState } from '../src/core/hours.js';
import { sunTimes } from '../src/core/sun.js'; import { local } from '../src/core/clock.js';
import { makeMoment, recommend, evaluate, tasteWeights, learn, explain, headline, WEIGHTS } from '../src/core/engine.js';
import { readTaste } from '../src/core/taste.js';
const db = JSON.parse(fs.readFileSync(new URL('../data/honolulu.json', import.meta.url))), byId = new Map(db.places.map(p => [p.id, p]));
const find = re => db.places.find(p => re.test(p.name));
// Tuesday 13 Oct 2026, hour in Honolulu (UTC-10)
const at = (h, d = 13) => new Date(Date.UTC(2026, 9, d, h + 10));
const ctx = (o = {}) => { const profile = { weights: {}, walkMins: 25, car: true, travel: 40, budget: 2, plan: 0, crowd: 0, stay: null, ...o.profile };
  return { profile, weights: tasteWeights(profile, o.learned), moment: makeMoment({ now: o.now || at(13), tz: db.tz, origin: db.centre, weather: o.weather === undefined ? { sky: 'clear', temp: 28, wind: 14 } : o.weather }), liked: o.liked, ratings: o.ratings }; };
const relaxer = { weights: { relax: 1, views: 1, swim: 1, pools: .9 } }, hiker = { weights: { nature: 1, adventure: 1, hidden: .9, views: .7 } }, city = { weights: { food: 1, shop: 1, photo: .8, towns: .9, culture: .7 } };
const cats = r => r.map(e => e.p.cat);

test('hours: ranges, closed days, splits, overnight', () => {
  const s = (h, o) => openState(parseHours(h), { m: 10, d: 13, ...o }).state;
  assert.equal(s('Mo-Fr 09:00-17:00', { dow: 2, mins: 600 }), 'open'); assert.equal(s('Mo-Fr 09:00-17:00', { dow: 0, mins: 600 }), 'closed');
  assert.equal(s('We-Su 10:00-15:30; PH off', { dow: 2, mins: 700 }), 'closed'); assert.equal(s('We-Su 10:00-15:30', { dow: 6, mins: 700 }), 'open');
  assert.equal(s('Mo-Su 11:00-14:00,17:00-22:00', { dow: 3, mins: 900 }), 'closed'); assert.equal(s('Mo-Su 18:00-02:00', { dow: 3, mins: 60 }), 'open');
  assert.equal(s('10:00-15:00; Oct 13 off', { dow: 3, mins: 700 }), 'closed'); assert.equal(s('24/7', { dow: 1, mins: 3 }), 'open');
});
test('hours: anything not understood is unknown, never a guess', () => { for (const h of ['by appointment', 'Mo-Fr morning', '', null, 'We[1] 10:00-12:00']) assert.equal(openState(parseHours(h), { dow: 1, m: 1, d: 1, mins: 600 }).state, 'unknown'); });
test('sunset in Honolulu matches the almanac within 3 minutes', () => { const s = local(sunTimes(new Date(Date.UTC(2026, 11, 28, 22)), 21.3, -157.85).set, db.tz).mins; assert.ok(Math.abs(s - (17 * 60 + 58)) <= 3, String(s)); });
test('different people get different answers', () => {
  const [a, b, c] = [relaxer, hiker, city].map(p => recommend(db.places, ctx({ profile: p }), { count: 6 }));
  assert.ok(cats(a).filter(x => ['beach', 'pool'].includes(x)).length >= 2, cats(a).join()); assert.ok(cats(b).filter(x => ['nature', 'view'].includes(x)).length >= 3, cats(b).join());
  assert.ok(cats(c).every(x => ['food', 'cafe', 'shop', 'culture', 'fun'].includes(x)), cats(c).join());
});
test('rain moves plans indoors', () => { const r = recommend(db.places, ctx({ profile: { weights: { relax: 1, swim: 1, food: .6, culture: .5 } }, weather: { sky: 'rain', temp: 24 } }), { count: 5 }); assert.ok(r.every(e => e.p.env !== 'out'), r.map(e => e.p.name).join()); });
test('nothing known to be closed is ever recommended', () => { for (const h of [7, 13, 20, 23]) for (const p of [relaxer, hiker, city]) for (const e of recommend(db.places, ctx({ profile: p, now: at(h) }), { count: 8 })) assert.notEqual(e.open.state, 'closed', e.p.name); });
test('Hanauma Bay is closed on Tuesdays', () => { assert.equal(evaluate(find(/^Hanauma Bay$/), ctx({ now: at(9) })).open.state, 'closed'); assert.equal(evaluate(find(/^Hanauma Bay$/), ctx({ now: at(9, 14) })).open.state, 'open'); });
test('guest-only pools appear only for guests of that hotel', () => {
  const pool = db.places.find(p => p.kind === 'pool' && p.access === 'guests'), x = o => recommend(db.places, ctx({ profile: { ...relaxer, stay: o } }), { count: 200, minimum: 0, varied: false }).findIndex(e => e.p.id === pool.id);
  const inn = x(pool.hotel), out = x(null); assert.ok(inn >= 0 && inn < 60, 'rank ' + inn); assert.ok(out === -1 || out > 150, 'rank ' + out);
});
test('taste outweighs fame', () => { assert.ok(WEIGHTS.taste > 10 * WEIGHTS.popular); const c = ctx({ profile: { weights: { relax: 1, swim: 1, hidden: 1 }, crowd: -1 } }), r = recommend(db.places, c, { count: 6 }); assert.ok(r.some(e => !e.p.notable), 'no lesser-known place'); });
test('ratings help, but a better match with a lower rating still wins', () => { const beach = find(/^Kaimana Beach$/), mall = find(/^Ala Moana Center$/), c = ctx({ profile: relaxer, ratings: { [beach.id]: { value: 4.1 }, [mall.id]: { value: 4.9 } } }); assert.ok(evaluate(beach, c).score > evaluate(mall, c).score); });
test('missing data is skipped, not invented', () => { const e = evaluate(find(/^Kaimana Beach$/), ctx({ weather: null })); assert.equal(e.f.weather, null); assert.equal(e.f.rating, null); assert.ok(!e.parts.some(x => x.k === 'rating')); });
test('learning shifts taste and stays bounded', () => { const m = db.places.filter(p => p.kind === 'museum').slice(0, 6), up = learn(m.map(p => ({ id: p.id, type: 'star5' })), byId).delta; assert.ok(up.culture > .2 && up.culture <= .45); assert.ok(learn(m.map(p => ({ id: p.id, type: 'notme' })), byId).delta.culture < -.1); });
test('refresh offers different places', () => { const c = ctx({ profile: relaxer }), a = recommend(db.places, c, { count: 4 }), b = recommend(db.places, c, { count: 4, skip: new Set(a.map(e => e.p.id)), seed: 2 }); assert.ok(!b.some(e => a.some(x => x.p.id === e.p.id))); });
test('every pick can say why', () => { const c = ctx({ profile: relaxer }); for (const e of recommend(db.places, c)) { assert.match(explain(e, c)[0], /^You enjoy/); } const used = new Set(), L = recommend(db.places, c, { count: 8 }).map(e => headline(e, c, db.places, used)); assert.equal(new Set(L).size, L.length, L.join(' | ')); });
test('own words: likes, dislikes and practical limits', () => { const r = readTaste('I love finding quiet beaches and looking at the ocean. I hate shopping. We don’t have a car and I’d rather not spend a lot.'); assert.equal(r.weights.swim, 1); assert.equal(r.weights.shop, 0); assert.ok(r.weights.hidden > .5); assert.equal(r.practical.car, false); assert.equal(r.practical.budget, 1); });
test('your own hotel’s pool needs no pass and is not priced', () => { const p = db.places.find(p => p.dayPass && p.kind === 'pool'); const e = evaluate(p, ctx({ profile: { ...relaxer, stay: p.hotel, budget: 0 } })); assert.equal(e.f.cost, null); assert.equal(e.f.open, .5); });

import { LIKES, toggleLike, likesFor } from '../src/core/likes.js';
const tapped = (...ids) => ids.reduce((p, id) => ({ ...p, ...toggleLike(p, id) }), { likes: [], weights: {} });
test('tapping specific things brings back those things', () => {
  const run = (ids, h = 13) => recommend(db.places, ctx({ profile: tapped(...ids), now: at(h, 14) }), { count: 5 });
  assert.match(run(['asian'], 19).slice(0, 3).map(e => e.p.name + ' ' + e.p.cuisine).join(), /japan|sushi|ramen|korean|thai|chinese|vietnam|asian|noodle/i);
  assert.ok(run(['museum', 'old']).slice(0, 3).every(e => e.p.cat === 'culture'));
  assert.ok(run(['hike'], 8).slice(0, 2).every(e => ['trail', 'waterfall'].includes(e.p.kind)));
  const mix = run(['beach', 'coffee', 'sunset'], 10); assert.ok(new Set(mix.map(e => e.p.kind)).size >= 3, mix.map(e => e.p.name).join());
});
test('a specific cuisine beats restaurants in general', () => { const c = ctx({ profile: tapped('italian'), now: at(19, 14) }), [a, b] = [db.places.find(p => p.kind === 'restaurant' && likesFor(p, ['italian']).length), db.places.find(p => p.kind === 'restaurant' && !likesFor(p, ['italian']).length)]; assert.ok(evaluate(a, c).f.taste > evaluate(b, c).f.taste + .15); });
test('untapping undoes only that pick', () => { let p = tapped('pool', 'gardens'); p = { ...p, weights: { ...p.weights, shop: .6 } }; p = { ...p, ...toggleLike(p, 'pool') }; assert.equal(p.weights.pools, 0); assert.equal(p.weights.relax, .8); assert.equal(p.weights.shop, .6); });

test('getting around: walking, both and driving', () => {
  const run = by => recommend(db.places, ctx({ profile: { ...relaxer, by, walkMins: 25 }, now: at(13, 14) }), { count: 12 });
  assert.ok(run('walk').slice(0, 5).every(e => e.travel.mode === 'walk' && e.travel.mins <= 25)); const both = run('both').map(e => e.travel.mode); assert.ok(both.includes('walk') && both.includes('drive'));
  assert.ok(run('drive').every(e => e.travel.mode === 'drive' || e.travel.mins <= 6));
});
test('two filters of one kind mean either', () => { const n = f => recommend(db.places, ctx({ profile: relaxer }), { filters: f, count: 9999, varied: false }).length; assert.equal(n(['in', 'out']), n([])); assert.ok(n(['free', 'premium']) > n(['free'])); assert.ok(n(['in', 'food']) < n(['in'])); });
