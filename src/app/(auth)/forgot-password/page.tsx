import { getTranslations } from "next-intl/server";
import AuthCard from "../AuthCard";
import ForgotForm from "./ForgotForm";

export default async function ForgotPage() {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("forgotTitle")}>
      <ForgotForm />
    </AuthCard>
  );
}
