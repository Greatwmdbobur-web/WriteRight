"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { BUILTIN_LESSONS } from "@/lib/listening/builtin";

const ALL_QA = { level: true, duration: true, audio: true, transcript: true, relevance: true, distractors: true, key: true, explanations: true, vocabulary: true, rights: true };

/** The first built-in lessons, which the admin has already reviewed. Every other built-in lesson was written with AI help
 *  and is installed as "review" until a teacher approves it with publishReviewed(). */
const REVIEWED = new Set([
  "a1-at-the-cafe", "a1-my-family-photo", "a2-lost-bag", "a2-dictation-a-busy-morning", "b1-city-beekeeper", "b1-the-wrong-train",
  "b2-debate-homework", "b2-why-we-put-things-off", "c1-lecture-urban-heat", "c2-panel-memory-witness", "ielts-practice-test-1",
]);
const BUILTIN_SLUGS = BUILTIN_LESSONS.map((l) => (l as { slug: string }).slug);

type Result = { ok: boolean; message?: string; error?: string };

/** Installs or updates the built-in lessons. Reviewed ones can be published at once; new ones go to "Under review". */
export async function installBuiltIn(_: unknown, fd: FormData): Promise<Result> {
  const { supabase } = await requireRole(["admin"], "/listening/admin");
  const publish = fd.get("publish") === "on";
  let created = 0, updated = 0, published = 0, review = 0;
  const errors: string[] = [];
  const { data: rows } = await supabase.from("listening_lessons").select("id,slug,status").in("slug", BUILTIN_SLUGS);
  const bySlug = new Map((rows ?? []).map((r) => [r.slug as string, r as { id: number; status: string }]));
  for (const raw of BUILTIN_LESSONS) {
    const lesson = raw as { slug: string; title: string; questions: { id?: number; prompt: string }[] };
    const existing = bySlug.get(lesson.slug);
    const reviewed = REVIEWED.has(lesson.slug);
    let questions = lesson.questions;
    if (existing) {
      // Keep question ids (and so students' results) when the lesson is updated.
      const { data: qs } = await supabase.from("listening_questions").select("id,position").eq("lesson_id", existing.id).order("position");
      questions = lesson.questions.map((q, i) => ({ ...q, id: qs?.[i]?.id }));
    }
    const { data: id, error } = await supabase.rpc("listening_save_lesson", { p: { ...lesson, questions, ai_generated: !reviewed, id: existing?.id ?? null } });
    if (error || !id) { errors.push(`${lesson.title}: ${error?.message ?? "not saved"}`); continue; }
    if (existing) updated++; else created++;
    if (reviewed && publish) {
      const qa = await supabase.rpc("listening_set_qa", { p_lesson: id, p_qa: ALL_QA });
      const st = qa.error ? qa : await supabase.rpc("listening_set_status", { p_lesson: id, p_status: "published" });
      if (st.error) errors.push(`${lesson.title}: ${st.error.message}`); else published++;
    } else if (!reviewed && (!existing || existing.status === "draft")) {
      const st = await supabase.rpc("listening_set_status", { p_lesson: id, p_status: "review" });
      if (st.error) errors.push(`${lesson.title}: ${st.error.message}`); else review++;
    }
  }
  revalidatePath("/listening", "layout");
  const summary = `${created} added, ${updated} updated${publish ? `, ${published} published` : ""}, ${review} sent to "Under review".`;
  if (errors.length) return { ok: false, error: `${summary} Problems: ${errors.join("; ")}` };
  return { ok: true, message: summary };
}

/** Publishes the built-in lessons that wait in "Under review". The admin's press is the teacher's approval. */
export async function publishReviewed(_: unknown, fd: FormData): Promise<Result> {
  const { supabase } = await requireRole(["admin"], "/listening/admin");
  const level = String(fd.get("level") ?? "");
  let q = supabase.from("listening_lessons").select("id,title").eq("status", "review").in("slug", BUILTIN_SLUGS);
  if (level) q = q.eq("level", level);
  const { data: rows, error } = await q;
  if (error) return { ok: false, error: error.message };
  let published = 0;
  const errors: string[] = [];
  for (const r of rows ?? []) {
    const qa = await supabase.rpc("listening_set_qa", { p_lesson: r.id, p_qa: ALL_QA });
    const st = qa.error ? qa : await supabase.rpc("listening_set_status", { p_lesson: r.id, p_status: "published" });
    if (st.error) errors.push(`${r.title}: ${st.error.message}`); else published++;
  }
  revalidatePath("/listening", "layout");
  if (errors.length) return { ok: false, error: `${published} published. Problems: ${errors.join("; ")}` };
  return { ok: true, message: published ? `${published} lessons published.` : "Nothing is waiting for review." };
}
