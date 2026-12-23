import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import LanguageSwitcher from "@/components/LanguageSwitcher";

function Logo({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#0b8588" />
        <path d="M8 21.5 13 9l3 8 3-8 5 12.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="3" fill="#f0a800" />
      </svg>
      <span className="hidden text-xl font-bold tracking-tight text-ink sm:inline">{name}</span>
    </span>
  );
}

export default async function Header() {
  const t = await getTranslations("common");
  const tp = await getTranslations("promo");
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      signedIn = true;
    }
  } catch {
    // Supabase not configured yet: show the public header.
  }
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className={`flex items-center gap-x-3 px-3 py-3 text-[16px] sm:gap-x-6 sm:px-4 sm:py-4 ${signedIn ? "" : "mx-auto max-w-6xl"}`}>
        <Link href={signedIn ? "/dashboard" : "/"} className="no-underline"><Logo name={t("appName")} /></Link>
        <Link
          href="/listening"
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold no-underline sm:px-4 sm:text-base"
          style={{ background: "#F2A541", color: "#142B4A" }}
        >🎧 {tp("headerLink")}</Link>
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <LanguageSwitcher />
          {signedIn ? (
            <>
              <form action="/auth/signout" method="post">
                <button className="text-slate-600 hover:text-ink">{t("signOut")}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-slate-700 no-underline hover:text-ink">{t("signIn")}</Link>
              <Link href="/signup" className="btn-primary px-3 py-2 text-sm no-underline sm:px-5 sm:py-2.5 sm:text-base">{t("signUp")}</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
