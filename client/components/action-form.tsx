import { useActionState, type ReactNode } from 'react';
export type ActionResult = { error?: string; ok?: string } | undefined;
export function ActionForm({ action, children, className, confirm }: { action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>; children: ReactNode; className?: string; confirm?: string }) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      <fieldset disabled={pending} className={className}>{children}</fieldset>
      <div aria-live="polite">{state?.error && <p role="alert" className="mt-2 rounded bg-red-wash px-3 py-2 text-sm text-red">{state.error}</p>}{state?.ok && <p className="mt-2 rounded bg-teal-wash px-3 py-2 text-sm text-teal-deep">{state.ok}</p>}</div>
    </form>
  );
}
