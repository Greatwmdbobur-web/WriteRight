"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext, siteUrl } from "@/lib/env";
import { forgotSchema, formToObject, resetSchema, signInSchema, signUpSchema } from "@/lib/validation";
import { LOCALE_COOKIE } from "@/i18n/request";
import type { FormState } from "@/components/FormMessage";

function authErrorKey(message: string | undefined, status?: number): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("database error") || m.includes("invite_required")) return "inviteRequired";
  if (m.includes("invalid login")) return "credentials";
  if (m.includes("email not confirmed")) return "emailNotConfirmed";
  if (status === 429 || m.includes("rate limit")) return "rateLimit";
  return "generic";
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const t = await getTranslations("errors");
  const parsed = signUpSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t("invalid") };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard`,
      data: {
        full_name: v.full_name,
        invite_code: v.invite_code || undefined,
        target_exam: v.target_exam || undefined,
        interface_language: v.interface_language,
      },
    },
  });
  if (error) return { error: t(authErrorKey(error.message, error.status)) };
  if (data.session) redirect("/dashboard");
  const a = await getTranslations("auth");
  return { ok: true, message: a("checkEmail") };
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const t = await getTranslations("errors");
  const parsed = signInSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t("invalid") };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: t(authErrorKey(error.message, error.status)) };
  redirect(safeNext(fd.get("next")?.toString()));
}

export async function signInWithGoogle(fd: FormData) {
  const next = safeNext(fd.get("next")?.toString());
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=generic");
  redirect(data.url);
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  const t = await getTranslations("errors");
  const parsed = forgotSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t("invalid") };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
  });
  if (error && (error.status === 429 || /rate limit/i.test(error.message))) return { error: t("rateLimit") };
  // Same answer whether or not the address has an account, so addresses cannot be probed.
  const a = await getTranslations("auth");
  return { ok: true, message: a("resetSent") };
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const t = await getTranslations("errors");
  const parsed = resetSchema.safeParse(formToObject(fd));
  if (!parsed.success) {
    const mismatch = parsed.error.issues.some((i) => i.message === "mismatch");
    return { error: t(mismatch ? "mismatch" : "invalid") };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: t("linkExpired") };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: t(authErrorKey(error.message, error.status)) };
  redirect("/dashboard");
}

export async function setLocale(fd: FormData) {
  const locale = fd.get("locale") === "en" ? "en" : "uz";
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await supabase.from("profiles").update({ interface_language: locale }).eq("id", user.id);
}
