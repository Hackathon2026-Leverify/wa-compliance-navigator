import { z } from 'zod';

const tri = z.boolean().nullable().default(null), num = z.number().finite().min(0).max(1e12).nullable().default(null), txt = (n = 200) => z.string().trim().max(n).nullable().default(null);
const date = z.string().regex(/^\d{4}-\d\d-\d\d$/).refine((s) => !Number.isNaN(+new Date(s)) && new Date(s).toISOString().slice(0, 10) === s, 'Enter a real date').nullable().default(null);
const pick = <T extends string>(...v: [T, ...T[]]) => z.enum(v).nullable().default(null);
export const REGISTRATIONS = [['ein', 'EIN'], ['ubi', 'Washington UBI number'], ['sos', 'Secretary of State registration'], ['license', 'Business license'], ['reseller', 'Reseller permit'], ['sales_tax', 'Sales tax registration'], ['employer', 'ESD and L&I employer accounts'], ['other', 'Other permits']] as const;
export const ACTIVITIES = [['retail', 'Selling goods to consumers'], ['wholesale', 'Selling to other businesses for resale'], ['services', 'Providing services'], ['manufacturing', 'Making products'], ['importing', 'Importing goods'], ['construction', 'Construction or trades'], ['food_service', 'Preparing or serving food'], ['food_manufacturing', 'Making packaged food']] as const;

export const profileInput = z.object({
  name: z.string().trim().min(1, 'Enter a business name').max(200),
  lifecycle_status: pick('planning', 'registered', 'operating_unregistered', 'expanding'),
  industry_code: pick('ecommerce', 'wholesale', 'retail', 'professional', 'food', 'construction', 'home_based', 'freelance', 'manufacturing', 'other'), sub_industry: txt(), description: txt(2000),
  entity_type: pick('sole_proprietorship', 'partnership', 'llc', 'corporation', 'other'), state_of_formation: pick('WA', 'OTHER_US', 'FOREIGN'), formation_date: date, uses_trade_name: tri, home_based: tri, sells_online: tri, physical_presence_wa: tri, inventory_wa: tri,
  owners_count: z.number().int().min(1).max(100000).nullable().default(null), has_nonresident_alien_owner: tri,
  has_employees: tri, plans_to_hire_90d: tri, employees_in_wa: tri, employee_count: z.number().int().min(0).max(1e6).nullable().default(null), last_hire_date: date, uses_contractors: tri, max_contractor_payment: num, expected_payroll: num, payroll_frequency: pick('weekly', 'biweekly', 'semimonthly', 'monthly'), next_payday: date, second_payday: date, expects_estimated_tax: tri, futa_test_met: tri, owes_federal_excise: tri,
  annual_revenue: num, wa_gross_receipts: num, seattle_gross_receipts: num, estimated_profit: z.number().finite().nullable().default(null), sales_channels: z.array(z.enum(['amazon', 'walmart', 'shopify', 'other_marketplace', 'website', 'store', 'wholesale', 'b2b'])).default([]), sells_marketplace: tri, direct_retail_sales: tri, buys_for_resale: tri, sells_other_states: tri, imports: tri,
  tax: z.object({ federal_tax_class: pick('sole_proprietor', 'disregarded', 'partnership', 's_corp', 'c_corp'), s_election_filed: tri, considering_s_election: tri, fiscal_year_end_month: z.number().int().min(1).max(12).nullable().default(null), dor_filing_frequency: pick('monthly', 'quarterly', 'annual'), dor_active_nonreporting: tri, irs_deposit_schedule: pick('monthly', 'semiweekly'), irs_payroll_form: pick('941', '944'), futa_over_500: tri, seattle_filing_frequency: pick('quarterly', 'annual') }),
  activities: z.array(z.string().max(40)).max(20).default([]),
  locations: z.array(z.object({ label: z.string().trim().min(1).max(100), kind: z.string().max(40).default('office'), city: txt(80), county: txt(80), state: z.string().length(2).default('WA'), holds_inventory: z.boolean().default(false) })).max(50).default([]),
  owners: z.array(z.object({ display_name: z.string().trim().min(1).max(100), ownership_pct: z.number().min(0).max(100).nullable().default(null) })).max(100).default([]),
  registrations: z.array(z.object({ code: z.string().max(40), status: z.enum(['yes', 'no', 'in_progress']).nullable().default(null), issued_on: date, expires_on: date })).max(20).default([]),
}).superRefine((p, c) => {
  if (p.tax.federal_tax_class === 'sole_proprietor' && ['corporation', 'llc', 'partnership'].includes(p.entity_type ?? '')) c.addIssue({ code: 'custom', path: ['tax', 'federal_tax_class'], message: 'Sole proprietor taxation does not fit this legal structure. A single-member LLC without an election is "Taxed on the owner’s return".' });
  if (p.tax.federal_tax_class === 'disregarded' && (p.owners_count ?? 1) > 1) c.addIssue({ code: 'custom', path: ['tax', 'federal_tax_class'], message: 'This treatment is for businesses with one owner. Check the number of owners or the tax classification.' });
  if (p.tax.federal_tax_class === 'partnership' && p.owners_count === 1) c.addIssue({ code: 'custom', path: ['tax', 'federal_tax_class'], message: 'A partnership needs at least two owners.' });
  if (p.payroll_frequency === 'semimonthly' && p.next_payday && p.next_payday === p.second_payday) c.addIssue({ code: 'custom', path: ['second_payday'], message: 'Enter two different paydays.' });
  if (p.has_employees === false && (p.employee_count ?? 0) > 0) c.addIssue({ code: 'custom', path: ['employee_count'], message: 'You said there are no employees. Clear this number or change that answer.' });
});
export type ProfileInput = z.input<typeof profileInput>;

