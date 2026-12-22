import Link from "next/link";
import { getTranslations } from "next-intl/server";
import AuthCard from "../AuthCard";
import GoogleButton from "../GoogleButton";
import LoginForm from "./LoginForm";
import { safeNext } from "@/lib/env";

const KNOWN = ["generic", "linkExpired", "inviteRequired", "forbidden"] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const t = await getTranslations();
  const next = safeNext(sp.next);
  const err = KNOWN.find((k) => k === sp.error);
  return (
    <AuthCard title={t("auth.loginTitle")}>
      {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t(`errors.${err}`)}</p>}
      <LoginForm next={next} />
      <p className="text-center text-xs text-slate-400">{t("common.or")}</p>
      <GoogleButton next={next} />
      <p className="text-center text-sm">
        {t("auth.noAccount")} <Link className="text-indigo-700" href="/signup">{t("common.signUp")}</Link>
      </p>
    </AuthCard>
  );
}
