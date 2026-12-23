"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { QUESTION_TYPES } from "@/lib/listening/types";

const id = z.coerce.number().int().positive();
type Res = { ok: true; id?: number; message?: string } | { ok: false; error: string };

function clean(message: string): string {
  if (/^[A-Z][^\n]{3,160}\.$/.test(message) && !/violates|syntax|column|relation|function|constraint/i.test(message)) return message;
  if (/duplicate key.*slug/i.test(message)) return "Another lesson already uses this web address (slug). Change the slug.";
  if (/check constraint/i.test(message)) return "One of the fields has a value the database does not accept. Check the level, length, type and text lengths.";
  return "Something went wrong. Please try again.";
}

const choice = z.object({ id: z.string().min(1).max(40), text: z.string().max(600) });
const question = z.object({
  id: z.coerce.number().int().positive().optional().nullable(),
  type: z.enum(QUESTION_TYPES),
  prompt: z.string().trim().min(1).max(2000),
  section: z.number().int().min(0).nullable().optional(),
  points: z.number().positive().max(20).default(1),
  data: z.object({
    options: z.array(choice).max(30).optional(), multi: z.boolean().optional(), pick: z.number().int().min(1).max(10).optional(),
    mode: z.enum(["tf", "tfng"]).optional(), statements: z.array(choice).max(30).optional(), items: z.array(choice).max(40).optional(),
    events: z.array(choice).max(20).optional(), text: z.string().max(6000).optional(), title: z.string().max(200).optional(),
    word_bank: z.array(z.string().max(60)).max(40).optional(), max_words: z.number().int().min(1).max(10).optional(),
    start: z.number().min(0).optional(), end: z.number().min(0).optional(), hint: z.string().max(300).optional(),
  }).passthrough(),
  answer: z.record(z.string(), z.unknown()),
  explanation: z.string().max(2000).default(""),
  case_sensitive: z.boolean().default(false),
});
const vocab = z.object({
  word: z.string().trim().min(1).max(80), pos: z.string().max(30).default(""), definition: z.string().max(400).default(""),
  uzbek: z.string().max(200).default(""), example: z.string().max(400).default(""), ipa: z.string().max(80).default(""),
  collocations: z.array(z.string().max(80)).max(10).default([]), cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).nullable().optional(),
  approved: z.boolean().default(false),
});
const seg = z.object({ start: z.number().min(0), end: z.number().min(0), speaker: z.string().max(20).optional(), text: z.string().max(2000) });
const lesson = z.object({
  id: id.optional().nullable(),
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/, "Slug: 3–80 lowercase letters, numbers and hyphens."),
  title: z.string().trim().min(3).max(160), summary: z.string().max(600).default(""),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]), duration_band: z.enum(["short", "medium", "long", "extended"]),
  duration_sec: z.number().int().min(0).max(7200),
  content_type: z.enum(["conversation", "interview", "story", "podcast", "news", "documentary", "lecture", "debate", "monologue", "dictation", "exam"]),
  accent: z.enum(["british", "american", "australian", "canadian", "irish", "scottish", "new_zealand", "south_african", "international", "mixed"]),
  exam: z.enum(["ielts", "b1_preliminary", "b2_first", "c1_advanced", "c2_proficiency"]).nullable().optional(),
  difficulty: z.number().int().min(1).max(5), featured: z.boolean().default(false), ai_generated: z.boolean().optional(),
  speakers: z.array(z.object({ id: z.string().max(10), name: z.string().max(60), role: z.string().max(80).optional(), accent: z.string().max(30).optional() })).max(10),
  media: z.object({
    kind: z.enum(["audio", "video", "embed"]).optional(), url: z.string().max(500).optional(), synthetic: z.boolean().optional(),
    credit: z.string().max(300).optional(), license: z.string().max(200).optional(), source_url: z.string().max(500).optional(), voices: z.string().max(200).optional(),
  }),
  cues: z.array(z.object({ start: z.number(), end: z.number(), speaker: z.string().max(20).optional() })).max(800),
  transcript: z.array(seg).max(800),
  sections: z.array(z.object({ title: z.string().max(120), start: z.number().min(0), end: z.number().min(0) })).max(20),
  pre_listening: z.record(z.string(), z.unknown()), post_listening: z.record(z.string(), z.unknown()),
  settings: z.object({
    transcript: z.enum(["before", "after", "teacher", "hidden"]), exam_max_plays: z.number().int().min(1).max(5),
    exam_allow_pause: z.boolean(), time_limit_sec: z.number().int().min(60).max(7200).nullable().optional(), auto_submit: z.boolean().optional(),
  }),
  categories: z.array(z.string().max(40)).max(10),
  questions: z.array(question).max(60),
  vocab: z.array(vocab).max(60),
});
export type LessonInput = Omit<z.input<typeof lesson>, "id" | "questions"> & { id?: number | null; questions: (Omit<z.input<typeof lesson>["questions"][number], "id"> & { id?: number | null })[] };

function mediaOk(url: string | undefined, kind: string | undefined): boolean {
  if (!url) return true;
  if (url.startsWith("/listening/audio/")) return /^\/listening\/audio\/[a-z0-9-]+\.mp3$/.test(url);
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (kind === "embed") return /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com)$/.test(u.hostname);
    return u.hostname.endsWith(".supabase.co");
  } catch { return false; }
}

