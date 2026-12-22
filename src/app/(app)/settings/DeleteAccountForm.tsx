"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { deleteAccount } from "./actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export default function DeleteAccountForm() {
  const t = useTranslations("settings");
  const [state, action] = useActionState(deleteAccount, undefined);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-slate-600">{t("deleteWarn")}</p>
      <label className="label" htmlFor="confirm">{t("deleteConfirm")}</label>
      <input className="input" id="confirm" name="confirm" autoComplete="off" required />
      <FormMessage state={state} />
      <SubmitButton className="btn-danger">{t("deleteButton")}</SubmitButton>
    </form>
  );
}
