import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import SettingsForm from "./SettingsForm";
import DeleteAccountForm from "./DeleteAccountForm";
import type { Preferences } from "@/lib/types";

export default async function SettingsPage() {
  const { supabase, user, profile } = await requireUser("/settings");
  const { data: prefs } = await supabase.from("user_preferences").select("*").eq("user_id", user.id).single<Preferences>();
  const t = await getTranslations("settings");
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <div className="card">
        <h2 className="mb-4 text-lg font-semibold">{t("profile")}</h2>
        <SettingsForm profile={profile} prefs={prefs ?? { instruction_language: "both", default_mode: "instructor", daily_minutes: 60, show_uz_explanations: true, share_with_teacher: false }} />
      </div>
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold">{t("privacy")}</h2>
        <a className="btn-secondary" href="/api/me/export">{t("export")}</a>
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-red-700">{t("delete")}</summary>
          <div className="mt-3"><DeleteAccountForm /></div>
        </details>
      </div>
    </section>
  );
}
