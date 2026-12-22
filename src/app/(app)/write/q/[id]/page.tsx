import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import QuestionView, { type QuestionRow } from "@/components/QuestionView";
import SubmitButton from "@/components/SubmitButton";
import { startSubmission } from "../../actions";

export default async function QuestionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user } = await requireUser(`/write/q/${id}`);
  const t = await getTranslations();
  const f = await getFormatter();
  const { data: q } = await supabase
    .from("questions")
    .select("id,exam,task,set_code,topic,question_type,instruction_en,instruction_uz,input_text,required_points,visual,time_limit_minutes")
    .eq("id", id).maybeSingle();
  if (!q) notFound();
  const [{ data: prefs }, { data: mine }] = await Promise.all([
    supabase.from("user_preferences").select("default_mode").eq("user_id", user.id).maybeSingle(),
    supabase.from("writing_submissions").select("id,status,attempt_no,word_count,submitted_at,started_at").eq("user_id", user.id).eq("question_id", id).order("attempt_no", { ascending: false }),
  ]);
  return (
    <section className="space-y-6">
      <nav className="text-sm"><Link href="/write" className="text-indigo-700">← {t("write.title")}</Link></nav>
      <div className="card space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{t(`tasks.${q.task}`)} · {q.set_code}</p>
        <QuestionView q={q as QuestionRow} />
        <p className="text-sm text-slate-600">{t(`write.length.${q.task}`)}</p>
      </div>
      <form action={startSubmission} className="card space-y-3">
        <input type="hidden" name="question_id" value={q.id} />
        <fieldset className="space-y-1 text-sm">
          <legend className="label">{t("write.modeLabel")}</legend>
          <label className="flex items-start gap-2"><input type="radio" name="mode" value="instructor" defaultChecked={prefs?.default_mode !== "examiner"} className="mt-1" /> <span><strong>{t("write.instructor")}</strong> — {t("write.instructorHint")}</span></label>
          <label className="flex items-start gap-2"><input type="radio" name="mode" value="examiner" defaultChecked={prefs?.default_mode === "examiner"} className="mt-1" /> <span><strong>{t("write.examiner")}</strong> — {t("write.examinerHint")}</span></label>
        </fieldset>
        {sp.error && <p role="alert" className="text-sm text-red-700">{t("errors.generic")}</p>}
        <SubmitButton className="btn-primary">{(mine ?? []).some((m) => m.status === "draft") ? t("write.continue") : t("write.start")}</SubmitButton>
      </form>
      {(mine ?? []).length > 0 && (
        <div className="card space-y-2">
          <h2 className="font-semibold">{t("write.yourAttempts")}</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {(mine ?? []).map((m) => (
              <li key={m.id} className="flex justify-between py-2">
                <Link className="text-indigo-700" href={m.status === "draft" ? `/write/s/${m.id}` : `/submissions/${m.id}`}>{t("write.attempt", { n: m.attempt_no })}</Link>
                <span className="text-slate-500">{t(`subs.status.${m.status}`)} · {t("write.words", { n: m.word_count })}{m.submitted_at ? ` · ${f.dateTime(new Date(m.submitted_at), { dateStyle: "medium" })}` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
