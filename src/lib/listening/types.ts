// Listening Academy: shared types and labels.

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<Level, { name: string; blurb: string; minutes: string }> = {
  A1: { name: "Beginner", blurb: "Slow, clear speech about greetings, family, food and daily routines.", minutes: "1–3 min" },
  A2: { name: "Elementary", blurb: "Everyday situations: travel, shopping, work and simple problems.", minutes: "2–5 min" },
  B1: { name: "Intermediate", blurb: "Natural conversations, stories and interviews at a steady pace.", minutes: "3–8 min" },
  B2: { name: "Upper Intermediate", blurb: "Debates, podcasts and opinions with implied meaning.", minutes: "5–12 min" },
  C1: { name: "Advanced", blurb: "Academic lectures and complex discussions at natural speed.", minutes: "8–20 min" },
  C2: { name: "Proficiency", blurb: "Nuanced expert talk, subtle attitudes and abstract ideas.", minutes: "10–30 min" },
};

export const BANDS = ["short", "medium", "long", "extended"] as const;
export type Band = (typeof BANDS)[number];
export const BAND_INFO: Record<Band, { name: string; range: string; purpose: string; icon: string }> = {
  short: { name: "Short Listening", range: "1–3 min", purpose: "Daily practice, quick comprehension and listening accuracy.", icon: "⚡" },
  medium: { name: "Medium Listening", range: "4–7 min", purpose: "Follow conversations and pick out important information.", icon: "🎧" },
  long: { name: "Long Listening", range: "8–15 min", purpose: "Concentration, detailed comprehension and note-taking.", icon: "📝" },
  extended: { name: "Extended Listening", range: "15–30 min", purpose: "Lectures, critical listening and advanced note-taking.", icon: "🎓" },
};

export const CONTENT_TYPES = ["conversation", "interview", "story", "podcast", "news", "documentary", "lecture", "debate", "monologue", "dictation", "exam"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];
export const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  conversation: "Conversation", interview: "Interview", story: "Story", podcast: "Podcast", news: "News report",
  documentary: "Documentary", lecture: "Lecture", debate: "Debate", monologue: "Talk", dictation: "Dictation", exam: "Exam practice",
};

export const ACCENTS = ["british", "american", "australian", "canadian", "irish", "scottish", "new_zealand", "south_african", "international", "mixed"] as const;
export type Accent = (typeof ACCENTS)[number];
export const ACCENT_LABEL: Record<Accent, string> = {
  british: "British", american: "American", australian: "Australian", canadian: "Canadian", irish: "Irish",
  scottish: "Scottish", new_zealand: "New Zealand", south_african: "South African", international: "International", mixed: "Mixed accents",
};

export const QUESTION_TYPES = [
  "multiple_choice", "true_false_not_given", "gap_fill", "sentence_completion", "note_completion", "summary_completion",
  "matching_speakers", "matching_information", "matching_headings", "short_answer", "dictation", "ordering",
  "speaker_attitude", "number_recognition", "multiple_matching",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  multiple_choice: "Multiple choice", true_false_not_given: "True / False / Not Given", gap_fill: "Gap filling",
  sentence_completion: "Sentence completion", note_completion: "Note completion", summary_completion: "Summary completion",
  matching_speakers: "Matching speakers", matching_information: "Matching information", matching_headings: "Matching headings",
  short_answer: "Short answers", dictation: "Dictation", ordering: "Ordering events", speaker_attitude: "Speaker attitude",
  number_recognition: "Numbers and information", multiple_matching: "Multiple matching",
};

/** How each question type is graded by listening_grade() in the database. */
export function gradingKind(t: QuestionType): "choice" | "text" | "order" | "dictation" {
  if (t === "ordering") return "order";
  if (t === "dictation") return "dictation";
  if (["gap_fill", "sentence_completion", "note_completion", "summary_completion", "short_answer", "number_recognition"].includes(t)) return "text";
  return "choice";
}

export const EXAMS = ["ielts", "b1_preliminary", "b2_first", "c1_advanced", "c2_proficiency"] as const;
export type Exam = (typeof EXAMS)[number];
export const EXAM_LABEL: Record<Exam, string> = {
  ielts: "IELTS-style", b1_preliminary: "B1 Preliminary-style", b2_first: "B2 First-style",
  c1_advanced: "C1 Advanced-style", c2_proficiency: "C2 Proficiency-style",
};

export type Status = "draft" | "review" | "published" | "archived";
export const STATUS_LABEL: Record<Status, string> = { draft: "Draft", review: "Under review", published: "Published", archived: "Archived" };

export type TranscriptSetting = "before" | "after" | "teacher" | "hidden";
export const TRANSCRIPT_LABEL: Record<TranscriptSetting, string> = {
  before: "Show before and during listening",
  after: "Show after the student submits",
  teacher: "Hidden until a teacher releases it",
  hidden: "Never show to students",
};

