import Link from "next/link";
import { requireRole } from "@/lib/auth";
import ActionForm from "@/components/listening/ActionForm";
import { createClass } from "../actions";

export const metadata = { title: "Classes" };

export default async function Classes() {
  const { supabase, user, profile } = await requireRole(["teacher", "admin"], "/listening/teach/classes");
  let q = supabase.from("listening_classes").select("id,name,join_code,teacher_id,created_at,listening_class_members(count)").order("created_at", { ascending: false });
  if (profile.role !== "admin") q = q.eq("teacher_id", user.id);
  const { data } = await q;
  return (
    <div className="la-container la-narrow py-8 space-y-5">
      <p className="text-sm"><Link className="link" href="/listening/teach">← Teacher studio</Link></p>
      <h1 className="text-3xl font-extrabold">🏫 Classes</h1>
      <section className="la-card">
        <h2 className="mb-2 font-extrabold">Create a class</h2>
        <ActionForm action={createClass} submit="Create class">
          <label className="la-label" htmlFor="name">Class name</label>
          <input id="name" name="name" className="la-input" required minLength={2} maxLength={80} placeholder="e.g. 223-FTI Listening" />
        </ActionForm>
        <p className="la-hint">Students join with the 6-character code on the Assignments page.</p>
      </section>
      <ul className="space-y-2">
        {(data ?? []).map((c) => (
          <li key={c.id}><Link href={`/listening/teach/classes/${c.id}`} className="la-card la-card-tight flex items-center gap-3 no-underline">
            <b className="flex-1">{c.name}</b>
            <span className="la-chip">{(c.listening_class_members as unknown as { count: number }[])[0]?.count ?? 0} students</span>
            <span className="la-chip la-chip-blue" aria-label={`Join code ${c.join_code}`}>Code {c.join_code}</span>
          </Link></li>
        ))}
        {(data ?? []).length === 0 && <li className="la-card muted">No classes yet.</li>}
      </ul>
    </div>
  );
}
