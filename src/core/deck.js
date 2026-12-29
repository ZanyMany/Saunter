// The yes/no deck: what to show next, in what order, and why it's worth a look.
import { recommend, evaluate } from './engine.js';
import { INTEREST_IDS, KINDS } from './taxonomy.js';
import { like } from './likes.js';

const EVERY = 4; // one card in four is something outside their usual taste
const first = p => (p.cuisine || '').toLowerCase().split(' and ')[0];

// opts: cats (a focus such as food), dish (one of the food likes), filters, noes (places
// turned down today), keep (the card already showing underneath, which must not change).
export function buildDeck(places, ctx, { cats = null, dish = null, filters = [], noes = [], keep = null, count = 40 } = {}) {
  // Not having picked something means maybe, not no. Only a clear dislike (0) stays at the bottom.
  const asked = ctx.profile.weights || {}, open = { ...ctx, weights: Object.fromEntries(INTEREST_IDS.map(i => [i, asked[i] === 0 ? ctx.weights[i] : Math.max(ctx.weights[i] || 0, .42)])) };
  const focus = !!cats, is = dish && like(dish)?.is, off = p => !focus && !filters.length && Object.entries(KINDS[p.kind].t || {}).some(([i, v]) => v >= .8 && asked[i] === 0), pool = is ? places.filter(is) : places.filter(p => !off(p));
  const all = recommend(pool, open, { cats: is ? null : cats, filters, varied: false, count: 600, minimum: 0 }).filter(e => e.score > (focus ? .18 : .3) && !e.blocks.includes('closed') && !e.blocks.includes('guests'));
  const minus = p => noes.reduce((s, q) => s + (focus ? (first(q) && first(q) === first(p) ? .1 : q.kind === p.kind && !first(p) ? .02 : 0) : q.kind === p.kind ? .09 : q.cat === p.cat ? .04 : 0), 0);
  // With no public rating, a well-documented place is the better bet than a bare name.
  const cand = all.map(e => ({ e, s: e.score - minus(e.p) + (focus ? Math.min(e.p.facts || 0, 6) * .014 : 0) }));
  const wild = focus || filters.length ? [] : surprises(pool, ctx, new Set(all.slice(0, 6).map(e => e.p.cat)));
  const out = [], kinds = {}, cats2 = {}, dishes = {}, used = new Set(), push = e => { out.push(e); used.add(e.p.id); kinds[e.p.kind] = (kinds[e.p.kind] || 0) + 1; cats2[e.p.cat] = (cats2[e.p.cat] || 0) + 1; const d = first(e.p); if (d) dishes[d] = (dishes[d] || 0) + 1; };
  if (keep) push(keep);
  while (out.length < count) {
    if (out.length % EVERY === 2 && wild.length) { const w = wild.find(e => !used.has(e.p.id) && !cats2[e.p.cat] && minus(e.p) < .1) || wild.find(e => !used.has(e.p.id) && minus(e.p) < .1); if (w) { push({ ...w, wild: true }); continue; } }
    let best = null, top = -9;
    for (const x of cand) if (!used.has(x.e.p.id)) {
      const p = x.e.p, v = x.s - (focus ? (dishes[first(p)] || 0) * .035 : Math.min(kinds[p.kind] || 0, 4) * .16 + Math.min(cats2[p.cat] || 0, 4) * .05);
      if (v > top) { top = v; best = x.e; }
    }
    if (!best) break; push(best);
  }
  return out;
}

// Good places in categories they didn't ask for, judged as if they had an open mind.
function surprises(places, ctx, seen) {
  const w = {}; for (const i of INTEREST_IDS) w[i] = Math.max(ctx.weights[i] || 0, .65);
  const open = { ...ctx, weights: w, profile: { ...ctx.profile, likes: [] } }, best = {};
  for (const p of places) {
    if (p.kind === 'hotel' || p.brand || seen.has(p.cat) || ctx.hidden?.has(p.id) || !(p.notable || p.facts >= 2)) continue;
    const e = evaluate(p, open); if (e.blocks.length || e.f.time < .4 || (e.f.weather ?? 1) < .5) continue;
    (best[p.cat] ||= []).push(e);
  }
  const lists = Object.values(best).map(l => l.sort((a, b) => b.score - a.score).slice(0, 3)).sort((a, b) => b[0].score - a[0].score), out = [];
  for (let i = 0; i < 3; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

// Short facts that help someone decide in a second. Only things the data really says.
export function highlights(e, ctx) {
  const { p, open, travel } = e, h = [];
  if (p.here) h.push('Right by your hotel'); else if (travel.mode === 'walk' && travel.mins <= 5) h.push('Really close');
  if (p.hotel && p.hotel === ctx.profile.stay) h.push('At your hotel');
  if (p.byWater) h.push('Close to the water');
  h.push(...(p.hl || []));
  if (p.cost === 0 && p.cat !== 'pool') h.push('Free');
  if (open.state === 'open' && !open.allDay && open.left > 180) h.push('Open for hours yet');
  if (p.notable && p.cat !== 'food') h.push('Well known');
  else if (!p.brand && (p.t.hidden || 0) >= .4) h.push('Off the main trail');
  if (p.busy <= .25) h.push('Likely quiet');
  if (KINDS[p.kind].mins <= 40 && p.cat !== 'food') h.push('Quick stop');
  return [...new Set(h)].slice(0, 5);
}
