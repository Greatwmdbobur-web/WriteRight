import Link from "next/link";
import { requireReady } from "@/lib/auth";
import VocabQuiz from "@/components/listening/VocabQuiz";
import { loadSaved } from "@/lib/listening/vocab";

export const metadata = { title: "Vocabulary quiz" };

export default async function Quiz() {
  const { supabase, user } = await requireReady("/listening/vocabulary/quiz");
  const words = await loadSaved(supabase, user.id);
  return (
    <div className="la-container py-8 space-y-4">
      <p className="text-sm"><Link className="link" href="/listening/vocabulary">← My Vocabulary</Link></p>
      <h1 className="text-center text-3xl font-extrabold">Vocabulary quiz</h1>
      <VocabQuiz words={words} />
    </div>
  );
}
