"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateProfile } from "./actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";
import type { Preferences, Profile } from "@/lib/types";

const LEVELS = ["a2", "b1", "b2", "c1", "c2"] as const;
const BANDS = Array.from({ length: 11 }, (_, i) => (4 + i * 0.5).toFixed(1));

export default function SettingsForm({ profile, prefs }: { profile: Profile; prefs: Preferences }) {
  const t = useTranslations();
  const [state, action] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="full_name">{t("common.fullName")}</label>
        <input className="input" id="full_name" name="full_name" defaultValue={profile.full_name} maxLength={120} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="target_exam">{t("dashboard.targetExam")}</label>
          <select className="input" id="target_exam" name="target_exam" defaultValue={profile.target_exam ?? ""}>
            <option value="">{t("auth.notSure")}</option>
            <option value="ielts_academic">{t("auth.ielts")}</option>
            <option value="multilevel">{t("auth.multilevel")}</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="target_ielts_band">{t("settings.targetBand")}</label>
          <select className="input" id="target_ielts_band" name="target_ielts_band" defaultValue={profile.target_ielts_band?.toFixed(1) ?? ""}>
            <option value="">—</option>
            {BANDS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="current_cefr">{t("settings.currentLevel")}</label>
          <select className="input" id="current_cefr" name="current_cefr" defaultValue={profile.current_cefr ?? ""}>
            <option value="">—</option>
            {LEVELS.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="target_cefr">{t("settings.targetLevel")}</label>
          <select className="input" id="target_cefr" name="target_cefr" defaultValue={profile.target_cefr ?? ""}>
            <option value="">—</option>
            {LEVELS.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="interface_language">{t("settings.interfaceLanguage")}</label>
          <select className="input" id="interface_language" name="interface_language" defaultValue={profile.interface_language}>
            <option value="uz">{t("settings.uz")}</option>
            <option value="en">{t("settings.en")}</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="instruction_language">{t("settings.instructionLanguage")}</label>
          <select className="input" id="instruction_language" name="instruction_language" defaultValue={prefs.instruction_language}>
            <option value="both">{t("settings.both")}</option>
            <option value="uz">{t("settings.uz")}</option>
            <option value="en">{t("settings.en")}</option>
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="share_with_teacher" defaultChecked={prefs.share_with_teacher} />
        {t("settings.share")}
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary">{t("common.save")}</SubmitButton>
    </form>
  );
}
