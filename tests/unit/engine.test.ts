import { describe, expect, it } from 'vitest';
import { evaluateCondition, evaluateRule } from '@shared/engine/evaluate';
import { calculateDeadlines, extendedDate, nextDayDeposit, semiweeklyDue } from '@shared/engine/deadlines';
import { addDays, addMonths, holidayName, nextBusinessDay } from '@shared/engine/holidays';
import { buildFacts } from '@shared/engine/facts';
import { taskTitle } from '@shared/decide';
import { requirements } from '@shared/knowledge/requirements';
import { rates, thresholds } from '@shared/knowledge/rates';
import { sources } from '@shared/knowledge/sources';
import type { Facts } from '@shared/engine/types';

const at = (date: string) => (code: string) => thresholds.find((t) => t.code === code && t.from <= date && (!t.to || t.to >= date) && t.status === 'published')?.value ?? null;
const req = (c: string) => requirements.find((r) => r.code === c)!;
const evalReq = (c: string, f: Facts, date = '2026-12-22') => evaluateRule(req(c).condition, req(c).exemptions ?? [], f, at(date));
const due = (c: string, f: Facts, from: string, to: string, i = 0) => { const r = calculateDeadlines(req(c).deadlines![i], f, from, to); if (r.status !== 'determined') throw new Error('needs ' + r.missing); return r.occurrences; };

describe('three-valued logic', () => {
  const t = () => null;
  it('keeps unknown separate from false and zero', () => {
    expect(evaluateCondition({ fact: 'x', op: 'gte', value: 0 }, { x: null }, t).result).toBe('unknown');
    expect(evaluateCondition({ fact: 'x', op: 'eq', value: false }, {}, t).result).toBe('unknown');
    expect(evaluateCondition({ fact: 'x', op: 'gte', value: 0 }, { x: 0 }, t).result).toBe('true');
  });
  it('resolves AND / OR when one side decides', () => {
    const u = { fact: 'u', op: 'eq', value: 1 } as const, y = { fact: 'y', op: 'eq', value: 1 } as const, n = { fact: 'n', op: 'eq', value: 1 } as const, f = { y: 1, n: 0 };
    expect(evaluateCondition({ any: [u, y] }, f, t).result).toBe('true');
    expect(evaluateCondition({ all: [u, n] }, f, t).result).toBe('false');
    expect(evaluateCondition({ all: [u, y] }, f, t)).toMatchObject({ result: 'unknown', missing: ['u'] });
    expect(evaluateCondition({ not: u }, f, t).result).toBe('unknown');
  });
  it('treats a threshold with no approved value as unknown', () => expect(evaluateCondition({ fact: 'x', op: 'gt', threshold: 'none' }, { x: 5 }, t).result).toBe('unknown'));
});

describe('every published rule', () => {
  for (const r of requirements) {
    it(`${r.code} has evidence from a source that was read, and passes its cases`, () => {
      expect(r.evidence.length).toBeGreaterThan(0);
      for (const e of r.evidence) expect(sources[e.source].readOn).toBeTruthy();
      expect(r.tests.length).toBeGreaterThan(1);
      for (const t of r.tests) expect(evaluateRule(r.condition, r.exemptions ?? [], t.facts, at('2026-12-22')).applicability, t.name).toBe(t.expect);
      if (r.deadlines) expect(new Set(r.deadlines.map((d) => d.code)).size).toBe(r.deadlines.length);
    });
  }
  it('published rates all have a value and a source', () => { for (const x of [...rates, ...thresholds]) if (x.status === 'published') { expect(x.value).not.toBeNull(); expect(x.source).toBeTruthy(); } });
  it('no rate has overlapping effective periods', () => { for (const x of [...rates, ...thresholds]) expect([...rates, ...thresholds].filter((o) => o.code === x.code && o.from <= (x.to ?? '9999') && (o.to ?? '9999') >= x.from).length).toBe(1); });
});

