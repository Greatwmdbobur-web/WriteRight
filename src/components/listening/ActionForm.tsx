"use client";
import { useActionState } from "react";

type State = { ok?: boolean; error?: string; message?: string } | null;

/** A small form wrapper that shows the server action's message or error. */
export default function ActionForm({ action, children, className, submit, reset = true }: {
  action: (prev: State, fd: FormData) => Promise<State>; children: React.ReactNode; className?: string; submit: string; reset?: boolean;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className} key={reset && state?.ok ? String(Date.now()) : undefined}>
      {children}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button className="la-btn la-btn-primary la-btn-sm" disabled={pending}>{pending ? "Working…" : submit}</button>
        {state?.error && <span role="alert" className="text-sm" style={{ color: "var(--la-danger)" }}>{state.error}</span>}
        {state?.ok && state.message && <span role="status" className="text-sm" style={{ color: "var(--la-success)" }}>{state.message}</span>}
      </div>
    </form>
  );
}
