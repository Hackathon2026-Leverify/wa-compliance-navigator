import { go } from '../route';
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { saveBusiness } from '../actions';
type P = Record<string, any>;
const STEPS = ['Status', 'Business', 'Ownership', 'Operations', 'Sales', 'Registrations'];
const CITIES = ['Seattle', 'Tacoma', 'Bellevue', 'Redmond', 'Spokane', 'Everett', 'Other'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Choice({ label, value, onChange, options, hint }: { label: string; value: any; onChange: (v: any) => void; options: [any, string][]; hint?: ReactNode }) {
  return <fieldset><legend>{label}</legend>{hint && <p className="mb-2 text-sm text-muted">{hint}</p>}<div className="flex flex-wrap gap-2">{[...options, [null, 'Not sure'] as [any, string]].map(([v, l]) => <label key={String(v)} className={`flex min-h-10 cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm has-focus-visible:outline-3 has-focus-visible:outline-[#2aa39c] ${value === v ? 'border-teal bg-teal-wash font-semibold text-teal-deep' : 'border-[#9aa8ba] bg-white'}`}><input type="radio" className="sr-only" name={label} checked={value === v} onChange={() => onChange(v)} /><span className="!m-0 !font-[inherit]">{l}</span></label>)}</div></fieldset>;
}
export function ProfileWizard({ initial, businessId, startStep = 1, onDraft }: { initial: P; businessId?: string; startStep?: number; onDraft?: (p: P, step: number) => void }) {
  const [p, setP] = useState<P>(initial), [step, setStep] = useState(startStep), [error, setError] = useState(''), [busy, start] = useTransition(), head = useRef<HTMLHeadingElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); window.scrollTo({ top: 0 }); }, [step]);
  useEffect(() => { onDraft?.(p, step); }, [p, step, onDraft]);
  const set = (k: string, v: any) => setP((o) => ({ ...o, [k]: v })), setTax = (k: string, v: any) => setP((o) => ({ ...o, tax: { ...o.tax, [k]: v } }));
  const yn = (k: string, label: string, hint?: ReactNode) => <Choice label={label} hint={hint} value={p[k] ?? null} onChange={(v) => set(k, v)} options={[[true, 'Yes'], [false, 'No']]} />;
  const ynTax = (k: string, label: string, hint?: ReactNode) => <Choice label={label} hint={hint} value={p.tax[k] ?? null} onChange={(v) => setTax(k, v)} options={[[true, 'Yes'], [false, 'No']]} />;
  const field = (k: string, label: string, type: 'text' | 'number' | 'date' = 'text', hint?: string) => <label className="block"><span>{label}</span><input type={type} inputMode={type === 'number' ? 'decimal' : undefined} min={type === 'number' && k !== 'estimated_profit' ? 0 : undefined} value={p[k] ?? ''} onChange={(e) => set(k, e.target.value === '' ? null : type === 'number' ? Number(e.target.value) : e.target.value)} />{hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}</label>;
  const toggle = (k: string, v: string) => set(k, p[k]?.includes(v) ? p[k].filter((x: string) => x !== v) : [...(p[k] ?? []), v]);
  const checks = (k: string, label: string, opts: [string, string][]) => <fieldset><legend>{label}</legend><div className="grid gap-2 sm:grid-cols-2">{opts.map(([v, l]) => <label key={v} className="flex min-h-10 items-center gap-3 rounded-md border border-line bg-white px-3 py-2 text-sm"><input type="checkbox" className="size-4 accent-teal" checked={p[k]?.includes(v) ?? false} onChange={() => toggle(k, v)} /><span className="!m-0 !font-normal">{l}</span></label>)}</div></fieldset>;
  const reg = (c: string) => p.registrations.find((r: P) => r.code === c) ?? { code: c, status: null, issued_on: null, expires_on: null };
  const setReg = (c: string, patch: P) => set('registrations', [...p.registrations.filter((r: P) => r.code !== c), { ...reg(c), ...patch }]);
  const editList = (k: string, i: number, patch: P) => set(k, p[k].map((x: P, j: number) => (j === i ? { ...x, ...patch } : x)));
  const llcOrCorp = ['llc', 'corporation'].includes(p.entity_type);

  function submit() {
    const c = structuredClone(p);
    // Answers to questions that no longer apply are cleared, so an old answer cannot affect the result.
    if (c.has_employees === false) for (const k of ['employees_in_wa', 'employee_count', 'last_hire_date', 'expected_payroll', 'payroll_frequency', 'next_payday', 'second_payday', 'futa_test_met']) c[k] = null;
    if (c.has_employees === false) for (const k of ['irs_deposit_schedule', 'irs_payroll_form', 'futa_over_500']) c.tax[k] = null;
    if (c.payroll_frequency !== 'semimonthly') c.second_payday = null;
    if (c.has_employees === true) c.plans_to_hire_90d = null;
    if (c.uses_contractors === false) c.max_contractor_payment = null;
    c.locations = c.locations.filter((l: P) => l.city || l.label?.trim()).map((l: P) => ({ ...l, label: l.label?.trim() || l.city }));
    c.owners = c.owners.filter((o: P) => o.display_name?.trim());
    setError('');
    start(async () => { const r = await saveBusiness(c, businessId); if (r.error) { setError(r.error); const f = r.field ?? ''; setStep(f === 'name' || /^(locations|formation|state)/.test(f) ? 2 : /^(tax\.federal|owners|entity)/.test(f) ? 3 : /employee|contractor|payday|hire|revenue|receipts/.test(f) ? 4 : step); } else go(`/b/${r.id}`); });
  }
  const next = () => { if (step === 2 && !p.name?.trim()) { setError('Enter a business name. A working name is fine.'); return; } setError(''); step < 6 ? setStep(step + 1) : submit(); };

  return (
    <div>
      <ol className="mb-6 grid grid-cols-6 gap-1.5" aria-label="Steps">{STEPS.map((s, i) => <li key={s}><button type="button" onClick={() => { setError(''); setStep(i + 1); }} aria-current={step === i + 1 ? 'step' : undefined} className={`w-full cursor-pointer border-t-4 pt-2 text-left text-xs sm:text-sm ${step === i + 1 ? 'border-teal font-bold text-navy' : i + 1 < step ? 'border-navy-soft text-ink' : 'border-line text-muted'}`}><span className="sm:hidden">{i + 1}</span><span className="hidden sm:inline">{s}</span></button></li>)}</ol>
      <div className="panel p-5 sm:p-7">
        <h2 ref={head} tabIndex={-1} className="!text-xl outline-none">Step {step} of 6: {STEPS[step - 1]}</h2>
        <p className="mb-6 mt-1 text-sm text-muted">Choose “Not sure” whenever you need to. We will ask again only if it matters.</p>
        {error && <p role="alert" className="mb-5 rounded-md bg-red-wash px-4 py-3 text-sm text-red">{error}</p>}
        <div className="space-y-6">
          {step === 1 && <Choice label="Where are you now?" value={p.lifecycle_status ?? null} onChange={(v) => set('lifecycle_status', v)} options={[['planning', 'Planning to start'], ['registered', 'Already registered'], ['operating_unregistered', 'Operating, not fully registered'], ['expanding', 'Expanding into Washington']]} />}
          {step === 2 && <>
            {field('name', 'Business name')}
            <div className="grid gap-5 sm:grid-cols-2"><label><span>Industry</span><select value={p.industry_code ?? ''} onChange={(e) => set('industry_code', e.target.value || null)}><option value="">Not sure</option>{Object.entries({ ecommerce: 'E-commerce and marketplace selling', wholesale: 'Wholesale and distribution', retail: 'Retail store', professional: 'Consulting and professional services', food: 'Restaurant and food', construction: 'Construction', home_based: 'Home-based business', freelance: 'Freelance or independent contractor', manufacturing: 'Manufacturing', other: 'Something else' }).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>{field('sub_industry', 'Specialty (optional)')}</div>
            {checks('activities', 'What does the business do?', [['retail', 'Sells goods to consumers'], ['wholesale', 'Sells to other businesses for resale'], ['services', 'Provides services'], ['manufacturing', 'Makes products'], ['importing', 'Imports goods'], ['construction', 'Construction or trades'], ['food_service', 'Prepares or serves food'], ['food_manufacturing', 'Makes packaged food']])}
            <Choice label="Where was the business formed, or where will it be?" value={p.state_of_formation ?? null} onChange={(v) => set('state_of_formation', v)} options={[['WA', 'Washington'], ['OTHER_US', 'Another U.S. state'], ['FOREIGN', 'Outside the U.S.']]} />
            {field('formation_date', 'Date formed or registered in Washington', 'date', 'Leave blank if it has not been formed.')}
            {yn('uses_trade_name', 'Do you operate under a name other than your full legal name?')}
            {yn('physical_presence_wa', 'Do you have a place of business, people or property in Washington?')}
            {yn('inventory_wa', 'Is any inventory stored in Washington?', 'Count marketplace warehouses, such as Amazon fulfillment centers.')}
            <div className="grid gap-6 sm:grid-cols-2">{yn('home_based', 'Is it run from a home?')}{yn('sells_online', 'Does it sell online?')}</div>
            <fieldset><legend>Washington locations</legend><p className="mb-2 text-sm text-muted">Add every place you operate, including warehouses.</p><div className="space-y-3">{p.locations.map((l: P, i: number) => <div key={i} className="grid items-end gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"><label><span>Name</span><input value={l.label ?? ''} onChange={(e) => editList('locations', i, { label: e.target.value })} /></label><label><span>City</span><select value={l.city ?? ''} onChange={(e) => editList('locations', i, { city: e.target.value || null })}><option value="">Not sure</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label><label><span>County</span><input value={l.county ?? ''} onChange={(e) => editList('locations', i, { county: e.target.value || null })} /></label><button type="button" className="btn-2" onClick={() => set('locations', p.locations.filter((_: P, j: number) => j !== i))}>Remove</button><label className="flex items-center gap-2 text-sm sm:col-span-4"><input type="checkbox" className="size-4 accent-teal" checked={l.holds_inventory} onChange={(e) => editList('locations', i, { holds_inventory: e.target.checked })} /><span className="!m-0 !font-normal">Holds inventory</span></label></div>)}</div><button type="button" className="btn-2 mt-3" onClick={() => set('locations', [...p.locations, { label: '', city: null, county: null, kind: 'office', state: 'WA', holds_inventory: false }])}>Add a location</button></fieldset>
          </>}
          {step === 3 && <>
            <Choice label="Legal structure" value={p.entity_type ?? null} onChange={(v) => set('entity_type', v)} options={[['sole_proprietorship', 'Sole proprietorship'], ['partnership', 'Partnership'], ['llc', 'LLC'], ['corporation', 'Corporation'], ['other', 'Other']]} hint="This is the kind of entity you registered. How it is taxed is a separate question below." />
            {field('owners_count', 'Number of owners', 'number')}
            {yn('has_nonresident_alien_owner', 'Is any owner a nonresident alien for U.S. tax?', 'This affects whether S-corporation taxation is allowed.')}
            {p.entity_type !== 'sole_proprietorship' && <Choice label="Federal tax treatment" value={p.tax.federal_tax_class ?? null} onChange={(v) => setTax('federal_tax_class', v)} hint="An LLC can be taxed in any of these ways. Check your last return or your IRS letters." options={[...(p.entity_type === 'llc' || !p.entity_type ? [['disregarded', 'Taxed on the owner’s return'] as [any, string]] : []), ...(p.entity_type !== 'corporation' ? [['partnership', 'Partnership'] as [any, string]] : []), ['s_corp', 'S corporation'], ['c_corp', 'C corporation']]} />}
            {(llcOrCorp || !p.entity_type) && <>{ynTax('s_election_filed', 'Have you filed Form 2553 to be taxed as an S corporation?')}{p.tax.s_election_filed !== true && ynTax('considering_s_election', 'Are you considering S-corporation taxation?')}</>}
            <label className="block"><span>Tax year ends in</span><select value={p.tax.fiscal_year_end_month ?? ''} onChange={(e) => setTax('fiscal_year_end_month', e.target.value ? Number(e.target.value) : null)}><option value="">Not sure</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}{i === 11 ? ' (calendar year)' : ''}</option>)}</select></label>
            <fieldset><legend>Owners (optional)</legend><p className="mb-2 text-sm text-muted">Names only. Never enter Social Security numbers.</p><div className="space-y-2">{p.owners.map((o: P, i: number) => <div key={i} className="flex flex-wrap items-end gap-2"><label className="min-w-40 flex-1"><span>Name</span><input value={o.display_name} onChange={(e) => editList('owners', i, { display_name: e.target.value })} /></label><label className="w-28"><span>Share %</span><input type="number" min={0} max={100} value={o.ownership_pct ?? ''} onChange={(e) => editList('owners', i, { ownership_pct: e.target.value === '' ? null : Number(e.target.value) })} /></label><button type="button" className="btn-2" onClick={() => set('owners', p.owners.filter((_: P, j: number) => j !== i))}>Remove</button></div>)}</div><button type="button" className="btn-2 mt-3" onClick={() => set('owners', [...p.owners, { display_name: '', ownership_pct: null }])}>Add an owner</button></fieldset>
          </>}
          {step === 4 && <>
            {yn('has_employees', 'Do you have employees?', 'Count yourself only if you are on payroll, such as an owner of an S corporation.')}
            {p.has_employees !== true && yn('plans_to_hire_90d', 'Do you plan to hire within 90 days?')}
            {p.has_employees === true && <>{yn('employees_in_wa', 'Do any of them work in Washington?')}<div className="grid gap-5 sm:grid-cols-2">{field('employee_count', 'Number of employees', 'number')}{field('last_hire_date', 'Most recent start date', 'date')}{field('expected_payroll', 'Expected yearly payroll ($)', 'number')}<label><span>Payroll frequency</span><select value={p.payroll_frequency ?? ''} onChange={(e) => set('payroll_frequency', e.target.value || null)}><option value="">Not sure</option><option value="weekly">Weekly</option><option value="biweekly">Every two weeks</option><option value="semimonthly">Twice a month</option><option value="monthly">Monthly</option></select></label>{field('next_payday', 'Next payday', 'date')}{p.payroll_frequency === 'semimonthly' && field('second_payday', 'The payday after that', 'date')}</div></>}
            {p.has_employees === true && yn('futa_test_met', 'Did you pay $1,500 or more in wages in any quarter of this year or last, or have an employee in 20 or more weeks?', 'This decides whether you file the federal unemployment return.')}
            {yn('expects_estimated_tax', 'Do you expect to owe $1,000 or more in federal tax this year?', 'For a C corporation the limit is $500.')}
            {yn('uses_contractors', 'Do you pay independent contractors?')}{p.uses_contractors === true && field('max_contractor_payment', 'Most you expect to pay any one contractor this year ($)', 'number')}
            <div className="grid gap-5 sm:grid-cols-2">{field('annual_revenue', 'Total yearly revenue ($)', 'number')}{field('wa_gross_receipts', 'Yearly receipts from Washington ($)', 'number', 'Before expenses. An estimate is fine.')}{field('estimated_profit', 'Estimated yearly profit ($)', 'number')}</div>
          </>}
          {step === 5 && <>
            {checks('sales_channels', 'Where do you sell?', [['amazon', 'Amazon'], ['walmart', 'Walmart Marketplace'], ['shopify', 'Shopify'], ['other_marketplace', 'Another marketplace'], ['website', 'Your own website'], ['store', 'A physical store'], ['wholesale', 'Wholesale'], ['b2b', 'Direct to businesses']])}
            {yn('sells_marketplace', 'Do you sell through a marketplace that collects sales tax for you?', 'Amazon and Walmart Marketplace are examples.')}
            {yn('direct_retail_sales', 'Do you also sell directly to end customers?', 'Your own website, Shopify store, shop or invoices, where you take the payment.')}
            {yn('buys_for_resale', 'Do you buy goods or components to resell?')}{yn('owes_federal_excise', 'Do you owe or collect a federal excise tax?', 'Examples are fuel, communications and air transport. Most small sellers do not.')}
          </>}
          {step === 6 && <>
            <fieldset><legend>What do you already have?</legend><p className="mb-3 text-sm text-muted">Do not enter any account or ID numbers.</p><div className="divide-y divide-line rounded-md border border-line">{([['ein', 'EIN'], ['ubi', 'Washington UBI number'], ['sos', 'Secretary of State registration'], ['license', 'Business license'], ['reseller', 'Reseller permit'], ['sales_tax', 'Sales tax registration'], ['employer', 'ESD and L&I employer accounts'], ['other', 'Other permits']] as const).map(([c, l]) => <label key={c} className="flex items-center justify-between gap-3 px-3 py-2"><span className="!m-0">{l}</span><select className="!w-40" value={reg(c).status ?? ''} onChange={(e) => setReg(c, { status: e.target.value || null })}><option value="">Not sure</option><option value="yes">Have it</option><option value="in_progress">In progress</option><option value="no">Do not have it</option></select></label>)}</div></fieldset>
            <Choice label="How often does the Department of Revenue have you file?" hint="It is in your My DOR account and on your DOR letters." value={p.tax.dor_filing_frequency ?? null} onChange={(v) => setTax('dor_filing_frequency', v)} options={[['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['annual', 'Annually']]} />
            {ynTax('dor_active_nonreporting', 'Has DOR put you on “active non-reporting” status?', 'If DOR sends you returns to file, the answer is no.')}
            {p.has_employees === true && <><Choice label="Which federal payroll return do you file?" hint="File Form 944 only if the IRS told you to in writing." value={p.tax.irs_payroll_form ?? null} onChange={(v) => setTax('irs_payroll_form', v)} options={[['941', 'Form 941, quarterly'], ['944', 'Form 944, yearly']]} /><Choice label="Your IRS payroll deposit schedule" hint="Generally monthly if you reported $50,000 or less in the lookback period. New employers usually start monthly." value={p.tax.irs_deposit_schedule ?? null} onChange={(v) => setTax('irs_deposit_schedule', v)} options={[['monthly', 'Monthly'], ['semiweekly', 'Semiweekly']]} />{ynTax('futa_over_500', 'Does your unpaid federal unemployment tax go above $500 in a quarter?')}</>}
          </>}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">{step > 1 ? <button type="button" className="btn-2" onClick={() => setStep(step - 1)}>Back</button> : <span />}<div className="flex flex-wrap gap-2">{step < 6 && p.name?.trim() && <button type="button" className="btn-2" disabled={busy} onClick={submit}>{busy ? 'Saving…' : businessId ? 'Save changes' : 'Save and finish later'}</button>}<button type="button" className="btn" disabled={busy} onClick={next}>{step < 6 ? 'Continue' : busy ? 'Working out your list…' : 'Save and see my requirements'}</button></div></div>
      </div>
    </div>
  );
}
