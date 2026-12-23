/** Everyday names and one-line explanations. The official form name stays on each guide. */
export const PLAIN: Record<string, [name: string, what: string]> = {
  'wa.dor.excise_return': ['Washington business tax return', 'One return for your Washington B&O tax, sales tax and use tax.'],
  'wa.esd.ui_report': ['Unemployment insurance report', 'Report wages and pay the insurance that helps workers who lose a job. You pay it, not your staff.'],
  'wa.pfml.report': ['Paid Leave and WA Cares report', 'One report for two state programs: paid family and medical leave, and long-term care.'],
  'wa.lni.workers_comp': ['Workers’ compensation report', 'Insurance for injuries at work. Report hours and pay every quarter.'],
  'wa.dshs.new_hire': ['Report a new employee', 'Tell the state each time you hire someone.'],
  'wa.sos.annual_report': ['Yearly company report', 'A short report that keeps your company active with the state.'],
  'wa.sos.initial_report': ['First company report', 'Tells the state who runs the company. Due within 120 days of forming it.'],
  'fed.payroll_deposits': ['Payroll tax payment', 'Send the IRS the tax you took from paychecks, plus your own share.'],
  'fed.941': ['Quarterly payroll report (Form 941)', 'Tells the IRS what you paid staff and the tax you held back.'],
  'fed.940': ['Yearly unemployment tax report (Form 940)', 'Federal unemployment tax. You pay it, not your staff.'],
  'fed.w2': ['W-2 forms for employees', 'Shows each employee’s pay and tax for the year. A copy goes to Social Security.'],
  'fed.1099nec': ['1099 forms for contractors', 'Reports what you paid contractors who are not employees.'],
  'fed.1040': ['Your tax return with business income (Form 1040)', 'You report the business’s profit on your own tax return.'],
  'fed.1040es': ['Quarterly income tax payment', 'Owners pay income tax four times a year, because no employer takes it out.'],
  'fed.1065': ['Partnership tax return (Form 1065)', 'Shows the business’s profit and each partner’s share.'],
  'fed.1120s': ['S corporation tax return (Form 1120-S)', 'Shows the company’s profit and each owner’s share.'],
  'fed.1120': ['Corporation tax return (Form 1120)', 'The company reports its profit and pays its own tax.'],
  'fed.1120es': ['Corporation quarterly tax payment', 'The company pays its income tax in four parts.'],
};
/** The one thing people most often miss. */
export const TIPS: Record<string, string> = {
  'wa.dor.excise_return': 'No sales? You still have to file.', 'wa.esd.ui_report': 'No wages this quarter? File a “no payroll” report.', 'wa.lni.workers_comp': 'Nobody worked? Report zero hours.', 'wa.pfml.report': 'Report staff with a WA Cares exemption too, and mark them exempt.', 'fed.941': 'File even for a quarter with no wages.', 'fed.payroll_deposits': 'Schedule it by 8 p.m. Eastern the day before it is due.',
  'fed.1040': 'More time to file is not more time to pay.', 'fed.1120': 'More time to file is not more time to pay.', 'fed.1120s': 'Owners who work in the company should be paid through payroll.', 'fed.1099nec': 'Ask for a Form W-9 before you pay a contractor.', 'wa.sos.annual_report': 'You can file up to 180 days early.',
};
/** The page where the work is actually done, usually a sign-in page. Found on the agencies' own sites. */
export const DIRECT: Record<string, [label: string, url: string]> = {
  'wa.dor.excise_return': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'], 'wa.dor.business_license': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'], 'wa.dor.employer_accounts': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'], 'wa.dor.reseller_permit': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'],
  'wa.esd.ui_report': ['Employment Security sign-in', 'https://secureaccess.wa.gov/'], 'wa.pfml.report': ['Paid Leave employer sign-in', 'https://paidleave.wa.gov/login/'],
};
