import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";

export default async function SubmissionsPage() {
  const { supabase, user } = await requireUser("/submissions");
  const t = await getTranslations();
  const f = await getFormatter();
  const { data } = await supabase
    .from("writing_submissions")
    .select("id,task,status,attempt_no,word_count,time_spent_seconds,started_at,submitted_at,question_snapshot")
    .eq("user_id", user.id).order("started_at", { ascending: false }).limit(100);
  const rows = data ?? [];
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{t("subs.title")}</h1>
      {rows.length === 0 ? (
        <p className="card text-sm text-slate-600">{t("subs.empty")} <Link href="/write" className="text-indigo-700">{t("subs.startWriting")}</Link></p>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {rows.map((s) => {
            const q = s.question_snapshot as { set_code?: string; instruction_en?: string };
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="w-28 shrink-0 font-semibold">{t(`tasks.${s.task}`)}</span>
                <Link href={s.status === "draft" ? `/write/s/${s.id}` : `/submissions/${s.id}`} className="min-w-0 flex-1 truncate text-indigo-700">
                  {q.set_code} · {q.instruction_en}
                </Link>
                <span className="text-slate-500">{t("write.words", { n: s.word_count })}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${s.status === "draft" ? "bg-slate-100" : "bg-sky-100 text-sky-800"}`}>{t(`subs.status.${s.status}`)}</span>
                <span className="w-28 text-right text-xs text-slate-500">{f.dateTime(new Date(s.submitted_at ?? s.started_at), { dateStyle: "medium" })}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
