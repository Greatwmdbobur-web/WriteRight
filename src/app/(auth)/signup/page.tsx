import Link from "next/link";
import { getTranslations } from "next-intl/server";
import AuthCard from "../AuthCard";
import GoogleButton from "../GoogleButton";
import SignupForm from "./SignupForm";

export default async function SignupPage() {
  const t = await getTranslations();
  return (
    <AuthCard title={t("auth.signupTitle")}>
      <SignupForm />
      <p className="text-center text-xs text-slate-400">{t("common.or")}</p>
      <GoogleButton />
      <p className="text-center text-sm">
        {t("auth.haveAccount")} <Link className="text-indigo-700" href="/login">{t("common.signIn")}</Link>
      </p>
    </AuthCard>
  );
}
