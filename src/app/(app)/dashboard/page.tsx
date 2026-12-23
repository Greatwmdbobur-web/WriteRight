import Link from "next/link";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { TASKS, TASK_EXAM, pick, type TaskCode } from "@/lib/content";
import JoinClassForm from "./JoinClassForm";
import ListeningPromo from "@/components/ListeningPromo";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase, user, profile } = await requireUser("/dashboard");
  const sp = await searchParams;
  const t = await getTranslations();
  const f = await getFormatter();
  const locale = await getLocale();
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [{ data: streak }, { data: lessons }, { data: progress }, { data: attempts }, { data: subs }, { data: classes }] = await Promise.all([
    supabase.from("daily_streaks").select("current_streak,longest_streak,total_active_days").eq("user_id", user.id).maybeSingle(),
    supabase.from("lessons").select("id,slug,task,sort_order,title_en,title_uz").order("sort_order"),
    supabase.from("lesson_progress").select("lesson_id,completed_at").eq("user_id", user.id),
    supabase.from("exercise_attempts").select("is_correct,points,max_points").eq("user_id", user.id).gte("created_at", since).limit(1000),
    supabase.from("writing_submissions").select("id,task,status,word_count,submitted_at,started_at").eq("user_id", user.id).order("started_at", { ascending: false }).limit(50),
    supabase.from("class_members").select("classes(name)").eq("student_id", user.id),
  ]);
  const done = new Set((progress ?? []).filter((p) => p.completed_at).map((p) => p.lesson_id));
  const graded = (attempts ?? []).filter((a) => a.is_correct !== null);
  const pts = graded.reduce((s, a) => s + Number(a.points ?? 0), 0);
  const max = graded.reduce((s, a) => s + Number(a.max_points ?? 0), 0);
  const accuracy = max > 0 ? Math.round((100 * pts) / max) : null;
  const submitted = (subs ?? []).filter((s) => s.status !== "draft");
  const drafts = (subs ?? []).filter((s) => s.status === "draft");
  const tasks = [...TASKS].sort((a, b) => Number(TASK_EXAM[b] === profile.target_exam) - Number(TASK_EXAM[a] === profile.target_exam));
  const nextLesson = tasks.flatMap((task) => (lessons ?? []).filter((l) => l.task === task)).find((l) => !done.has(l.id));
  const classNames = (classes ?? []).map((c) => (c.classes as unknown as { name: string } | null)?.name).filter(Boolean);

  const stat = (label: string, value: string | number, hint?: string) => (
    <div className="card p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );

  return (
    <section className="space-y-6">
      {sp.error === "forbidden" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t("errors.forbidden")}</p>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("dashboard.welcome", { name: profile.full_name })}</h1>
          {!profile.target_exam && <Link className="text-sm text-brand-700" href="/settings">{t("dashboard.completeProfile")}</Link>}
        </div>
        <div className="flex gap-2">
          {nextLesson && <Link href={`/learn/${nextLesson.slug}`} className="btn-primary">{t("dash.continue")}</Link>}
          <Link href="/write" className="btn-secondary">{t("dash.write")}</Link>
        </div>
      </div>

      <ListeningPromo />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat(t("dash.streak"), t("dash.days", { n: streak?.current_streak ?? 0 }), t("dash.best", { n: streak?.longest_streak ?? 0 }))}
        {stat(t("dash.lessons"), `${done.size}/${(lessons ?? []).length}`)}
        {stat(t("dash.accuracy"), accuracy === null ? "—" : `${accuracy}%`, t("dash.last30", { n: graded.length }))}
        {stat(t("dash.submitted"), submitted.length, drafts.length ? t("dash.drafts", { n: drafts.length }) : undefined)}
      </div>

      {nextLesson && (
        <div className="card">
          <p className="text-xs text-slate-500">{t("dash.nextLesson")}</p>
          <Link href={`/learn/${nextLesson.slug}`} className="text-lg font-semibold text-brand-700">{pick(nextLesson, "title", locale)}</Link>
          <p className="text-sm text-slate-500">{t(`tasks.${nextLesson.task}`)}</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-3">
          <h2 className="font-semibold">{t("dash.byTask")}</h2>
          {tasks.map((task: TaskCode) => {
            const list = (lessons ?? []).filter((l) => l.task === task);
            if (!list.length) return null;
            const n = list.filter((l) => done.has(l.id)).length;
            const w = submitted.filter((s) => s.task === task).length;
            return (
              <div key={task}>
                <div className="flex justify-between text-sm"><span>{t(`tasks.${task}`)}</span><span className="text-slate-500">{t("dash.taskLine", { done: n, total: list.length, written: w })}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-500" style={{ width: `${(100 * n) / list.length}%` }} /></div>
              </div>
            );
          })}
          {(lessons ?? []).length === 0 && <p className="text-sm text-slate-500">{t("learn.empty")}</p>}
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold">{t("dash.recent")}</h2>
          {(subs ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">{t("subs.empty")}</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {(subs ?? []).slice(0, 5).map((s) => (
                <li key={s.id} className="flex justify-between py-2">
                  <Link href={s.status === "draft" ? `/write/s/${s.id}` : `/submissions/${s.id}`} className="text-brand-700">{t(`tasks.${s.task}`)}</Link>
                  <span className="text-slate-500">{t(`subs.status.${s.status}`)} · {t("write.words", { n: s.word_count })} · {f.dateTime(new Date(s.submitted_at ?? s.started_at), { dateStyle: "short" })}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-500">{t("dash.aiLater")}</p>
        </div>
      </div>

      <div id="class" className="card scroll-mt-6 space-y-2">
        <h2 className="font-semibold">{t("dash.class")}</h2>
        {classNames.length > 0 && <p className="text-sm">{t("dash.inClasses", { names: classNames.join(", ") })}</p>}
        <JoinClassForm />
      </div>
    </section>
  );
}
