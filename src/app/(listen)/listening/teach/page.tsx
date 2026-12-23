import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { loadLibrary } from "@/lib/listening/data";
import { LevelBadge } from "@/components/listening/LessonCard";
import { BAND_INFO, CONTENT_TYPE_LABEL, LEVELS, STATUS_LABEL, fmtMinutes, type Status } from "@/lib/listening/types";

export const metadata = { title: "Teacher studio" };

export default async function Teach({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await requireRole(["teacher", "admin"], "/listening/teach");
  const [lib, { data: owners }, { count: classes }] = await Promise.all([
    loadLibrary(supabase, user.id, true),
    supabase.from("listening_lessons").select("id,created_by,updated_at,ai_generated"),
    supabase.from("listening_classes").select("id", { count: "exact", head: true }).eq("teacher_id", user.id),
  ]);
  const own = new Map((owners ?? []).map((o) => [o.id, o]));
  const ids = [...new Set((owners ?? []).map((o) => o.created_by).filter(Boolean))] as string[];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id,full_name").in("id", ids) : { data: [] };
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  let list = lib;
  if (sp.status) list = list.filter((l) => l.status === sp.status);
  if (sp.level) list = list.filter((l) => l.level === sp.level);
  if (sp.band) list = list.filter((l) => l.duration_band === sp.band);
  if (sp.type) list = list.filter((l) => l.content_type === sp.type);
  if (sp.mine === "1") list = list.filter((l) => own.get(l.id)?.created_by === user.id);
  if (sp.q) list = list.filter((l) => l.title.toLowerCase().includes(sp.q!.toLowerCase()));
  if (sp.date === "week") list = list.filter((l) => Date.now() - new Date(l.created_at).getTime() < 7 * 864e5);
  const count = (s: Status) => lib.filter((l) => l.status === s).length;
  return (
    <div className="la-container py-8 space-y-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="mr-auto"><h1 className="text-3xl font-extrabold">🧑‍🏫 Teacher studio</h1><p className="muted">Create, review and publish listening lessons. Nothing reaches students until it passes the quality checklist.</p></div>
        <Link href="/listening/teach/lesson/new" className="la-btn la-btn-primary">+ New lesson</Link>
        <Link href="/listening/teach/generate" className="la-btn la-btn-secondary">🤖 Generate with AI</Link>
        <Link href="/listening/teach/classes" className="la-btn la-btn-ghost">🏫 Classes ({classes ?? 0})</Link>
        {profile.role === "admin" && <Link href="/listening/admin" className="la-btn la-btn-ghost">📊 Analytics</Link>}
      </header>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["draft", "review", "published", "archived"] as Status[]).map((s) => (
          <Link key={s} href={`/listening/teach?status=${s}`} className="la-card la-card-tight la-stat no-underline"><b>{count(s)}</b><span>{STATUS_LABEL[s]}</span></Link>
        ))}
      </section>
      <form className="la-card la-card-tight grid gap-2 sm:grid-cols-4 lg:grid-cols-8" method="get">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search titles" className="la-input sm:col-span-2" aria-label="Search titles" />
        <select name="status" defaultValue={sp.status ?? ""} className="la-select" aria-label="Status"><option value="">Any status</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="level" defaultValue={sp.level ?? ""} className="la-select" aria-label="Level"><option value="">Any level</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        <select name="band" defaultValue={sp.band ?? ""} className="la-select" aria-label="Duration"><option value="">Any length</option>{Object.entries(BAND_INFO).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
        <select name="type" defaultValue={sp.type ?? ""} className="la-select" aria-label="Content type"><option value="">Any type</option>{Object.entries(CONTENT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="date" defaultValue={sp.date ?? ""} className="la-select" aria-label="Date"><option value="">Any date</option><option value="week">Last 7 days</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={sp.mine === "1"} /> Mine only</label>
        <button className="la-btn la-btn-secondary la-btn-sm sm:col-span-4 lg:col-span-8 justify-self-start">Filter</button>
      </form>
      <div className="la-card overflow-x-auto">
        <table className="la-table">
          <thead><tr><th>Lesson</th><th>Level</th><th>Length</th><th>Type</th><th>Questions</th><th>Status</th><th>Teacher</th><th>Updated</th><th></th></tr></thead>
          <tbody>
            {list.map((l) => {
              const o = own.get(l.id);
              return (
                <tr key={l.id}>
                  <td><Link className="link" href={`/listening/teach/lesson/${l.id}`}>{l.title}</Link>{o?.ai_generated && <span className="la-chip ml-1">AI</span>}</td>
                  <td><LevelBadge level={l.level} /></td>
                  <td>{fmtMinutes(l.duration_sec)}</td>
                  <td>{CONTENT_TYPE_LABEL[l.content_type]}</td>
                  <td>{l.question_count}</td>
                  <td><span className={`la-chip ${l.status === "published" ? "la-chip-green" : l.status === "review" ? "la-chip-amber" : ""}`}>{STATUS_LABEL[l.status]}</span></td>
                  <td className="text-sm">{o?.created_by ? name.get(o.created_by) ?? "—" : "—"}</td>
                  <td className="text-sm muted">{o ? new Date(o.updated_at).toLocaleDateString("en-GB", { timeZone: "Asia/Samarkand" }) : ""}</td>
                  <td className="whitespace-nowrap text-sm"><Link className="link" href={`/listening/lesson/${l.slug}`}>Preview</Link> · <Link className="link" href={`/listening/teach/lesson/${l.id}/stats`}>Stats</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 && <p className="p-4 muted">No lessons match.</p>}
      </div>
    </div>
  );
}
