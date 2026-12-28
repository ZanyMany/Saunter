// Wall-clock parts of a moment in the DESTINATION's time zone, not the phone's.
const cache = {};
export function local(date, tz) {
  const f = cache[tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { dow, y: +p.year, m: +p.month, d: +p.day, h: +p.hour + p.minute / 60, mins: +p.hour * 60 + +p.minute };
}
export const time = (date, tz) => date.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm');
export const day = (date, tz) => date.toLocaleDateString('en-US', { timeZone: tz, weekday: 'long' });
