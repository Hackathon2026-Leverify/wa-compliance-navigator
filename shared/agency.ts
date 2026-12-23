/** Which agency's desk a rule belongs to. */
export type Agency = 'irs' | 'dor' | 'lni' | 'esd' | 'pfml' | 'sos' | 'dshs';
export const agencyOf = (code: string): Agency => (({ DOR: 'dor', LNI: 'lni', ESD: 'esd', PFML: 'pfml', WACARES: 'pfml', SOS: 'sos', DSHS: 'dshs' }) as Record<string, Agency>)[code] ?? 'irs';
