"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { signIn } from "../actions";
import SubmitButton from "@/components/SubmitButton";
import FormMessage from "@/components/FormMessage";

export default function LoginForm({ next }: { next?: string }) {
  const t = useTranslations();
  const [state, action] = useActionState(signIn, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/dashboard"} />
      <div>
        <label className="label" htmlFor="email">{t("common.email")}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">{t("common.password")}</label>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton>{t("common.signIn")}</SubmitButton>
      <p className="text-right text-sm"><Link className="text-indigo-700" href="/forgot-password">{t("auth.forgot")}</Link></p>
    </form>
  );
}
