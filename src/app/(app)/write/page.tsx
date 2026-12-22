import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { TASKS, TASK_EXAM, type ExamSpec } from "@/lib/content";

type Q = { id: string; task: string; set_code: string | null; topic: string; question_type: string; instruction_en: string; status: string };

export default async function WritePage() {
  const { supabase, profile } = await requireUser("/write");
  const t = await getTranslations();
  const locale = await getLocale();
  const [{ data: qs }, { data: specs }] = await Promise.all([
    supabase.from("questions").select("id,task,set_code,topic,question_type,instruction_en,status").order("set_code"),
    supabase.from("exam_specs").select("task,word_min,word_max,word_target_note,recommended_minutes,section_minutes,title_en,title_uz").eq("is_current", true),
  ]);
  const tasks = [...TASKS].sort((a, b) => Number(TASK_EXAM[b] === profile.target_exam) - Number(TASK_EXAM[a] === profile.target_exam));
  const all = (qs ?? []) as Q[];
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("write.title")}</h1>
        <p className="text-sm text-slate-600">{t("write.intro")}</p>
      </div>
      {all.length === 0 && <p className="card text-sm text-slate-600">{t("write.empty")}</p>}
      {tasks.map((task) => {
        const list = all.filter((q) => q.task === task);
        if (!list.length) return null;
        const spec = (specs as ExamSpec[] | null)?.find((s) => s.task === task);
        return (
          <div key={task} className="card space-y-3">
            <div>
              <h2 className="text-lg font-semibold">{t(`tasks.${task}`)}</h2>
              {spec && <p className="text-sm text-slate-600">{locale === "en" ? spec.title_en : spec.title_uz} · {t(`write.length.${task}`)}</p>}
            </div>
            <ul className="divide-y divide-slate-100">
              {list.map((q) => (
                <li key={q.id} className="flex items-center gap-3 py-2">
                  <span className="w-16 shrink-0 text-xs font-semibold text-slate-500">{q.set_code}</span>
                  <Link href={`/write/q/${q.id}`} className="line-clamp-2 flex-1 text-sm hover:text-indigo-700">{q.instruction_en}</Link>
                  {q.status !== "published" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{t("learn.notPublished")}</span>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
