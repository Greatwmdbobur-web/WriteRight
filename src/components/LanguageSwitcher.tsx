import { getLocale } from "next-intl/server";
import { setLocale } from "@/app/(auth)/actions";

export default async function LanguageSwitcher() {
  const locale = await getLocale();
  const other = locale === "uz" ? "en" : "uz";
  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={other} />
      <button className="flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-200" aria-label="Language"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" /></svg>
        <span className="uppercase">{other}</span>
      </button>
    </form>
  );
}
