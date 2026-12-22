"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import type { FormState } from "@/components/FormMessage";

export async function joinClass(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const t = await getTranslations();
  const code = z.string().trim().min(4).max(16).regex(/^[A-Za-z0-9]+$/).safeParse(fd.get("code"));
  if (!code.success) return { error: t("errors.invalid") };
  const { data, error } = await supabase.rpc("join_class", { p_code: code.data });
  if (error) return { error: t("dash.classNotFound") };
  revalidatePath("/dashboard");
  return { ok: true, message: t("dash.joined", { name: String(data) }) };
}
