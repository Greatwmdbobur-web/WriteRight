"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { BUILTIN_LESSONS } from "@/lib/listening/builtin";

const ALL_QA = { level: true, duration: true, audio: true, transcript: true, relevance: true, distractors: true, key: true, explanations: true, vocabulary: true, rights: true };

/** Installs or updates the original built-in lessons. The admin who presses the button owns and publishes them. */
export async function installBuiltIn(_: unknown, fd: FormData): Promise<{ ok: boolean; message?: string; error?: string }> {
  const { supabase } = await requireRole(["admin"], "/listening/admin");
  const publish = fd.get("publish") === "on";
  let created = 0, updated = 0, published = 0;
  const errors: string[] = [];
  for (const raw of BUILTIN_LESSONS) {
    const lesson = raw as { slug: string; title: string; questions: { id?: number; prompt: string }[] };
    const { data: existing } = await supabase.from("listening_lessons").select("id").eq("slug", lesson.slug).maybeSingle();
    let questions = lesson.questions;
    if (existing) {
      // Keep question ids (and so students' results) when the lesson is updated.
      const { data: qs } = await supabase.from("listening_questions").select("id,position").eq("lesson_id", existing.id).order("position");
      questions = lesson.questions.map((q, i) => ({ ...q, id: qs?.[i]?.id }));
    }
    const { data: id, error } = await supabase.rpc("listening_save_lesson", { p: { ...lesson, questions, id: existing?.id ?? null } });
    if (error || !id) { errors.push(`${lesson.title}: ${error?.message ?? "not saved"}`); continue; }
    if (existing) updated++; else created++;
    if (publish) {
      const qa = await supabase.rpc("listening_set_qa", { p_lesson: id, p_qa: ALL_QA });
      const st = qa.error ? qa : await supabase.rpc("listening_set_status", { p_lesson: id, p_status: "published" });
      if (st.error) errors.push(`${lesson.title}: ${st.error.message}`); else published++;
    }
  }
  revalidatePath("/listening", "layout");
  if (errors.length) return { ok: false, error: `${created} added, ${updated} updated, ${published} published. Problems: ${errors.join("; ")}` };
  return { ok: true, message: `${created} added, ${updated} updated${publish ? `, ${published} published` : ""}.` };
}
