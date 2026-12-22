"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { forgotPassword } from "../actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export default function ForgotForm() {
  const t = useTranslations();
  const [state, action] = useActionState(forgotPassword, undefined);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">{t("common.email")}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton>{t("auth.sendLink")}</SubmitButton>
    </form>
  );
}
