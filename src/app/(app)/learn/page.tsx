import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { TASKS, TASK_EXAM, pick, type TaskCode } from "@/lib/content";

type LessonRow = { id: string; slug: string; task: TaskCode; unit_code: string; sort_order: number; title_en: string; title_uz: string; tier: string; estimated_minutes: number; status: string };

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ task?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await requireUser("/learn");
  const t = await getTranslations();
  const locale = await getLocale();
  const [{ data: lessons }, { data: progress }] = await Promise.all([
    supabase.from("lessons").select("id,slug,task,unit_code,sort_order,title_en,title_uz,tier,estimated_minutes,status").order("sort_order"),
    supabase.from("lesson_progress").select("lesson_id,completed_at").eq("user_id", user.id),
  ]);
  const done = new Set((progress ?? []).filter((p) => p.completed_at).map((p) => p.lesson_id));
  const rows = (lessons ?? []) as LessonRow[];
  const tasks = [...TASKS]
    .sort((a, b) => Number(TASK_EXAM[b] === profile.target_exam) - Number(TASK_EXAM[a] === profile.target_exam))
    .filter((x) => !sp.task || x === sp.task);
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-semibold">{sp.task && TASKS.includes(sp.task as TaskCode) ? `${t("learn.title")}: ${t(`tasks.${sp.task}`)}` : t("learn.title")}</h1>
      {rows.length === 0 && <p className="card text-sm text-slate-600">{t("learn.empty")}</p>}
      {tasks.map((task) => {
        const list = rows.filter((l) => l.task === task);
        if (list.length === 0) return null;
        const n = list.filter((l) => done.has(l.id)).length;
        return (
          <div key={task} className="card space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold">{t(`tasks.${task}`)}</h2>
              <span className="text-sm text-slate-500">{t("learn.doneOf", { done: n, total: list.length })}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-500" style={{ width: `${(100 * n) / list.length}%` }} /></div>
            <ol className="divide-y divide-slate-100">
              {list.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${done.has(l.id) ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"}`}>{done.has(l.id) ? "✓" : l.sort_order}</span>
                  <Link href={`/learn/${l.slug}`} className="flex-1 hover:text-brand-700">{pick(l, "title", locale)}</Link>
                  {l.status !== "published" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{t("learn.notPublished")}</span>}
                  <span className="text-xs text-slate-500">{t("learn.minutes", { n: l.estimated_minutes })}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
