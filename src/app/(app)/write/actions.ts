"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { countWords } from "@/lib/content";

export async function startSubmission(fd: FormData) {
  const { supabase, user } = await requireUser("/write");
  const qid = z.uuid().safeParse(fd.get("question_id"));
  const mode = z.enum(["examiner", "instructor"]).safeParse(fd.get("mode") ?? "instructor");
  if (!qid.success) redirect("/write");
  const { data: q } = await supabase
    .from("questions")
    .select("id,exam,task,spec_version,set_code,topic,question_type,instruction_en,instruction_uz,input_text,required_points,visual,time_limit_minutes")
    .eq("id", qid.data)
    .maybeSingle();
  if (!q) redirect("/write");
  // Reuse an unfinished draft for the same question instead of opening a second one.
  const { data: draft } = await supabase
    .from("writing_submissions").select("id").eq("user_id", user.id).eq("question_id", q.id).eq("status", "draft")
    .order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (draft) redirect(`/write/s/${draft.id}`);
  const { data: last } = await supabase
    .from("writing_submissions").select("id,attempt_no").eq("user_id", user.id).eq("question_id", q.id)
    .order("attempt_no", { ascending: false }).limit(1).maybeSingle();
  const { data: created, error } = await supabase
    .from("writing_submissions")
    .insert({
      user_id: user.id, question_id: q.id, exam: q.exam, task: q.task,
      mode: mode.success ? mode.data : "instructor",
      attempt_no: (last?.attempt_no ?? 0) + 1, previous_attempt_id: last?.id ?? null,
      question_snapshot: q, status: "draft",
    })
    .select("id").single();
  if (error || !created) redirect(`/write/q/${q.id}?error=1`);
  redirect(`/write/s/${created.id}`);
}

const saveSchema = z.object({
  id: z.uuid(),
  text: z.string().max(20000),
  seconds: z.number().int().min(0).max(86400),
  snapshot: z.boolean().optional(),
});

export async function saveDraft(input: z.infer<typeof saveSchema>): Promise<{ ok: boolean; savedAt?: string }> {
  const { supabase, user } = await requireUser();
  const p = saveSchema.safeParse(input);
  if (!p.success) return { ok: false };
  const words = countWords(p.data.text);
  const { error } = await supabase
    .from("writing_submissions")
    .update({ text: p.data.text, word_count: words, char_count: p.data.text.length, time_spent_seconds: p.data.seconds })
    .eq("id", p.data.id).eq("user_id", user.id).eq("status", "draft");
  if (error) return { ok: false };
  if (p.data.snapshot && p.data.text.trim()) {
    await supabase.from("submission_drafts").insert({ submission_id: p.data.id, user_id: user.id, text: p.data.text, word_count: words });
  }
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function submitWriting(input: z.infer<typeof saveSchema>): Promise<{ ok: boolean }> {
  const { supabase, user } = await requireUser();
  const p = saveSchema.safeParse(input);
  if (!p.success || !p.data.text.trim()) return { ok: false };
  const words = countWords(p.data.text);
  const { error } = await supabase
    .from("writing_submissions")
    .update({ text: p.data.text, word_count: words, char_count: p.data.text.length, time_spent_seconds: p.data.seconds, status: "submitted" })
    .eq("id", p.data.id).eq("user_id", user.id).eq("status", "draft");
  if (error) return { ok: false };
  revalidatePath("/submissions");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteDraft(fd: FormData) {
  const { supabase, user } = await requireUser();
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await supabase.from("writing_submissions").delete().eq("id", id.data).eq("user_id", user.id).eq("status", "draft");
  revalidatePath("/submissions");
  redirect("/submissions");
}
