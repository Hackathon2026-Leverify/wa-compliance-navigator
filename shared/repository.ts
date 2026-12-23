// The approved rules and rates. They ship with the code, so a change to them is reviewed like any other change.
import { inScope } from '@shared/knowledge/scope';
import { authorities, RETRIEVED, sources } from '@shared/knowledge/sources';
import { rates as allRates, thresholds as allThresholds } from '@shared/knowledge/rates';
import { DIRECT, PLAIN } from '@shared/knowledge/plain';
import { requirements, topics } from '@shared/knowledge/requirements';
import type { Condition, DeadlineRule, Exemption, ThresholdLookup } from '@shared/engine/types';
export interface Evidence { id: string; locator: string; summary: string; retrieved_at: string; method: string; source: { title: string; url: string; status: string } }
export interface RuleVersion {
  id: string; version_no: number; status: string; level: 'required' | 'conditional' | 'optional'; summary: string; who_applies: string | null; who_exempt: string | null; form_name: string | null; calculation: string | null;
  steps: string[]; special_cases: string | null; fee: string | null; deadline_note: string | null; rate_codes: string[]; effective_from: string; effective_to: string | null; source_changed: boolean; source_checked_at: string | null; professionally_reviewed_at: string | null; test_cases: any[]; review_note: string | null;
  condition: Condition | null; exemptions: Exemption[]; deadlines: (DeadlineRule & { id: string })[]; evidence: Evidence[];
}
export interface Requirement { id: string; code: string; name: string; module: string; category: string; jurisdiction_code: string; roadmap_order: number | null; authority: { code: string; name: string }; portal: { name: string; url: string } | null; documents: { name: string; basis: string }[]; versions: RuleVersion[] }

export interface RateRow { code: string; label: string; value: number | null; unit: string; effective_from: string; effective_to: string | null; status: string; note: string | null; source: { title: string; url: string } | null }

const names = new Map(authorities.map((a) => [a[0] as string, a[1] as string])), S = sources as Record<string, { title: string; url: string }>;
const base = { version_no: 1, effective_from: '2026-01-01', effective_to: null, source_changed: false, professionally_reviewed_at: null, review_note: null };
export const REQUIREMENTS: Requirement[] = [
  ...requirements.filter((r) => inScope(r.authority)).map((r): Requirement => ({ id: r.code, code: r.code, name: PLAIN[r.code]?.[0] ?? r.name, module: r.module, category: r.category, jurisdiction_code: r.jurisdiction, roadmap_order: r.roadmap ?? null, authority: { code: r.authority, name: names.get(r.authority)! }, portal: DIRECT[r.code] ? { name: DIRECT[r.code][0], url: DIRECT[r.code][1] } : r.portal ? { name: r.portalName!, url: r.portal } : null,
    documents: (r.documents ?? []).map((name) => ({ name, basis: /reports by state|Proof that/.test(name) ? 'recommended' : 'legally_required' })),
    versions: [{ ...base, id: `${r.code}@1`, status: 'published', level: r.level, summary: PLAIN[r.code]?.[1] ?? r.summary, who_applies: r.who, who_exempt: r.exempt ?? null, form_name: r.form ?? null, calculation: r.calc ?? null, steps: r.steps, special_cases: r.special ?? null, fee: r.fee ?? null, deadline_note: r.deadlineNote ?? null, rate_codes: r.rateCodes ?? [], source_checked_at: RETRIEVED, test_cases: r.tests, condition: r.condition, exemptions: r.exemptions ?? [], deadlines: (r.deadlines ?? []).map((d) => ({ ...d, id: `${r.code}:${d.code}` })), evidence: r.evidence.map((e, i) => ({ id: `${r.code}:${i}`, locator: e.locator, summary: e.says, retrieved_at: RETRIEVED, method: 'assisted_page_reading', source: { title: S[e.source].title, url: S[e.source].url, status: 'read' } })) }] })),
  ...topics.filter((t) => inScope(t.authority)).map((t): Requirement => ({ id: t.code, code: t.code, name: t.name, module: t.module, category: t.category, jurisdiction_code: t.jurisdiction, roadmap_order: null, authority: { code: t.authority, name: names.get(t.authority)! }, portal: { name: `${names.get(t.authority)} website`, url: t.url }, documents: [],
    versions: [{ ...base, id: `${t.code}@1`, status: 'pending_review', level: 'conditional', summary: '', who_applies: null, who_exempt: null, form_name: null, calculation: null, steps: [], special_cases: null, fee: null, deadline_note: null, rate_codes: [], source_checked_at: null, test_cases: [], condition: t.condition, exemptions: [], deadlines: [], evidence: [] }] })),
];
export const RATES: RateRow[] = [...allRates, ...allThresholds].filter((r) => !r.source || inScope(sources[r.source].authority)).map((r) => ({ code: r.code, label: r.label, value: r.value, unit: r.unit, effective_from: r.from, effective_to: r.to, status: r.status ?? 'published', note: r.note ?? null, source: r.source ? S[r.source] : null }));
export const versionOn = (r: Requirement, date: string) => r.versions.find((v) => ['published', 'superseded'].includes(v.status) && v.effective_from <= date && (!v.effective_to || v.effective_to >= date)) ?? null;
export const rateOn = (rates: RateRow[], code: string, date: string) => rates.find((r) => r.code === code && r.status === 'published' && r.effective_from <= date && (!r.effective_to || r.effective_to >= date)) ?? null;
export const thresholdLookup = (rates: RateRow[], date: string): ThresholdLookup => (code) => rateOn(rates, code, date)?.value ?? null;
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
