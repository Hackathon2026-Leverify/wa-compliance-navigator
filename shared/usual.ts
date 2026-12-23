/**
 * Usual settings. When an owner has not told us a schedule, the common one is used so dates can be shown.
 * The stored answer stays empty, the screen says the setting is unconfirmed, and one choice replaces it.
 * Nothing here ever turns an unanswered question into "no".
 */
import type { ProfileRows } from '@shared/engine/facts';
import { activity } from '@shared/knowledge/activities';
import { RATES, rateOn, today } from './repository';
/** DOR's usual cut-offs by yearly tax (source: dor_freq, "Filing frequencies and due dates"). */
const DOR_MONTHLY = 4801, DOR_QUARTERLY = 1051;
export const TAX_FACTS = ['federal_tax_class', 's_election_filed', 'considering_s_election', 'fiscal_year_end_month', 'dor_filing_frequency', 'dor_active_nonreporting', 'irs_deposit_schedule', 'irs_payroll_form', 'futa_over_500'];

function dorFrequency(b: any, acts: string[]) {
  if (b.wa_gross_receipts == null || activity(b.sub_industry)?.codes.every((c) => c === 'P')) return null;
  const r = (c: string) => rateOn(RATES, c, today())?.value ?? 0, retail = b.direct_retail_sales !== false, service = !retail && !b.direct_retail_sales && !b.sells_marketplace && acts.includes('services');
  // Credits are ignored, so a doubtful case lands on the more frequent schedule rather than a later date.
  const tax = (b.wa_gross_receipts * (r(service ? 'wa.bo.service.tier1' : 'wa.bo.retailing') + (retail ? r('wa.sales.state') : 0))) / 100;
  return tax >= DOR_MONTHLY ? 'monthly' : tax >= DOR_QUARTERLY ? 'quarterly' : 'annual';
}
export function usual(p: ProfileRows): Record<string, any> {
  const b = p.business, t = p.tax ?? {}, codes = activity(b.sub_industry)?.codes ?? [], out: Record<string, any> = {}, put = (k: string, cur: any, v: any) => { if (cur == null && v != null) out[k] = v; };
  put('state_of_formation', b.state_of_formation, 'WA'); put('physical_presence_wa', b.physical_presence_wa, true);
  // DOR lists some activities under several tax types. Retail is assumed, because it brings more duties, not fewer.
  if (codes.includes('R')) put('direct_retail_sales', b.direct_retail_sales, true);
  if (codes.some((c) => 'RWM'.includes(c))) put('buys_for_resale', b.buys_for_resale, true);
  put('dor_filing_frequency', t.dor_filing_frequency, dorFrequency(b, p.activities.map((a) => a.activity_code)));
  if (['partnership', 's_corp', 'c_corp'].includes(t.federal_tax_class)) put('fiscal_year_end_month', t.fiscal_year_end_month, 12);
  if (b.has_employees) {
    put('employees_in_wa', b.employees_in_wa, true); put('irs_payroll_form', t.irs_payroll_form, '941');
    // A handful of staff can pass the IRS $50,000 lookback limit, and guessing monthly would then show dates that are too late.
    if (b.employee_count != null && b.employee_count < 5) put('irs_deposit_schedule', t.irs_deposit_schedule, 'monthly');
  }
  return out;
}
export function applyUsual(p: ProfileRows): ProfileRows { const u = usual(p), biz = { ...p.business }, tax: any = { ...p.tax }; for (const [k, v] of Object.entries(u)) (TAX_FACTS.includes(k) ? tax : biz)[k] = v; return { ...p, business: biz, tax }; }
/** Which unconfirmed setting a requirement's dates rest on. */
export const DATE_FACT: Record<string, string> = { 'wa.dor.excise_return': 'dor_filing_frequency', 'fed.payroll_deposits': 'irs_deposit_schedule', 'fed.941': 'irs_payroll_form', 'fed.1065': 'fiscal_year_end_month', 'fed.1120': 'fiscal_year_end_month', 'fed.1120s': 'fiscal_year_end_month', 'fed.1120es': 'fiscal_year_end_month' };
