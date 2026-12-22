import Link from "next/link";
import { getTranslations } from "next-intl/server";
import AuthCard from "../AuthCard";
import GoogleButton from "../GoogleButton";
import SignupForm from "./SignupForm";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const sp = await searchParams;
  const t = await getTranslations();
  const code = sp.code?.replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
  return (
    <AuthCard title={t("auth.signupTitle")}>
      <p className="text-sm text-slate-600">{t("home.inviteOnly")}</p>
      <SignupForm inviteCode={code} />
      <p className="text-center text-xs text-slate-400">{t("common.or")}</p>
      <GoogleButton />
      <p className="text-center text-sm">
        {t("auth.haveAccount")} <Link className="text-indigo-700" href="/login">{t("common.signIn")}</Link>
      </p>
    </AuthCard>
  );
}
