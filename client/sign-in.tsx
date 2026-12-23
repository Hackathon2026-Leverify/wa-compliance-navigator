import { useEffect, useRef, useState } from 'react';
import { api } from './api';
const GIS = 'https://accounts.google.com/gsi/client';
let script: Promise<void> | null = null;
const loadScript = () => (script ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = GIS; s.async = true; s.onload = () => ok(); s.onerror = () => { script = null; s.remove(); no(new Error('blocked')); }; document.head.append(s); }));

export function SignIn({ onDone }: { onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [round, setRound] = useState(0);
  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const [{ clientId, nonce }] = await Promise.all([api<{ clientId: string; nonce: string }>('/config'), loadScript()]), g = (window as any).google.accounts.id;
        if (!on || !box.current) return;
        g.initialize({ client_id: clientId, nonce, auto_select: false, cancel_on_tap_outside: true, callback: async ({ credential }: { credential: string }) => {
          setBusy(true); setMsg('');
          try { await api('/auth/google', { method: 'POST', body: { credential } }); onDone(); }
          catch (e: any) { if (on) { setBusy(false); setMsg(e.code === 'not_allowed' ? 'That Google account is not on this app’s team list. Use your work account, or ask your admin to add you.' : 'Google sign-in did not finish. Try again.'); setRound((n) => n + 1); } }
        } });
        box.current.replaceChildren(); g.renderButton(box.current, { theme: 'outline', size: 'large', text: 'signin_with', width: 280 });
      } catch { if (on) setMsg('Google sign-in could not load. Check your connection or ad blocker, then reload this page.'); }
    })();
    return () => { on = false; };
  }, [round, onDone]);
  return <div className="mx-auto max-w-md py-12 text-center sm:py-20"><h1>Know your Washington business deadlines.</h1><p className="mt-3 text-muted">Sign in with your team’s Google account.</p>
    <div className="panel mt-7 flex min-h-28 flex-col items-center justify-center gap-3 p-6"><div ref={box} aria-label="Sign in with Google" />{busy && <p role="status" className="text-sm text-muted">Signing you in…</p>}{msg && <p role="alert" className="text-sm text-red">{msg}</p>}</div></div>;
}
