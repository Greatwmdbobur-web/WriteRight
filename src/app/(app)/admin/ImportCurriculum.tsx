"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { importCurriculum } from "./curriculum";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export default function ImportCurriculum() {
  const t = useTranslations("admin");
  const [state, action] = useActionState(importCurriculum, undefined);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-slate-600">{t("importHint")}</p>
      <FormMessage state={state} />
      <SubmitButton className="btn-secondary">{t("importButton")}</SubmitButton>
    </form>
  );
}
