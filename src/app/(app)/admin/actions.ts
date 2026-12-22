"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { formToObject, inviteSchema } from "@/lib/validation";
import type { FormState } from "@/components/FormMessage";

export async function createInvite(_: FormState, fd: FormData): Promise<FormState & { code?: string }> {
  const { supabase, user } = await requireRole(["admin"], "/admin");
  const t = await getTranslations("errors");
  const parsed = inviteSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: t("invalid") };
  const { data, error } = await supabase
    .from("invites")
    .insert({ email: parsed.data.email || null, role: parsed.data.role, note: parsed.data.note || null, created_by: user.id })
    .select("code")
    .single();
  if (error) return { error: t("generic") };
  revalidatePath("/admin");
  return { ok: true, message: data.code, code: data.code };
}
