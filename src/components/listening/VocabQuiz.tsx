"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { SavedRow } from "@/components/listening/SavedWords";

function shuffle<T>(a: T[]): T[] { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }

export default function VocabQuiz({ words }: { words: SavedRow[] }) {
  const qs = useMemo(() => shuffle(words).slice(0, 10).map((w) => ({ w, options: shuffle([w, ...shuffle(words.filter((o) => o.vocab_id !== w.vocab_id)).slice(0, 3)]) })), [words]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  if (words.length < 4) return <div className="la-card">Save at least 4 words to start a quiz. <Link className="link" href="/listening/explore">Find a lesson</Link></div>;
  if (i >= qs.length) return <div className="la-card text-center space-y-2"><p className="text-3xl font-extrabold">{score} / {qs.length}</p><p className="muted">Practice quizzes don&apos;t change your points.</p><button type="button" className="la-btn la-btn-primary" onClick={() => location.reload()}>New quiz</button></div>;
  const q = qs[i];
  return (
    <div className="la-card mx-auto max-w-xl space-y-3">
      <p className="text-sm muted">Question {i + 1} of {qs.length} · Score {score}</p>
      <p className="text-lg font-bold">Which word means: “{q.w.definition}”?</p>
      {q.options.map((o) => {
        const cls = pick == null ? "" : o.vocab_id === q.w.vocab_id ? "ok" : pick === o.vocab_id ? "bad" : "";
        return (
          <button key={o.vocab_id} type="button" disabled={pick != null} className={`la-option w-full text-left ${cls}`}
            onClick={() => { setPick(o.vocab_id); if (o.vocab_id === q.w.vocab_id) setScore((s) => s + 1); }}>{o.word}</button>
        );
      })}
      {pick != null && (
        <div className="space-y-2">
          <p className="la-feedback">{q.w.word}: {q.w.uzbek}{q.w.example ? ` — “${q.w.example}”` : ""}</p>
          <button type="button" className="la-btn la-btn-primary" onClick={() => { setPick(null); setI((x) => x + 1); }}>Next</button>
        </div>
      )}
    </div>
  );
}
