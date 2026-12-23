import Link from "next/link";
import { getTranslations } from "next-intl/server";
import Footer from "@/components/Footer";
import ListeningPromo from "@/components/ListeningPromo";

export default async function Home() {
  const t = await getTranslations("home");
  const c = await getTranslations("common");
  const bullets = t.raw("bullets") as string[];
  return (
    <>
      <main className="flex-1 pb-12">
      <section className="bg-brand-500 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-32 pt-14 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <h1 className="text-4xl font-bold leading-tight text-white md:text-5xl">{t("title")}</h1>
            <p className="mt-4 text-lg text-brand-50">{t("subtitle")}</p>
            <ul className="mt-6 space-y-2">
              {bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-500 text-xs font-bold text-ink">✓</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-primary px-7 py-3 text-lg no-underline">{t("cta")}</Link>
              <Link href="/login" className="inline-flex items-center rounded-md border-2 border-white px-6 py-2.5 font-semibold text-white no-underline hover:bg-white/10">{c("signIn")}</Link>
            </div>
          </div>
          <div aria-hidden="true" className="hidden md:block">
            <svg viewBox="0 0 320 260" className="w-full">
              <rect x="40" y="20" width="240" height="210" rx="14" fill="#fff" opacity="0.95" />
              <rect x="64" y="48" width="150" height="12" rx="6" fill="#94d1d2" />
              <rect x="64" y="74" width="190" height="8" rx="4" fill="#e2e8f0" />
              <rect x="64" y="92" width="176" height="8" rx="4" fill="#e2e8f0" />
              <rect x="64" y="110" width="184" height="8" rx="4" fill="#e2e8f0" />
              <rect x="64" y="128" width="120" height="8" rx="4" fill="#e2e8f0" />
              <rect x="64" y="160" width="84" height="26" rx="6" fill="#f0a800" />
              <path d="M210 196l22-22 18 18 30-40" fill="none" stroke="#0b8588" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </section>
      <section className="relative mx-4 -mt-20 grid max-w-5xl lg:mx-auto overflow-hidden rounded-lg bg-white shadow-[0_8px_30px_rgba(15,40,45,0.12)] md:grid-cols-2">
        <div className="p-8">
          <h2 className="text-2xl font-semibold">{t("learnersTitle")}</h2>
          <p className="mt-3 text-slate-600">{t("learnersText")}</p>
          <Link href="/signup" className="mt-4 inline-block font-semibold text-brand-700">{t("cta")} →</Link>
        </div>
        <div className="border-t border-slate-200 p-8 md:border-l md:border-t-0">
          <h2 className="text-2xl font-semibold">{t("teachersTitle")}</h2>
          <p className="mt-3 text-slate-600">{t("teachersText")}</p>
          <Link href="/login" className="mt-4 inline-block font-semibold text-brand-700">{c("signIn")} →</Link>
        </div>
      </section>
      <div className="mx-4 mt-10 max-w-5xl lg:mx-auto">
        <ListeningPromo />
      </div>
      </main>
      <Footer />
    </>
  );
}
