import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import InviteForm from "./InviteForm";
import ImportCurriculum from "./ImportCurriculum";
import InviteTable, { type InviteRow } from "@/components/InviteTable";

export default async function AdminPage() {
  const { supabase } = await requireRole(["admin"], "/admin");
  const t = await getTranslations("admin");
  const { count: lessonCount } = await supabase.from("lessons").select("id", { count: "exact", head: true });
  const { data } = await supabase
    .from("invites")
    .select("id,email,code,role,note,expires_at,used_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("newInvite")}</h2>
        <p className="text-sm text-slate-600">{t("shareHint")}</p>
        <InviteForm roles={["student", "teacher", "admin"]} />
      </div>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("curriculum")}</h2>
        <p className="text-sm">{t("lessonsInDb", { count: lessonCount ?? 0 })}</p>
        <ImportCurriculum />
      </div>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("invites")}</h2>
        <InviteTable rows={(data ?? []) as InviteRow[]} />
      </div>
    </section>
  );
}
