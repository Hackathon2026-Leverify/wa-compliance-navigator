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
/** What to have beside you before you start, taken from the steps of each return. */
export const READY: Record<string, string[]> = {
  'wa.dor.excise_return': ['Your total sales in Washington for the period', 'Sales split by type and by customer location', 'Sales made through Amazon or other marketplaces', 'Things you bought without paying sales tax'], 'wa.dor.bo_tax': ['Your total sales for the period, before expenses', 'Sales split by type: retail, wholesale, manufacturing, services'], 'wa.dor.sales_tax': ['Sales totals by customer location', 'Sales tax you collected', 'Reseller permits from customers who paid no tax'], 'wa.dor.use_tax': ['Invoices with no Washington sales tax on them'],
  'wa.esd.ui_report': ['Each worker’s name and job title', 'Hours and gross pay for the quarter', 'Your ESD number and tax rate'], 'wa.pfml.report': ['Each worker’s gross pay and hours for the quarter', 'The names of workers with a WA Cares exemption'], 'wa.pfml.employer_share': ['Your employer size, from your ESD notice'], 'wa.cares.withholding': ['Gross pay for each worker', 'Exemption letters workers gave you'], 'wa.lni.workers_comp': ['Hours worked, split by type of work', 'Gross pay for the quarter', 'Your L&I account ID'], 'wa.lni.wages': ['The new year’s minimum wage', 'Hours worked and sick leave for each worker'], 'wa.dshs.new_hire': ['The worker’s signed Form W-4', 'Date of birth and date of hire', 'Your business name, address and EIN'],
  'wa.sos.annual_report': ['Your UBI number', 'Registered agent’s name and address', 'Main office address', 'Names of the people who run the company'], 'wa.sos.initial_report': ['Your UBI number', 'Main office address', 'Names of the people who run the company', 'What the business does'],
  'fed.1040': ['Business income for the year', 'Business expenses, with receipts', 'Forms 1099 you received', 'Estimated tax you already paid'], 'fed.1040es': ['Profit so far this year', 'Last year’s tax return', 'Tax already withheld or paid'], 'fed.se_tax': ['Your business profit for the year'],
  'fed.1065': ['Income, expenses and balances for the year', 'Each partner’s name, tax number and share'], 'fed.1120s': ['Income, expenses and balances for the year', 'Each owner’s name, tax number and share', 'Pay to owners who work in the company'], 'fed.1120': ['Income, expenses and balances for the year', 'Estimated tax you already paid'], 'fed.1120es': ['Profit so far this year', 'Payments already made this year'],
  'fed.941': ['Wages and tips for the quarter', 'Income tax you held back from pay', 'Payroll tax payments you already made'], 'fed.944': ['The IRS notice that told you to use this form', 'Wages and tax for the year'], 'fed.payroll_deposits': ['Income tax you held back from pay', 'Social Security and Medicare, both halves', 'Your EFTPS login'], 'fed.940': ['What you paid each worker in the year', 'State unemployment tax you paid', 'Deposits you already made'], 'fed.futa_deposit': ['What you paid each worker so far this year', 'Your EFTPS login'], 'fed.w2': ['Each worker’s name, address and Social Security number', 'Yearly pay and tax totals'], 'fed.1099nec': ['A Form W-9 from each contractor', 'The total you paid each one in the year'], 'fed.w4': ['A blank Form W-4 and Form I-9'],
};
/** The page where the work is actually done, usually a sign-in page. Found on the agencies' own sites. */
export const DIRECT: Record<string, [label: string, url: string]> = {
  'wa.dor.excise_return': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'], 'wa.dor.business_license': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'], 'wa.dor.employer_accounts': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'], 'wa.dor.reseller_permit': ['My DOR sign-in', 'https://secure.dor.wa.gov/home/Login'],
  'wa.esd.ui_report': ['Employment Security sign-in', 'https://secureaccess.wa.gov/'], 'wa.pfml.report': ['Paid Leave employer sign-in', 'https://paidleave.wa.gov/login/'],
};
