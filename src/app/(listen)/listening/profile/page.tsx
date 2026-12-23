import Link from "next/link";
import { requireReady } from "@/lib/auth";
import { loadLibrary, loadStats } from "@/lib/listening/data";
import { LessonGrid } from "@/components/listening/LessonCard";
import { ROLE_LABEL } from "@/lib/types";

export const metadata = { title: "Profile" };

export default async function Profile() {
  const { supabase, user, profile } = await requireReady("/listening/profile");
  const [stats, lib, { data: bm }] = await Promise.all([
    loadStats(supabase), loadLibrary(supabase, user.id),
    supabase.from("listening_bookmarks").select("lesson_id").eq("user_id", user.id),
  ]);
  const marked = new Set((bm ?? []).map((b) => b.lesson_id));
  return (
    <div className="la-container py-8 space-y-6">
      <header className="la-card flex flex-wrap items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-full text-2xl font-extrabold text-white" style={{ background: "var(--la-blue)" }} aria-hidden>{profile.full_name.slice(0, 1)}</span>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{profile.full_name}</h1>
          <p className="muted">{ROLE_LABEL[profile.role]} · {user.email}</p>
        </div>
        <Link href="/profile" className="la-btn la-btn-ghost la-btn-sm">Edit name and group</Link>
      </header>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="la-card la-card-tight la-stat"><b>{stats?.points ?? 0}</b><span>total points</span></div>
        <div className="la-card la-card-tight la-stat"><b>{stats?.lessons ?? 0}</b><span>lessons</span></div>
        <div className="la-card la-card-tight la-stat"><b>{stats?.streak ?? 0}🔥</b><span>day streak</span></div>
        <div className="la-card la-card-tight la-stat"><b>{stats?.estimated_level ?? "—"}</b><span>estimated level</span></div>
      </section>
      <nav className="flex flex-wrap gap-2">
        <Link className="la-btn la-btn-secondary la-btn-sm" href="/listening/progress">📈 My Progress</Link>
        <Link className="la-btn la-btn-secondary la-btn-sm" href="/listening/vocabulary">📚 My Vocabulary</Link>
        <Link className="la-btn la-btn-secondary la-btn-sm" href="/listening/assignments">🗂️ Assignments</Link>
        <Link className="la-btn la-btn-secondary la-btn-sm" href="/listening/leaderboard">🏆 Leaderboard</Link>
        {profile.role !== "student" && <Link className="la-btn la-btn-secondary la-btn-sm" href="/listening/teach">🧑‍🏫 Teacher studio</Link>}
        {profile.role === "admin" && <Link className="la-btn la-btn-secondary la-btn-sm" href="/listening/admin">📊 Admin analytics</Link>}
        
      </nav>
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">🔖 Bookmarked lessons</h2>
        <LessonGrid lessons={lib.filter((l) => marked.has(l.id))} empty="Bookmark lessons to find them quickly here." />
      </section>
    </div>
  );
}
