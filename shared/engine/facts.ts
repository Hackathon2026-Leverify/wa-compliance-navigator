import type { Facts } from './types';

/** Plain-language question for every fact, used to ask the owner for exactly what is missing. */
export const FACT_LABELS: Record<string, { label: string; ask: string; step: number }> = {
  lifecycle_status: { label: 'Business stage', ask: 'Where are you in the process of starting the business?', step: 1 },
  entity_type: { label: 'Legal structure', ask: 'What is the legal structure of the business?', step: 3 },
  entity_registered: { label: 'Registered with the Secretary of State', ask: 'Is the business registered with the Washington Secretary of State?', step: 6 },
  formation_date: { label: 'Formation date', ask: 'When was the business formed or registered in Washington?', step: 2 },
  state_of_formation: { label: 'State of formation', ask: 'Where was the business formed?', step: 2 },
  industry: { label: 'Industry', ask: 'What industry are you in?', step: 2 },
  activities: { label: 'Business activities', ask: 'What does the business do?', step: 2 },
  uses_trade_name: { label: 'Operates under a trade name', ask: 'Do you operate under a name other than your full legal name?', step: 2 },
  physical_presence_wa: { label: 'Physical presence in Washington', ask: 'Do you have a place of business, people or property in Washington?', step: 2 },
  inventory_wa: { label: 'Inventory stored in Washington', ask: 'Do you store inventory in Washington, including in a marketplace warehouse?', step: 2 },
  cities: { label: 'Cities where you operate', ask: 'Which Washington cities do you operate in?', step: 2 },
  place_of_business_seattle: { label: 'Place of business in Seattle', ask: 'Do you have a location in Seattle?', step: 2 },
  federal_tax_class: { label: 'Federal tax classification', ask: 'How is the business taxed for federal purposes?', step: 3 },
  s_election_filed: { label: 'S-corporation election filed', ask: 'Have you already filed Form 2553?', step: 3 },
  considering_s_election: { label: 'Considering S-corporation taxation', ask: 'Are you considering S-corporation taxation?', step: 3 },
  has_nonresident_alien_owner: { label: 'Has a nonresident alien owner', ask: 'Is any owner a nonresident alien for U.S. tax?', step: 3 },
  owners_count: { label: 'Number of owners', ask: 'How many owners are there?', step: 3 },
  fiscal_year_end_month: { label: 'Financial year-end month', ask: 'In which month does your tax year end?', step: 3 },
  has_employees: { label: 'Has employees', ask: 'Do you have employees?', step: 4 },
  plans_to_hire_90d: { label: 'Plans to hire within 90 days', ask: 'Do you plan to hire employees within 90 days?', step: 4 },
  employees_in_wa: { label: 'Employees work in Washington', ask: 'Do any employees work in Washington?', step: 4 },
  employee_count: { label: 'Number of employees', ask: 'How many employees do you have?', step: 4 },
  last_hire_date: { label: 'Most recent hire date', ask: 'When did your most recent employee start?', step: 4 },
  uses_contractors: { label: 'Uses independent contractors', ask: 'Do you pay independent contractors?', step: 4 },
  max_contractor_payment: { label: 'Most paid to one contractor in a year', ask: 'What is the most you expect to pay any one contractor this year?', step: 4 },
  payroll_frequency: { label: 'Payroll frequency', ask: 'How often do you run payroll?', step: 4 },
  next_payday: { label: 'Next payday', ask: 'When is your next payday?', step: 4 },
  second_payday: { label: 'Second payday of the month', ask: 'What is your other payday in the month?', step: 4 },
  wa_gross_receipts: { label: 'Yearly Washington gross receipts', ask: 'What are your yearly gross receipts from Washington, before expenses?', step: 4 },
  seattle_gross_receipts: { label: 'Yearly Seattle gross receipts', ask: 'What are your yearly gross receipts from Seattle?', step: 4 },
  sells_marketplace: { label: 'Sells through a marketplace', ask: 'Do you sell through a marketplace such as Amazon?', step: 5 },
  direct_retail_sales: { label: 'Makes direct retail sales', ask: 'Do you sell directly to customers, outside a marketplace?', step: 5 },
  buys_for_resale: { label: 'Buys goods for resale', ask: 'Do you buy goods or components to resell?', step: 5 },
  dor_filing_frequency: { label: 'DOR filing frequency', ask: 'Which filing frequency did the Department of Revenue assign you? It is in your My DOR account.', step: 6 },
  dor_active_nonreporting: { label: 'DOR active non-reporting status', ask: 'Has DOR placed you on active non-reporting status?', step: 6 },
  irs_deposit_schedule: { label: 'IRS payroll deposit schedule', ask: 'Are you a monthly or semiweekly payroll tax depositor?', step: 6 },
  irs_payroll_form: { label: 'IRS payroll return', ask: 'Do you file Form 941 each quarter, or has the IRS told you in writing to file Form 944?', step: 6 },
  futa_over_500: { label: 'Federal unemployment tax above the deposit threshold', ask: 'Does your undeposited federal unemployment tax go above $500 in a quarter?', step: 6 },
  expects_estimated_tax: { label: 'Expects to owe estimated tax', ask: 'Do you expect to owe $1,000 or more in federal tax this year ($500 for a C corporation)?', step: 4 },
  futa_test_met: { label: 'Meets the federal unemployment test', ask: 'Did you pay $1,500 or more in wages in any quarter, or have an employee in 20 or more weeks?', step: 4 },
  owes_federal_excise: { label: 'Owes a federal excise tax', ask: 'Do you owe or collect a federal excise tax, such as on fuel, communications or air transport?', step: 5 },
  seattle_filing_frequency: { label: 'Seattle filing frequency', ask: 'Does Seattle have you file quarterly or annually?', step: 6 },
};
export const factLabel = (f: string) => (f.startsWith('threshold:') ? `An approved value for ${f.slice(10)}` : FACT_LABELS[f]?.label ?? f.replaceAll('_', ' '));

