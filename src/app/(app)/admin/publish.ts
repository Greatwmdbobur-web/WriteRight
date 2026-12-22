"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const TABLES = ["lessons", "exercises", "questions", "model_answers"] as const;

/** Publish (or hide again) all reviewed content at once. Admin only; RLS checks the role again. */
export async function setContentStatus(fd: FormData) {
  const { supabase } = await requireRole(["admin"], "/admin");
  const to = z.enum(["published", "in_review"]).safeParse(fd.get("to"));
  if (!to.success) return;
  const from = to.data === "published" ? "in_review" : "published";
  for (const table of TABLES) {
    await supabase.from(table).update({ status: to.data }).eq("status", from);
  }
  revalidatePath("/admin");
  revalidatePath("/learn");
  revalidatePath("/write");
}
