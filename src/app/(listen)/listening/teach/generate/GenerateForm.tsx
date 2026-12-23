"use client";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { generateLesson } from "./actions";
import { ACCENT_LABEL, CONTENT_TYPE_LABEL, LEVELS, QUESTION_TYPE_LABEL, QUESTION_TYPES } from "@/lib/listening/types";

export default function GenerateForm({ configured }: { configured: boolean }) {
  const [state, run, pending] = useActionState(generateLesson, null);
  const router = useRouter();
  useEffect(() => { if (state?.ok) router.push(`/listening/teach/lesson/${state.id}`); }, [state, router]);
  return (
    <form action={run} className="la-card grid gap-4 md:grid-cols-3">
      <label className="md:col-span-3"><span className="la-label">Topic</span><input name="topic" required minLength={3} maxLength={200} className="la-input" placeholder="e.g. The impact of artificial intelligence on education" /></label>
      <label><span className="la-label">CEFR level</span><select name="level" className="la-select" defaultValue="B2">{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
      <label><span className="la-label">Duration (minutes)</span><input name="minutes" type="number" min={1} max={30} defaultValue={6} className="la-input" /></label>
      <label><span className="la-label">Format</span><select name="format" className="la-select" defaultValue="interview">{Object.entries(CONTENT_TYPE_LABEL).filter(([k]) => k !== "exam").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label><span className="la-label">Accent</span><select name="accent" className="la-select" defaultValue="british">{Object.entries(ACCENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label><span className="la-label">Speakers</span><input name="speakers" type="number" min={1} max={5} defaultValue={2} className="la-input" /></label>
      <label><span className="la-label">Speech speed</span><select name="speed" className="la-select" defaultValue="natural"><option value="slow">Slow</option><option value="natural">Natural for the level</option><option value="fast">Fast</option></select></label>
      <label><span className="la-label">Vocabulary difficulty</span><select name="vocab" className="la-select" defaultValue="level"><option value="basic">Easier than the level</option><option value="level">At the level</option><option value="challenging">Slightly above</option></select></label>
      <label><span className="la-label">Number of questions</span><input name="questions" type="number" min={3} max={20} defaultValue={8} className="la-input" /></label>
      <fieldset className="md:col-span-3"><legend className="la-label">Question types</legend>
        <div className="flex flex-wrap gap-2">{QUESTION_TYPES.map((t) => <label key={t} className="la-chip cursor-pointer"><input type="checkbox" name="types" value={t} defaultChecked={["multiple_choice", "true_false_not_given", "gap_fill", "short_answer"].includes(t)} /> {QUESTION_TYPE_LABEL[t]}</label>)}</div>
      </fieldset>
      <label className="md:col-span-3"><span className="la-label">Learning objectives (optional)</span><textarea name="objectives" maxLength={500} className="la-textarea" style={{ minHeight: 70 }} placeholder="e.g. Understand opinions and reasons; recognise contrast signals like however, on the other hand" /></label>
      <div className="flex flex-wrap items-center gap-3 md:col-span-3">
        <button className="la-btn la-btn-primary" disabled={pending || !configured}>{pending ? "Writing the lesson… (up to 2 minutes)" : "Generate draft lesson"}</button>
        {state && !state.ok && <span role="alert" style={{ color: "var(--la-danger)" }}>{state.error}</span>}
      </div>
    </form>
  );
}
