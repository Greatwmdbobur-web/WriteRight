import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { pick } from "@/lib/content";
import LessonBlocks from "@/components/LessonBlocks";
import QuestionView, { type QuestionRow } from "@/components/QuestionView";
import ExerciseCard, { type ItemRow } from "./ExerciseCard";
import { completeLesson } from "../actions";

type ExerciseRow = {
  id: string; type: string; task: string | null; title_en: string; title_uz: string; instructions_en: string; instructions_uz: string;
  exercise_items: ItemRow[];
};

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, user } = await requireUser(`/learn/${slug}`);
  const locale = await getLocale();
  const t = await getTranslations();
  const { data: lesson } = await supabase.from("lessons").select("*").eq("slug", slug).maybeSingle();
  if (!lesson) notFound();
  const [{ data: exData }, { data: prog }, { data: siblings }] = await Promise.all([
    supabase.from("exercises").select("id,type,task,title_en,title_uz,instructions_en,instructions_uz,exercise_items(id,position,prompt,max_points)").eq("lesson_id", lesson.id).order("created_at"),
    supabase.from("lesson_progress").select("completed_at").eq("user_id", user.id).eq("lesson_id", lesson.id).maybeSingle(),
    supabase.from("lessons").select("slug,sort_order").eq("task", lesson.task).order("sort_order"),
  ]);
  const exercises = ((exData ?? []) as ExerciseRow[]).map((e) => ({ ...e, exercise_items: [...e.exercise_items].sort((a, b) => a.position - b.position) }));
  const setCodes = [...new Set(exercises.flatMap((e) => e.exercise_items.map((i) => i.prompt.question_set as string | undefined)).filter(Boolean))] as string[];
  const { data: qData } = setCodes.length
    ? await supabase.from("questions").select("id,exam,task,set_code,topic,question_type,instruction_en,instruction_uz,input_text,required_points,visual,time_limit_minutes").in("set_code", setCodes)
    : { data: [] };
  const questions = (qData ?? []) as QuestionRow[];
  const questionFor = (code: string | undefined, task: string | null) =>
    code ? questions.find((q) => q.set_code === code && (!task || q.task === task)) ?? questions.find((q) => q.set_code === code) : undefined;
  const idx = (siblings ?? []).findIndex((s) => s.slug === slug);
  const next = idx >= 0 ? siblings?.[idx + 1] : undefined;
  const objectives = (lesson.objectives ?? []) as { en: string; uz: string }[];

  return (
    <article className="space-y-6">
      <nav className="text-sm"><Link href="/learn" className="text-indigo-700">← {t("learn.title")}</Link></nav>
      <header className="card space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{t(`tasks.${lesson.task}`)} · {lesson.unit_code}</p>
        <h1 className="text-2xl font-bold">{pick(lesson, "title", locale)}</h1>
        {lesson.status !== "published" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("learn.previewOnly")}</p>}
        {objectives.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold">{t("learn.objectives")}</h2>
            <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">{objectives.map((o, i) => <li key={i}>{o[locale as "en" | "uz"] ?? o.en}</li>)}</ul>
          </div>
        )}
      </header>
      <div className="card"><LessonBlocks blocks={lesson.body} /></div>
      {exercises.length > 0 && <h2 className="text-xl font-bold">{t("learn.practice")}</h2>}
      {await Promise.all(exercises.map(async (e) => {
        const code = e.exercise_items.find((i) => i.prompt.question_set)?.prompt.question_set as string | undefined;
        const q = questionFor(code, e.task);
        return (
          <ExerciseCard
            key={e.id}
            type={e.type}
            title={pick(e, "title", locale)}
            instructions={pick(e, "instructions", locale)}
            items={e.exercise_items}
            writeHref={e.type === "timed_writing" && q ? `/write/q/${q.id}` : undefined}
            question={q ? <QuestionView q={q} showPoints={false} /> : null}
          />
        );
      }))}
      <div className="card flex flex-wrap items-center justify-between gap-3">
        {prog?.completed_at ? (
          <p className="text-sm text-emerald-700">✓ {t("learn.completed")}</p>
        ) : (
          <form action={completeLesson}>
            <input type="hidden" name="lesson_id" value={lesson.id} />
            <input type="hidden" name="slug" value={slug} />
            <button className="btn-primary">{t("learn.markDone")}</button>
          </form>
        )}
        {next && <Link href={`/learn/${next.slug}`} className="btn-secondary">{t("learn.next")} →</Link>}
      </div>
    </article>
  );
}
