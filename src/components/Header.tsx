import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import NavLink from "@/components/NavLink";

function Logo({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#0b8588" />
        <path d="M8 21.5 13 9l3 8 3-8 5 12.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="3" fill="#f0a800" />
      </svg>
      <span className="text-xl font-bold tracking-tight text-ink">{name}</span>
    </span>
  );
}

export default async function Header() {
  const t = await getTranslations("common");
  let role: string | null = null;
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      signedIn = true;
      const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      role = data?.role ?? null;
    }
  } catch {
    // Supabase not configured yet: show the public header.
  }
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 text-[16px]">
        <Link href={signedIn ? "/dashboard" : "/"} className="no-underline"><Logo name={t("appName")} /></Link>
        {signedIn && (
          <div className="flex flex-wrap items-center gap-5">
            <NavLink href="/dashboard">{t("dashboard")}</NavLink>
            <NavLink href="/learn">{t("learn")}</NavLink>
            <NavLink href="/write">{t("write")}</NavLink>
            <NavLink href="/submissions">{t("submissions")}</NavLink>
            {(role === "teacher" || role === "admin") && <NavLink href="/teacher">{t("teacher")}</NavLink>}
            {role === "admin" && <NavLink href="/admin">{t("admin")}</NavLink>}
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <LanguageSwitcher />
          {signedIn ? (
            <>
              <NavLink href="/settings">{t("settings")}</NavLink>
              <form action="/auth/signout" method="post">
                <button className="text-slate-600 hover:text-ink">{t("signOut")}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-slate-700 no-underline hover:text-ink">{t("signIn")}</Link>
              <Link href="/signup" className="btn-primary no-underline">{t("signUp")}</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
