import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Md } from './components/markdown';
import { ProfileWizard } from './components/profile-wizard';
import { Badge, DISCLAIMER, Empty, Ext, fmtDate, fmtRate, Note, PageHead } from './components/ui';
import { profileInput } from '@shared/profile';
import { toCsv, toIcs } from '@shared/export';
import { SCOPE_NOTE } from '@shared/knowledge/scope';
import { forms } from '@shared/knowledge/requirements';
import { demoProfiles } from '@shared/knowledge/demo-profiles';
import { saveBusiness } from './actions';
import { ask, askError } from './ask';
import { Chat, forgetChat } from './chat';
import { SignIn } from './sign-in';
import { REQUIREMENTS, RATES, today } from '@shared/repository';
import { go, goBack, useRoute } from './route';
import { Welcome } from './welcome';
import { Shop } from './shop';
import { QuickSetup } from './quick';
import { Picker, StartMenu } from './learn';
import { Popup } from './register';
import { Begin, StartPage } from './start';
import { accountMode, needsPassword, notice } from './account';
import { Dash, ReminderBell, showTab } from './dash';
import { download } from './download';
import { SignUp, type Way } from './sign-up';
import { ChartColumn, ChevronRight, Rocket, Trash2, BadgeCheck, BookOpen, CalendarDays, House, LayoutDashboard, ListChecks, MessageCircle, Settings as SettingsIcon, Store, type LucideIcon } from 'lucide-react';
import { AGENCY, type Agency } from './graphics';
import { ScoreLine, ScorePage } from './score';
import { Settings as Schedule, AgencyPage, DeadlineChip, GuidesPage, HomePage, HowPage, PermitsPage, PlannerPage } from './screens';
import { AdminPage } from './admin';
import { countVisit } from './visit';
import { biz, businesses, load, mail, me, signOut, onStore, remove, save, status, storeVersion, type ChatMsg, plans, waiting } from './store';
import { activity } from '@shared/knowledge/activities';
import { compute } from './view';

const useStore = () => useSyncExternalStore(onStore, storeVersion);
const EMPTY = { activities: [], locations: [], owners: [], registrations: [], sales_channels: [], tax: {} };
let draft: { key: string; p: any; step: number } | null = null;
function Wizard({ id, step }: { id?: string; step?: number }) {
  const key = id ?? 'new', keep = useCallback((p: any, s: number) => { draft = { key, p, step: s }; }, [key]), b = id ? biz(id) : null;
  const shape = profileInput.shape, blank = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, null]));
  const [init] = useState(() => (draft?.key === key && !step ? draft.p : b ? { ...blank(Object.keys(shape)), ...b.profile, tax: { ...blank(Object.keys(shape.tax.shape)), ...b.profile.tax } } : EMPTY));
  return <ProfileWizard initial={init} businessId={id} startStep={step ?? (draft?.key === key ? draft.step : 1)} onDraft={keep} />;
}

