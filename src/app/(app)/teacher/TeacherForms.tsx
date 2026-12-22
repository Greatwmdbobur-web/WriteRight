"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createClass, inviteToClass } from "./actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export function NewClassForm() {
  const t = useTranslations("teacher");
  const [state, action] = useActionState(createClass, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="grow">
        <label className="label" htmlFor="name">{t("newClass")}</label>
        <input className="input" id="name" name="name" maxLength={80} required />
      </div>
      <SubmitButton className="btn-primary">{t("createClass")}</SubmitButton>
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

export function ClassInviteForm({ classId }: { classId: string }) {
  const t = useTranslations();
  const [state, action] = useActionState(inviteToClass, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="class_id" value={classId} />
      <div className="grow">
        <label className="label" htmlFor={`email-${classId}`}>{t("admin.emailOptional")}</label>
        <input className="input" id={`email-${classId}`} name="email" type="email" />
      </div>
      <SubmitButton className="btn-secondary">{t("teacher.inviteStudent")}</SubmitButton>
      {state?.error && <FormMessage state={state} />}
      {state?.code && <p role="status" className="w-full text-sm text-green-800">{t("admin.code")}: <strong className="font-mono">{state.code}</strong></p>}
    </form>
  );
}
