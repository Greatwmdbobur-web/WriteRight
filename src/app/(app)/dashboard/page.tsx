import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { profile } = await requireUser("/dashboard");
  const sp = await searchParams;
  const t = await getTranslations();
  const exam = profile.target_exam === "ielts_academic" ? t("auth.ielts") : profile.target_exam === "multilevel" ? t("auth.multilevel") : t("dashboard.notSet");
  return (
    <section className="space-y-6">
      {sp.error === "forbidden" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t("errors.forbidden")}</p>}
      <div className="card">
        <h1 className="text-2xl font-bold">{t("dashboard.welcome", { name: profile.full_name })}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-slate-500">{t("dashboard.targetExam")}</dt><dd>{exam}</dd>
          <dt className="text-slate-500">{t("dashboard.role")}</dt><dd>{profile.role}</dd>
        </dl>
        {!profile.target_exam && (
          <p className="mt-4 text-sm"><Link className="text-indigo-700" href="/settings">{t("dashboard.completeProfile")}</Link></p>
        )}
      </div>
      <p className="text-sm text-slate-600">{t("dashboard.next")}</p>
    </section>
  );
}