/** Delete, then one clear confirmation in the same place. */
function DeleteBusiness({ id, name, onDone }: { id: string; name: string; onDone?: () => void }) {
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (!sure) return <button type="button" className="btn-x" aria-label={`Delete ${name}`} onClick={() => setSure(true)}><Trash2 size={16} aria-hidden className="mr-1.5" />Delete</button>;
  return <div role="group" aria-label={`Confirm deleting ${name}`} className="w-full rounded-md bg-red-wash p-3"><p className="text-sm text-red"><strong className="break-words">Delete “{name}”?</strong> Its deadlines, notes and chat are deleted too. This cannot be undone.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn !bg-red" disabled={busy} onClick={() => { setBusy(true); setErr(''); remove(id).then(() => onDone?.(), () => { setBusy(false); setErr('It could not be deleted. Try again.'); }); }}>{busy ? 'Deleting…' : 'Yes, delete it'}</button><button type="button" className="btn-2" disabled={busy} onClick={() => setSure(false)}>Keep it</button></div>{err && <p role="alert" className="mt-2 text-sm text-red">{err}</p>}</div>;
}
/** The two ways in, as large cards. Each opens its own window. */
function Choose() {
  const [open, setOpen] = useState<'start' | 'have' | null>(null), close = () => setOpen(null);
  return <><div className="grid gap-4 sm:grid-cols-2">{([['start', 'Start a Business', 'New idea? See what you need and how to get it.', Rocket], ['have', 'Already a Business', 'Show my taxes, deadlines and registrations.', Store]] as ['start' | 'have', string, string, LucideIcon][]).map(([k, t, a, I]) => <button key={k} type="button" aria-haspopup="dialog" onClick={() => setOpen(k)} className="flex min-h-44 cursor-pointer flex-col items-start justify-between gap-4 rounded-xl border-2 border-line bg-white p-6 text-left shadow-sm hover:border-teal hover:bg-teal-wash"><span aria-hidden className="grid size-16 place-items-center rounded-xl bg-teal text-white"><I size={34} strokeWidth={1.8} /></span><span><span className="block text-2xl font-bold leading-tight text-navy">{t}</span><span className="mt-1 block text-muted">{a}</span></span></button>)}</div>
    {open === 'start' && <Popup title="Start a Business" sub="Three small steps, then your full plan." onClose={close}><Begin /></Popup>}{open === 'have' && <Popup title="Already a Business" sub="Three small steps. Then you see your deadlines." onClose={close}><QuickSetup /></Popup>}</>;
}
/** What the visitor chose before signing up, so they land there afterwards. It outlives the trip to their email. */
const WANT = 'after-sign-in', want = (w: 'start' | 'have') => { try { localStorage.setItem(WANT, w); } catch { /* they choose again */ } }, wanted = () => { try { const w = localStorage.getItem(WANT); localStorage.removeItem(WANT); return w; } catch { return null; } };
/** The first screen of the second look: two choices. Once the person has a business, their progress. */
function Front({ out, signUp }: { signUp?: () => void; /** Nobody is signed in, so either choice first asks to sign up. */ out?: (w: 'start' | 'have') => void }) {
  const any = !out && (businesses().length > 0 || plans().length > 0 || !!waiting()), [add, setAdd] = useState(false);
  useEffect(() => { if (out) return; const w = wanted(); if (w === 'start') go('/create'); else if (w === 'have') setAdd(true); }, [out]);
  const card = (title: string, line: string, open: boolean, more: object) => <button type="button" className="mint-card flex cursor-pointer flex-col text-left text-ink" {...more}><span className={`block w-full px-7 pt-8 ${open ? 'bg-[#fff4d6]' : 'bg-[#e4eaf7]'}`}><Shop open={open} /></span><span className="flex w-full flex-1 items-center gap-4 px-6 py-6"><span className="min-w-0 flex-1"><span className="serif block text-[1.6rem] leading-tight">{title}</span><span className="mt-1.5 block">{line}</span></span><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-teal text-white"><ChevronRight size={24} /></span></span></button>;
  const two = <><div className="mx-auto grid max-w-4xl gap-7 sm:grid-cols-2">
      {card('Start a Business', 'See what to register, pay and file.', false, { onClick: () => (out ? out('start') : go('/create')) })}
      {card('Already a Business', 'See your deadlines and how to file.', true, { 'aria-haspopup': 'dialog', onClick: () => (out ? out('have') : setAdd(true)) })}</div>{out && <p className="mt-8 text-center text-lg">Sign up free to save your businesses, see your progress and get reminders.</p>}</>;
  // Someone signed in goes straight to the two choices. Everyone else first sees what the app is for.
  const about = !any && (!!out || (__LOCAL__ && accountMode() === 'browser'));
  return <section className="glow flex-1">{about ? <Welcome signUp={signUp} choices={two} /> : <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-14"><h1 className="sr-only">Tax Compass</h1>{any ? <Dash onAdd={() => setAdd(true)} remove={(id, name) => <DeleteBusiness id={id} name={name} />} /> : two}</div>}
    {add && <Popup title="Already a Business" sub="Three small steps. Then you see your deadlines." onClose={() => setAdd(false)}><QuickSetup /></Popup>}</section>;
}
/** The next screen after Start a Business. */
const Create = () => <section className="glow flex-1"><div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12"><h1 className="mb-6">Create your company</h1><Picker /></div></section>;
function Home() {
  const list = businesses(), t = today(); const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const example = async () => { setBusy(true); const r = await saveBusiness(demoProfiles.retail); setBusy(false); if (r.id) go(`/b/${r.id}`); else setErr(r.error ?? ''); };
  if (!list.length) return <div><section className="bg-navy text-white"><div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-8 lg:pb-24 lg:pt-16"><h1 className="max-w-2xl !text-4xl !text-white sm:!text-5xl">Know your Washington business deadlines.</h1><p className="mt-5 max-w-xl text-lg text-[#dbe2ef]">Answer a few questions. See what is due to the IRS and Washington State, which permits you need, and how to file.</p><div className="mt-8"><Choose /></div><button className="mt-4 min-h-10 cursor-pointer text-[#c9d4ff] underline" disabled={busy} onClick={example}>Look at an example first</button>{err && <p role="alert" className="mt-4">{err}</p>}</div></section><div className="mx-auto max-w-6xl px-4 py-10 sm:px-8"><ol className="grid gap-6 sm:grid-cols-3">{([[Store, 'Tell us about your business', 'What you do, staff and sales.'], [CalendarDays, 'See your deadlines', 'IRS, Revenue, L&I and more, on one planner.'], [ListChecks, 'Follow the steps', 'Each deadline shows how to file, in plain words.']] as [LucideIcon, string, string][]).map(([I, q, a], i) => <li key={q} className="flex gap-4"><span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-teal text-white"><I size={28} strokeWidth={1.7} /></span><span><span className={`block leading-snug text-navy text-lg font-bold`}>{i + 1}. {q}</span><span className="text-muted">{a}</span></span></li>)}</ol><p className="mt-10 max-w-3xl text-sm text-muted">{DISCLAIMER} {SCOPE_NOTE} It is not affiliated with any government agency.</p></div></div>;
  return <><PageHead title="Your businesses" /><div className="mb-6"><Choose /></div><h2 className="mb-2">Saved</h2><ul className="panel divide-y divide-line">{list.map((b) => { const open = compute(b.id).tasks.filter((x) => x.status === 'open'), late = open.filter((x) => x.due_date < t).length, next = open.find((x) => x.due_date >= t); return <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3"><a href={`/b/${b.id}`} className="flex min-w-48 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md py-2 no-underline hover:no-underline"><span className="font-semibold text-navy">{b.name}</span><span className="flex items-center gap-3 text-sm text-muted">{next ? `Next due ${fmtDate(next.due_date)}` : 'No dates yet'}{late > 0 && <Badge tone="red">{late} overdue</Badge>}</span></a><DeleteBusiness id={b.id} name={b.name} /></li>; })}</ul></>;
}

const ASK = ['What taxes apply to my business?', 'What changed for Washington B&O tax in 2027?', 'Check irs.gov for the latest payroll deposit rules.', 'Does Amazon collecting sales tax remove all my tax obligations?', 'What forms do I file if I hire an employee?', 'Do I still file when I have no sales or payroll?', 'Should I elect S-corporation taxation?', 'What do I need to renew every year?'];
let pendingQ = '';
function Assistant({ id }: { id: string }) { useStore(); return biz(id) ? <AssistantFor id={id} /> : null; }
function AssistantFor({ id }: { id: string }) {
  const b = biz(id)!, [q, setQ] = useState(pendingQ), [live, setLive] = useState(true), avail = me()?.assistant ?? 'none', [run, setRun] = useState<{ q: string; stage: string; text: string } | null>(null), [err, setErr] = useState(''), ctl = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  useEffect(() => { if (run || b.chat.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [run?.q, b.chat.length]);
  const type = (x: string) => { pendingQ = x; setQ(x); };
  async function send(text: string) {
    text = text.trim().slice(0, 2000); if (!text || run) return; setErr(''); type(''); const c = (ctl.current = new AbortController()); setRun({ q: text, stage: 'Starting…', text: '' });
    try {
      const a = await ask(id, b.chat, text, { live, signal: c.signal, onStage: (stage) => setRun((r) => r && { ...r, stage }), onText: (t) => setRun((r) => r && { ...r, text: t }) }), at = new Date().toISOString();
      await save(id, (x) => { x.chat = [...x.chat, { id: crypto.randomUUID(), role: 'user', content: text, citations: [], at } as ChatMsg, { id: crypto.randomUUID(), role: 'assistant', ...a, at } as ChatMsg].slice(-24); });
    } catch (e: any) { type(text); setErr(askError(e)); } finally { setRun(null); }
  }
  return <><PageHead title="AI Compliance Assistant" actions={b.chat.length > 0 && !run && <button className="btn-2" onClick={() => void save(id, (x) => { x.chat = []; }).catch((e) => setErr(e.message))}>Clear conversation</button>}>Claude answers from your profile and the approved rules, and can look up irs.gov and Washington State agency sites live. It cannot file or pay anything for you.</PageHead>
    {avail === 'none' && <Note tone="amber" className="mb-5">The assistant is not set up on this server yet. Everything else works without it.</Note>}
    <div className="space-y-5" aria-live="polite">{!b.chat.length && !run && avail !== 'none' && <div><h2 className="mb-2">Questions people ask</h2><div className="flex flex-wrap gap-2">{ASK.map((x) => <button key={x} className="btn-2 !justify-start text-left !font-normal" onClick={() => void send(x)}>{x}</button>)}</div></div>}
      {b.chat.map((m) => m.role === 'user' ? <div key={m.id} className="ml-auto w-fit max-w-[85%] rounded-lg bg-navy px-4 py-2.5 text-white">{m.content}</div> : <article key={m.id} className="panel p-5"><Md text={m.content} />{m.citations.length > 0 && <div className="mt-4 border-t border-line pt-3 text-sm"><p className="font-semibold">Official sources</p><ul className="list-disc pl-5">{m.citations.map((c) => <li key={c.source_url}><Ext href={c.source_url}>{c.title}</Ext><span className="text-muted">{c.locator ? `, ${c.locator}` : ''}. {c.kind === 'live' ? `Found live ${c.retrieved_at?.slice(0, 10)}, not reviewed` : 'Approved rule source'}</span></li>)}</ul></div>}</article>)}
      {run && <><div className="ml-auto w-fit max-w-[85%] rounded-lg bg-navy px-4 py-2.5 text-white">{run.q}</div><article className="panel p-5">{run.text ? <Md text={run.text} /> : <p className="text-muted">{run.stage}</p>}<button className="btn-2 mt-4" onClick={() => ctl.current?.abort()}>Stop</button></article></>}{err && <p role="alert" className="rounded-md bg-red-wash px-4 py-3 text-sm text-red">{err}</p>}<div ref={end} /></div>
    {avail !== 'none' && <form className="sticky bottom-0 mt-6 bg-paper py-3" onSubmit={(e) => { e.preventDefault(); void send(q); }}><div className="flex items-end gap-2"><label className="flex-1"><span>Your question</span><textarea id="question" rows={2} maxLength={2000} value={q} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(q); } }} /></label><button className="btn mb-0.5" disabled={!!run || !q.trim()}>Ask</button></div>{avail === 'search' && <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-teal" checked={live} onChange={(e) => setLive(e.target.checked)} /><span className="!m-0 !font-normal">Look up official sites live. Your question goes to web search, your business profile does not, so leave names out of the question.</span></label>}<p className="mt-1 text-xs text-muted">Answers come from Claude through your team’s account.</p></form>}</>;
}

let search = '';
function Knowledge() {
  const [q, setQ] = useState(search), words = q.toLowerCase().match(/[a-z0-9&]{2,}/g) ?? [], pub = REQUIREMENTS.filter((r) => r.versions[0].status === 'published'), gaps = REQUIREMENTS.filter((r) => r.versions[0].status !== 'published');
  const hits = words.length ? pub.map((r) => { const v = r.versions[0], name = r.name.toLowerCase(), all = [name, r.category, r.authority.name, v.summary, v.who_applies, v.form_name, v.calculation, v.special_cases, v.fee].join(' ').toLowerCase(); return { r, v, s: words.every((w) => all.includes(w)) ? 1 + words.filter((w) => name.includes(w)).length : 0 }; }).filter((x) => x.s).sort((a, b) => b.s - a.s) : pub.map((r) => ({ r, v: r.versions[0], s: 1 }));
  return <><PageHead title="Knowledge Center">Search the {pub.length} approved requirements, and look up rates, limits and forms.</PageHead><label className="mb-5 block max-w-xl"><span>Search</span><input id="kb" type="search" value={q} placeholder="For example: reseller permit" onChange={(e) => { search = e.target.value; setQ(e.target.value); }} /></label>
    <section className="mb-8"><h2 className="mb-3">{words.length ? `${hits.length} found` : 'All requirements'}</h2>{hits.length ? <div className="space-y-2">{hits.map(({ r, v }) => <details key={r.id} className="panel"><summary className="flex flex-wrap justify-between gap-2 px-5 py-3"><span className="font-semibold text-navy">{r.name}</span><span className="text-sm text-muted">{r.authority.name}</span></summary><div className="space-y-2 border-t border-line px-5 py-4"><p>{v.summary}</p>{v.who_applies && <p className="text-sm"><strong>Who it covers:</strong> {v.who_applies}</p>}{v.who_exempt && <p className="text-sm"><strong>Exempt:</strong> {v.who_exempt}</p>}{v.special_cases && <p className="text-sm"><strong>Exceptions:</strong> {v.special_cases}</p>}<p className="text-sm">{v.evidence.map((e, i) => <span key={e.id}>{i > 0 && ', '}<Ext href={e.source.url}>{e.source.title}</Ext></span>)}</p></div></details>)}</div> : <Empty>No approved requirement matches. Ask the assistant to look on the official sites.</Empty>}</section>
    <section className="mb-8"><h2 className="mb-1">Rates and thresholds</h2><p className="mb-3 text-sm text-muted">Each value belongs to a period.</p><div className="panel overflow-x-auto"><table className="tbl min-w-[640px]"><thead><tr><th>Item</th><th>Value</th><th>In effect</th><th>Source</th></tr></thead><tbody>{[...RATES].sort((a, b) => a.label.localeCompare(b.label) || a.effective_from.localeCompare(b.effective_from)).map((r) => <tr key={r.code + r.effective_from}><td>{r.label}{r.note && <span className="block text-xs text-muted">{r.note}</span>}</td><td className="whitespace-nowrap font-semibold">{fmtRate(r.value, r.unit)}</td><td className="whitespace-nowrap">{fmtDate(r.effective_from)}{r.effective_to ? ` to ${fmtDate(r.effective_to)}` : ' onward'}</td><td>{r.source && <Ext href={r.source.url}>{r.source.title}</Ext>}</td></tr>)}</tbody></table></div></section>
    <section className="mb-8"><h2 className="mb-3">Federal forms</h2><ul className="panel grid gap-x-8 p-5 sm:grid-cols-2">{forms.map(([c, t, slug]) => <li key={c} className="border-b border-line py-2"><Ext href={`https://www.irs.gov/forms-pubs/${slug}`}>{c}</Ext> <span className="text-muted">{t}</span></li>)}</ul></section>
    <section id="gaps"><h2 className="mb-1">What is not covered</h2><p className="max-w-3xl text-sm">{SCOPE_NOTE}</p><ul className="mt-2 list-disc pl-5 text-sm">{gaps.map((g) => <li key={g.id}>Not checked yet: {g.name} ({g.authority.name}){g.portal && <>. <Ext href={g.portal.url}>Agency page</Ext></>}</li>)}</ul></section></>;
}
function Settings({ id }: { id: string }) { return biz(id) ? <SettingsFor id={id} /> : null; }
function SettingsFor({ id }: { id: string }) {
  const b = biz(id)!, [msg, setMsg] = useState('');
  return <div className="max-w-3xl space-y-8"><PageHead title="Settings" />
    <section className="panel p-6"><h2>Reminders</h2><p className="mt-1 text-sm">The page of each business shows what is late and what is due in 7 days. For alerts on your phone, add your deadlines to Google Calendar, Outlook or Apple Calendar. The file asks for an alert 7 days and 1 day before each date. Add it again after you change your answers. {mail() ? 'You can also get an email before each deadline: press “Email me reminders” on the page of the business.' : ''}</p><a className="btn-2 mt-4" href={`/b/${id}/calendar/export?format=ics&status=open`}>Export to calendar</a></section>
    <section className="panel p-6"><h2>Your data</h2><p className="mt-1 text-sm">{__LOCAL__ ? (accountMode() === 'account' ? 'Your businesses are saved in your own account on Netlify, which hosts this site. Other people who use this app cannot see them in it. The people who run this site can reach the storage. ' : 'Your businesses are saved only in this browser, on this device. They are not sent to us. Clearing your browser data deletes them, and they do not appear on your other devices. Anyone who uses this browser can see them. ') + 'When you ask Penny, in her window or in the question box on a page, your words, your types of business, the steps you have done and your next dates go to Groq, the AI service that writes her answers. Your business names and amounts are not sent unless you type an amount or a different name.' + (accountMode() === 'account' ? ' To count visitors, this site keeps one random number for each browser and the days it came. Browsers that ask not to be tracked are not counted.' : '') : 'Your businesses are saved under your own sign-in. Other people who use this app cannot see them in it. The people who run your team’s Google Cloud project can reach the database. When you use the assistant, your business answers go to Claude. Web searches use your question only.'} Never enter Social Security numbers, bank details or passwords.</p><button className="btn-2 mt-4" onClick={() => download('my-business.json', JSON.stringify(b, null, 2)).then(() => setMsg('Saved.'), (e) => setMsg(e.message ?? 'The download was cancelled.'))}>Download this business</button></section>
    <section className="panel border-red/30 p-6"><h2>Delete</h2><p className="mb-3 mt-1 text-sm">Removes this business{__LOCAL__ && accountMode() === 'browser' ? ' from this browser' : ' from your account'}.</p><DeleteBusiness id={id} name={b.name} onDone={() => { showTab('old'); go('/businesses', true); }} /></section>{__MINT__ && <p className="text-sm text-muted">{DISCLAIMER} Covers the IRS and Washington State only. City and county rules, health permits, immigration and other states are not covered. Not affiliated with any government agency.</p>}{msg && <p role="status" className="text-sm">{msg}</p>}</div>;
}

const Live = ({ f }: { f: () => ReactNode }) => f();
async function page(path: string, query: string): Promise<ReactNode> {
  const q = Object.fromEntries(new URLSearchParams(query)), m = path.match(/^\/b\/([^/]+)\/?([a-z]*)/);
  if (path === '/start') { if (q.id) showTab('new'); } else if (m && biz(m[1])) showTab('old'); // “All businesses” then opens the list this one is in
  if (path === '/start') return <StartPage key={(q.kind ?? '') + (q.edit ?? '')} {...q} />;
  if (path === '/onboarding') return <div className="max-w-3xl"><h1>{q.kind ? 'Create your dashboard' : 'Tell us about your business'}</h1><p className="mb-5 mt-1.5 text-muted">{q.kind ? 'Give it a name and your deadlines are ready.' : 'Three small steps. Then you see your deadlines, permits and how to file.'}</p><QuickSetup key="new" begin={q.type} tax={q.tax} kind={q.kind} staff={q.staff} plan={q} /></div>;
  if (__MINT__ && path === '/create') return <Create />;
  if (__LOCAL__ && path === '/admin') return <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8"><AdminPage /></div>;
  if (!m || !biz(m[1])) return __MINT__ ? <Front /> : <Home />;
  const id = m[1];
  switch (m[2]) {
    case '': return <Live key={id} f={() => <HomePage id={id} />} />;
    case 'irs': case 'dor': case 'lni': case 'esd': case 'pfml': case 'sos': case 'dshs': return <Live key={m[2]} f={() => <AgencyPage id={id} k={m[2] as Agency} />} />;
    case 'score': return <Live key={q.month ?? ''} f={() => <ScorePage id={id} month={q.month} />} />;
    case 'permits': case 'registrations': case 'licenses': return <PermitsPage id={id} view={q.view} g={q.g} s={q.s} />;
    case 'guides': return <GuidesPage id={id} />;
    case 'how': return <HowPage key={`${q.req}|${q.task}`} id={id} code={q.req} taskId={q.task} />;
    case 'planner': case 'calendar': return q.req ? <HowPage id={id} code={q.req} /> : <PlannerPage id={id} month={q.month} view={q.view} show={q.show} task={q.task} />;
    case 'profile': if (!q.step) return <div className="max-w-3xl"><PageHead title="Business details">Change an answer and your list and dates are worked out again. Finished items stay.</PageHead><QuickSetup key={id} id={id} />{__MINT__ && <div className="mt-8"><Live key={id} f={() => <Schedule id={id} v={compute(id)} />} /></div>}<p className="mt-4 text-sm"><a href={`/b/${id}/profile?step=1`}>All details (optional)</a></p></div>; return <div className="max-w-3xl"><PageHead title="Business details">Change an answer and your list and dates are worked out again. Finished items stay.</PageHead><Wizard key={id + (q.step ?? '')} id={id} step={q.step ? Math.min(6, Math.max(1, Number(q.step) || 1)) : undefined} /></div>;
    case 'advisor': return <Live key="start" f={() => <StartPage />} />;
    case 'assistant': if (q.ask) pendingQ = q.ask; return <Assistant key={id + (q.ask ?? '')} id={id} />;
    case 'knowledge': return <Knowledge />;
    case 'settings': return <Settings key={id} id={id} />;
    default: return <Home />;
  }
}
class Guard extends Component<{ children: ReactNode; k: string }, { bad: boolean }> {
  state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; }
  componentDidUpdate(p: { k: string }) { if (p.k !== this.props.k && this.state.bad) this.setState({ bad: false }); }
  render() { return this.state.bad ? <div className="py-16 text-center"><h1>This screen could not be shown</h1><p className="mt-2 text-muted">Your saved data has not changed.</p><button className="btn mt-5" onClick={() => go('/businesses')}>Go to your businesses</button></div> : this.props.children; }
}
/** Opens the first page: new and existing businesses. Only the picture shows on a phone. */
const DashButton = () => <a href="/businesses" aria-label="Dashboard" title="Your new and existing businesses" className="btn-2 !min-h-11 shrink-0 !px-3 sm:!px-4"><LayoutDashboard size={18} aria-hidden /><span className="hidden sm:inline">Dashboard</span></a>;
/** The button in the header. Resting the cursor on it opens the list; a click keeps the list open. */
function StartButton() {
  const [open, setOpen] = useState(false), pinned = useRef(false), timer = useRef(0), close = useCallback(() => { clearTimeout(timer.current); pinned.current = false; setOpen(false); }, []);
  const later = (f: () => void, ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(f, ms); }, leave = () => { if (!pinned.current) later(close, 400); else clearTimeout(timer.current); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return <><button type="button" data-start-menu="" aria-label="Start a business" aria-expanded={open} aria-controls="start-menu" onPointerEnter={(e) => { if (e.pointerType === 'mouse') later(() => setOpen(true), 120); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') leave(); }} onClick={() => { clearTimeout(timer.current); if (open && pinned.current) close(); else { pinned.current = true; setOpen(true); } }} className="btn !min-h-11 shrink-0 !shadow-none"><Rocket size={17} aria-hidden className="hidden sm:block" /><span className="sm:hidden">Start</span><span className="hidden sm:inline">Start a business</span><span aria-hidden className={open ? 'rotate-180' : ''}>▾</span></button>{open && <StartMenu onClose={close} onStay={() => clearTimeout(timer.current)} onLeave={leave} />}</>;
}
function Side({ id, name, path, logo, late }: { id: string; name: string; path: string; logo: ReactNode; late: number }) {
  const menu = useRef<HTMLDetailsElement>(null), base = `/b/${id}`; useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  const groups: [string, [string, string, LucideIcon][]][] = [['', [['', 'Home', House], ['/planner', 'Deadline planner', CalendarDays], ...(__MINT__ ? [['/score', 'My compliance', ChartColumn] as [string, string, LucideIcon]] : []), ['/permits', 'Registrations and licenses', BadgeCheck]]], ['Help', [['@/start', 'Start a business', Rocket], ['/guides', 'How to file', BookOpen], ['/assistant', 'Ask Claude', MessageCircle]]], ['My business', [['/profile', 'Business details', Store], ['/settings', 'Settings', SettingsIcon]]]];
  const list = groups.map(([g, xs]) => <div key={g} className="mb-3">{g && <p className="mb-0.5 px-3 text-xs font-semibold text-[#9fb3d1]">{g}</p>}<ul>{xs.map(([h, l, I]) => { const on = path === base + h; return <li key={h}><a href={h.startsWith('@') ? h.slice(1) : base + h} aria-current={on ? 'page' : undefined} className={`flex min-h-10 items-center gap-2.5 rounded-md px-3 py-1 text-[15px] leading-tight no-underline hover:no-underline ${on ? 'bg-white font-semibold text-navy' : 'text-white hover:bg-white/10'}`}><I size={18} aria-hidden className="shrink-0" /><span className="flex-1">{l}</span>{h === '/planner' && late > 0 && <span className="rounded-full bg-red-wash px-2 text-xs font-semibold text-red">{late}</span>}</a></li>; })}</ul></div>);
  const who = <div className="mb-3 px-3"><p className="break-words font-semibold leading-snug">{name}</p><a href="/businesses" className="text-sm text-[#c9d4ff]">All businesses</a></div>;
  if (__MINT__) {
    const flat = groups.flatMap(([, xs]) => xs).filter(([h]) => !['@/start', '/guides', '/assistant'].includes(h)), link = ([h, l]: [string, string, LucideIcon], tall?: boolean) => { const on = path === base + h; return <li key={h}><a href={base + h} aria-current={on ? 'page' : undefined} className={`flex items-center gap-1.5 whitespace-nowrap no-underline hover:underline ${tall ? 'min-h-12 px-1 text-lg' : 'min-h-11 px-2.5 text-[15px]'} ${on ? 'font-semibold text-white underline decoration-[#ffc53d] decoration-[3px] underline-offset-8' : 'text-white'}`}>{l}{h === '/planner' && late > 0 && <span className="rounded-full bg-red-wash px-2 text-xs font-semibold text-red">{late}</span>}</a></li>; };
    const cta = <span className="flex items-center gap-2"><ReminderBell id={id} /><DashButton /><StartButton /></span>;
    return <header className="relative z-20 bg-navy text-white"><nav aria-label="Menu" className="mx-auto max-w-7xl px-4 sm:px-6"><div className="flex items-center justify-between gap-3 pt-4">{logo}{cta}</div><div className="hidden flex-wrap items-center justify-between gap-x-4 pb-2 pt-1 sm:flex"><ul className="-ml-2.5 flex flex-wrap items-center">{flat.map((x) => link(x))}</ul><Account /></div>
      <details ref={menu} className="group sm:hidden"><summary className="flex min-h-12 items-center gap-2 font-semibold">Menu<span aria-hidden className="group-open:rotate-180">▾</span></summary><ul className="grid gap-x-8 border-t border-white/25 py-3 sm:grid-cols-2">{flat.map((x) => link(x, true))}</ul><div className="pb-3"><Account stacked /></div></details></nav></header>;
  }
  return <aside className="bg-navy p-3 text-white sm:sticky sm:top-0 sm:h-screen sm:overflow-y-auto"><div className="mb-3 px-3 pt-1">{logo}</div><nav aria-label="Menu"><details ref={menu} className="sm:hidden"><summary className="flex min-h-11 items-center justify-between rounded-md bg-white/10 px-3 font-semibold">Menu<span aria-hidden>▾</span></summary><div className="mt-3">{who}{list}</div></details><div className="hidden sm:block">{who}{list}</div></nav></aside>;
}
function Account({ stacked }: { stacked?: boolean }) {
  const p = me(); if (!p || (__LOCAL__ && accountMode() === 'browser')) return null;
  return <div className={stacked ? 'mt-4 border-t border-white/15 px-3 pt-3 text-sm' : 'flex min-w-0 items-center gap-3 text-sm'}>{p.admin && <a href="/admin" className={`flex min-h-8 shrink-0 items-center font-semibold ${stacked ? '' : 'whitespace-nowrap'}`}>Admin<span className="hidden sm:inline">&nbsp;dashboard</span></a>}<span className={`block text-[#a9bad4] ${stacked ? 'break-words' : 'hidden truncate sm:block'}`}>{p.email}</span><button type="button" className={`min-h-8 shrink-0 cursor-pointer font-semibold underline ${__MINT__ ? 'text-teal-deep' : 'text-[#c9d4ff]'}`} onClick={() => { forgetChat(); void signOut().then(() => { pendingQ = ''; draft = null; go('/businesses', true); }); }}>Sign out</button></div>;
}
/** One quiet line for pages outside a dashboard. */
const Small = () => <footer className="bg-navy px-4 py-4 text-center text-sm text-white"><p className="mx-auto max-w-4xl">{DISCLAIMER} City and county rules are not listed. It is not affiliated with any government agency.</p></footer>;
/** The closing band of the second look. Every link is one the app already has. */
function Foot({ id }: { id: string }) {
  const go2 = [['Home', `/b/${id}`], ['Deadline planner', `/b/${id}/planner`], ['Registrations and licenses', `/b/${id}/permits`], ['How to file', `/b/${id}/guides`]], as = Object.values(AGENCY), head = 'mb-3 text-sm font-medium text-[#c9d4ff]';
  return <footer className="mt-14 bg-navy text-white"><div className="mx-auto grid max-w-6xl gap-9 px-4 py-11 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1.2fr_1.2fr]"><div><p className="serif text-2xl">Tax Compass</p><p className="mt-3 text-sm leading-relaxed">{DISCLAIMER}</p></div><div><p className={head}>Menu</p><ul className="space-y-2">{go2.map(([l, h]) => <li key={l}><a href={h} className="text-white">{l}</a></li>)}</ul></div>
    {[as.slice(0, 4), as.slice(4)].map((xs, i) => <div key={i}><p className={head}>{i ? 'More official sites' : 'Official sites'}</p><ul className="space-y-2">{xs.map((a) => <li key={a.name}><a href={a.site} target="_blank" rel="noopener noreferrer" className="text-white">{a.name}</a></li>)}</ul></div>)}</div><p className="mx-auto max-w-6xl border-t border-white/30 px-4 py-5 text-sm sm:px-8">{SCOPE_NOTE} It is not affiliated with any government agency.</p></footer>;
}
function App() {
  const r = useRoute(), ver = useStore(), st = status(), [el, setEl] = useState<ReactNode>(null), [toast, setToast] = useState('');
  useEffect(() => { let on = true; if (st.where !== 'account') return; page(r.path, r.query).then((x) => on && setEl(x), (e) => { console.error(e); if (on) setEl(<Empty>This screen could not be loaded.</Empty>); }); return () => { on = false; }; }, [r, ver, st.where]);
  useEffect(() => { if (!r.anchor) return; const t = setTimeout(() => { const x = document.getElementById(r.anchor); if (x instanceof HTMLDetailsElement) x.open = true; x?.scrollIntoView({ block: 'start' }); }, 80); return () => clearTimeout(t); }, [r, el]);
  useEffect(() => {
    const click = (e: MouseEvent) => { const a = (e.target as Element).closest?.('a[href]'); if (!a || e.defaultPrevented) return; const h = a.getAttribute('href')!; if (/^(https?|blob):/.test(h)) return; e.preventDefault();
      if (h.includes('/calendar/export')) { const p = new URLSearchParams(h.split('?')[1]), id = h.split('/')[2], v = compute(id), s = p.get('status') ?? 'open', csv = p.get('format') === 'csv'; const rows = v.tasks.filter((t) => (!p.get('authority') || t.requirement?.authority.code === p.get('authority')) && (!p.get('type') || t.kinds.includes(p.get('type')!)) && (!p.get('req') || t.requirement?.code === p.get('req')) && (s === 'all' || (s === 'overdue' ? t.status === 'open' && t.due_date < v.today : t.status === s))).map((t) => ({ ...t, authority: t.requirement?.authority.name ?? '' })); download(`compliance-calendar.${csv ? 'csv' : 'ics'}`, csv ? toCsv(rows) : toIcs(rows, `${v.business.name} compliance`, new Date(), [7, 1])).then(() => setToast(''), (x) => setToast(x.message ?? 'The download was cancelled.')); return; }
      if (h === '#main') { document.getElementById('main')?.focus(); return; } go(h); };
    const submit = (e: SubmitEvent) => { const f = e.target as HTMLFormElement, a = f.getAttribute('action'); if (!a?.startsWith('/')) return; e.preventDefault(); const p = new URLSearchParams([...new FormData(f)].filter(([, x]) => x) as [string, string][]); go(`${a}?${p}`); };
    document.addEventListener('click', click); document.addEventListener('submit', submit); return () => { document.removeEventListener('click', click); document.removeEventListener('submit', submit); };
  }, []);
  const id = r.path.match(/^\/b\/([^/]+)/)?.[1], b = id ? biz(id) : undefined, late = b ? compute(b.id).tasks.filter((t) => t.status === 'open' && t.due_date < today()).length : 0;
  const planId = r.path === '/start' ? new URLSearchParams(r.query).get('id') : null, guest = __LOCAL__ && st.where === 'signin', [sign, setSign] = useState<Way | null>(null), [word, setWord] = useState('');
  useEffect(() => { if (!__LOCAL__) return; if (needsPassword()) { setSign('new'); return; } const n = notice(); if (n && st.where === 'signin') { setWord(n); setSign('in'); } }, [st.where]);
  const body = guest ? <Front signUp={() => { setWord(''); setSign('up'); }} out={(w) => { want(w); setWord('Sign up first, so your business is saved.'); setSign('up'); }} /> : st.where === 'signin' ? <SignIn onDone={() => void load()} /> : st.where === 'loading' ? <p className="py-20 text-center text-muted">Opening your businesses…</p> : st.where === 'error' ? <div className="py-20 text-center"><h1>Could not load your data</h1><p className="mt-2 text-muted">{st.problem}</p><button className="btn mt-5" onClick={() => void load()}>Try again</button></div> : <Guard k={r.path + r.query}>{el}</Guard>;
  const logo = __MINT__ ? <a href="/businesses" className="serif text-[1.15rem] leading-tight sm:text-[1.35rem] text-white no-underline hover:no-underline">Tax Compass</a> : <a href="/businesses" className="text-base font-bold leading-tight text-white no-underline hover:no-underline">Tax <span className="text-[#ffc53d]">Compass</span></a>;
  if (__MINT__ && !b && (guest || !['/start', '/onboarding'].includes(r.path))) return <div className="flex min-h-screen flex-col"><header className={`flex min-h-20 items-center gap-4 bg-navy px-4 py-3 sm:px-8 ${st.where === 'account' || guest ? 'justify-between' : 'justify-center'}`}>{logo}{['/create', '/admin'].includes(r.path) && !guest ? <span className="flex items-center gap-2"><DashButton /><button type="button" className="btn-2 !min-h-11" onClick={() => goBack('/businesses')}><span aria-hidden>‹</span> Back</button></span> : guest ? <span className="flex items-center gap-2"><button type="button" className="btn-2 !min-h-11" onClick={() => setSign('in')}>Sign in</button><button type="button" className="btn !min-h-11" onClick={() => setSign('up')}>Sign up</button></span> : <Account />}</header><main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">{body}</main>{(r.path === '/create' || guest) && <Small />}{sign && <SignUp key={sign} way={sign} note={word} onClose={() => { setSign(null); setWord(''); }} onDone={() => { setSign(null); setWord(''); void load(); }} />}</div>;
  if (!b) return <><header className={`flex items-center gap-4 px-4 py-3 sm:px-8 ${__MINT__ ? 'relative z-20 min-h-20 flex-wrap bg-navy' : 'bg-navy'}`}>{logo}{__MINT__ && ['/start', '/onboarding'].includes(r.path) && <span className="ml-auto flex items-center gap-2">{plans().some((p) => p.id === planId) && <ReminderBell id={planId!} />}<DashButton /><StartButton /></span>}{['/start', '/onboarding'].includes(r.path) && <button type="button" className={`btn-2 !min-h-10 !px-3 ${__MINT__ ? '' : 'ml-auto'}`} onClick={() => goBack('/businesses')}><span aria-hidden>‹</span> Back</button>}</header><main id="main" tabIndex={-1} className={businesses().length || ['/onboarding', '/start'].includes(r.path) || st.where !== 'account' ? 'mx-auto w-full max-w-6xl px-4 py-6 outline-none sm:px-8 lg:py-9' : 'outline-none'}>{body}</main>{__MINT__ && <div className="mt-10"><Small /></div>}</>;
  if (__MINT__) return <div className="flex min-h-screen flex-col"><Side id={b.id} name={b.name} path={r.path} logo={logo} late={late} />
    <div className="glow-top flex-1"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 pt-5 sm:px-8">{r.path !== `/b/${b.id}` && <button type="button" className="btn-2" onClick={() => goBack(`/b/${b.id}`)}><span aria-hidden>‹</span> Back</button>}<p className="min-w-0 text-sm"><span className="break-words font-semibold">{b.name}</span><span aria-hidden className="mx-2">·</span><a href="/businesses" className="underline">All businesses</a></p>{r.path !== `/b/${b.id}` && <DeadlineChip id={b.id} />}</div>
    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-6 outline-none sm:px-8">{b.name.startsWith('Demo:') && r.path === `/b/${b.id}` && <p className="mb-5 rounded-xl bg-amber-wash px-4 py-2 text-sm text-amber">Example business with made-up answers. Delete it in Settings when you are done.</p>}{toast && <p role="alert" className="mb-5 rounded-md bg-red-wash px-4 py-2 text-sm text-red">{toast}</p>}{body}</main></div>{!__MINT__ && <Foot id={b.id} />}</div>;
  return <div className="sm:grid sm:min-h-screen sm:grid-cols-[176px_minmax(0,1fr)] lg:grid-cols-[236px_minmax(0,1fr)]"><Side id={b.id} name={b.name} path={r.path} logo={logo} late={late} />
    <div className="min-w-0"><div className="sticky top-0 z-10 flex min-h-14 items-center gap-3 border-b border-line bg-paper px-4 py-2 sm:px-6">{r.path !== `/b/${b.id}` ? <button type="button" className="btn-2 !min-h-10 !px-3" onClick={() => goBack(`/b/${b.id}`)}><span aria-hidden>‹</span> Back</button> : <span className="text-sm font-semibold text-muted">Home</span>}{r.path !== `/b/${b.id}` && <DeadlineChip id={b.id} />}</div>
    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl px-4 py-5 outline-none sm:px-6">{b.name.startsWith('Demo:') && r.path === `/b/${b.id}` && <p className="mb-4 rounded-md bg-amber-wash px-3 py-2 text-sm text-amber">Example business with made-up answers. Delete it in Settings when you are done.</p>}{toast && <p role="alert" className="mb-5 rounded-md bg-red-wash px-4 py-2 text-sm text-red">{toast}</p>}{body}<p className="mt-10 border-t border-line pt-4 text-xs text-muted">{DISCLAIMER} {SCOPE_NOTE}</p></main></div></div>;
}
/** Penny sits beside every screen, so a chat stays open while the owner moves around. */
function WithPenny() { useStore(); return <><App />{['account', 'signin'].includes(status().where) && <Chat key={me()?.email ?? 'guest'} />}</>; }
createRoot(document.getElementById('app')!).render(__LOCAL__ ? <WithPenny /> : <App />);
void load().then(countVisit);