export type Speaker = { id: string; name: string; role?: string; accent?: string };
export type Cue = { start: number; end: number; speaker?: string };
export type Segment = Cue & { text: string };
export type Section = { title: string; start: number; end: number };
export type Media = { kind?: "audio" | "video" | "embed"; url?: string; synthetic?: boolean; credit?: string; license?: string; source_url?: string; voices?: string; poster?: string };
export type Settings = { transcript?: TranscriptSetting; exam_max_plays?: number; exam_allow_pause?: boolean; time_limit_sec?: number | null; auto_submit?: boolean };
export type PreListening = { intro?: string; warmup?: string[]; prediction?: string[]; tips?: string[]; image?: string };
export type PostListening = { discussion?: string[]; speaking?: string[]; writing?: string; critical?: string[] };

export type Lesson = {
  id: number; slug: string; title: string; summary: string; level: Level; duration_band: Band; duration_sec: number;
  content_type: ContentType; accent: Accent; speakers: Speaker[]; exam: Exam | null; media: Media; cues: Cue[];
  sections: Section[]; pre_listening: PreListening; post_listening: PostListening; settings: Settings; difficulty: number;
  status: Status; qa: Record<string, boolean>; featured: boolean; ai_generated: boolean; created_by: string | null;
  published_at: string | null; created_at: string; updated_at: string;
};
export type LessonCardData = Pick<Lesson, "id" | "slug" | "title" | "summary" | "level" | "duration_band" | "duration_sec" | "content_type" | "accent" | "difficulty" | "exam" | "status" | "featured" | "media" | "created_at"> & {
  question_count: number; categories: string[]; best?: number | null;
};

export type Choice = { id: string; text: string };
export type QuestionData = {
  options?: Choice[]; multi?: boolean; pick?: number; mode?: "tf" | "tfng";
  statements?: Choice[]; items?: Choice[]; events?: Choice[]; text?: string; title?: string;
  word_bank?: string[]; max_words?: number; start?: number; end?: number; hint?: string;
  // In number_recognition / short_answer items, text is the question; here items reuse Choice.
};
export type Question = { id: number; lesson_id: number; position: number; section: number | null; type: QuestionType; prompt: string; data: QuestionData; points: number };

export type ItemResult = { ok: boolean; given?: unknown; correct?: string[]; position?: number; accuracy?: number; matched?: number; reference_words?: number };
export type QuestionResult = { earned: number; max: number; items: Record<string, ItemResult>; answer: Record<string, unknown>; explanation: string };
export type SubmitResult = {
  attempt_id: number; score: number; max: number; percent: number; results: Record<string, QuestionResult>;
  points: number; badges: string[]; streak: number; first: boolean; previous_best: number | null;
};

export type Vocab = { id: number; lesson_id: number; position: number; word: string; pos: string; definition: string; uzbek: string; example: string; ipa: string; collocations: string[]; cefr: Level | null; approved: boolean };
export type Category = { slug: string; name: string; description: string; icon: string; sort: number };

export const QA_ITEMS: { key: string; label: string }[] = [
  { key: "level", label: "The CEFR level matches the real difficulty of the recording." },
  { key: "duration", label: "The duration is realistic for the level and task." },
  { key: "audio", label: "The audio is clear." },
  { key: "transcript", label: "The transcript is accurate." },
  { key: "relevance", label: "The questions test what is actually said." },
  { key: "distractors", label: "Distractors are plausible but clearly wrong." },
  { key: "key", label: "The answer key is correct, with useful alternatives." },
  { key: "explanations", label: "Explanations help a learner understand mistakes." },
  { key: "vocabulary", label: "Vocabulary definitions and translations are accurate." },
  { key: "rights", label: "We have the right to use every part of this content." },
];

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
export function fmtMinutes(sec: number): string {
  if (sec < 60) return `${Math.max(1, Math.round(sec))} sec`;
  return `${Math.round(sec / 60)} min`;
}

/** Commonly published approximate IELTS Listening conversion (raw score out of 40). An estimate, not an official result. */
export const IELTS_BANDS: [number, number, string][] = [[39, 40, "9"], [37, 38, "8.5"], [35, 36, "8"], [32, 34, "7.5"], [30, 31, "7"], [26, 29, "6.5"], [23, 25, "6"], [18, 22, "5.5"], [16, 17, "5"], [13, 15, "4.5"], [10, 12, "4"], [8, 9, "3.5"], [6, 7, "3"], [4, 5, "2.5"]];
export function ieltsBand(correct: number): string {
  const n = Math.floor(correct);
  return IELTS_BANDS.find(([lo, hi]) => n >= lo && n <= hi)?.[2] ?? "below 2.5";
}

/** How many scored items a question holds (a gap text with 4 gaps counts as 4). */
export function countItems(q: Question): number {
  const d = q.data;
  switch (q.type) {
    case "multiple_choice": return 1;
    case "true_false_not_given": return d.statements?.length ?? 1;
    case "ordering": return d.events?.length ?? 1;
    case "dictation": return 1;
    case "gap_fill": case "sentence_completion": case "note_completion": case "summary_completion":
      return (d.text?.match(/\[\[[^\]]+\]\]/g) ?? []).length || 1;
    default: return d.items?.length ?? 1;
  }
}
