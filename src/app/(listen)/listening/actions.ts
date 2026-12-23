"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireReady } from "@/lib/auth";
import type { Segment, SubmitResult } from "@/lib/listening/types";

const id = z.coerce.number().int().positive();

function clean(message: string): string {
  // Database errors we raise ourselves are short, plain sentences; anything else gets a generic message.
  if (/^[A-Z][^\n]{3,120}\.$/.test(message) && !/violates|syntax|column|relation|function/i.test(message)) return message;
  return "Something went wrong. Please try again.";
}

export async function submitAttempt(input: { lessonId: number; mode: string; responses: Record<string, unknown>; listenedSec: number; assignmentId?: number | null }): Promise<{ ok: true; result: SubmitResult } | { ok: false; error: string }> {
  const p = z.object({
    lessonId: id, mode: z.enum(["practice", "exam", "intensive"]), responses: z.record(z.string(), z.unknown()),
    listenedSec: z.number().min(0).max(14400), assignmentId: id.nullable().optional(),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: "Your answers could not be read. Please try again." };
  if (JSON.stringify(p.data.responses).length > 90000) return { ok: false, error: "Your answers are too long." };
  const { supabase } = await requireReady("/listening");
  const { data, error } = await supabase.rpc("listening_submit", {
    p_lesson: p.data.lessonId, p_mode: p.data.mode, p_responses: p.data.responses,
    p_listened_sec: Math.round(p.data.listenedSec), p_assignment: p.data.assignmentId ?? null,
  });
  if (error) return { ok: false, error: clean(error.message) };
  revalidatePath("/listening", "layout");
  return { ok: true, result: data as SubmitResult };
}

export async function loadTranscript(lessonId: number): Promise<Segment[] | null> {
  const p = id.safeParse(lessonId);
  if (!p.success) return null;
  const { supabase } = await requireReady("/listening");
  const { data } = await supabase.from("listening_transcripts").select("segments").eq("lesson_id", p.data).maybeSingle();
  return (data?.segments as Segment[] | undefined) ?? null;
}

export async function saveProgress(lessonId: number, positionSec: number): Promise<void> {
  const p = z.object({ l: id, s: z.number().min(0).max(14400) }).safeParse({ l: lessonId, s: positionSec });
  if (!p.success) return;
  const { supabase, user } = await requireReady("/listening");
  await supabase.from("listening_progress").upsert({ user_id: user.id, lesson_id: p.data.l, position_sec: Math.round(p.data.s), updated_at: new Date().toISOString() });
}

export async function toggleBookmark(lessonId: number, on: boolean): Promise<boolean> {
  const p = id.safeParse(lessonId);
  if (!p.success) return !on;
  const { supabase, user } = await requireReady("/listening");
  const { error } = on
    ? await supabase.from("listening_bookmarks").upsert({ user_id: user.id, lesson_id: p.data })
    : await supabase.from("listening_bookmarks").delete().eq("user_id", user.id).eq("lesson_id", p.data);
  revalidatePath("/listening/profile");
  return error ? !on : on;
}

export async function saveWord(vocabId: number, on: boolean): Promise<{ ok: boolean; error?: string }> {
  const p = id.safeParse(vocabId);
  if (!p.success) return { ok: false, error: "Unknown word." };
  const { supabase, user } = await requireReady("/listening");
  const { error } = on
    ? await supabase.from("listening_saved_words").upsert({ user_id: user.id, vocab_id: p.data }, { onConflict: "user_id,vocab_id", ignoreDuplicates: true })
    : await supabase.from("listening_saved_words").delete().eq("user_id", user.id).eq("vocab_id", p.data);
  revalidatePath("/listening/vocabulary");
  return error ? { ok: false, error: clean(error.message) } : { ok: true };
}

export async function setFavourite(vocabId: number, fav: boolean): Promise<boolean> {
  const p = id.safeParse(vocabId);
  if (!p.success) return !fav;
  const { supabase, user } = await requireReady("/listening");
  const { error } = await supabase.from("listening_saved_words").update({ favourite: fav }).eq("user_id", user.id).eq("vocab_id", p.data);
  revalidatePath("/listening/vocabulary");
  return error ? !fav : fav;
}

export async function reviewWord(vocabId: number, knew: boolean): Promise<{ box: number; points: number } | { error: string }> {
  const p = id.safeParse(vocabId);
  if (!p.success) return { error: "Unknown word." };
  const { supabase } = await requireReady("/listening");
  const { data, error } = await supabase.rpc("listening_review_word", { p_vocab: p.data, p_knew: knew });
  if (error) return { error: clean(error.message) };
  return data as { box: number; points: number };
}

export async function joinClass(_: unknown, fd: FormData): Promise<{ ok?: boolean; error?: string }> {
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return { error: "Class codes have 6 letters and numbers." };
  const { supabase } = await requireReady("/listening/assignments");
  const { error } = await supabase.rpc("listening_join_class", { p_code: code });
  if (error) return { error: clean(error.message) };
  revalidatePath("/listening/assignments");
  return { ok: true };
}

export async function leaveClass(classId: number): Promise<void> {
  const p = id.safeParse(classId);
  if (!p.success) return;
  const { supabase } = await requireReady("/listening/assignments");
  await supabase.rpc("listening_leave_class", { p_class: p.data, p_user: null });
  revalidatePath("/listening/assignments");
}

export async function markAllRead(): Promise<void> {
  const { supabase, user } = await requireReady("/listening/notifications");
  await supabase.from("listening_notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/listening", "layout");
}
