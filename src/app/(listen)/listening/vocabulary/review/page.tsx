import Link from "next/link";
import { requireReady } from "@/lib/auth";
import Flashcards from "@/components/listening/Flashcards";
import { loadSaved } from "@/lib/listening/vocab";

export const metadata = { title: "Flashcards" };

export default async function Review() {
  const { supabase, user } = await requireReady("/listening/vocabulary/review");
  const due = (await loadSaved(supabase, user.id)).filter((r) => new Date(r.due_at) <= new Date()).slice(0, 30);
  return (
    <div className="la-container py-8 space-y-4">
      <p className="text-sm"><Link className="link" href="/listening/vocabulary">← My Vocabulary</Link></p>
      <h1 className="text-center text-3xl font-extrabold">Flashcards</h1>
      <p className="text-center muted">Say the meaning to yourself, then flip the card. Words you know come back later; words you miss come back soon.</p>
      <Flashcards cards={due} />
    </div>
  );
}
