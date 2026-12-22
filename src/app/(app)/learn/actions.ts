"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

export type CheckResult = {
  graded: boolean;
  is_correct: boolean | null;
  points: number | null;
  max_points: number;
  reference: Record<string, unknown>;
  explanation_uz: string;
  explanation_en: string;
};

const answerSchema = z.union([
  z.object({ text: z.string().max(4000) }),
  z.object({ choice: z.array(z.number().int().min(0).max(50)).max(20) }),
  z.object({ order: z.array(z.number().int().min(0).max(50)).max(30) }),
  z.object({ buckets: z.array(z.array(z.number().int().min(0).max(50)).max(30)).max(10) }),
  z.object({ pairs: z.array(z.tuple([z.number().int().min(0).max(50), z.number().int().min(0).max(50)])).max(30) }),
]);

export async function checkAnswer(itemId: string, answer: unknown, seconds: number): Promise<{ result?: CheckResult; error?: string }> {
  const { supabase } = await requireUser();
  const id = z.uuid().safeParse(itemId);
  const a = answerSchema.safeParse(answer);
  if (!id.success || !a.success) return { error: "invalid" };
  const { data, error } = await supabase.rpc("submit_exercise_answer", {
    p_item: id.data,
    p_answer: a.data,
    p_seconds: Number.isFinite(seconds) ? Math.max(0, Math.min(7200, Math.round(seconds))) : null,
  });
  if (error) return { error: "generic" };
  return { result: data as CheckResult };
}

export async function completeLesson(fd: FormData) {
  const { supabase, user } = await requireUser();
  const lessonId = z.uuid().safeParse(fd.get("lesson_id"));
  const slug = z.string().max(120).safeParse(fd.get("slug"));
  if (!lessonId.success || !slug.success) return;
  await supabase
    .from("lesson_progress")
    .upsert({ user_id: user.id, lesson_id: lessonId.data, completed_at: new Date().toISOString() }, { onConflict: "user_id,lesson_id" });
  revalidatePath(`/learn/${slug.data}`);
  revalidatePath("/learn");
  revalidatePath("/dashboard");
}
