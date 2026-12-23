"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { loadTranscript, saveProgress, submitAttempt } from "@/app/(listen)/listening/actions";
import Player, { type Mode, type PlayerHandle } from "@/components/listening/Player";
import Questions, { answeredCount, defaultResponse, type Responses } from "@/components/listening/Questions";
import { fmtTime, ieltsBand, type Cue, type Media, type Question, type Section, type Segment, type Settings, type Speaker, type SubmitResult } from "@/lib/listening/types";

type Props = {
  lessonId: number; media: Media; cues: Cue[]; sections: Section[]; speakers: Speaker[]; settings: Settings;
  questions: Question[]; initialSegments: Segment[] | null; startAt: number; mode: Mode; assignmentId: number | null;
  badgeNames: Record<string, string>; bestBefore: number | null; exam?: string | null;
};

export default function LessonRunner(p: Props) {
  const player = useRef<PlayerHandle>(null);
  const [responses, setResponses] = useState<Responses>({});
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [segments, setSegments] = useState<Segment[] | null>(p.initialSegments);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [rangePlays, setRangePlays] = useState<Record<number, number>>({});
  const [examStarted, setExamStarted] = useState(p.mode !== "exam");
  const [left, setLeft] = useState<number | null>(p.mode === "exam" && p.settings.time_limit_sec ? p.settings.time_limit_sec : null);
  const listened = useRef(0);
  const speakerNames = useMemo(() => Object.fromEntries(p.speakers.map((s) => [s.id, s.name])), [p.speakers]);
  const exam = p.mode === "exam";
  const tSetting = p.settings.transcript ?? "after";
  const showTranscriptNow = !exam && tSetting === "before";

  const submit = useCallback((auto = false) => {
    if (result) return;
    const filled: Responses = { ...responses };
    for (const q of p.questions) if (filled[String(q.id)] === undefined && defaultResponse(q) !== undefined) filled[String(q.id)] = defaultResponse(q);
    const { done, total } = answeredCount(p.questions, filled);
    if (!auto && done < total && !window.confirm(`You have answered ${done} of ${total}. Submit anyway?`)) return;
    setError(null);
    start(async () => {
      const r = await submitAttempt({ lessonId: p.lessonId, mode: p.mode, responses: filled, listenedSec: listened.current, assignmentId: p.assignmentId });
      if (!r.ok) { setError(r.error); return; }
      setResponses(filled);
      setResult(r.result);
      player.current?.pause();
      if (tSetting === "after" || tSetting === "before") {
        const t = await loadTranscript(p.lessonId);
        if (t) setSegments(t);
      }
      setTimeout(() => document.getElementById("la-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    });
  }, [responses, p, result, tSetting]);

  // Exam timer with automatic submission.
  useEffect(() => {
    if (left == null || !examStarted || result) return;
    if (left <= 0) { submit(true); return; }
    const t = setTimeout(() => setLeft((x) => (x == null ? x : x - 1)), 1000);
    return () => clearTimeout(t);
  }, [left, examStarted, result, submit]);

  const playRange = (qid: number) => (s: number, e: number) => {
    setRangePlays((r) => ({ ...r, [qid]: (r[qid] ?? 0) + 1 }));
    player.current?.playRange(s, e);
  };
  const { done, total } = answeredCount(p.questions, responses);

  if (!examStarted) {
    return (
      <div className="la-card space-y-3" style={{ borderTop: "4px solid var(--la-accent)" }}>
        <h2 className="text-xl font-extrabold">Exam mode</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>You can play the recording {p.settings.exam_max_plays ?? 2} time{(p.settings.exam_max_plays ?? 2) === 1 ? "" : "s"}{p.settings.exam_allow_pause ? "" : ", without pausing or skipping"}.</li>
          <li>The transcript is hidden until you submit.</li>
          {p.settings.time_limit_sec ? <li>You have {fmtTime(p.settings.time_limit_sec)} minutes. Your answers are submitted automatically when time runs out.</li> : <li>There is no time limit. Submit when you are ready.</li>}
          <li>Read the questions before you press play.</li>
        </ul>
        <button type="button" className="la-btn la-btn-primary" onClick={() => setExamStarted(true)}>Start the exam</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="lg:sticky lg:top-[68px] lg:z-10">
        <Player
          ref={player} media={p.media} mode={p.mode} cues={p.cues} segments={showTranscriptNow || result ? segments : null}
          sections={p.sections} speakers={speakerNames} maxPlays={p.settings.exam_max_plays ?? 2} allowPause={p.settings.exam_allow_pause ?? false}
          startAt={p.startAt} onListened={(s) => { listened.current = s; }} onPosition={!exam && !result ? (s) => { saveProgress(p.lessonId, s); } : undefined}
        />
        {left != null && !result && (
          <div className="la-card la-card-tight mt-2 hidden items-center justify-between lg:flex" aria-hidden>
            <b>⏱ Time left</b><span className="text-xl font-extrabold">{fmtTime(left)}</span>
          </div>
        )}
      </div>

      {left != null && !result && (
        <div className="la-card la-card-tight sticky top-[64px] z-10 flex items-center justify-between lg:hidden" role="timer" aria-live={left < 60 ? "assertive" : "off"} style={left < 60 ? { borderColor: "var(--la-danger)" } : undefined}>
          <b>⏱ Time left</b><span className="text-xl font-extrabold">{fmtTime(left)}</span>
        </div>
      )}

      <section className="la-card" aria-labelledby="la-qs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 id="la-qs" className="text-xl font-extrabold">Questions</h2>
          {!result && <span className="la-chip" aria-live="polite">{done}/{total} answered</span>}
        </div>
        {!result && p.mode === "practice" && <p className="muted mb-2 text-sm">Read the questions first, then listen. You can pause and replay as often as you like.</p>}
        <Questions
          questions={p.questions} responses={responses} results={result?.results ?? null} disabled={!!result || pending}
          onChange={(qid, v) => setResponses((r) => ({ ...r, [String(qid)]: v }))}
          onPlayRange={(s, e) => player.current?.playRange(s, e)}
          rangePlays={rangePlays} maxRangePlays={exam ? 2 : undefined}
        />
        {!result && (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4" style={{ borderColor: "var(--la-border)" }}>
            <button type="button" className="la-btn la-btn-primary" onClick={() => submit(false)} disabled={pending}>{pending ? "Checking…" : "Submit answers"}</button>
            <span className="muted text-sm">Answers and explanations appear after you submit.</span>
          </div>
        )}
        {error && <p role="alert" className="mt-3 rounded-lg p-3" style={{ background: "var(--la-danger-bg)", color: "var(--la-danger)" }}>{error}</p>}
      </section>

      {result && (
        <section id="la-result" className="la-card space-y-4" style={{ borderTop: `4px solid ${result.percent >= 70 ? "var(--la-success)" : result.percent >= 40 ? "var(--la-accent)" : "var(--la-danger)"}` }} aria-live="polite">
          <div className="flex flex-wrap items-center gap-6">
            <div className="la-stat"><b style={{ fontSize: "2.4rem" }}>{Math.round(result.percent)}%</b><span>{Number(result.score)} of {Number(result.max)} points</span></div>
            <div className="la-stat"><b>+{result.points}</b><span>learning points</span></div>
            <div className="la-stat"><b>{result.streak}🔥</b><span>day streak</span></div>
            {p.exam === "ielts" && Number(result.max) === 40 && <div className="la-stat"><b>{ieltsBand(Number(result.score))}</b><span>estimated IELTS band (not official)</span></div>}
            {result.previous_best != null && <div className="la-stat"><b>{Math.round(Number(result.previous_best))}%</b><span>your previous best</span></div>}
          </div>
          <p className="font-semibold">{message(result.percent, result.first)}</p>
          {result.badges.length > 0 && (
            <div className="rounded-xl p-3" style={{ background: "var(--la-accent-bg)" }}>
              🏅 New badge{result.badges.length > 1 ? "s" : ""}: <b>{result.badges.map((b) => p.badgeNames[b] ?? b).join(", ")}</b>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="la-btn la-btn-secondary" onClick={() => location.reload()}>Try again</button>
            <a href="#la-transcript" className="la-btn la-btn-ghost">Read the transcript</a>
            <Link href={`/listening/attempt/${result.attempt_id}`} className="la-btn la-btn-ghost">Save / share result</Link>
            <Link href="/listening/explore" className="la-btn la-btn-ghost">Next lesson</Link>
          </div>
        </section>
      )}

      <section id="la-transcript" className="la-card" aria-labelledby="la-tr">
        <h2 id="la-tr" className="mb-2 text-xl font-extrabold">Transcript</h2>
        {(showTranscriptNow || result) && segments ? (
          <div className="space-y-1">
            {segments.map((s, i) => (
              <button key={i} type="button" className="la-line" onClick={() => player.current?.playRange(s.start, s.end)} aria-label={`Play: ${s.text}`}>
                <span className="who">{speakerNames[s.speaker ?? ""] ?? s.speaker}</span>
                <span>{s.text}</span>
                <span className="ml-auto text-xs muted">{fmtTime(s.start)}</span>
              </button>
            ))}
            <p className="pt-2 text-xs muted">Click a line to hear it again.</p>
          </div>
        ) : (
          <p className="muted">
            {tSetting === "hidden" ? "The teacher has chosen not to show the transcript for this lesson."
              : tSetting === "teacher" ? "Your teacher will release the transcript later."
              : "The transcript appears after you submit your answers."}
          </p>
        )}
      </section>
    </div>
  );
}

function message(pct: number, first: boolean) {
  if (pct >= 90) return "Excellent listening! You caught almost everything.";
  if (pct >= 70) return "Good work. Check the explanations for the ones you missed.";
  if (pct >= 40) return first ? "A solid first try. Read the transcript, then listen again in Intensive mode." : "Keep going. Listening again with the transcript helps a lot.";
  return "This one was hard. Try Intensive mode and listen sentence by sentence, or choose an easier level.";
}