describe('deadlines', () => {
  it('moves weekend and holiday dates by the authority’s own calendar', () => {
    expect(nextBusinessDay('2027-01-31', 'us_dc').date).toBe('2027-02-01');
    expect(nextBusinessDay('2028-04-15', 'us_dc').date).toBe('2028-04-18'); // Saturday, then Emancipation Day observed on Monday
    expect(nextBusinessDay('2028-04-15', 'wa_state').date).toBe('2028-04-17'); // Washington does not observe it
    expect(holidayName('2026-11-27', 'wa_state')).toBe('Native American Heritage Day');
    expect(holidayName('2026-11-27', 'us_dc')).toBeNull();
  });
  it('D.C. holidays for 2027 match the list in IRS Publication 509', () => { const got: string[] = []; for (let d = '2027-01-01'; d <= '2027-12-31'; d = addDays(d, 1)) if (holidayName(d, 'us_dc')) got.push(d); expect(got).toEqual(['2027-01-01', '2027-01-18', '2027-02-15', '2027-04-16', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-10-11', '2027-11-11', '2027-11-25', '2027-12-24', '2027-12-31']); });
  it('Washington holidays follow RCW 1.16.050', () => { const got: string[] = []; for (let d = '2027-01-01'; d <= '2027-12-31'; d = addDays(d, 1)) if (holidayName(d, 'wa_state')) got.push(d); expect(got).toEqual(['2027-01-01', '2027-01-18', '2027-02-15', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-11', '2027-11-25', '2027-11-26', '2027-12-24', '2027-12-31']); });
  it('W-2 date matches the date the IRS prints for 2027', () => expect(due('fed.w2', {}, '2027-01-01', '2027-03-01')[0].dueDate).toBe('2027-02-01'));
  it('Form 2553 matches the worked example in the IRS instructions (Jan 7 start, Mar 21 deadline)', () => {
    const o = due('fed.2553', { fiscal_year_end_month: 12, formation_date: '2025-01-07' }, '2025-01-01', '2025-12-31');
    expect(o[0].baseDate).toBe('2025-03-21');
  });
  it('DOR schedules differ by assigned frequency', () => {
    const f = (x: string) => due('wa.dor.excise_return', { dor_filing_frequency: x }, '2027-01-01', '2027-04-30').map((o) => o.dueDate);
    expect(f('monthly')).toEqual(['2027-01-25', '2027-02-25', '2027-03-25', '2027-04-26']);
    expect(f('quarterly')).toEqual(['2027-02-01', '2027-04-30']);
    expect(f('annual')).toEqual(['2027-04-15']);
  });
  it('asks for the assigned frequency instead of guessing', () => expect(calculateDeadlines(req('wa.dor.excise_return').deadlines![0], {}, '2027-01-01', '2027-12-31')).toEqual({ status: 'needs_info', missing: ['dor_filing_frequency'] }));
  it('handles a fiscal-year corporation', () => {
    expect(due('fed.1120', { fiscal_year_end_month: 9 }, '2027-01-01', '2027-12-31')[0]).toMatchObject({ periodEnd: '2026-09-30', dueDate: '2027-01-15' });
    expect(due('fed.1120es', { fiscal_year_end_month: 9 }, '2026-10-01', '2027-09-30').map((o) => o.dueDate)).toEqual(['2027-01-15', '2027-03-15', '2027-06-15', '2027-09-15']);
    expect(calculateDeadlines(req('fed.1120').deadlines![0], {}, '2027-01-01', '2027-12-31').status).toBe('needs_info');
  });
  it('individual estimated tax includes the January installment', () => expect(due('fed.1040es', {}, '2027-01-01', '2027-12-31').map((o) => o.dueDate)).toEqual(['2027-01-15', '2027-04-15', '2027-06-15', '2027-09-15']));
  it('month ends and leap years', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(due('wa.sos.annual_report', { formation_date: '2024-02-10' }, '2027-01-01', '2028-12-31').map((o) => o.dueDate)).toEqual(['2027-02-28', '2028-02-29']);
  });
  it('initial report is due on day 120', () => expect(due('wa.sos.initial_report', { formation_date: '2026-12-01' }, '2026-12-01', '2027-12-31')[0].dueDate).toBe('2027-03-31'));
  it('semiweekly deposits follow the payday mapping and holiday extension', () => {
    expect(semiweeklyDue('2027-03-05').due).toBe('2027-03-10'); // Friday payday, next Wednesday
    expect(semiweeklyDue('2027-03-09').due).toBe('2027-03-12'); // Tuesday payday, Friday
    expect(semiweeklyDue('2027-03-06').due).toBe('2027-03-12'); // Saturday payday, Friday
    expect(semiweeklyDue('2027-01-15').due).toBe('2027-01-21'); // MLK Day falls inside the window
  });
  it('next-day deposit skips weekends', () => expect(nextDayDeposit('2027-03-05')).toBe('2027-03-08'));
  it('I-9 example: Monday start, Thursday deadline', () => expect(due('fed.i9', { last_hire_date: '2027-03-01' }, '2027-01-01', '2027-12-31')[0].dueDate).toBe('2027-03-04'));
  it('keeps deposits apart from the return', () => {
    expect(due('fed.payroll_deposits', { irs_deposit_schedule: 'monthly' }, '2027-01-01', '2027-04-30').map((o) => o.dueDate)).toEqual(['2027-01-15', '2027-02-16', '2027-03-15', '2027-04-15']);
    expect(due('fed.941', {}, '2027-01-01', '2027-04-30').map((o) => o.dueDate)).toEqual(['2027-02-01', '2027-04-30']);
  });
  it('extension moves filing six months from the original date', () => expect(extendedDate('2027-03-15', 6, { rule: 'next_business_day', calendar: 'us_dc' })).toBe('2027-09-15'));
  it('L&I weekend-only rule does not invent a holiday extension', () => expect(req('wa.lni.workers_comp').deadlines![0].spec).toMatchObject({ adjust: { calendar: 'weekend_only' } }));
});

describe('task titles', () => { it('never repeat a verb', () => { expect(taskTitle(['filing', 'payment'], 'File the combined excise tax return')).toBe('File and pay: Combined excise tax return'); expect(taskTitle(['deposit'], 'Deposit federal payroll taxes')).toBe('Deposit: Federal payroll taxes'); expect(taskTitle(['filing'], 'Report new hires')).toBe('Report new hires'); }); });

describe('effective dates', () => {
  it('uses the threshold in force for the period', () => {
    const f = { uses_contractors: true, max_contractor_payment: 2050 };
    expect(evalReq('fed.1099nec', f, '2026-12-31').applicability).toBe('applicable');
    expect(evalReq('fed.1099nec', f, '2027-06-30').applicability).toBe('not_applicable');
  });
});

describe('fact building', () => {
  const rows = (b: any, tax: any = null) => ({ business: b, tax, locations: [], owners: [], activities: [], registrations: [] });
  it('never converts "not sure" into no', () => { const f = buildFacts(rows({ entity_type: 'llc' })); expect(f.has_employees).toBeUndefined(); expect(f.federal_tax_class).toBeNull(); expect(f.activities).toBeNull(); });
  it('no employees settles the dependent questions', () => expect(buildFacts(rows({ has_employees: false }))).toMatchObject({ employees_in_wa: false, employee_count: 0 }));
  it('does not assume an LLC’s tax treatment', () => expect(buildFacts(rows({ entity_type: 'llc', owners_count: 1 })).federal_tax_class).toBeNull());
});
