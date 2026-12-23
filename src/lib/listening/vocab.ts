import type { SupabaseClient } from "@supabase/supabase-js";
import type { SavedRow } from "@/components/listening/SavedWords";

export async function loadSaved(supabase: SupabaseClient, userId: string): Promise<SavedRow[]> {
  const { data } = await supabase
    .from("listening_saved_words")
    .select("vocab_id,favourite,box,due_at,listening_vocab(word,pos,definition,uzbek,example,ipa,cefr,collocations,listening_lessons(slug,title))")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(2000);
  type V = { word: string; pos: string; definition: string; uzbek: string; example: string; ipa: string; cefr: string | null; collocations: string[]; listening_lessons: { slug: string; title: string } | null };
  return (data ?? []).flatMap((r) => {
    const v = r.listening_vocab as unknown as V | null;
    if (!v) return [];
    return [{ vocab_id: r.vocab_id, favourite: r.favourite, box: r.box, due_at: r.due_at, word: v.word, pos: v.pos, definition: v.definition, uzbek: v.uzbek, example: v.example, ipa: v.ipa, cefr: v.cefr, collocations: v.collocations ?? [], lesson_slug: v.listening_lessons?.slug ?? "", lesson_title: v.listening_lessons?.title ?? "" }];
  });
}
