import type { SupabaseClient } from "@supabase/supabase-js";
import type { LessonInput } from "./actions";
import type { Lesson } from "@/lib/listening/types";

/** Everything the editor needs for one lesson, including answer keys (staff can read them). */
export async function loadLessonInput(supabase: SupabaseClient, id: number): Promise<{ input: LessonInput; lesson: Lesson } | null> {
  const { data: l } = await supabase.from("listening_lessons").select("*").eq("id", id).maybeSingle<Lesson>();
  if (!l) return null;
  const [{ data: qs }, { data: v }, { data: tr }, { data: c }] = await Promise.all([
    supabase.from("listening_questions").select("*, listening_answer_keys(answer,explanation,case_sensitive)").eq("lesson_id", id).order("position").order("id"),
    supabase.from("listening_vocab").select("*").eq("lesson_id", id).order("position"),
    supabase.from("listening_transcripts").select("segments").eq("lesson_id", id).maybeSingle(),
    supabase.from("listening_lesson_categories").select("category").eq("lesson_id", id),
  ]);
  const input: LessonInput = {
    id: l.id, slug: l.slug, title: l.title, summary: l.summary, level: l.level, duration_band: l.duration_band, duration_sec: l.duration_sec,
    content_type: l.content_type, accent: l.accent, exam: l.exam, difficulty: l.difficulty, featured: l.featured, ai_generated: l.ai_generated,
    speakers: l.speakers ?? [], media: l.media ?? {}, cues: l.cues ?? [], transcript: (tr?.segments as LessonInput["transcript"]) ?? [],
    sections: l.sections ?? [], pre_listening: l.pre_listening ?? {}, post_listening: l.post_listening ?? {},
    settings: { transcript: l.settings?.transcript ?? "after", exam_max_plays: l.settings?.exam_max_plays ?? 2, exam_allow_pause: l.settings?.exam_allow_pause ?? false, time_limit_sec: l.settings?.time_limit_sec ?? null },
    categories: (c ?? []).map((x) => x.category),
    questions: (qs ?? []).map((q) => {
      const k = (Array.isArray(q.listening_answer_keys) ? q.listening_answer_keys[0] : q.listening_answer_keys) as { answer: Record<string, unknown>; explanation: string; case_sensitive: boolean } | null;
      return { id: q.id, type: q.type, prompt: q.prompt, section: q.section, points: Number(q.points), data: q.data, answer: k?.answer ?? {}, explanation: k?.explanation ?? "", case_sensitive: k?.case_sensitive ?? false };
    }),
    vocab: (v ?? []).map((x) => ({ word: x.word, pos: x.pos, definition: x.definition, uzbek: x.uzbek, example: x.example, ipa: x.ipa, collocations: x.collocations ?? [], cefr: x.cefr, approved: x.approved })),
  };
  return { input, lesson: l };
}
