import Link from "next/link";
import { requireRole } from "@/lib/auth";
import ActionForm from "@/components/listening/ActionForm";
import { BUILTIN_LESSONS } from "@/lib/listening/builtin";
import { installBuiltIn, publishReviewed } from "./actions";
import { LEVELS } from "@/lib/listening/types";

export const metadata = { title: "Admin analytics" };

type S = { users: number; students: number; active_students: number; published: number; lessons: number; attempts: number; minutes: number; categories: { name: string; n: number }[]; daily: { d: string; n: number }[] };

export default async function Admin() {
  const { supabase } = await requireRole(["admin"], "/listening/admin");
  const [{ data }, { data: hard }] = await Promise.all([
    supabase.rpc("listening_admin_stats"),
    supabase.from("listening_attempts").select("lesson_id,percent,listening_lessons(title,id)").limit(10000),
  ]);
  const { data: waiting } = await supabase.from("listening_lessons").select("level").eq("status", "review").limit(2000);
  const waitBy = new Map<string, number>();
  for (const w of waiting ?? []) waitBy.set(w.level as string, (waitBy.get(w.level as string) ?? 0) + 1);
  const s = data as S | null;
  const byLesson = new Map<number, { title: string; sum: number; n: number }>();
  for (const a of hard ?? []) {
    const l = a.listening_lessons as unknown as { title: string; id: number };
    const x = byLesson.get(a.lesson_id) ?? { title: l?.title ?? "", sum: 0, n: 0 };
    x.sum += Number(a.percent); x.n++; byLesson.set(a.lesson_id, x);
  }
  const hardest = [...byLesson.entries()].filter(([, x]) => x.n >= 2).sort((a, b) => a[1].sum / a[1].n - b[1].sum / b[1].n).slice(0, 5);
  const max = Math.max(1, ...(s?.daily ?? []).map((d) => Number(d.n)));
  return (
    <div className="la-container py-8 space-y-6">
      <h1 className="text-3xl font-extrabold">📊 Listening Academy analytics</h1>
      <p className="muted">All figures come from the database right now. Manage user roles on the <Link className="link" href="/admin">WriteRight admin page</Link>; manage lessons in the <Link className="link" href="/listening/teach">Teacher studio</Link>.</p>
      <section className="la-card">
        <h2 className="mb-1 font-extrabold">Built-in lessons</h2>
        <p className="muted text-sm">Listening Academy ships {BUILTIN_LESSONS.length} original lessons with synthetic voices (A1 to C2, plus a 40-question IELTS-style test). Installing them again updates the text and audio but keeps students&apos; results. You become the owner, and the quality checklist is ticked in your name.</p>
        <ActionForm action={installBuiltIn} submit="Install or update built-in lessons" reset={false}>
          <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked /> Publish the reviewed ones now</label>
          <p className="muted mt-1 text-xs">New lessons written with AI help always go to &quot;Under review&quot; first. Nothing new is shown to students until you publish it below.</p>
        </ActionForm>
      </section>
      <section className="la-card">
        <h2 className="mb-1 font-extrabold">Under review: {waiting?.length ?? 0} lessons</h2>
        <p className="muted text-sm">These lessons were written with AI help and use synthetic voices. Open them in the <Link className="link" href="/listening/teach">Teacher studio</Link>, listen and check the answers. Publishing ticks the quality checklist in your name.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((lv) => (
            <ActionForm key={lv} action={publishReviewed} submit={`Publish ${lv} (${waitBy.get(lv) ?? 0})`} reset={false}>
              <input type="hidden" name="level" value={lv} />
            </ActionForm>
          ))}
          <ActionForm action={publishReviewed} submit={`Publish all (${waiting?.length ?? 0})`} reset={false}>
            <input type="hidden" name="level" value="" />
          </ActionForm>
        </div>
      </section>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[["Registered users", s?.users], ["Students", s?.students], ["Active students (7 days)", s?.active_students], ["Published lessons", `${s?.published ?? 0} / ${s?.lessons ?? 0}`], ["Listening attempts", s?.attempts], ["Learning minutes", s?.minutes]].map(([k, v]) => (
          <div key={String(k)} className="la-card la-card-tight la-stat"><b>{v ?? 0}</b><span>{k}</span></div>
        ))}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="la-card">
          <h2 className="mb-3 font-extrabold">Attempts per day (last 30 days)</h2>
          {(s?.daily ?? []).length === 0 ? <p className="muted">No attempts yet.</p> : (
            <div className="la-bars" role="img" aria-label="Attempts per day">
              {s!.daily.map((d) => <div key={d.d}><span>{d.n}</span><i style={{ height: `${(100 * Number(d.n)) / max}%` }} /><span>{new Date(d.d).getDate()}</span></div>)}
            </div>
          )}
        </div>
        <div className="la-card">
          <h2 className="mb-3 font-extrabold">Most popular categories</h2>
          {(s?.categories ?? []).length === 0 ? <p className="muted">No data yet.</p> : <ol className="list-decimal space-y-1 pl-5">{s!.categories.map((c) => <li key={c.name}>{c.name} · {c.n} {c.n === 1 ? "attempt" : "attempts"}</li>)}</ol>}
          <h2 className="mb-2 mt-5 font-extrabold">Most challenging lessons</h2>
          {hardest.length === 0 ? <p className="muted">Needs at least 2 attempts per lesson.</p> : <ol className="list-decimal space-y-1 pl-5">{hardest.map(([id, x]) => <li key={id}><Link className="link" href={`/listening/teach/lesson/${id}/stats`}>{x.title}</Link> · avg {Math.round(x.sum / x.n)}% ({x.n})</li>)}</ol>}
        </div>
      </section>
    </div>
  );
}
