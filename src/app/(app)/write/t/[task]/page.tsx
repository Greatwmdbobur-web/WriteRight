import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { TASKS, type TaskCode } from "@/lib/content";

type Q = { id: string; set_code: string | null; topic: string; question_type: string; instruction_en: string; input_text: string | null; status: string };

const nice = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export default async function TaskPage({ params }: { params: Promise<{ task: string }> }) {
  const { task } = await params;
  if (!TASKS.includes(task as TaskCode)) notFound();
  const { supabase, user } = await requireUser(`/write/t/${task}`);
  const t = await getTranslations();
  const f = await getFormatter();
  const [{ data: qs }, { data: subs }] = await Promise.all([
    supabase.from("questions").select("id,set_code,topic,question_type,instruction_en,input_text,status").eq("task", task).order("set_code"),
    supabase.from("writing_submissions").select("id,question_id,status,attempt_no,word_count,started_at,submitted_at,question_snapshot").eq("user_id", user.id).eq("task", task).order("started_at", { ascending: false }),
  ]);
  const tried = new Set((subs ?? []).map((s) => s.question_id));
  const all = (qs ?? []) as Q[];
  const fresh = all.filter((q) => !tried.has(q.id));
  const started = all.filter((q) => tried.has(q.id));

  const Row = ({ q, isNew }: { q: Q; isNew: boolean }) => (
    <li className="relative border-b border-slate-100 last:border-0">
      {isNew && <span className="absolute left-0 top-0 bg-lime-400 px-1.5 text-xs font-semibold text-ink">{t("write.newTag")}</span>}
      <Link href={`/write/q/${q.id}`} className="flex gap-3 px-4 pb-4 pt-6 text-ink no-underline hover:bg-brand-50 sm:gap-4 sm:px-6">
        <span className="mt-1.5 h-4 w-4 shrink-0 rounded-full border-2 border-slate-500" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-lg font-semibold">{nice(q.question_type)}: {nice(q.topic)}</span>
          <span className="mt-1 line-clamp-2 block text-brand-700">{q.input_text ?? q.instruction_en}</span>
          {q.status !== "published" && <span className="mt-1 inline-block rounded bg-amber-100 px-2 text-xs text-amber-800">{t("learn.notPublished")}</span>}
        </span>
      </Link>
    </li>
  );

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">{t(`tasks.${task}`)}</h1>
        <p className="mt-1 text-slate-600">{t(`write.length.${task}`)}</p>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="card p-0">
          <h2 className="card-title mx-0 mt-0">{t("write.newTasks")}</h2>
          {fresh.length === 0 ? (
            <p className="px-4 pb-5 text-slate-600 sm:px-6">{all.length === 0 ? t("write.empty") : t("write.allDone")}</p>
          ) : (
            <ul>{fresh.map((q) => <Row key={q.id} q={q} isNew />)}</ul>
          )}
          {started.length > 0 && (
            <>
              <h3 className="border-y border-slate-200 bg-slate-50 px-6 py-2 text-sm font-semibold text-slate-600">{t("write.tried")}</h3>
              <ul>{started.map((q) => <Row key={q.id} q={q} isNew={false} />)}</ul>
            </>
          )}
        </div>
        <div className="card p-0">
          <h2 className="card-title mx-0 mt-0">{t("write.yourWriting")}</h2>
          {(subs ?? []).length === 0 ? (
            <p className="px-4 pb-5 font-semibold sm:px-6">{t("write.noneYet")}</p>
          ) : (
            <ul>
              {(subs ?? []).map((s) => {
                const q = s.question_snapshot as { topic?: string; question_type?: string };
                return (
                  <li key={s.id} className="border-b border-slate-100 last:border-0">
                    <Link href={s.status === "draft" ? `/write/s/${s.id}` : `/submissions/${s.id}`} className="flex items-center gap-3 px-4 py-3 text-ink no-underline hover:bg-brand-50 sm:px-6">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{nice(q.question_type ?? "")}: {nice(q.topic ?? "")}</span>
                        <span className="text-sm text-slate-500">{t("write.attempt", { n: s.attempt_no })} · {t("write.words", { n: s.word_count })} · {f.dateTime(new Date(s.submitted_at ?? s.started_at), { dateStyle: "medium" })}</span>
                      </span>
                      <span className={`rounded px-2 py-0.5 text-xs ${s.status === "draft" ? "bg-slate-100" : "bg-brand-100 text-brand-800"}`}>{t(`subs.status.${s.status}`)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
