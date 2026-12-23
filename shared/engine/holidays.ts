import type { HolidayCalendar } from './types';

/** All dates are plain ISO calendar dates (YYYY-MM-DD) handled in UTC, so no time zone can shift a deadline. */
export const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const ymd = (y: number, m: number, d: number) => toIso(new Date(Date.UTC(y, m - 1, d)));
export const addDays = (iso: string, n: number) => { const d = toDate(iso); d.setUTCDate(d.getUTCDate() + n); return toIso(d); };
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const dow = (iso: string) => toDate(iso).getUTCDay();
/** Adds months and clamps to month end (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(iso: string, n: number) {
  const d = toDate(iso);
  const idx = d.getUTCFullYear() * 12 + d.getUTCMonth() + n;
  const y = Math.floor(idx / 12), m = (idx % 12) + 1;
  return ymd(y, m, Math.min(d.getUTCDate(), daysInMonth(y, m)));
}

const nth = (y: number, m: number, wd: number, n: number) => ymd(y, m, 1 + ((wd - dow(ymd(y, m, 1)) + 7) % 7) + (n - 1) * 7);
const lastDow = (y: number, m: number, wd: number) => { const e = ymd(y, m, daysInMonth(y, m)); return addDays(e, -((dow(e) - wd + 7) % 7)); };
const observed = (iso: string) => (dow(iso) === 6 ? addDays(iso, -1) : dow(iso) === 0 ? addDays(iso, 1) : iso);

function holidaysFor(y: number, cal: HolidayCalendar): Map<string, string> {
  if (cal === 'weekend_only') return new Map();
  const list: [string, string][] = [
    [observed(ymd(y, 1, 1)), "New Year's Day"], [observed(ymd(y + 1, 1, 1)), "New Year's Day"],
    [nth(y, 1, 1, 3), 'Martin Luther King Jr. Day'], [nth(y, 2, 1, 3), "Presidents' Day"],
    [lastDow(y, 5, 1), 'Memorial Day'], [observed(ymd(y, 6, 19)), 'Juneteenth'], [observed(ymd(y, 7, 4)), 'Independence Day'],
    [nth(y, 9, 1, 1), 'Labor Day'], [observed(ymd(y, 11, 11)), 'Veterans Day'], [nth(y, 11, 4, 4), 'Thanksgiving Day'],
    [observed(ymd(y, 12, 25)), 'Christmas Day'],
  ];
  if (cal === 'us_dc') {
    list.push([nth(y, 10, 1, 2), 'Columbus Day'], [observed(ymd(y, 4, 16)), 'D.C. Emancipation Day']);
    if ((y - 2021) % 4 === 0) { const i = ymd(y, 1, 20); list.push([dow(i) === 0 ? addDays(i, 1) : i, 'Inauguration Day']); }
  } else list.push([addDays(nth(y, 11, 4, 4), 1), 'Native American Heritage Day']);
  return new Map(list);
}
const cache = new Map<string, Map<string, string>>();
export function holidayName(iso: string, cal: HolidayCalendar): string | null {
  const y = Number(iso.slice(0, 4)), k = `${y}:${cal}`;
  if (!cache.has(k)) cache.set(k, holidaysFor(y, cal));
  return cache.get(k)!.get(iso) ?? null;
}
export const isBusinessDay = (iso: string, cal: HolidayCalendar) => ![0, 6].includes(dow(iso)) && !holidayName(iso, cal);

export function nextBusinessDay(iso: string, cal: HolidayCalendar): { date: string; reason: string | null } {
  const why: string[] = [];
  let d = iso;
  while (!isBusinessDay(d, cal)) { why.push(holidayName(d, cal) ?? (dow(d) === 6 ? 'Saturday' : 'Sunday')); d = addDays(d, 1); }
  return { date: d, reason: why.length ? `Moved from ${iso} (${[...new Set(why)].join(', ')})` : null };
}
export function addBusinessDays(iso: string, n: number, cal: HolidayCalendar) {
  let d = iso;
  for (let left = n; left > 0;) { d = addDays(d, 1); if (isBusinessDay(d, cal)) left--; }
  return d;
}
