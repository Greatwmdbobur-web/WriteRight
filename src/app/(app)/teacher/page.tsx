import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { ClassInviteForm, NewClassForm } from "./TeacherForms";

type ClassRow = { id: string; name: string; join_code: string; class_members: { student_id: string }[] };

export default async function TeacherPage() {
  const { supabase, user } = await requireRole(["teacher", "admin"], "/teacher");
  const t = await getTranslations("teacher");
  const { data } = await supabase
    .from("classes")
    .select("id,name,join_code,class_members(student_id)")
    .eq("teacher_id", user.id)
    .order("created_at", { ascending: true });
  const classes = (data ?? []) as ClassRow[];
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <div className="card"><NewClassForm /></div>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("classes")}</h2>
        {classes.length === 0 && <p className="text-sm text-slate-500">{t("noClasses")}</p>}
        {classes.map((c) => (
          <div key={c.id} className="space-y-2 rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <h3 className="font-semibold">{c.name}</h3>
              <span className="text-sm text-slate-500">{t("students")}: {c.class_members.length}</span>
            </div>
            <ClassInviteForm classId={c.id} />
          </div>
        ))}
        <p className="text-xs text-slate-500">{t("later")}</p>
      </div>
    </section>
  );
}
