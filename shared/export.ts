export interface ExportTask { id: string; title: string; period_label: string | null; due_date: string; status: string; authority: string; notes: string | null; assignee: string | null }
/** Quotes every field and defuses values a spreadsheet would run as a formula. */
const cell = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
export const toCsv = (rows: ExportTask[]) => ['Due date,Task,Period,Authority,Status,Responsible,Notes', ...rows.map((t) => [t.due_date, t.title, t.period_label, t.authority, t.status, t.assignee, t.notes].map(cell).join(','))].join('\r\n') + '\r\n';
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (l: string) => { const out: string[] = []; let cur = ''; for (const ch of l) { if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = ' '; } cur += ch; } return [...out, cur].join('\r\n'); };
export function toIcs(rows: ExportTask[], name: string, stamp = new Date(), /** Days before each date to show an alert. */ alerts: number[] = []) {
  const dt = stamp.toISOString().replace(/[-:]|\.\d{3}/g, ''), d = (iso: string) => iso.replaceAll('-', ''), next = (iso: string) => new Date(+new Date(`${iso}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WA Compliance Navigator//EN', `X-WR-CALNAME:${esc(name)}`, ...rows.flatMap((t) => ['BEGIN:VEVENT', `UID:${t.id}@wa-compliance-navigator`, `DTSTAMP:${dt}`, `DTSTART;VALUE=DATE:${d(t.due_date)}`, `DTEND;VALUE=DATE:${d(next(t.due_date))}`, `SUMMARY:${esc(t.title)}`, `DESCRIPTION:${esc([t.period_label, t.authority, t.notes].filter(Boolean).join('\n'))}`, ...alerts.flatMap((n) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, `TRIGGER:-P${n}D`, 'END:VALARM']), 'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
