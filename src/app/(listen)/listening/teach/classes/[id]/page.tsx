import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import ActionForm from "@/components/listening/ActionForm";
import { assignLesson } from "../../actions";
import ClassButtons from "./ClassButtons";

export const metadata = { title: "Class" };

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  if (!/^\d+$/.test(raw)) notFound();
  const id = Number(raw);
  const { supabase } = await requireRole(["teacher", "admin"], `/listening/teach/classes/${id}`);
  const { data: c } = await supabase.from("listening_classes").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: mem }, { data: asg }, { data: lessons }] = await Promise.all([
    supabase.from("listening_class_members").select("user_id,joined_at").eq("class_id", id),
    supabase.from("listening_assignments").select("*, listening_lessons(title,slug,level)").eq("class_id", id).order("created_at", { ascending: false }),
    supabase.from("listening_lessons").select("id,title,level").eq("status", "published").order("level").order("title"),
  ]);
  const ids = (mem ?? []).map((m) => m.user_id);
  const [{ data: people }, { data: att }] = await Promise.all([
    supabase.rpc("listening_class_roster", { p_class: id }).then((r) => ({ data: ((r.data ?? []) as { user_id: string; full_name: string }[]).map((x) => ({ id: x.user_id, full_name: x.full_name })) })),
    ids.length ? supabase.from("listening_attempts").select("id,user_id,lesson_id,assignment_id,percent,listened_sec,submitted_at").in("user_id", ids).order("submitted_at", { ascending: false }).limit(5000) : Promise.resolve({ data: [] as { id: number; user_id: string; lesson_id: number; assignment_id: number | null; percent: number; listened_sec: number; submitted_at: string }[] }),
  ]);
  const A = att ?? [];
  const rows = (people ?? []).map((p) => {
    const mine = A.filter((a) => a.user_id === p.id);
    return { ...p, attempts: mine.length, avg: mine.length ? Math.round(mine.reduce((s, a) => s + Number(a.percent), 0) / mine.length) : null, minutes: Math.round(mine.reduce((s, a) => s + a.listened_sec, 0) / 60), last: mine[0] };
  }).sort((a, b) => a.full_name.localeCompare(b.full_name));
  type Asg = { id: number; lesson_id: number; mode: string; due_at: string | null; note: string; listening_lessons: { title: string; slug: string; level: string } };
  return (
    <div className="la-container py-8 space-y-6">
      <p className="text-sm"><Link className="link" href="/listening/teach/classes">← Classes</Link></p>
      <header className="flex flex-wrap items-center gap-3"><h1 className="mr-auto text-3xl font-extrabold">{c.name}</h1><span className="la-chip la-chip-blue text-base">Join code: <b>{c.join_code}</b></span></header>

      <section className="la-card">
        <h2 className="mb-2 font-extrabold">Assign a lesson</h2>
        <ActionForm action={assignLesson} submit="Assign" className="grid gap-3 md:grid-cols-4">
          <input type="hidden" name="class_id" value={id} />
          <label className="md:col-span-2"><span className="la-label">Lesson</span><select name="lesson_id" className="la-select" required>{(lessons ?? []).map((l) => <option key={l.id} value={l.id}>{l.level} · {l.title}</option>)}</select></label>
          <label><span className="la-label">Mode</span><select name="mode" className="la-select"><option value="practice">Practice</option><option value="exam">Exam</option><option value="intensive">Intensive</option></select></label>
          <label><span className="la-label">Due (Tashkent time)</span><input type="datetime-local" name="due" className="la-input" /></label>
          <label className="md:col-span-4"><span className="la-label">Note to students</span><input name="note" maxLength={500} className="la-input" /></label>
        </ActionForm>
      </section>

      <section className="la-card overflow-x-auto">
        <h2 className="mb-2 font-extrabold">Assignments</h2>
        {(asg ?? []).length === 0 ? <p className="muted">None yet.</p> : (
          <table className="la-table">
            <thead><tr><th>Lesson</th><th>Mode</th><th>Due</th><th>Completed</th><th>Average</th><th></th></tr></thead>
            <tbody>
              {(asg as unknown as Asg[]).map((a) => {
                const done = new Map<string, number>();
                for (const t of A.filter((t) => t.assignment_id === a.id)) done.set(t.user_id, Math.max(done.get(t.user_id) ?? 0, Number(t.percent)));
                const avg = done.size ? Math.round([...done.values()].reduce((s, x) => s + x, 0) / done.size) : null;
                return (
                  <tr key={a.id}>
                    <td><Link className="link" href={`/listening/lesson/${a.listening_lessons.slug}`}>{a.listening_lessons.level} · {a.listening_lessons.title}</Link>{a.note && <p className="text-xs muted">{a.note}</p>}</td>
                    <td>{a.mode}</td>
                    <td className="text-sm">{a.due_at ? new Date(a.due_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Samarkand" }) : "—"}</td>
                    <td>{done.size}/{ids.length}</td><td>{avg == null ? "—" : `${avg}%`}</td>
                    <td><ClassButtons kind="assignment" id={a.id} classId={id} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="la-card overflow-x-auto">
        <h2 className="mb-2 font-extrabold">Students ({rows.length})</h2>
        {rows.length === 0 ? <p className="muted">Share the join code with your students.</p> : (
          <table className="la-table">
            <thead><tr><th>Student</th><th>Attempts</th><th>Average</th><th>Minutes</th><th>Latest</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.full_name}</b></td><td>{r.attempts}</td><td>{r.avg == null ? "—" : `${r.avg}%`}</td><td>{r.minutes}</td>
                  <td>{r.last ? <Link className="link" href={`/listening/attempt/${r.last.id}`}>{Math.round(Number(r.last.percent))}% · {new Date(r.last.submitted_at).toLocaleDateString("en-GB", { timeZone: "Asia/Samarkand" })}</Link> : "—"}</td>
                  <td><ClassButtons kind="member" id={r.id} classId={id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="la-hint">Open an attempt to see every answer and leave feedback.</p>
      </section>
    </div>
  );
}
