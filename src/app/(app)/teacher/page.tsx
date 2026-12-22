import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { ClassInviteForm, NewClassForm } from "./TeacherForms";

type ClassRow = { id: string; name: string; join_code: string; class_members: { student_id: string; joined_at: string }[] };
type Sub = { id: string; user_id: string; task: string; status: string; word_count: number; submitted_at: string | null };

export default async function TeacherPage() {
  const { supabase, user } = await requireRole(["teacher", "admin"], "/teacher");
  const t = await getTranslations();
  const f = await getFormatter();
  const { data } = await supabase
    .from("classes")
    .select("id,name,join_code,class_members(student_id,joined_at)")
    .eq("teacher_id", user.id)
    .order("created_at", { ascending: true });
  const classes = (data ?? []) as ClassRow[];
  const ids = [...new Set(classes.flatMap((c) => c.class_members.map((m) => m.student_id)))];
  const [{ data: profiles }, { data: subs }] = ids.length
    ? await Promise.all([
        supabase.from("profiles").select("id,full_name,target_exam").in("id", ids),
        supabase.from("writing_submissions").select("id,user_id,task,status,word_count,submitted_at").in("user_id", ids).neq("status", "draft").order("submitted_at", { ascending: false }).limit(500),
      ])
    : [{ data: [] }, { data: [] }];
  const name = new Map((profiles ?? []).map((p) => [p.id, p.full_name as string]));
  const byStudent = new Map<string, Sub[]>();
  for (const s of (subs ?? []) as Sub[]) byStudent.set(s.user_id, [...(byStudent.get(s.user_id) ?? []), s]);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{t("teacher.title")}</h1>
      <div className="card"><NewClassForm /></div>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("teacher.classes")}</h2>
        {classes.length === 0 && <p className="text-sm text-slate-500">{t("teacher.noClasses")}</p>}
        {classes.map((c) => (
          <div key={c.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <h3 className="font-semibold">{c.name}</h3>
              <span className="text-sm text-slate-500">{t("teacher.students")}: {c.class_members.length}</span>
              <span className="text-sm">{t("teacher.joinCode")}: <code className="rounded bg-slate-100 px-2 py-0.5 font-mono">{c.join_code}</code></span>
            </div>
            <p className="text-xs text-slate-500">{t("teacher.joinHint")}</p>
            {c.class_members.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-slate-500"><th className="py-1">{t("teacher.student")}</th><th>{t("teacher.submitted")}</th><th>{t("teacher.lastWork")}</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {c.class_members.map((m) => {
                      const list = byStudent.get(m.student_id) ?? [];
                      const shared = name.has(m.student_id);
                      return (
                        <tr key={m.student_id}>
                          <td className="py-2">{shared ? name.get(m.student_id) : <span className="text-slate-400">{t("teacher.notShared")}</span>}</td>
                          <td>{shared ? list.length : "—"}</td>
                          <td>
                            {list[0] ? (
                              <Link className="text-indigo-700" href={`/submissions/${list[0].id}`}>
                                {t(`tasks.${list[0].task}`)} · {list[0].submitted_at ? f.dateTime(new Date(list[0].submitted_at), { dateStyle: "medium" }) : ""}
                              </Link>
                            ) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <ClassInviteForm classId={c.id} />
          </div>
        ))}
      </div>
    </section>
  );
}
