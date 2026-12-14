// Business-day helpers in the shop's time zone (servers run in UTC; the shop does not).

const fmtCache = new Map();
function partsIn(date, timeZone) {
  if (!fmtCache.has(timeZone)) {
    fmtCache.set(timeZone, new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }
  const p = Object.fromEntries(fmtCache.get(timeZone).formatToParts(date).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

function offsetMs(date, timeZone) {
  const p = partsIn(date, timeZone);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - (date.getTime() - date.getMilliseconds());
}

// UTC instant at which the given calendar day starts in timeZone.
export function zonedDayStart(y, m, d, timeZone) {
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - offsetMs(new Date(guess), timeZone);
  t = guess - offsetMs(new Date(t), timeZone);
  return new Date(t);
}

export function zonedYmd(date, timeZone) {
  const p = partsIn(date, timeZone);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

export const parseYmd = (s) => s.split('-').map(Number);

// Adds n calendar days to a YYYY-MM-DD string.
export function addDays(ymdStr, n) {
  const [y, m, d] = parseYmd(ymdStr);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

// [from, to) UTC range covering whole local days fromYmd..toYmd inclusive.
export function dayRange(fromYmd, toYmd, timeZone) {
  const [fy, fm, fd] = parseYmd(fromYmd);
  const [ty, tm, td] = parseYmd(addDays(toYmd, 1));
  return { from: zonedDayStart(fy, fm, fd, timeZone), to: zonedDayStart(ty, tm, td, timeZone) };
}

export function daysBetween(fromYmd, toYmd) {
  const [a, b] = [fromYmd, toYmd].map((s) => Date.UTC(...parseYmd(s).map((v, i) => (i === 1 ? v - 1 : v))));
  return Math.round((b - a) / 864e5) + 1;
}
