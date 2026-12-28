// Reads the common part of the OpenStreetMap opening_hours format.
// Anything it does not fully understand returns 'unknown'. It never guesses.
const D = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s); return m && +m[1] <= 48 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };

export function parseHours(text) {
  if (!text) return null;
  let s = text.trim().replace(/[–—]/g, '-').replace(/\s*-\s*/g, '-').replace(/\s*,\s*/g, ',');
  if (s === '24/7') return [{ days: [0, 1, 2, 3, 4, 5, 6], spans: [[0, 1440]] }];
  const rules = [];
  for (const part of s.split(/;/).map(x => x.trim()).filter(Boolean)) {
    const toks = part.replace(/"[^"]*"/g, '').trim().split(/\s+/);
    let days = null, dates = null, spans = null, off = false, holiday = false;
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (/^(off|closed)$/i.test(t)) off = true;
      else if (/^open$/i.test(t)) { /* default */ }
      else if (MON.includes(t) && /^\d{1,2}$/.test(toks[i + 1] || '')) { dates = [MON.indexOf(t) + 1, +toks[++i]]; }
      else if (/^(PH|SH)$/.test(t)) holiday = true;
      else if (/^((Su|Mo|Tu|We|Th|Fr|Sa|PH)(-(Su|Mo|Tu|We|Th|Fr|Sa))?,?)+$/.test(t)) {
        days = [];
        for (const r of t.split(',').filter(Boolean)) {
          if (r === 'PH') continue;
          const [a, b] = r.split('-').map(x => D.indexOf(x));
          if (b === undefined) days.push(a); else for (let k = a; ; k = (k + 1) % 7) { days.push(k); if (k === b) break; }
        }
      } else if (/^(sunrise|sunset|\d{1,2}:\d{2})-(sunrise|sunset|\d{1,2}:\d{2})\+?(,|$)/.test(t)) {
        spans = [];
        for (const r of t.split(',')) {
          const [a, b] = r.replace('+', '').split('-');
          const v = x => x === 'sunrise' || x === 'sunset' ? x : hm(x);
          const A = v(a), B = v(b); if (A == null || B == null) return null;
          spans.push([A, B]);
        }
      } else return null; // not understood: do not guess
    }
    if (!spans && !off) return null;
    rules.push({ days: days || (holiday ? [] : [0, 1, 2, 3, 4, 5, 6]), dates, spans: off ? [] : spans });
  }
  return rules.length ? rules : null;
}

function spansFor(rules, dow, m, d, sun) {
  let out = null;
  for (const r of rules) {
    if (r.dates ? (r.dates[0] === m && r.dates[1] === d) : r.days.includes(dow)) out = r.spans;
  }
  return (out || []).map(([a, b]) => {
    const f = x => x === 'sunrise' ? sun.rise : x === 'sunset' ? sun.set : x;
    let A = f(a), B = f(b); if (B <= A) B += 1440; return [A, B];
  });
}

// now: {dow,m,d,mins}. sun: {rise,set} in local minutes.
export function openState(rules, now, sun = { rise: 360, set: 1080 }) {
  if (!rules) return { state: 'unknown' };
  const y = (now.dow + 6) % 7, prev = spansFor(rules, y, 0, 0, sun).filter(([, b]) => b > 1440).map(([a, b]) => [a - 1440, b - 1440]);
  const today = spansFor(rules, now.dow, now.m, now.d, sun), all = [...prev, ...today].sort((a, b) => a[0] - b[0]);
  for (const [a, b] of all) if (now.mins >= a && now.mins < b) return { state: 'open', until: b, left: b - now.mins, allDay: b - a >= 1440, today };
  const next = today.find(([a]) => a > now.mins);
  if (next) return { state: 'closed', opens: next[0], today };
  for (let k = 1; k <= 7; k++) { const s = spansFor(rules, (now.dow + k) % 7, 0, 0, sun); if (s.length) return { state: 'closed', opens: s[0][0], inDays: k, day: D[(now.dow + k) % 7], today }; }
  return { state: 'closed', today };
}
export const clock = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), n = Math.round(m % 60); return `${h % 12 || 12}${n ? ':' + String(n).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
