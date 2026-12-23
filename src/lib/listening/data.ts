import type { SupabaseClient } from "@supabase/supabase-js";
import { BANDS, LEVELS, countItems, type Category, type LessonCardData, type Question, type QuestionType } from "@/lib/listening/types";

const CARD_FIELDS =
  "id,slug,title,summary,level,duration_band,duration_sec,content_type,accent,difficulty,exam,status,featured,media,created_at,listening_lesson_categories(category),listening_questions(type,data)";

type Row = Omit<LessonCardData, "question_count" | "categories"> & {
  listening_lesson_categories: { category: string }[];
  listening_questions: Pick<Question, "type" | "data">[];
};

export type Library = (LessonCardData & { question_types: QuestionType[]; attempts: number })[];

/** Every lesson the user may see (published ones; staff also see drafts when `includeDrafts`). */
export async function loadLibrary(supabase: SupabaseClient, userId: string, includeDrafts = false): Promise<Library> {
  let q = supabase.from("listening_lessons").select(CARD_FIELDS).order("created_at", { ascending: false }).limit(1000);
  if (!includeDrafts) q = q.eq("status", "published");
  const [{ data }, { data: mine }, { data: popular }] = await Promise.all([
    q.returns<Row[]>(),
    supabase.from("listening_attempts").select("lesson_id,percent").eq("user_id", userId).limit(5000),
    supabase.rpc("listening_popularity"),
  ]);
  const best = new Map<number, number>();
  for (const a of mine ?? []) best.set(a.lesson_id, Math.max(best.get(a.lesson_id) ?? 0, Number(a.percent)));
  const pop = new Map<number, number>();
  for (const p of (popular as { lesson_id: number; n: number }[] | null) ?? []) pop.set(p.lesson_id, Number(p.n));
  return (data ?? []).map((r) => ({
    ...r,
    categories: r.listening_lesson_categories.map((c) => c.category),
    question_count: r.listening_questions.reduce((n, q) => n + countItems(q as Question), 0),
    question_types: [...new Set(r.listening_questions.map((x) => x.type))],
    best: best.has(r.id) ? best.get(r.id)! : null,
    attempts: pop.get(r.id) ?? 0,
  }));
}

export async function loadCategories(supabase: SupabaseClient): Promise<Category[]> {
  const { data } = await supabase.from("listening_categories").select("*").order("sort").returns<Category[]>();
  return data ?? [];
}

export type Filters = {
  q?: string; level?: string; band?: string; category?: string; accent?: string; type?: string; qtype?: string;
  exam?: string; status?: string; sort?: string; questions?: string;
};

export function applyFilters(lib: Library, f: Filters): Library {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  let out = lib.filter((l) => {
    if (f.level && LEVELS.includes(f.level as never) && l.level !== f.level) return false;
    if (f.band && BANDS.includes(f.band as never) && l.duration_band !== f.band) return false;
    if (f.category && !l.categories.includes(f.category)) return false;
    if (f.accent && l.accent !== f.accent) return false;
    if (f.type && l.content_type !== f.type) return false;
    if (f.qtype && !l.question_types.includes(f.qtype as QuestionType)) return false;
    if (f.exam === "any" && !l.exam) return false;
    if (f.exam && f.exam !== "any" && l.exam !== f.exam) return false;
    if (f.status === "done" && l.best == null) return false;
    if (f.status === "todo" && l.best != null) return false;
    if (f.questions === "few" && l.question_count > 10) return false;
    if (f.questions === "many" && l.question_count <= 10) return false;
    if (words.length) {
      const hay = `${l.title} ${l.summary} ${l.categories.join(" ")} ${l.content_type}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const sort = f.sort ?? "new";
  out = [...out].sort((a, b) => {
    if (sort === "popular") return b.attempts - a.attempts || b.created_at.localeCompare(a.created_at);
    if (sort === "short") return a.duration_sec - b.duration_sec;
    if (sort === "long") return b.duration_sec - a.duration_sec;
    if (sort === "level") return a.level.localeCompare(b.level) || a.duration_sec - b.duration_sec;
    return b.created_at.localeCompare(a.created_at);
  });
  return out;
}

export type Stats = {
  attempts: number; lessons: number; minutes: number; average: number; streak: number; points: number; points_week: number;
  words_saved: number; words_learned: number; words_due: number; estimated_level: string | null; daily_lesson: number | null; daily_done: boolean;
};

export async function loadStats(supabase: SupabaseClient): Promise<Stats | null> {
  const { data } = await supabase.rpc("listening_my_stats");
  return (data as Stats | null) ?? null;
}

/** Simple, explainable recommendations: next lessons near the learner's level that they haven't done,
 *  preferring weak question types and favourite categories. */
export function recommend(lib: Library, stats: Stats | null, weakTypes: string[], likedCats: string[], n = 6): Library {
  const todo = lib.filter((l) => l.best == null && !l.exam);
  const level = stats?.estimated_level;
  const idx = level ? LEVELS.indexOf(level as never) : -1;
  const target = idx >= 0 ? [LEVELS[idx], LEVELS[Math.min(idx + 1, 5)]] : stats && stats.lessons > 0 ? ["A2", "B1"] : ["A1", "A2", "B1"];
  const score = (l: Library[number]) =>
    (target.includes(l.level) ? 4 : 0) +
    l.question_types.filter((t) => weakTypes.includes(t)).length * 2 +
    (l.categories.some((c) => likedCats.includes(c)) ? 2 : 0) +
    (l.featured ? 1 : 0) + (l.duration_band === "short" ? 0.5 : 0);
  return [...todo].sort((a, b) => score(b) - score(a)).slice(0, n);
}
