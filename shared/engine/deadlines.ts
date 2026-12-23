import { addBusinessDays, addDays, addMonths, daysInMonth, dow, isBusinessDay, nextBusinessDay, ymd } from './holidays';
import type { Adjust, DeadlineKind, DeadlineResult, DeadlineRule, DeadlineSpec, Facts, Occurrence } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const adjustDate = (iso: string, a: Adjust) => (a.rule === 'none' ? { date: iso, reason: null } : nextBusinessDay(iso, a.calendar));
const need = (...missing: string[]): DeadlineResult => ({ status: 'needs_info', missing });

function occ(kind: DeadlineKind, key: string, label: string, start: string | null, end: string | null, base: string, a: Adjust): Occurrence {
  const { date, reason } = adjustDate(base, a);
  return { kind, periodKey: key, periodLabel: label, periodStart: start, periodEnd: end, baseDate: base, dueDate: date, adjustmentReason: reason };
}
function dueAfter(periodEnd: string, monthsAfter: number, day: number | 'last') {
  const idx = Number(periodEnd.slice(0, 4)) * 12 + Number(periodEnd.slice(5, 7)) - 1 + monthsAfter;
  const y = Math.floor(idx / 12), m = (idx % 12) + 1;
  return ymd(y, m, day === 'last' ? daysInMonth(y, m) : Math.min(day, daysInMonth(y, m)));
}
/** Tax years ending in month `fye` that could produce a due date near [from, to]. */
function taxYears(from: string, to: string, fye: number) {
  const out: { label: string; key: string; start: string; end: string }[] = [];
  for (let y = Number(from.slice(0, 4)) - 2; y <= Number(to.slice(0, 4)) + 1; y++) {
    const end = ymd(y, fye, daysInMonth(y, fye));
    out.push({ end, start: addDays(addMonths(ymd(y, fye, 1), -11), 0), key: `TY-${end}`, label: fye === 12 ? `Tax year ${y}` : `Fiscal year ended ${MONTHS[fye - 1]} ${y}` });
  }
  return out;
}

/** Paydays between two dates, or null when the profile cannot establish them. */
export function paydays(freq: string, anchor: string, from: string, to: string, second?: string | null): string[] | null {
  const out: string[] = [];
  if (freq === 'weekly' || freq === 'biweekly') {
    const step = freq === 'weekly' ? 7 : 14;
    let d = anchor;
    while (d > from) d = addDays(d, -step);
    for (; d <= to; d = addDays(d, step)) if (d >= from) out.push(d);
    return out;
  }
  if (freq === 'monthly') {
    for (let i = -24; i <= 36; i++) { const d = addMonths(anchor, i); if (d >= from && d <= to) out.push(d); }
    return out;
  }
  if (freq === 'semimonthly' && second) {
    // The two dates give the two days of the month. A month-end date means "last day of the month".
    const days = [anchor, second].map((d) => { const day = Number(d.slice(8)); return day === daysInMonth(Number(d.slice(0, 4)), Number(d.slice(5, 7))) ? 31 : day; });
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) for (let m = 1; m <= 12; m++) for (const day of new Set(days)) { const d = ymd(y, m, Math.min(day, daysInMonth(y, m))); if (d >= from && d <= to) out.push(d); }
    return [...new Set(out)].sort();
  }
  return null;
}

/** Semiweekly rule: Wed-Fri paydays are due next Wednesday; Sat-Tue paydays next Friday. */
export function semiweeklyDue(payday: string): { base: string; due: string; reason: string | null } {
  const wd = dow(payday);
  const wedToFri = wd >= 3 && wd <= 5;
  const periodEnd = addDays(payday, wedToFri ? 5 - wd : (2 - wd + 7) % 7);
  const base = addDays(periodEnd, wedToFri ? 5 : 3);
  // Depositors get at least 3 business days after the period closes; holidays inside that window extend it.
  const due = addBusinessDays(periodEnd, 3, 'us_dc');
  return due > base ? { base, due, reason: `Moved from ${base} (legal holiday in the 3-business-day window)` } : { base, due: base, reason: null };
}

