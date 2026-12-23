import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { QUESTION_TYPE_LABEL, type Question } from "@/lib/listening/types";

export const metadata = { title: "Question statistics" };

export default async function Stats({ params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  if (!/^\d+$/.test(raw)) notFound();
  const { supabase } = await requireRole(["teacher", "admin"], `/listening/teach/lesson/${raw}/stats`);
  const id = Number(raw);
  const [{ data: l }, { data: qs }, { data: st }, { data: att }] = await Promise.all([
    supabase.from("listening_lessons").select("title,slug").eq("id", id).maybeSingle(),
    supabase.from("listening_questions").select("*").eq("lesson_id", id).order("position").returns<Question[]>(),
    supabase.rpc("listening_question_stats", { p_lesson: id }),
    supabase.from("listening_attempts").select("percent").eq("lesson_id", id),
  ]);
  if (!l) notFound();
  const stats = new Map(((st ?? []) as { question_id: number; attempts: number; earned: number; max: number }[]).map((s) => [Number(s.question_id), s]));
  const avg = att?.length ? Math.round(att.reduce((a, b) => a + Number(b.percent), 0) / att.length) : null;
  return (
    <div className="la-container la-narrow py-8 space-y-4">
      <p className="text-sm"><Link className="link" href={`/listening/teach/lesson/${id}`}>← Back to the editor</Link></p>
      <h1 className="text-2xl font-extrabold">Statistics: {l.title}</h1>
      <p className="muted">{att?.length ?? 0} {(att?.length ?? 0) === 1 ? "attempt" : "attempts"} visible to you{avg != null ? ` · average ${avg}%` : ""}. Questions most students get wrong may be too hard, unclear, or have a wrong key.</p>
      <div className="la-card">
        <table className="la-table">
          <thead><tr><th>#</th><th>Question</th><th>Type</th><th>Attempts</th><th>Success</th></tr></thead>
          <tbody>
            {(qs ?? []).map((q, i) => {
              const s = stats.get(q.id);
              const pct = s && Number(s.max) > 0 ? Math.round((100 * Number(s.earned)) / Number(s.max)) : null;
              return (
                <tr key={q.id}>
                  <td>{i + 1}</td><td>{q.prompt}</td><td className="text-sm">{QUESTION_TYPE_LABEL[q.type]}</td><td>{s?.attempts ?? 0}</td>
                  <td>{pct == null ? "—" : <span className={`la-chip ${pct < 40 ? "la-chip-red" : pct < 70 ? "la-chip-amber" : "la-chip-green"}`}>{pct}%</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
