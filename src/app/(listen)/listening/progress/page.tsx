import Link from "next/link";
import { requireReady } from "@/lib/auth";
import { loadCategories, loadLibrary, loadStats, recommend } from "@/lib/listening/data";
import { LessonGrid, LevelBadge } from "@/components/listening/LessonCard";
import { LEVELS, QUESTION_TYPE_LABEL, type QuestionType } from "@/lib/listening/types";

export const metadata = { title: "My Progress" };

type Breakdown = {
  types: { type: QuestionType; earned: number; max: number }[];
  categories: { category: string; avg: number; n: number }[];
  weeks: { week: string; attempts: number; minutes: number; avg: number }[];
  levels: { level: string; n: number; avg: number }[];
};

export default async function Progress() {
  const { supabase, user } = await requireReady("/listening/progress");
  const [stats, lib, cats, { data: bd }, { data: recent }, { data: badges }, { data: mine }] = await Promise.all([
    loadStats(supabase), loadLibrary(supabase, user.id), loadCategories(supabase), supabase.rpc("listening_my_breakdown"),
    supabase.from("listening_attempts").select("id,percent,submitted_at,mode,listening_lessons(slug,title,level)").eq("user_id", user.id).order("submitted_at", { ascending: false }).limit(8),
    supabase.from("listening_badges").select("*").order("sort"),
    supabase.from("listening_user_badges").select("code,earned_at").eq("user_id", user.id),
  ]);
  const b = (bd ?? { types: [], categories: [], weeks: [], levels: [] }) as Breakdown;
  const catName = new Map(cats.map((c) => [c.slug, `${c.icon} ${c.name}`]));
  const typeRows = b.types.filter((t) => Number(t.max) > 0).map((t) => ({ ...t, pct: Math.round((100 * Number(t.earned)) / Number(t.max)) })).sort((x, y) => x.pct - y.pct);
  const weak = typeRows.filter((t) => t.pct < 70).map((t) => t.type);
  const catsSorted = [...b.categories].sort((x, y) => Number(y.avg) - Number(x.avg));
  const recs = recommend(lib, stats, weak, catsSorted.slice(0, 3).map((c) => c.category), 6);
  const earned = new Map((mine ?? []).map((m) => [m.code, m.earned_at]));
  // Last 8 weeks, including empty ones.
  const weeks: { label: string; minutes: number; avg: number | null }[] = [];
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Samarkand" }));
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7)); monday.setHours(0, 0, 0, 0);
  for (let k = 7; k >= 0; k--) {
    const d = new Date(monday); d.setDate(monday.getDate() - 7 * k);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const w = b.weeks.find((x) => x.week === key);
    weeks.push({ label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), minutes: Number(w?.minutes ?? 0), avg: w ? Number(w.avg) : null });
  }
  const maxMin = Math.max(10, ...weeks.map((w) => w.minutes));

  return (
    <div className="la-container py-8 space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold">My Progress</h1>
        <p className="muted">Every number here comes from lessons you have actually completed.</p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Estimated learning level", stats?.estimated_level ?? "—"],
          ["Lessons completed", stats?.lessons ?? 0],
          ["Listening minutes", stats?.minutes ?? 0],
          ["Average score", `${stats?.average ?? 0}%`],
          ["Listening streak", `${stats?.streak ?? 0} 🔥`],
          ["Vocabulary learned", `${stats?.words_learned ?? 0} / ${stats?.words_saved ?? 0}`],
        ].map(([k, v]) => <div key={k} className="la-card la-card-tight la-stat"><b>{v}</b><span>{k}</span></div>)}
      </section>
      <p className="text-xs muted">The estimated learning level is the highest level where you have averaged 70% or more on at least two lessons. It is a guide for choosing lessons, not an official CEFR result.</p>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="la-card">
          <h2 className="mb-3 font-extrabold">Weekly listening (minutes)</h2>
          <div className="la-bars" role="img" aria-label={`Minutes per week: ${weeks.map((w) => `${w.label} ${w.minutes}`).join(", ")}`}>
            {weeks.map((w) => (
              <div key={w.label}><span>{w.minutes || ""}</span><i style={{ height: `${(100 * w.minutes) / maxMin}%` }} /><span>{w.label}</span></div>
            ))}
          </div>
        </div>
        <div className="la-card">
          <h2 className="mb-3 font-extrabold">Progress by level</h2>
          <ul className="space-y-2">
            {LEVELS.map((lv) => {
              const r = b.levels.find((x) => x.level === lv);
              const total = lib.filter((l) => l.level === lv).length;
              return (
                <li key={lv} className="flex items-center gap-3">
                  <LevelBadge level={lv} />
                  <div className="la-progress flex-1"><i style={{ width: `${total ? (100 * (r?.n ?? 0)) / total : 0}%` }} /></div>
                  <span className="w-36 text-right text-sm muted">{r?.n ?? 0}/{total} done{r ? ` · avg ${Math.round(Number(r.avg))}%` : ""}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="la-card">
          <h2 className="mb-3 font-extrabold">Question types (weakest first)</h2>
          {typeRows.length === 0 ? <p className="muted">Complete a lesson to see this.</p> : (
            <ul className="space-y-2">
              {typeRows.map((t) => (
                <li key={t.type} className="flex items-center gap-3">
                  <span className="w-48 text-sm">{QUESTION_TYPE_LABEL[t.type]}</span>
                  <div className="la-progress flex-1"><i style={{ width: `${t.pct}%`, background: t.pct < 50 ? "var(--la-danger)" : t.pct < 70 ? "var(--la-accent)" : "var(--la-success)" }} /></div>
                  <span className="w-12 text-right text-sm font-bold">{t.pct}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="la-card">
          <h2 className="mb-3 font-extrabold">Topics</h2>
          {catsSorted.length === 0 ? <p className="muted">Complete a lesson to see this.</p> : (
            <>
              <p className="text-sm"><b>Strongest:</b> {catsSorted.slice(0, 3).map((c) => catName.get(c.category)).join(", ")}</p>
              {catsSorted.length > 3 && <p className="text-sm"><b>Needs work:</b> {catsSorted.slice(-3).reverse().map((c) => catName.get(c.category)).join(", ")}</p>}
              <ul className="mt-2 space-y-1 text-sm">{catsSorted.map((c) => <li key={c.category}>{catName.get(c.category)} · {Math.round(Number(c.avg))}% best average · {c.n} lesson{Number(c.n) === 1 ? "" : "s"}</li>)}</ul>
            </>
          )}
        </div>
      </section>

      <section className="la-card">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-extrabold">Achievements</h2><Link className="link text-sm" href="/listening/leaderboard">Leaderboard →</Link></div>
        <div className="la-grid-sm">
          {(badges ?? []).map((bg) => (
            <div key={bg.code} className="la-card la-card-tight text-center" style={{ opacity: earned.has(bg.code) ? 1 : 0.45 }} aria-label={`${bg.name}: ${earned.has(bg.code) ? "earned" : "not yet earned"}. ${bg.description}`}>
              <div className="text-3xl" aria-hidden>{bg.icon}</div>
              <b className="block">{bg.name}</b>
              <span className="text-xs muted">{bg.description}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="la-card">
        <h2 className="mb-2 font-extrabold">Recent activity</h2>
        {(recent ?? []).length === 0 ? <p className="muted">No attempts yet.</p> : (
          <table className="la-table">
            <thead><tr><th>Lesson</th><th>Mode</th><th>Score</th><th>Date</th></tr></thead>
            <tbody>
              {recent!.map((r) => {
                const l = r.listening_lessons as unknown as { slug: string; title: string; level: string };
                return (
                  <tr key={r.id}>
                    <td><Link className="link" href={`/listening/attempt/${r.id}`}>{l?.title}</Link> <span className="text-xs muted">{l?.level}</span></td>
                    <td>{r.mode}</td><td><b>{Math.round(Number(r.percent))}%</b></td>
                    <td className="muted">{new Date(r.submitted_at).toLocaleDateString("en-GB", { timeZone: "Asia/Samarkand" })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section id="recommended" className="space-y-3">
        <h2 className="text-xl font-extrabold">Recommended next lessons</h2>
        <p className="text-sm muted">Chosen from lessons you haven&apos;t done, near your estimated level, practising your weaker question types{weak.length ? ` (${weak.slice(0, 3).map((t) => QUESTION_TYPE_LABEL[t]).join(", ")})` : ""} and topics you like.</p>
        <LessonGrid lessons={recs} empty="You have completed every lesson. Amazing!" />
      </section>
    </div>
  );
}
