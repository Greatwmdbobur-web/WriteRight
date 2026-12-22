import { getLocale } from "next-intl/server";
import { setLocale } from "@/app/(auth)/actions";

export default async function LanguageSwitcher() {
  const locale = await getLocale();
  const other = locale === "uz" ? "en" : "uz";
  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={other} />
      <button className="rounded border border-slate-300 px-2 py-1 text-xs uppercase" aria-label="Language">
        {other}
      </button>
    </form>
  );
}
