// What the app remembers about one person. Kept on the device, and, when the page
// runs in claude.ai, copied to their private storage so it follows them.
const KEY = 'saunter.v1';
export const blankProfile = () => ({ likes: [], weights: {}, words: '', walkMins: 20, by: 'both', travel: 30, budget: 2, plan: 0, crowd: 0, stay: null });
const blank = () => ({ v: 1, at: 0, onboarded: false, profile: blankProfile(), log: {}, events: [], today: {}, yes: {}, never: [], kept: {}, units: null, free: 210, place: null });
export let S = blank();
let remote = null, timer = 0; const subs = new Set();
const clean = d => ({ ...blank(), ...d, profile: { ...blankProfile(), ...d?.profile, by: d?.profile?.by || (d?.profile?.car === false ? 'walk' : 'both') } });

export function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.v === 1) S = clean(d); } catch { /* private mode */ } return S; }
export function save(change) { change?.(S); S.at = Date.now(); if (S.events.length > 400) S.events.splice(0, S.events.length - 400); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* full or blocked */ } clearTimeout(timer); timer = setTimeout(push, 1200); }
let busy = false, again = false;
async function push() { if (!remote) return; if (busy) { again = true; return; } busy = true; try { await remote.set(JSON.parse(JSON.stringify(S))); } catch { /* stays on the device */ } busy = false; if (again) { again = false; push(); } }
export async function connectRemote() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const doc = db.doc(`data/users/${id}/state`), snap = await doc.get();
    if (snap.metadata?.fromCache) return;            // not a real answer yet, so don't risk overwriting
    remote = doc;
    if (snap.exists && snap.data()?.at > S.at) { S = clean(JSON.parse(JSON.stringify(snap.data()))); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /**/ } subs.forEach(f => f()); } else if (S.at) push();
  } catch { /* works without it */ }
}
export const onRemote = f => subs.add(f);
export function reset() { const u = S.units; S = blank(); S.units = u; save(); }

export const slim = p => { const { _h, ...q } = p; return q; };
export function event(type, p) { save(s => { s.events.push({ id: p.id, type, at: Date.now() }); s.kept[p.id] = slim(p); }); }
export function toggleSave(p) { const on = !S.log[p.id]?.saved; save(s => { s.log[p.id] = { ...s.log[p.id], saved: on, at: Date.now() }; s.kept[p.id] = slim(p); if (on) s.events.push({ id: p.id, type: 'save', at: Date.now() }); else s.events = s.events.filter(e => !(e.id === p.id && e.type === 'save')); }); return on; }
export function been(p, stars) { save(s => { const l = s.log[p.id] || {}; s.events = s.events.filter(e => !(e.id === p.id && /^star|^visit/.test(e.type))); s.log[p.id] = { ...l, been: true, stars: stars ?? l.stars ?? null, beenAt: l.beenAt || Date.now() }; s.kept[p.id] = slim(p); s.events.push({ id: p.id, type: stars ? 'star' + stars : 'visit', at: Date.now() }); }); }
export function notBeen(p) { save(s => { delete s.log[p.id]?.been; delete s.log[p.id]?.stars; s.events = s.events.filter(e => !(e.id === p.id && /^star|^visit/.test(e.type))); }); }
