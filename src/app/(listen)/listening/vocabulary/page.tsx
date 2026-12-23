import Link from "next/link";
import { requireReady } from "@/lib/auth";
import SavedWords from "@/components/listening/SavedWords";
import { loadSaved } from "@/lib/listening/vocab";

export const metadata = { title: "My Vocabulary" };

export default async function Vocabulary() {
  const { supabase, user } = await requireReady("/listening/vocabulary");
  const rows = await loadSaved(supabase, user.id);
  const due = rows.filter((r) => new Date(r.due_at) <= new Date()).length;
  return (
    <div className="la-container py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">My Vocabulary</h1>
          <p className="muted">Words you saved from lessons, with Uzbek translations. Review them with flashcards: each word comes back just before you are likely to forget it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/listening/vocabulary/review" className="la-btn la-btn-primary">🃏 Flashcards{due ? ` (${due} due)` : ""}</Link>
          <Link href="/listening/vocabulary/quiz" className="la-btn la-btn-secondary">❓ Vocabulary quiz</Link>
        </div>
      </header>
      <SavedWords rows={rows} />
    </div>
  );
}
