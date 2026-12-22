import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import QuestionView, { type QuestionRow } from "@/components/QuestionView";
import type { ExamSpec } from "@/lib/content";
import Editor from "./Editor";
import { deleteDraft } from "../../actions";

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/write/s/${id}`);
  const t = await getTranslations();
  const { data: s } = await supabase
    .from("writing_submissions")
    .select("id,task,status,text,time_spent_seconds,question_snapshot,question_id,mode,attempt_no")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!s) notFound();
  if (s.status !== "draft") redirect(`/submissions/${s.id}`);
  const { data: spec } = await supabase
    .from("exam_specs").select("task,word_min,word_max,word_target_note,recommended_minutes,section_minutes,title_en,title_uz")
    .eq("task", s.task).eq("is_current", true).maybeSingle();
  const q = s.question_snapshot as QuestionRow;
  return (
    <section className="space-y-4">
      <nav className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href={s.question_id ? `/write/q/${s.question_id}` : "/write"} className="text-brand-700">← {t("write.title")}</Link>
        <span className="text-slate-500">{t(`tasks.${s.task}`)} · {t(`write.${s.mode}`)} · {t("write.attempt", { n: s.attempt_no })}</span>
      </nav>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card max-h-[45vh] overflow-y-auto lg:max-h-[80vh]"><QuestionView q={q} /></div>
        <Editor id={s.id} task={s.task} initialText={s.text} initialSeconds={s.time_spent_seconds} spec={(spec ?? undefined) as ExamSpec | undefined} />
      </div>
      <form action={deleteDraft} className="text-right">
        <input type="hidden" name="id" value={s.id} />
        <button className="text-xs text-red-700 hover:underline">{t("write.discard")}</button>
      </form>
    </section>
  );
}
