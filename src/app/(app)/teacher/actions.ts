"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import type { FormState } from "@/components/FormMessage";

export async function createClass(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await requireRole(["teacher", "admin"], "/teacher");
  const t = await getTranslations("errors");
  const name = z.string().trim().min(1).max(80).safeParse(fd.get("name"));
  if (!name.success) return { error: t("invalid") };
  const { error } = await supabase.from("classes").insert({ name: name.data, teacher_id: user.id });
  if (error) return { error: t("generic") };
  revalidatePath("/teacher");
  return { ok: true };
}

export async function inviteToClass(_: FormState, fd: FormData): Promise<FormState & { code?: string }> {
  const { supabase, user } = await requireRole(["teacher", "admin"], "/teacher");
  const t = await getTranslations("errors");
  const parsed = z.object({
    class_id: z.uuid(),
    email: z.email().max(254).transform((v) => v.toLowerCase()).optional().or(z.literal("")),
  }).safeParse({ class_id: fd.get("class_id"), email: fd.get("email") ?? "" });
  if (!parsed.success) return { error: t("invalid") };
  const { data, error } = await supabase
    .from("invites")
    .insert({ class_id: parsed.data.class_id, email: parsed.data.email || null, role: "student", created_by: user.id })
    .select("code")
    .single();
  if (error) return { error: t("generic") };
  revalidatePath("/teacher");
  return { ok: true, code: data.code };
}
