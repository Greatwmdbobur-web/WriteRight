"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createInvite } from "./actions";
import SubmitButton from "@/components/SubmitButton";

export default function InviteForm({ roles }: { roles: ("student" | "teacher" | "admin")[] }) {
  const t = useTranslations("admin");
  const [state, action] = useActionState(createInvite, undefined);
  const roleLabel = { student: t("student"), teacher: t("teacherRole"), admin: t("adminRole") };
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="email">{t("emailOptional")}</label>
        <input className="input" id="email" name="email" type="email" />
      </div>
      <div>
        <label className="label" htmlFor="role">{t("role")}</label>
        <select className="input" id="role" name="role" defaultValue="student">
          {roles.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
        </select>
      </div>
      <SubmitButton className="btn-primary">{t("create")}</SubmitButton>
      <div className="sm:col-span-4">
        <label className="label" htmlFor="note">{t("note")}</label>
        <input className="input" id="note" name="note" maxLength={200} />
      </div>
      {state?.error && <p role="alert" className="text-sm text-red-700 sm:col-span-4">{state.error}</p>}
      {state?.code && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800 sm:col-span-4">
          {t("code")}: <strong className="font-mono">{state.code}</strong>
        </p>
      )}
    </form>
  );
}
