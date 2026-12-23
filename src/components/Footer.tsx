import { getTranslations } from "next-intl/server";

export default async function Footer() {
  const t = await getTranslations("common");
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-slate-600">
        <p>{t("disclaimer")}</p>
        <p className="mt-2 flex gap-4"><a href="/privacy" className="underline">Privacy policy</a><a href="/terms" className="underline">Terms of use</a></p>
      </div>
    </footer>
  );
}
