"use client";
import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { signUp } from "../actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export default function SignupForm({ inviteCode }: { inviteCode?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const [state, action] = useActionState(signUp, undefined);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="interface_language" value={locale} />
      <div>
        <label className="label" htmlFor="full_name">{t("common.fullName")}</label>
        <input className="input" id="full_name" name="full_name" autoComplete="name" maxLength={120} required />
      </div>
      <div>
        <label className="label" htmlFor="email">{t("common.email")}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">{t("common.password")}</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <p className="mt-1 text-xs text-slate-500">{t("auth.passwordHint")}</p>
      </div>
      <div>
        <label className="label" htmlFor="invite_code">{t("auth.inviteCode")}</label>
        <input className="input uppercase" id="invite_code" name="invite_code" defaultValue={inviteCode} maxLength={32} />
        <p className="mt-1 text-xs text-slate-500">{t("auth.inviteHint")}</p>
      </div>
      <div>
        <label className="label" htmlFor="target_exam">{t("auth.targetExam")}</label>
        <select className="input" id="target_exam" name="target_exam" defaultValue="">
          <option value="">{t("auth.notSure")}</option>
          <option value="ielts_academic">{t("auth.ielts")}</option>
          <option value="multilevel">{t("auth.multilevel")}</option>
        </select>
      </div>
      <FormMessage state={state} />
      <SubmitButton>{t("common.signUp")}</SubmitButton>
    </form>
  );
}
