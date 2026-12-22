import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import LanguageSwitcher from "@/components/LanguageSwitcher";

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
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3 text-sm">
        <Link href={signedIn ? "/dashboard" : "/"} className="text-base font-bold text-indigo-700">{t("appName")}</Link>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {signedIn ? (
            <>
              <Link href="/dashboard">{t("dashboard")}</Link>
              <Link href="/learn">{t("learn")}</Link>
              <Link href="/write">{t("write")}</Link>
              <Link href="/submissions">{t("submissions")}</Link>
              {(role === "teacher" || role === "admin") && <Link href="/teacher">{t("teacher")}</Link>}
              {role === "admin" && <Link href="/admin">{t("admin")}</Link>}
              <Link href="/settings">{t("settings")}</Link>
              <form action="/auth/signout" method="post">
                <button className="text-slate-600 hover:text-slate-900">{t("signOut")}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login">{t("signIn")}</Link>
              <Link href="/signup" className="btn-primary py-1.5">{t("signUp")}</Link>
            </>
          )}
          <LanguageSwitcher />
        </div>
      </nav>
    </header>
  );
}
