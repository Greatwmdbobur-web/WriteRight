"use client";
import { useState, useTransition } from "react";
import { saveWord } from "@/app/(listen)/listening/actions";
import type { Vocab } from "@/lib/listening/types";

export function speak(text: string, accent: "en-GB" | "en-US" = "en-GB") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = accent;
  u.rate = 0.9;
  const v = window.speechSynthesis.getVoices().find((x) => x.lang === accent) ?? window.speechSynthesis.getVoices().find((x) => x.lang.startsWith("en"));
  if (v) u.voice = v;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

export default function VocabList({ words, saved, accent }: { words: Vocab[]; saved: number[]; accent: "en-GB" | "en-US" }) {
  const [mine, setMine] = useState(new Set(saved));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!words.length) return null;
  function toggle(w: Vocab) {
    const on = !mine.has(w.id);
    start(async () => {
      const r = await saveWord(w.id, on);
      if (r.ok) {
        const n = new Set(mine);
        if (on) n.add(w.id); else n.delete(w.id);
        setMine(n);
        setMsg(on ? `“${w.word}” saved to My Vocabulary.` : `“${w.word}” removed.`);
      } else setMsg(r.error ?? "Could not save the word.");
    });
  }
  return (
    <div>
      <ul className="grid gap-3 md:grid-cols-2">
        {words.map((w) => (
          <li key={w.id} className="la-card la-card-tight space-y-1">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold">{w.word} <span className="text-sm font-semibold muted">{w.pos}{w.ipa ? ` · ${w.ipa}` : ""}</span></p>
              </div>
              {w.cefr && <span className={`la-level la-level-${w.cefr}`} style={{ minWidth: 32, height: 22, fontSize: 12 }}>{w.cefr}</span>}
              <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => speak(w.word, accent)} aria-label={`Hear “${w.word}”`}>🔊</button>
              <button type="button" className={`la-btn la-btn-sm ${mine.has(w.id) ? "la-btn-primary" : "la-btn-secondary"}`} onClick={() => toggle(w)} disabled={pending} aria-pressed={mine.has(w.id)}>
                {mine.has(w.id) ? "★ Saved" : "☆ Save"}
              </button>
            </div>
            <p>{w.definition}</p>
            {w.uzbek && <p className="text-sm"><b>🇺🇿</b> {w.uzbek}</p>}
            {w.example && <p className="text-sm italic muted">“{w.example}”</p>}
            {w.collocations.length > 0 && <p className="text-sm"><b>Collocations:</b> {w.collocations.join(" · ")}</p>}
          </li>
        ))}
      </ul>
      {msg && <p role="status" className="mt-2 text-sm muted">{msg}</p>}
      <p className="mt-2 text-xs muted">🔊 uses your device&apos;s built-in voice. Vocabulary is checked and approved by a teacher.</p>
    </div>
  );
}
