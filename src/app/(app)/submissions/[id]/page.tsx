import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import QuestionView, { type QuestionRow } from "@/components/QuestionView";
import SubmitButton from "@/components/SubmitButton";
import { startSubmission } from "../../write/actions";

export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(`/submissions/${id}`);
  const t = await getTranslations();
  const f = await getFormatter();
  const locale = await getLocale();
  const { data: s } = await supabase.from("writing_submissions").select("*").eq("id", id).maybeSingle();
  if (!s) notFound();
  if (s.status === "draft" && s.user_id === user.id) redirect(`/write/s/${s.id}`);
  const { data: models } = s.question_id
    ? await supabase.from("model_answers").select("id,label,text,explanation_uz,explanation_en").eq("question_id", s.question_id)
    : { data: [] };
  const mins = Math.round(s.time_spent_seconds / 60);
  return (
    <section className="space-y-4">
      <nav className="text-sm"><Link href="/submissions" className="text-indigo-700">← {t("subs.title")}</Link></nav>
      <div className="card space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{t(`tasks.${s.task}`)} · {t("write.attempt", { n: s.attempt_no })}</p>
        <p className="text-sm text-slate-600">
          {t("write.words", { n: s.word_count })} · {t("subs.minutes", { n: mins })}
          {s.submitted_at && ` · ${f.dateTime(new Date(s.submitted_at), { dateStyle: "medium", timeStyle: "short" })}`}
        </p>
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">{t("subs.pending")}</div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <details className="card" open={false}>
          <summary className="cursor-pointer font-semibold">{t("subs.question")}</summary>
          <div className="mt-3"><QuestionView q={s.question_snapshot as QuestionRow} /></div>
        </details>
        <div className="card">
          <h2 className="mb-2 font-semibold">{t("subs.yourText")}</h2>
          <div className="whitespace-pre-wrap font-serif text-[15px] leading-relaxed">{s.text}</div>
        </div>
      </div>
      {(models ?? []).length > 0 && (
        <div className="card space-y-3">
          <h2 className="font-semibold">{t("subs.models")}</h2>
          {(models ?? []).map((m) => (
            <details key={m.id} className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-medium">{m.label}</summary>
              <div className="mt-2 whitespace-pre-wrap font-serif text-[15px] leading-relaxed">{m.text}</div>
              <p className="mt-2 text-sm text-slate-600">{locale === "en" ? m.explanation_en : m.explanation_uz}</p>
            </details>
          ))}
        </div>
      )}
      {s.user_id === user.id && s.question_id && (
        <form action={startSubmission}>
          <input type="hidden" name="question_id" value={s.question_id} />
          <input type="hidden" name="mode" value={s.mode} />
          <SubmitButton className="btn-secondary">{t("subs.rewrite")}</SubmitButton>
        </form>
      )}
    </section>
  );
}
