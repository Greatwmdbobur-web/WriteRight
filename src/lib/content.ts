import type { UiLanguage } from "@/lib/types";

export type TaskCode = "ielts_t1" | "ielts_t2" | "ml_1_1" | "ml_1_2" | "ml_2";
export const TASKS: TaskCode[] = ["ml_1_1", "ml_1_2", "ml_2", "ielts_t1", "ielts_t2"];
export const TASK_EXAM: Record<TaskCode, "ielts_academic" | "multilevel"> = {
  ielts_t1: "ielts_academic", ielts_t2: "ielts_academic", ml_1_1: "multilevel", ml_1_2: "multilevel", ml_2: "multilevel",
};

/** Pick the field in the reader's language, falling back to the other one. */
export function pick(obj: Record<string, unknown> | null | undefined, base: string, locale: UiLanguage | string): string {
  if (!obj) return "";
  const first = obj[`${base}_${locale}`];
  const second = obj[`${base}_${locale === "uz" ? "en" : "uz"}`];
  return (typeof first === "string" && first) || (typeof second === "string" ? second : "");
}

/**
 * Word count used everywhere in the app. Words are runs of letters or digits;
 * hyphenated and apostrophe forms (well-known, don't, o‘zbek) count as one word.
 */
export function countWords(text: string): number {
  const m = text.match(/[\p{L}\p{N}]+(?:[-'’‘ʼ][\p{L}\p{N}]+)*/gu);
  return m ? m.length : 0;
}

export interface ExamSpec {
  task: TaskCode;
  word_min: number | null;
  word_max: number | null;
  word_target_note: string | null;
  recommended_minutes: number | null;
  section_minutes: number | null;
  title_en: string;
  title_uz: string;
}

/** Plain words about length for the editor. Multilevel never shows IELTS bands. */
export function lengthStatus(words: number, spec: ExamSpec | undefined): "short" | "ok" | "long" | "none" {
  if (!spec || (!spec.word_min && !spec.word_max)) return "none";
  if (spec.task === "ml_1_1") {
    // Official: "about 50 words"; the descriptors mention answers at half the length or less.
    return words <= 25 ? "short" : "ok";
  }
  if (spec.word_min && words < spec.word_min) return "short";
  if (spec.word_max && words > spec.word_max) return "long";
  return "ok";
}