export async function saveLesson(input: LessonInput): Promise<Res> {
  const p = lesson.safeParse(input);
  if (!p.success) {
    const i = p.error.issues[0];
    return { ok: false, error: `Check “${i.path.join(" → ")}”: ${i.message}` };
  }
  if (!mediaOk(p.data.media.url, p.data.media.kind)) return { ok: false, error: "Media must be an uploaded file, a built-in lesson file, or a YouTube/Vimeo link for embedded video." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach");
  const { data, error } = await supabase.rpc("listening_save_lesson", { p: { ...p.data, exam: p.data.exam ?? "" } });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/listening", "layout");
  return { ok: true, id: Number(data), message: "Saved." };
}

export async function setQa(lessonId: number, qa: Record<string, boolean>): Promise<Res> {
  const p = z.object({ l: id, qa: z.record(z.string(), z.boolean()) }).safeParse({ l: lessonId, qa });
  if (!p.success) return { ok: false, error: "Invalid checklist." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach");
  const { error } = await supabase.rpc("listening_set_qa", { p_lesson: p.data.l, p_qa: p.data.qa });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath(`/listening/teach/lesson/${p.data.l}`);
  return { ok: true, message: "Checklist saved." };
}

export async function setStatus(lessonId: number, status: string): Promise<Res> {
  const p = z.object({ l: id, s: z.enum(["draft", "review", "published", "archived"]) }).safeParse({ l: lessonId, s: status });
  if (!p.success) return { ok: false, error: "Unknown status." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach");
  const { error } = await supabase.rpc("listening_set_status", { p_lesson: p.data.l, p_status: p.data.s });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/listening", "layout");
  return { ok: true, message: `Status changed to ${p.data.s}.` };
}

export async function duplicateLesson(lessonId: number): Promise<Res> {
  const p = id.safeParse(lessonId);
  if (!p.success) return { ok: false, error: "Unknown lesson." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach");
  const { data, error } = await supabase.rpc("listening_duplicate_lesson", { p_lesson: p.data });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/listening/teach");
  return { ok: true, id: Number(data) };
}

export async function createClass(_: unknown, fd: FormData): Promise<Res> {
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Class name: 2–80 characters." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach/classes");
  const { data, error } = await supabase.rpc("listening_create_class", { p_name: name });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/listening/teach/classes");
  return { ok: true, id: (data as { id: number }).id, message: `Class created. Join code: ${(data as { join_code: string }).join_code}` };
}

export async function removeMember(classId: number, userId: string): Promise<Res> {
  const p = z.object({ c: id, u: z.string().uuid() }).safeParse({ c: classId, u: userId });
  if (!p.success) return { ok: false, error: "Invalid." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach/classes");
  const { error } = await supabase.rpc("listening_leave_class", { p_class: p.data.c, p_user: p.data.u });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath(`/listening/teach/classes/${p.data.c}`);
  return { ok: true };
}

export async function assignLesson(_: unknown, fd: FormData): Promise<Res> {
  const p = z.object({
    class_id: id, lesson_id: id, mode: z.enum(["practice", "exam", "intensive"]),
    due: z.string().max(40).optional(), note: z.string().max(500).default(""),
  }).safeParse({ class_id: fd.get("class_id"), lesson_id: fd.get("lesson_id"), mode: fd.get("mode"), due: fd.get("due") || undefined, note: fd.get("note") ?? "" });
  if (!p.success) return { ok: false, error: "Choose a lesson and a mode." };
  // The date picker gives local Uzbekistan time; store it with the +05:00 offset.
  const due = p.data.due ? new Date(`${p.data.due}:00+05:00`) : null;
  if (due && Number.isNaN(due.getTime())) return { ok: false, error: "The due date could not be read." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach/classes");
  const { error } = await supabase.rpc("listening_assign", { p_class: p.data.class_id, p_lesson: p.data.lesson_id, p_mode: p.data.mode, p_due: due?.toISOString() ?? null, p_note: p.data.note });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath(`/listening/teach/classes/${p.data.class_id}`);
  return { ok: true, message: "Assigned. Students in the class have been notified." };
}

export async function deleteAssignment(assignmentId: number, classId: number): Promise<Res> {
  const p = id.safeParse(assignmentId);
  if (!p.success) return { ok: false, error: "Invalid." };
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach/classes");
  const { error } = await supabase.rpc("listening_delete_assignment", { p_id: p.data });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath(`/listening/teach/classes/${classId}`);
  return { ok: true };
}

export async function giveFeedback(_: unknown, fd: FormData): Promise<Res> {
  const p = z.object({ attempt: id, body: z.string().trim().min(1).max(2000) }).safeParse({ attempt: fd.get("attempt"), body: fd.get("body") });
  if (!p.success) return { ok: false, error: "Write 1–2000 characters." };
  const { supabase } = await requireRole(["teacher", "admin"], `/listening/attempt/${fd.get("attempt")}`);
  const { error } = await supabase.rpc("listening_give_feedback", { p_attempt: p.data.attempt, p_body: p.data.body });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath(`/listening/attempt/${p.data.attempt}`);
  return { ok: true, message: "Feedback sent. The student has been notified." };
}
