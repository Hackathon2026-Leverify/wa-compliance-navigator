import type { ReactNode } from 'react';
export const fmtDate = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) => (iso ? new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : '');
/** Dates inside a sentence, written the way people read them. */
export const plainDates = (x: string) => x.replace(/\d{4}-\d{2}-\d{2}/g, (d) => fmtDate(d));
export const daysUntil = (iso: string, today: string) => Math.round((+new Date(`${iso}T00:00:00Z`) - +new Date(`${today}T00:00:00Z`)) / 864e5);
export const fmtRate = (v: number | null, unit: string) => (v === null ? 'Not verified' : unit === 'percent' ? `${v}%` : unit === 'usd' ? `$${v.toLocaleString('en-US')}` : v.toLocaleString('en-US'));
type Tone = 'teal' | 'navy' | 'amber' | 'red' | 'gray';
const TONES: Record<Tone, string> = { teal: 'bg-teal-wash text-teal-deep', navy: 'bg-navy text-white', amber: 'bg-amber-wash text-amber', red: 'bg-red-wash text-red', gray: 'bg-[#e9edf2] text-muted' };
export const Badge = ({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) => <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
export const RESULT: Record<string, { label: string; tone: Tone }> = {
  required: { label: 'Required', tone: 'navy' }, conditional: { label: 'Conditionally required', tone: 'amber' }, optional: { label: 'Optional', tone: 'teal' }, not_applicable: { label: 'Not applicable', tone: 'gray' }, insufficient_info: { label: 'More information needed', tone: 'amber' }, unverified_topic: { label: 'Not checked yet', tone: 'gray' },
};
export const Note = ({ tone = 'gray', children, className = '' }: { tone?: 'gray' | 'amber' | 'red' | 'teal'; children: ReactNode; className?: string }) => <div role={tone === 'red' ? 'alert' : undefined} className={`rounded-md px-4 py-3 text-sm ${TONES[tone].replace('text-muted', 'text-ink')} ${className}`}>{children}</div>;
export function PageHead({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return <header className="mb-6 flex flex-wrap items-start justify-between gap-4"><div className="max-w-2xl"><h1>{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</header>;
}
export const Empty = ({ children }: { children: ReactNode }) => <div className="panel px-5 py-8 text-center text-muted">{children}</div>;
export const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="underline">{children}<span className="sr-only"> (opens in a new tab)</span></a>;
export const DISCLAIMER = 'This is general information, not legal or tax advice. Rules were matched to official pages but have not been reviewed by a professional.';
