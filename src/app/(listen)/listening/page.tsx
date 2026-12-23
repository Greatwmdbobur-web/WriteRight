import Link from "next/link";
import { requireReady } from "@/lib/auth";
import { loadCategories, loadLibrary, loadStats, recommend } from "@/lib/listening/data";
import { BAND_INFO, BANDS, LEVEL_INFO, LEVELS, fmtMinutes } from "@/lib/listening/types";
import LessonCard, { LessonGrid, LevelBadge } from "@/components/listening/LessonCard";

export default async function ListeningHome() {
  const { supabase, user, profile } = await requireReady("/listening");
  const [lib, cats, stats, { data: prog }, { data: breakdown }] = await Promise.all([
    loadLibrary(supabase, user.id),
    loadCategories(supabase),
    loadStats(supabase),
    supabase.from("listening_progress").select("lesson_id,position_sec,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(4),
    supabase.rpc("listening_my_breakdown"),
  ]);
  const b = (breakdown ?? {}) as { types?: { type: string; earned: number; max: number }[]; categories?: { category: string; avg: number }[] };
  const weak = (b.types ?? []).filter((t) => t.max > 0 && t.earned / t.max < 0.7).map((t) => t.type);
  const liked = (b.categories ?? []).sort((x, y) => y.avg - x.avg).slice(0, 3).map((c) => c.category);
  const recs = recommend(lib, stats, weak, liked, 3);
  const daily = lib.find((l) => l.id === stats?.daily_lesson);
  const featured = lib.filter((l) => l.featured).slice(0, 6);
  const fresh = lib.slice(0, 6);
  const cont = (prog ?? []).map((p) => ({ p, l: lib.find((l) => l.id === p.lesson_id) })).filter((x) => x.l && x.l.best == null);
  const catCount = new Map<string, number>();
  for (const l of lib) for (const c of l.categories) catCount.set(c, (catCount.get(c) ?? 0) + 1);
  const popularCats = cats.filter((c) => catCount.get(c.slug)).sort((a, z) => (catCount.get(z.slug) ?? 0) - (catCount.get(a.slug) ?? 0)).slice(0, 8);
  const start = cont[0]?.l ?? (daily && !stats?.daily_done ? daily : recs[0]) ?? lib[0];
  const first = profile.full_name.split(" ")[0];

  return (
    <>
      <section className="la-hero">
        <div className="la-container grid items-center gap-8 py-12 md:grid-cols-[1.4fr_1fr] md:py-16">
          <div className="space-y-5">
            <p className="text-sm font-bold uppercase tracking-widest" style={{ color: "#ffd08a" }}>Listen. Understand. Think. Answer. Improve.</p>
            <h1>Improve Your English Through Listening.</h1>
            <p>Explore fascinating conversations, stories, interviews and lectures. Listen at your level. Practise at your pace. Improve every day.</p>
            <div className="flex flex-wrap gap-3">
              {start && <Link href={`/listening/lesson/${start.slug}`} className="la-btn la-btn-accent">▶ Start Listening</Link>}
              <Link href="/listening/explore" className="la-btn la-btn-secondary" style={{ background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,.6)" }}>Explore All Lessons</Link>
              <a href="#levels" className="la-btn" style={{ color: "#d4e0f7" }}>Choose Your Level ↓</a>
            </div>
          </div>
          <div className="la-card" style={{ background: "rgba(255,255,255,.07)", borderColor: "rgba(255,255,255,.16)", color: "#fff", boxShadow: "none" }}>
            <div className="la-wave mb-4" aria-hidden>{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 0.12}s` }} />)}</div>
            <p className="font-bold" style={{ color: "#fff" }}>Hi {first}! {stats && stats.attempts > 0 ? "Here's your week:" : "Your listening journey starts here."}</p>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div className="la-stat"><b>{stats?.streak ?? 0}🔥</b><span style={{ color: "#c6d4ee" }}>day streak</span></div>
              <div className="la-stat"><b>{stats?.minutes ?? 0}</b><span style={{ color: "#c6d4ee" }}>minutes</span></div>
              <div className="la-stat"><b>{stats?.points_week ?? 0}</b><span style={{ color: "#c6d4ee" }}>points this week</span></div>
            </div>
            {stats?.estimated_level && <p className="mt-3 text-sm" style={{ color: "#c6d4ee" }}>Estimated learning level: <b style={{ color: "#fff" }}>{stats.estimated_level}</b> (based on your scores, not an official result)</p>}
          </div>
        </div>
      </section>

      <div className="la-container">
        {daily && (
          <section className="la-section grid gap-4 md:grid-cols-[1fr_1fr]">
            <div className="la-card flex flex-col gap-3" style={{ borderTop: "4px solid var(--la-accent)" }}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">☀️ Daily Challenge</h2>
                {stats?.daily_done ? <span className="la-chip la-chip-green">Done today ✓</span> : <span className="la-chip la-chip-amber">+15 points</span>}
              </div>
              <p className="font-semibold">{daily.title}</p>
              <p className="muted text-sm">{daily.summary}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm muted"><LevelBadge level={daily.level} /> ⏱ {fmtMinutes(daily.duration_sec)} · {daily.question_count} questions</div>
              <Link href={`/listening/lesson/${daily.slug}`} className="la-btn la-btn-primary self-start">{stats?.daily_done ? "Practise again" : "Take today's challenge"}</Link>
            </div>
            <div className="la-card flex flex-col gap-3">
              <h2 className="text-lg font-extrabold">📈 Your Learning Progress</h2>
              {stats && stats.attempts > 0 ? (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="la-stat"><b>{stats.lessons}</b><span>lessons done</span></div>
                    <div className="la-stat"><b>{stats.average}%</b><span>average score</span></div>
                    <div className="la-stat"><b>{stats.words_saved}</b><span>words saved</span></div>
                  </div>
                  {stats.words_due > 0 && <p className="text-sm"><Link className="link" href="/listening/vocabulary/review">Review {stats.words_due} word{stats.words_due === 1 ? "" : "s"} now →</Link></p>}
                  <Link href="/listening/progress" className="la-btn la-btn-ghost self-start">See full progress</Link>
                </>
              ) : (
                <p className="muted">Finish your first lesson to see your scores, streak and recommendations here.</p>
              )}
            </div>
          </section>
        )}

        {cont.length > 0 && (
          <section className="la-section">
            <div className="la-section-head"><h2>Continue learning</h2></div>
            <div className="la-grid">
              {cont.map(({ p, l }) => (
                <Link key={l!.id} href={`/listening/lesson/${l!.slug}`} className="la-card la-card-tight flex items-center gap-3 no-underline">
                  <LevelBadge level={l!.level} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{l!.title}</div>
                    <div className="la-progress mt-2"><i style={{ width: `${Math.min(100, (100 * p.position_sec) / Math.max(1, l!.duration_sec))}%` }} /></div>
                  </div>
                  <span aria-hidden>▶</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {recs.length > 0 && (
          <section className="la-section">
            <div className="la-section-head"><h2>Recommended for you</h2><Link className="link text-sm" href="/listening/progress#recommended">Why these?</Link></div>
            <LessonGrid lessons={recs} />
          </section>
        )}

        {featured.length > 0 && (
          <section className="la-section">
            <div className="la-section-head"><h2>Featured Listening</h2><Link className="link text-sm" href="/listening/explore">See all</Link></div>
            <LessonGrid lessons={featured} />
          </section>
        )}

        <section className="la-section" id="levels">
          <div className="la-section-head"><h2>Choose Your Level</h2></div>
          <div className="la-grid-sm">
            {LEVELS.map((lv) => {
              const n = lib.filter((l) => l.level === lv).length;
              return (
                <Link key={lv} href={`/listening/level/${lv}`} className="la-card la-card-tight flex flex-col gap-2 no-underline">
                  <div className="flex items-center gap-2"><LevelBadge level={lv} /><b>{LEVEL_INFO[lv].name}</b></div>
                  <span className="muted text-sm">{LEVEL_INFO[lv].blurb}</span>
                  <span className="text-xs font-semibold muted">{n} lesson{n === 1 ? "" : "s"} · {LEVEL_INFO[lv].minutes}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="la-section">
          <div className="la-section-head"><h2>Listen for as long as you have</h2></div>
          <div className="la-grid-sm">
            {BANDS.map((bd) => (
              <Link key={bd} href={`/listening/duration/${bd}`} className="la-card la-card-tight flex flex-col gap-1 no-underline">
                <span className="text-2xl" aria-hidden>{BAND_INFO[bd].icon}</span>
                <b>{BAND_INFO[bd].name}</b>
                <span className="text-sm font-semibold" style={{ color: "var(--la-blue)" }}>{BAND_INFO[bd].range}</span>
                <span className="muted text-sm">{BAND_INFO[bd].purpose}</span>
              </Link>
            ))}
          </div>
        </section>

        {popularCats.length > 0 && (
          <section className="la-section">
            <div className="la-section-head"><h2>Popular Topics</h2><Link className="link text-sm" href="/listening/categories">All 25 categories</Link></div>
            <div className="la-grid-sm">
              {popularCats.map((c) => (
                <Link key={c.slug} href={`/listening/category/${c.slug}`} className="la-card la-card-tight flex items-center gap-3 no-underline">
                  <span className="text-2xl" aria-hidden>{c.icon}</span>
                  <span><b className="block">{c.name}</b><span className="muted text-sm">{catCount.get(c.slug)} lessons</span></span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {fresh.length > 0 && (
          <section className="la-section">
            <div className="la-section-head"><h2>New lessons</h2><Link className="link text-sm" href="/listening/explore?sort=new">See all</Link></div>
            <div className="la-grid">{fresh.map((l) => <LessonCard key={l.id} l={l} />)}</div>
          </section>
        )}

        {lib.length === 0 && (
          <section className="la-section la-card text-center">
            <p className="font-bold">No lessons are published yet.</p>
            {profile.role !== "student" && <p className="muted">Create the first one in the <Link className="link" href="/listening/teach">Teacher studio</Link>.</p>}
          </section>
        )}

        <footer className="la-section pb-6 text-center text-sm muted">
          <p className="font-bold" style={{ color: "var(--la-text)" }}>LISTEN MORE. UNDERSTAND BETTER. ACHIEVE MORE.</p>
          <p>Lessons are original Listening Academy content. Synthetic voices are labelled on each lesson. IELTS and Cambridge are trademarks of their owners; our practice tests are not official papers.</p>
        </footer>
      </div>
    </>
  );
}