function run(rule: DeadlineRule, spec: DeadlineSpec, facts: Facts, from: string, to: string): DeadlineResult {
  const k = rule.kind;
  const f = (n: string) => { const v = facts[n]; return v === null || v === undefined || v === '' ? null : v; };
  const keep = (xs: Occurrence[]): DeadlineResult => ({ status: 'determined', occurrences: xs.filter((o) => o.dueDate >= from && o.dueDate <= to).sort((a, b) => a.dueDate.localeCompare(b.dueDate)) });
  const y0 = Number(from.slice(0, 4)) - 1, y1 = Number(to.slice(0, 4));
  switch (spec.type) {
    case 'by_fact': {
      const v = f(spec.fact);
      const chosen = v === null ? undefined : spec.options[String(v)];
      return chosen ? run(rule, chosen, facts, from, to) : need(spec.fact);
    }
    case 'period': {
      if (spec.frequency === 'annual') {
        const fye = spec.basis === 'calendar' ? 12 : f('fiscal_year_end_month');
        if (fye === null) return need('fiscal_year_end_month');
        return keep(taxYears(from, to, Number(fye)).map((t) => occ(k, t.key, t.label, t.start, t.end, dueAfter(t.end, spec.due.monthsAfter, spec.due.day), spec.adjust)));
      }
      const size = spec.frequency === 'monthly' ? 1 : 3;
      const xs: Occurrence[] = [];
      for (let y = y0; y <= y1; y++) for (let m = size; m <= 12; m += size) {
        const end = ymd(y, m, daysInMonth(y, m));
        xs.push(occ(k, size === 1 ? `${y}-${String(m).padStart(2, '0')}` : `${y}-Q${m / 3}`, size === 1 ? `${MONTHS[m - 1]} ${y}` : `Q${m / 3} ${y}`,
          ymd(y, m - size + 1, 1), end, dueAfter(end, spec.due.monthsAfter, spec.due.day), spec.adjust));
      }
      return keep(xs);
    }
    case 'installments': {
      const fye = spec.basis === 'calendar' ? 12 : f('fiscal_year_end_month');
      if (fye === null) return need('fiscal_year_end_month');
      return keep(taxYears(from, to, Number(fye)).flatMap((t) => spec.months.map((m, i) => {
        const first = addMonths(t.start, m - 1);
        return occ(k, `${t.key}-I${i + 1}`, `${t.label}, installment ${i + 1}`, t.start, t.end, `${first.slice(0, 8)}${String(spec.day).padStart(2, '0')}`, spec.adjust);
      })));
    }
    case 'anniversary': {
      const e = f(spec.event);
      if (e === null) return need(spec.event);
      const m = Number(String(e).slice(5, 7)), start = Number(String(e).slice(0, 4));
      const xs: Occurrence[] = [];
      for (let y = Math.max(y0, start + 1); y <= y1; y++) xs.push(occ(k, `${y}`, `${y}`, null, null, ymd(y, m, daysInMonth(y, m)), spec.adjust));
      return keep(xs);
    }
    case 'event_offset': {
      const e = f(spec.event);
      if (e === null) return need(spec.event);
      const base = spec.businessDays ? addBusinessDays(String(e), spec.businessDays, spec.calendar ?? 'us_dc') : addDays(String(e), spec.days ?? 0);
      return keep([occ(k, `EV-${e}`, 'One time', null, null, base, spec.adjust)]);
    }
    case 'tax_year_start_offset': {
      const fye = f('fiscal_year_end_month');
      if (fye === null) return need('fiscal_year_end_month');
      const formed = f('formation_date') as string | null;
      return keep(taxYears(from, to, Number(fye)).map((t) => {
        // A first tax year starts when the entity does, not on the first of the year.
        const start = formed && formed > t.start && formed <= t.end ? formed : t.start;
        return occ(k, t.key, `Effective for ${t.label.toLowerCase()}`, start, t.end, addDays(addMonths(start, spec.months), spec.days - 1), spec.adjust);
      }));
    }
    case 'fixed_annual': {
      const xs: Occurrence[] = [];
      for (let y = y0; y <= y1; y++) xs.push(occ(k, `${y}`, `${y}`, null, null, ymd(y, spec.month, spec.day), spec.adjust));
      return keep(xs);
    }
    case 'payroll_deposit': {
      const s = f('irs_deposit_schedule');
      if (s === null) return need('irs_deposit_schedule');
      if (s === 'monthly') return run(rule, { type: 'period', frequency: 'monthly', basis: 'calendar', due: { monthsAfter: 1, day: 15 }, adjust: { rule: 'next_business_day', calendar: 'us_dc' } }, facts, from, to);
      const freq = f('payroll_frequency'), anchor = f('next_payday');
      const miss = [freq === null && 'payroll_frequency', anchor === null && 'next_payday'].filter(Boolean) as string[];
      if (miss.length) return need(...miss);
      const days = paydays(String(freq), String(anchor), addDays(from, -14), to, f('second_payday') as string | null);
      if (!days) return need('second_payday');
      return keep(days.map((d) => { const r = semiweeklyDue(d); return { kind: k, periodKey: `PD-${d}`, periodLabel: `Payday ${d}`, periodStart: d, periodEnd: d, baseDate: r.base, dueDate: r.due, adjustmentReason: r.reason }; }));
    }
  }
}

export const calculateDeadlines = (rule: DeadlineRule, facts: Facts, from: string, to: string) => run(rule, rule.spec, facts, from, to);

/** $100,000 next-day rule: due the next business day after the liability accumulates. */
export const nextDayDeposit = (accumulatedOn: string) => {
  let d = addDays(accumulatedOn, 1);
  while (!isBusinessDay(d, 'us_dc')) d = addDays(d, 1);
  return d;
};
/** Extended filing date. Extensions run from the original statutory date, then the weekend rule applies. */
export const extendedDate = (baseDate: string, months: number, adjust: Adjust) => adjustDate(addMonths(baseDate, months), adjust).date;
export function specAdjust(spec: DeadlineSpec): Adjust { return 'adjust' in spec ? spec.adjust : { rule: 'none' }; }

/** How often a rule repeats for this business, for the returns schedule. */
export function frequencyOf(spec: DeadlineSpec, facts: Facts): 'monthly' | 'quarterly' | 'annual' | 'payday' | 'one_time' | 'unknown' {
  switch (spec.type) {
    case 'period': return spec.frequency;
    case 'installments': return 'quarterly';
    case 'anniversary': case 'fixed_annual': return 'annual';
    case 'payroll_deposit': { const v = facts.irs_deposit_schedule; return v === 'monthly' ? 'monthly' : v === 'semiweekly' ? 'payday' : 'unknown'; }
    case 'by_fact': { const o = spec.options[String(facts[spec.fact] ?? '')]; return o ? frequencyOf(o, facts) : 'unknown'; }
    default: return 'one_time';
  }
}
