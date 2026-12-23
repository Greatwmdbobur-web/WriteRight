import Link from "next/link";
import { getTranslations } from "next-intl/server";

/** Large Listening Academy banner for the public home page and the dashboard. */
export default async function ListeningPromo({ className = "" }: { className?: string }) {
  const t = await getTranslations("promo");
  const points = t.raw("points") as string[];
  return (
    <section
      aria-labelledby="la-promo-h"
      className={`overflow-hidden rounded-2xl text-white shadow-[0_8px_30px_rgba(15,40,45,0.18)] ${className}`}
      style={{ background: "linear-gradient(120deg,#142B4A 0%,#1d3f73 55%,#356AE6 100%)" }}
    >
      <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[1.4fr_1fr] md:items-center">
        <div>
          <span className="inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide" style={{ background: "#F2A541", color: "#142B4A" }}>{t("badge")}</span>
          <h2 id="la-promo-h" className="mt-3 text-3xl font-bold text-white sm:text-4xl">🎧 {t("title")}</h2>
          <p className="mt-3 text-lg" style={{ color: "#dbe6fb" }}>{t("text")}</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: "#20A779" }}>✓</span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/listening"
            className="mt-6 inline-flex items-center gap-2 rounded-lg px-7 py-3 text-lg font-bold no-underline"
            style={{ background: "#F2A541", color: "#142B4A" }}
          >▶ {t("cta")}</Link>
        </div>
        <div aria-hidden="true" className="hidden md:block">
          <svg viewBox="0 0 300 220" className="w-full">
            <rect x="10" y="20" width="280" height="180" rx="18" fill="rgba(255,255,255,.10)" />
            <circle cx="70" cy="110" r="34" fill="#F2A541" />
            <path d="M60 94v32l26-16z" fill="#142B4A" />
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => {
              const h = [20, 44, 30, 62, 38, 70, 50, 28, 58, 34, 66, 24, 46, 30][i];
              return <rect key={i} x={124 + i * 11} y={110 - h / 2} width="6" height={h} rx="3" fill={i % 3 === 0 ? "#20A779" : "#EAF2FF"} />;
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