type Row = Record<string, any>;
export interface ProfileRows { business: Row; tax: Row | null; locations: Row[]; owners: Row[]; activities: Row[]; registrations: Row[] }

/** Turns stored profile rows into facts. Null stays null: nothing here converts "not sure" into "no". */
export function buildFacts({ business: b, tax, locations, activities, registrations }: ProfileRows): Facts {
  const t = tax ?? {};
  const wa = locations.filter((l) => l.state === 'WA');
  const reg = (code: string) => registrations.find((r) => r.code === code)?.status ?? null;
  const yes = (code: string) => { const s = reg(code); return s === null ? null : s === 'yes'; };
  // These two follow from the definition of the entity, not from a guess.
  const taxClass = t.federal_tax_class ?? (b.entity_type === 'sole_proprietorship' ? 'sole_proprietor' : null);
  const cities = wa.map((l) => l.city).filter(Boolean);
  return {
    lifecycle_status: b.lifecycle_status, entity_type: b.entity_type, state_of_formation: b.state_of_formation, formation_date: b.formation_date,
    entity_registered: yes('sos'), industry: b.industry_code, activities: activities.length ? activities.map((a) => a.activity_code) : null,
    uses_trade_name: b.uses_trade_name,
    physical_presence_wa: b.physical_presence_wa ?? (wa.length ? true : null),
    inventory_wa: b.inventory_wa ?? (wa.some((l) => l.holds_inventory) ? true : null),
    cities: cities.length ? cities : b.physical_presence_wa === false ? [] : null,
    place_of_business_seattle: cities.length ? cities.includes('Seattle') : b.physical_presence_wa === false ? false : null,
    federal_tax_class: taxClass, s_election_filed: t.s_election_filed, considering_s_election: t.considering_s_election,
    has_nonresident_alien_owner: b.has_nonresident_alien_owner, owners_count: b.owners_count, fiscal_year_end_month: t.fiscal_year_end_month,
    has_employees: b.has_employees, plans_to_hire_90d: b.plans_to_hire_90d,
    employees_in_wa: b.has_employees === false ? false : b.employees_in_wa,
    employee_count: b.has_employees === false ? 0 : b.employee_count, last_hire_date: b.last_hire_date,
    uses_contractors: b.uses_contractors, max_contractor_payment: b.uses_contractors === false ? 0 : b.max_contractor_payment,
    payroll_frequency: b.payroll_frequency, next_payday: b.next_payday, second_payday: b.second_payday, expects_estimated_tax: b.expects_estimated_tax, futa_test_met: b.has_employees === false ? false : b.futa_test_met, owes_federal_excise: b.owes_federal_excise,
    wa_gross_receipts: b.wa_gross_receipts, seattle_gross_receipts: b.seattle_gross_receipts,
    sells_marketplace: b.sells_marketplace, direct_retail_sales: b.direct_retail_sales, buys_for_resale: b.buys_for_resale,
    dor_filing_frequency: t.dor_filing_frequency, dor_active_nonreporting: t.dor_active_nonreporting,
    irs_deposit_schedule: t.irs_deposit_schedule, irs_payroll_form: t.irs_payroll_form, futa_over_500: t.futa_over_500,
    seattle_filing_frequency: t.seattle_filing_frequency,
  };
}
