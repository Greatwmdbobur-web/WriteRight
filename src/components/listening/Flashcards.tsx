"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { reviewWord } from "@/app/(listen)/listening/actions";
import { speak } from "@/components/listening/VocabList";
import type { SavedRow } from "@/components/listening/SavedWords";

export default function Flashcards({ cards }: { cards: SavedRow[] }) {
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [stats, setStats] = useState({ knew: 0, again: 0, points: 0 });
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!cards.length) return <div className="la-card text-center"><p className="font-bold">No words are due right now. 🎉</p><p className="muted">Save more words from lessons, or come back later.</p><Link className="link" href="/listening/vocabulary">Back to My Vocabulary</Link></div>;
  if (i >= cards.length) return (
    <div className="la-card text-center space-y-2">
      <p className="text-2xl font-extrabold">Session complete</p>
      <p>You knew <b>{stats.knew}</b> and will see <b>{stats.again}</b> again soon. {stats.points > 0 && <>+{stats.points} points.</>}</p>
      <Link className="la-btn la-btn-primary" href="/listening/vocabulary">Back to My Vocabulary</Link>
    </div>
  );
  const c = cards[i];
  function answer(knew: boolean) {
    start(async () => {
      const r = await reviewWord(c.vocab_id, knew);
      if ("error" in r) { setErr(r.error); return; }
      setErr(null);
      setStats((s) => ({ knew: s.knew + (knew ? 1 : 0), again: s.again + (knew ? 0 : 1), points: s.points + r.points }));
      setFlip(false);
      setI((x) => x + 1);
    });
  }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <p className="text-center text-sm muted">Card {i + 1} of {cards.length}</p>
      <div className="la-progress"><i style={{ width: `${(100 * i) / cards.length}%` }} /></div>
      <button type="button" className="la-card w-full text-center" style={{ minHeight: 260 }} onClick={() => setFlip((f) => !f)} aria-label={flip ? "Show the word" : "Show the meaning"}>
        {!flip ? (
          <div className="flex flex-col items-center justify-center gap-3 py-8">
            <p className="text-4xl font-extrabold">{c.word}</p>
            <p className="muted">{c.pos}{c.ipa ? ` · ${c.ipa}` : ""}</p>
            <p className="text-sm muted">Tap to see the meaning</p>
          </div>
        ) : (
          <div className="space-y-2 py-4 text-left">
            <p className="text-xl font-extrabold">{c.word}</p>
            <p>{c.definition}</p>
            {c.uzbek && <p>🇺🇿 <b>{c.uzbek}</b></p>}
            {c.example && <p className="italic muted">“{c.example}”</p>}
          </div>
        )}
      </button>
      <div className="flex justify-center gap-2">
        <button type="button" className="la-btn la-btn-ghost" onClick={() => speak(c.word)}>🔊 Hear it</button>
      </div>
      {flip && (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="la-btn la-btn-danger" disabled={pending} onClick={() => answer(false)}>Again</button>
          <button type="button" className="la-btn la-btn-primary" disabled={pending} onClick={() => answer(true)}>I knew it</button>
        </div>
      )}
      {err && <p role="alert" style={{ color: "var(--la-danger)" }}>{err}</p>}
    </div>
  );
}
