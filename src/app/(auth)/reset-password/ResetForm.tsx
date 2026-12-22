"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { resetPassword } from "../actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export default function ResetForm() {
  const t = useTranslations();
  const [state, action] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="password">{t("auth.newPassword")}</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm">{t("auth.confirmPassword")}</label>
        <input className="input" id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <FormMessage state={state} />
      <SubmitButton>{t("auth.updatePassword")}</SubmitButton>
    </form>
  );
}
