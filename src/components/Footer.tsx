import { getTranslations } from "next-intl/server";

export default async function Footer() {
  const t = await getTranslations("common");
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-slate-600">{t("disclaimer")}</p>
    </footer>
  );
}
