"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { profileSchema } from "@/lib/validation";
import { LOCALE_COOKIE } from "@/i18n/request";
import type { FormState } from "@/components/FormMessage";

const orNull = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : String(v));

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const t = await getTranslations();
  const band = orNull(fd.get("target_ielts_band"));
  const parsed = profileSchema.safeParse({
    full_name: fd.get("full_name"),
    target_exam: orNull(fd.get("target_exam")),
    current_cefr: orNull(fd.get("current_cefr")),
    target_cefr: orNull(fd.get("target_cefr")),
    target_ielts_band: band === null ? null : Number(band),
    interface_language: fd.get("interface_language"),
    instruction_language: fd.get("instruction_language"),
    share_with_teacher: fd.get("share_with_teacher") === "on",
  });
  if (!parsed.success) return { error: t("errors.invalid") };
  const v = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const p1 = await supabase.from("profiles").update({
    full_name: v.full_name,
    target_exam: v.target_exam,
    current_cefr: v.current_cefr,
    target_cefr: v.target_cefr,
    target_ielts_band: v.target_ielts_band,
    interface_language: v.interface_language,
  }).eq("id", user.id);
  const p2 = await supabase.from("user_preferences").update({
    instruction_language: v.instruction_language,
    share_with_teacher: v.share_with_teacher,
  }).eq("user_id", user.id);
  if (p1.error || p2.error) return { error: t("errors.generic") };
  (await cookies()).set(LOCALE_COOKIE, v.interface_language, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  return { ok: true, message: t("common.saved") };
}

export async function deleteAccount(_: FormState, fd: FormData): Promise<FormState> {
  const t = await getTranslations("errors");
  if (fd.get("confirm") !== "DELETE") return { error: t("invalid") };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // Deletes only the signed-in user's own account; every table cascades from auth.users.
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) return { error: t("generic") };
  await supabase.auth.signOut();
  redirect("/");
}
