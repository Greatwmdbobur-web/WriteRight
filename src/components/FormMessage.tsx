export type FormState = { ok?: boolean; error?: string; message?: string } | undefined;

export default function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.message) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${state.error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
      {state.error ?? state.message}
    </p>
  );
}
