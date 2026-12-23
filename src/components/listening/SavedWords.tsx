"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { saveWord, setFavourite } from "@/app/(listen)/listening/actions";
import { speak } from "@/components/listening/VocabList";

export type SavedRow = { vocab_id: number; favourite: boolean; box: number; due_at: string; word: string; pos: string; definition: string; uzbek: string; example: string; ipa: string; cefr: string | null; collocations: string[]; lesson_slug: string; lesson_title: string };

export default function SavedWords({ rows }: { rows: SavedRow[] }) {
  const [list, setList] = useState(rows);
  const [tab, setTab] = useState<"all" | "fav" | "due" | "learned">("all");
  const [q, setQ] = useState("");
  const [, start] = useTransition();
  const now = Date.now();
  const shown = useMemo(() => list.filter((r) =>
    (tab === "all" || (tab === "fav" && r.favourite) || (tab === "due" && new Date(r.due_at).getTime() <= now) || (tab === "learned" && r.box >= 3)) &&
    (!q || `${r.word} ${r.definition} ${r.uzbek}`.toLowerCase().includes(q.toLowerCase()))), [list, tab, q, now]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {([["all", `All (${list.length})`], ["fav", `★ Favourites (${list.filter((r) => r.favourite).length})`], ["due", `Due for review (${list.filter((r) => new Date(r.due_at).getTime() <= now).length})`], ["learned", `Learned (${list.filter((r) => r.box >= 3).length})`]] as const).map(([k, label]) => (
          <button key={k} type="button" className={`la-pill ${tab === k ? "is-on" : ""}`} aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>
        ))}
        <label className="sr-only" htmlFor="vq">Search my words</label>
        <input id="vq" className="la-input" style={{ maxWidth: 260 }} placeholder="Search my words" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {shown.length === 0 && <div className="la-card muted">No words here. Save words from any lesson&apos;s vocabulary section.</div>}
      <ul className="grid gap-3 md:grid-cols-2">
        {shown.map((r) => (
          <li key={r.vocab_id} className="la-card la-card-tight space-y-1">
            <div className="flex items-start gap-2">
              <p className="flex-1 text-lg font-extrabold">{r.word} <span className="text-sm font-semibold muted">{r.pos}{r.ipa ? ` · ${r.ipa}` : ""}</span></p>
              <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => speak(r.word)} aria-label={`Hear “${r.word}”`}>🔊</button>
              <button type="button" className="la-btn la-btn-ghost la-btn-sm" aria-pressed={r.favourite} aria-label={r.favourite ? "Remove from favourites" : "Add to favourites"}
                onClick={() => start(async () => { const f = await setFavourite(r.vocab_id, !r.favourite); setList((l) => l.map((x) => x.vocab_id === r.vocab_id ? { ...x, favourite: f } : x)); })}>{r.favourite ? "★" : "☆"}</button>
              <button type="button" className="la-btn la-btn-danger la-btn-sm" aria-label={`Remove “${r.word}”`}
                onClick={() => start(async () => { const res = await saveWord(r.vocab_id, false); if (res.ok) setList((l) => l.filter((x) => x.vocab_id !== r.vocab_id)); })}>✕</button>
            </div>
            <p>{r.definition}</p>
            {r.uzbek && <p className="text-sm">🇺🇿 {r.uzbek}</p>}
            {r.example && <p className="text-sm italic muted">“{r.example}”</p>}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs muted">
              <span className="la-chip">Box {r.box}/5</span>
              {r.cefr && <span className="la-chip">{r.cefr}</span>}
              <Link className="link" href={`/listening/lesson/${r.lesson_slug}#la-vocab`}>{r.lesson_title}</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
