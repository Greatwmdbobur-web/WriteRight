import Link from "next/link";
import { ACCENT_LABEL, BAND_INFO, CONTENT_TYPE_LABEL, EXAM_LABEL, fmtMinutes, type LessonCardData } from "@/lib/listening/types";

export const TYPE_EMOJI: Record<string, string> = {
  conversation: "💬", interview: "🎙️", story: "📖", podcast: "🎧", news: "📰", documentary: "🎬",
  lecture: "🏫", debate: "⚖️", monologue: "🗣️", dictation: "✍️", exam: "🎯",
};

export function LevelBadge({ level }: { level: string }) {
  return <span className={`la-level la-level-${level}`} aria-label={`CEFR level ${level}`}>{level}</span>;
}

export function Difficulty({ value }: { value: number }) {
  return (
    <span aria-label={`Difficulty ${value} of 5`} title={`Difficulty ${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} aria-hidden style={{ color: i <= value ? "var(--la-accent)" : "var(--la-border)" }}>●</span>)}
    </span>
  );
}

export default function LessonCard({ l, href }: { l: LessonCardData; href?: string }) {
  const done = l.best != null;
  return (
    <Link href={href ?? `/listening/lesson/${l.slug}`} className="la-card la-lesson" aria-label={`${l.title}, level ${l.level}, ${fmtMinutes(l.duration_sec)}`}>
      <div className={`la-lesson-art la-art-${l.level}`}>
        <span className="la-emoji" aria-hidden>{TYPE_EMOJI[l.content_type] ?? "🎧"}</span>
        <div className="flex flex-wrap items-center gap-2">
          <LevelBadge level={l.level} />
          <span className="la-chip" style={{ background: "rgba(255,255,255,.18)", color: "#fff", borderColor: "transparent" }}>{BAND_INFO[l.duration_band].name.replace(" Listening", "")}</span>
          {l.status !== "published" && <span className="la-chip la-chip-amber">{l.status}</span>}
        </div>
      </div>
      <div className="la-lesson-body">
        <div className="la-lesson-title">{l.title}</div>
        <p className="muted line-clamp-2 text-sm">{l.summary}</p>
        <div className="la-lesson-meta">
          <span>⏱ {fmtMinutes(l.duration_sec)}</span>
          <span>🗣 {ACCENT_LABEL[l.accent]}</span>
          <span>{TYPE_EMOJI[l.content_type]} {CONTENT_TYPE_LABEL[l.content_type]}</span>
          <span>❓ {l.question_count} questions</span>
          {l.exam && <span>🎯 {EXAM_LABEL[l.exam]}</span>}
        </div>
        <div className="la-lesson-foot">
          <Difficulty value={l.difficulty} />
          {done
            ? <span className="la-chip la-chip-green">✓ Best {Math.round(l.best!)}%</span>
            : <span className="la-btn la-btn-primary la-btn-sm" aria-hidden>Start Listening</span>}
        </div>
      </div>
    </Link>
  );
}

export function LessonGrid({ lessons, empty }: { lessons: LessonCardData[]; empty?: React.ReactNode }) {
  if (!lessons.length) return <div className="la-card text-center muted">{empty ?? "No lessons here yet."}</div>;
  return <div className="la-grid">{lessons.map((l) => <LessonCard key={l.id} l={l} />)}</div>;
}
