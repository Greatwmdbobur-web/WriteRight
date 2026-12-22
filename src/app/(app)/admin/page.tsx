import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import InviteForm from "./InviteForm";
import ImportCurriculum from "./ImportCurriculum";
import SubmitButton from "@/components/SubmitButton";
import { setContentStatus } from "./publish";
import InviteTable, { type InviteRow } from "@/components/InviteTable";

export default async function AdminPage() {
  const { supabase } = await requireRole(["admin"], "/admin");
  const t = await getTranslations("admin");
  const { count: lessonCount } = await supabase.from("lessons").select("id", { count: "exact", head: true });
  const { count: published } = await supabase.from("lessons").select("id", { count: "exact", head: true }).eq("status", "published");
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
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <p className="text-sm">{t("publishedCount", { published: published ?? 0, total: lessonCount ?? 0 })}</p>
          <p className="text-sm text-slate-600">{t("publishHint")}</p>
          <div className="flex flex-wrap gap-2">
            <form action={setContentStatus}><input type="hidden" name="to" value="published" /><SubmitButton className="btn-primary">{t("publishAll")}</SubmitButton></form>
            {(published ?? 0) > 0 && <form action={setContentStatus}><input type="hidden" name="to" value="in_review" /><SubmitButton className="btn-secondary">{t("unpublishAll")}</SubmitButton></form>}
          </div>
        </div>
      </div>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("invites")}</h2>
        <InviteTable rows={(data ?? []) as InviteRow[]} />
      </div>
    </section>
  );
}
