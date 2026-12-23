import Link from "next/link";
import { requireReady } from "@/lib/auth";
import ActionForm from "@/components/listening/ActionForm";
import { joinClass } from "../actions";
import LeaveClass from "./LeaveClass";

export const metadata = { title: "Assignments" };

export default async function Assignments() {
  const { supabase, user } = await requireReady("/listening/assignments");
  const { data: mem } = await supabase.from("listening_class_members").select("class_id, listening_classes(id,name,teacher_id)").eq("user_id", user.id);
  const ids = (mem ?? []).map((m) => m.class_id);
  const [{ data: asg }, { data: tries }] = await Promise.all([
    ids.length ? supabase.from("listening_assignments").select("*, listening_lessons(slug,title,level,duration_sec)").in("class_id", ids).order("due_at", { ascending: true, nullsFirst: false }) : Promise.resolve({ data: [] as never[] }),
    supabase.from("listening_attempts").select("assignment_id,lesson_id,percent").eq("user_id", user.id).limit(5000),
  ]);
  const doneFor = (a: { id: number; lesson_id: number }) => {
    const r = (tries ?? []).filter((t) => t.assignment_id === a.id);
    return r.length ? Math.max(...r.map((t) => Number(t.percent))) : null;
  };
  const className = new Map((mem ?? []).map((m) => [m.class_id, (m.listening_classes as unknown as { name: string })?.name]));
  return (
    <div className="la-container la-narrow py-8 space-y-6">
      <h1 className="text-3xl font-extrabold">Assignments</h1>
      <section className="la-card">
        <h2 className="mb-2 font-extrabold">Join a class</h2>
        <ActionForm action={joinClass} submit="Join">
          <label className="la-label" htmlFor="code">Class code from your teacher</label>
          <input id="code" name="code" className="la-input uppercase" maxLength={6} required placeholder="e.g. 7KD2QX" autoComplete="off" style={{ maxWidth: 220 }} />
        </ActionForm>
        {(mem ?? []).length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {mem!.map((m) => <li key={m.class_id} className="flex items-center gap-2">🏫 {className.get(m.class_id)} <LeaveClass classId={m.class_id} /></li>)}
          </ul>
        )}
      </section>
      <section className="space-y-3">
        {(asg ?? []).length === 0 ? <p className="la-card muted">No assignments yet.</p> : (asg as unknown as { id: number; class_id: number; lesson_id: number; mode: string; due_at: string | null; note: string; listening_lessons: { slug: string; title: string; level: string; duration_sec: number } }[]).map((a) => {
          const best = doneFor(a);
          const late = a.due_at && new Date(a.due_at) < new Date() && best == null;
          return (
            <div key={a.id} className="la-card la-card-tight flex flex-wrap items-center gap-3">
              <span className={`la-level la-level-${a.listening_lessons.level}`}>{a.listening_lessons.level}</span>
              <div className="min-w-0 flex-1">
                <b>{a.listening_lessons.title}</b>
                <p className="text-sm muted">{className.get(a.class_id)} · {a.mode} mode{a.due_at ? ` · due ${new Date(a.due_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Samarkand" })}` : ""}</p>
                {a.note && <p className="text-sm">📝 {a.note}</p>}
              </div>
              {best != null ? <span className="la-chip la-chip-green">Done · {Math.round(best)}%</span> : late ? <span className="la-chip la-chip-red">Past due date</span> : <span className="la-chip la-chip-amber">To do</span>}
              <Link className="la-btn la-btn-primary la-btn-sm" href={`/listening/lesson/${a.listening_lessons.slug}?mode=${a.mode}&assignment=${a.id}`}>{best != null ? "Try again" : "Start"}</Link>
            </div>
          );
        })}
      </section>
    </div>
  );
}
