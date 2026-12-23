/**
 * The platform covers IRS and Washington State taxes, payroll, registrations, returns and deadlines.
 * Rules for other authorities stay in requirements.ts but are not loaded. To bring one back, add its code here.
 */
export const IN_SCOPE = ['IRS', 'DOR', 'SOS', 'ESD', 'PFML', 'WACARES', 'LNI', 'DSHS', 'LEG'];
export const inScope = (authority: string) => IN_SCOPE.includes(authority);
/** Sites the assistant may search and read live. Subdomains are included. */
export const LIVE_DOMAINS = ['irs.gov', 'dor.wa.gov', 'esd.wa.gov', 'paidleave.wa.gov', 'wacaresfund.wa.gov', 'lni.wa.gov', 'sos.wa.gov', 'dshs.wa.gov', 'app.leg.wa.gov'];
export function isLiveUrl(url: string) { try { const u = new URL(url); return u.protocol === 'https:' && LIVE_DOMAINS.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`)); } catch { return false; } }
export const SCOPE_NOTE = 'Covers IRS and Washington State taxes, payroll, registrations, returns and deadlines. City and county licenses and taxes, health permits, immigration forms and other states are not covered, so check those separately.';
