import Link from "next/link";
import { notFound } from "next/navigation";
import { requireReady } from "@/lib/auth";
import ActionForm from "@/components/listening/ActionForm";
import ReviewQuestions from "@/components/listening/ReviewQuestions";
import { LevelBadge } from "@/components/listening/LessonCard";
import { giveFeedback } from "../../teach/actions";
import { ieltsBand, type Question, type QuestionResult } from "@/lib/listening/types";

export const metadata = { title: "Attempt" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  if (!/^\d+$/.test(raw)) notFound();
  const { supabase, user, profile } = await requireReady(`/listening/attempt/${raw}`);
  const { data: a } = await supabase.from("listening_attempts").select("*, listening_lessons(id,slug,title,level,exam)").eq("id", Number(raw)).maybeSingle();
  if (!a) notFound();
  const lesson = a.listening_lessons as { id: number; slug: string; title: string; level: string; exam: string | null };
  const [{ data: qs }, { data: fb }, { data: who }] = await Promise.all([
    supabase.from("listening_questions").select("*").eq("lesson_id", lesson.id).order("position").returns<Question[]>(),
    supabase.from("listening_feedback").select("id,body,created_at,teacher_id").eq("attempt_id", a.id).order("created_at"),
    supabase.rpc("listening_person_name", { p_user: a.user_id }),
  ]);
  const mine = a.user_id === user.id;
  const teacherNames = new Map<string, string>();
  if (fb?.length) {
    const { data: t } = await supabase.from("profiles").select("id,full_name").in("id", [...new Set(fb.map((f) => f.teacher_id))]);
    for (const x of t ?? []) teacherNames.set(x.id, x.full_name);
  }
  return (
    <div className="la-container la-narrow py-6 space-y-6">
      <nav className="text-sm"><Link className="link" href={`/listening/lesson/${lesson.slug}`}>← Back to the lesson</Link></nav>
      <header className="la-card space-y-2">
        <div className="flex items-center gap-2"><LevelBadge level={lesson.level} /><h1 className="text-2xl font-extrabold">{lesson.title}</h1></div>
        <p className="muted">
          {mine ? "Your attempt" : `${(who as string | null) ?? "Student"}`} · {a.mode} mode ·{" "}
          {new Date(a.submitted_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Samarkand" })} · listened {Math.round(a.listened_sec / 60)} min
        </p>
        <p className="text-4xl font-extrabold">{Math.round(Number(a.percent))}% <span className="text-base font-semibold muted">{Number(a.score)} / {Number(a.max_score)} points</span></p>
        {lesson.exam === "ielts" && Number(a.max_score) === 40 && <p className="font-semibold">Estimated IELTS band: {ieltsBand(Number(a.score))} <span className="muted text-sm">(an estimate, not an official result)</span></p>}
      </header>

      {(fb ?? []).length > 0 && (
        <section className="la-card space-y-2" style={{ borderLeft: "4px solid var(--la-blue)" }}>
          <h2 className="font-extrabold">Teacher feedback</h2>
          {fb!.map((f) => (
            <div key={f.id}><p className="whitespace-pre-line">{f.body}</p><p className="text-xs muted">— {teacherNames.get(f.teacher_id) ?? "Teacher"}, {new Date(f.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Samarkand" })}</p></div>
          ))}
        </section>
      )}

      {!mine && profile.role !== "student" && (
        <section className="la-card">
          <h2 className="mb-2 font-extrabold">Give feedback</h2>
          <ActionForm action={giveFeedback} submit="Send feedback">
            <input type="hidden" name="attempt" value={a.id} />
            <label className="la-label" htmlFor="fb">Comment for the student</label>
            <textarea id="fb" name="body" className="la-textarea" maxLength={2000} required placeholder="What went well, and what should they practise next?" />
          </ActionForm>
        </section>
      )}

      <section className="la-card">
        <h2 className="mb-2 text-xl font-extrabold">Answers and explanations</h2>
        <ReviewQuestions questions={qs ?? []} responses={a.responses as Record<string, unknown>} results={a.results as Record<string, QuestionResult>} />
      </section>
    </div>
  );
}
