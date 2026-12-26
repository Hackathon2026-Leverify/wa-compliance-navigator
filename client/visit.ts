import { accountMode, preview } from './account';
import { today } from '@shared/repository';
/** Counts this browser once a day for the site's own numbers. It sends one random number and nothing about the person or the pages. Browsers that ask not to be tracked are not counted. */
export async function countVisit() {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean }; if (!__LOCAL__ || accountMode() !== 'account' || preview() !== null || n.globalPrivacyControl || n.doNotTrack === '1') return;
  try {
    const KEY = 'visit', [id, day] = (localStorage.getItem(KEY) ?? '').split(' '), mine = /^[0-9a-f]{32}$/.test(id) ? id : crypto.randomUUID().replaceAll('-', ''); if (day === today()) return;
    const r = await fetch('/api/visit', { method: 'POST', body: mine }); if (r.ok) localStorage.setItem(KEY, `${mine} ${today()}`);
  } catch { /* a visit that is not counted harms nobody */ }
}
