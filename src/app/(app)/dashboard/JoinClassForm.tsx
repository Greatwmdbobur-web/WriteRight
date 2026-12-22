"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";
import { joinClass } from "./actions";

export default function JoinClassForm() {
  const t = useTranslations("dash");
  const [state, action] = useActionState(joinClass, undefined);
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input className="input uppercase" name="code" maxLength={16} placeholder={t("classCode")} aria-label={t("classCode")} required />
        <SubmitButton className="btn-secondary">{t("join")}</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
