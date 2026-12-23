import Link from "next/link";
import { requireReady } from "@/lib/auth";

export const metadata = { title: "Leaderboard" };

type Row = { user_id: string; full_name: string; group_name: string; points: number; rank: number };

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ period?: string; class?: string }> }) {
  const sp = await searchParams;
  const period = ["week", "month", "all"].includes(sp.period ?? "") ? sp.period! : "week";
  const { supabase, user } = await requireReady("/listening/leaderboard");
  const { data: classes } = await supabase.from("listening_class_members").select("class_id, listening_classes(name)").eq("user_id", user.id);
  const classId = sp.class && /^\d+$/.test(sp.class) ? Number(sp.class) : null;
  const { data } = await supabase.rpc("listening_leaderboard", { p_period: period, p_class: classId });
  const rows = (data ?? []) as Row[];
  const link = (o: { period?: string; class?: number | null }) => {
    const u = new URLSearchParams({ period: o.period ?? period });
    const c = o.class === undefined ? classId : o.class;
    if (c) u.set("class", String(c));
    return `/listening/leaderboard?${u}`;
  };
  return (
    <div className="la-container la-narrow py-8 space-y-5">
      <h1 className="text-3xl font-extrabold">🏆 Leaderboard</h1>
      <p className="muted">Points come from finishing lessons, improving your best score, daily challenges, streaks and learning words. Repeating a lesson without improving earns nothing. Only students are ranked.</p>
      <nav className="la-pills" aria-label="Period">
        {[["week", "This week"], ["month", "This month"], ["all", "All time"]].map(([k, l]) => <Link key={k} href={link({ period: k })} className="la-pill" aria-current={period === k ? "page" : undefined}>{l}</Link>)}
      </nav>
      {(classes ?? []).length > 0 && (
        <nav className="la-pills" aria-label="Class">
          <Link href={link({ class: null })} className="la-pill" aria-current={!classId ? "page" : undefined}>Everyone</Link>
          {classes!.map((c) => <Link key={c.class_id} href={link({ class: c.class_id })} className="la-pill" aria-current={classId === c.class_id ? "page" : undefined}>{(c.listening_classes as unknown as { name: string })?.name}</Link>)}
        </nav>
      )}
      <div className="la-card">
        {rows.length === 0 ? <p className="muted">No points yet in this period. Finish a lesson to appear here.</p> : (
          <ol className="space-y-1">
            {rows.map((r) => (
              <li key={r.user_id} className="flex items-center gap-3 rounded-lg px-2 py-2" style={r.user_id === user.id ? { background: "var(--la-blue-50)" } : undefined}>
                <span className="w-8 text-center text-lg font-extrabold">{Number(r.rank) <= 3 ? ["🥇", "🥈", "🥉"][Number(r.rank) - 1] : r.rank}</span>
                <span className="flex-1"><b>{r.full_name}</b></span>
                <span className="font-extrabold">{r.points}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
