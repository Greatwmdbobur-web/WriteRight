import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const t = await getTranslations("home");
  const c = await getTranslations("common");
  return (
    <section className="card mx-auto max-w-2xl text-center">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-4 text-slate-600">{t("subtitle")}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/signup" className="btn-primary">{t("cta")}</Link>
        <Link href="/login" className="btn-secondary">{c("signIn")}</Link>
      </div>
      <p className="mt-4 text-sm text-slate-500">{t("inviteOnly")}</p>
    </section>
  );
}
