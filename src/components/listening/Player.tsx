"use client";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { fmtTime, type Cue, type Media, type Section, type Segment } from "@/lib/listening/types";

export type PlayerHandle = { playRange: (start: number, end: number) => void; seek: (t: number) => void; pause: () => void };
export type Mode = "practice" | "exam" | "intensive";

type Props = {
  media: Media; mode: Mode; cues: Cue[]; segments: Segment[] | null; sections: Section[];
  speakers: Record<string, string>; maxPlays: number; allowPause: boolean; startAt?: number;
  onListened?: (seconds: number) => void; onPosition?: (seconds: number) => void; locked?: boolean;
};

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function embedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.searchParams.get("v")) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.searchParams.get("v")!)}`;
    if (u.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.pathname.slice(1))}`;
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname) && u.pathname.startsWith("/embed/")) return `https://www.youtube-nocookie.com${u.pathname}`;
    if (u.hostname === "player.vimeo.com" || u.hostname === "vimeo.com") return `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).pop()}`;
  } catch { /* fall through */ }
  return null;
}

const Player = forwardRef<PlayerHandle, Props>(function Player(p, ref) {
  const el = useRef<HTMLAudioElement & HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [vol, setVol] = useState(1);
  const [plays, setPlays] = useState(0);
  const [loop, setLoop] = useState<number | null>(null);
  const [captions, setCaptions] = useState(false);
  const [help, setHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stopAt = useRef<number | null>(null);
  const lastT = useRef(0);
  const listened = useRef(0);
  const exam = p.mode === "exam";
  const exhausted = exam && plays >= p.maxPlays && !playing;
  const canControl = !exam || p.allowPause;

  // Restore position once (practice only).
  useEffect(() => {
    const a = el.current;
    if (!a || !p.startAt || exam) return;
    const set = () => { if (p.startAt! < (a.duration || Infinity) - 3) a.currentTime = p.startAt!; };
    if (a.readyState >= 1) set(); else a.addEventListener("loadedmetadata", set, { once: true });
  }, [p.startAt, exam]);

  useEffect(() => { if (el.current) el.current.playbackRate = exam ? 1 : speed; }, [speed, exam]);
  useEffect(() => { if (el.current) el.current.volume = vol; }, [vol]);
  useEffect(() => { if (exam) setSpeed(1); }, [exam]);

  const play = useCallback(async () => {
    const a = el.current;
    if (!a || p.locked) return;
    if (exam) {
      if (plays >= p.maxPlays) return;
      if (a.currentTime < 0.5 || a.ended) { a.currentTime = 0; setPlays((n) => n + 1); }
    }
    try { await a.play(); setError(null); } catch { setError("The audio could not start. Check your connection and press play again."); }
  }, [exam, plays, p.maxPlays, p.locked]);

  const pause = useCallback(() => { el.current?.pause(); }, []);
  const seek = useCallback((to: number) => { const a = el.current; if (a) a.currentTime = Math.max(0, Math.min(to, a.duration || to)); }, []);
  const skip = useCallback((d: number) => { const a = el.current; if (a && canControl) seek(a.currentTime + d); }, [seek, canControl]);

  const playRange = useCallback((start: number, end: number) => {
    const a = el.current;
    if (!a || p.locked) return;
    stopAt.current = end;
    a.currentTime = start;
    a.play().catch(() => setError("The audio could not start."));
  }, [p.locked]);

  useImperativeHandle(ref, () => ({ playRange, seek, pause }), [playRange, seek, pause]);

  // Keyboard shortcuts, ignored while typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === " " || k === "k") {
        if ((e.target as HTMLElement)?.tagName === "BUTTON" && k === " ") return;
        e.preventDefault();
        if (playing) { if (canControl) pause(); } else play();
      } else if (k === "j" || k === "arrowleft") { if (canControl) { e.preventDefault(); skip(-5); } }
      else if (k === "l" || k === "arrowright") { if (canControl) { e.preventDefault(); skip(5); } }
      else if (k === "[" && !exam) setSpeed((s) => SPEEDS[Math.max(0, SPEEDS.indexOf(s) - 1)]);
      else if (k === "]" && !exam) setSpeed((s) => SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(s) + 1)]);
      else if (k === "m") setVol((v) => (v > 0 ? 0 : 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, play, pause, skip, canControl, exam]);

  function onTime() {
    const a = el.current!;
    const now = a.currentTime;
    const d = now - lastT.current;
    if (!a.paused && d > 0 && d < 2) { listened.current += d / (a.playbackRate || 1); p.onListened?.(listened.current); }
    lastT.current = now;
    setT(now);
    if (stopAt.current != null && now >= stopAt.current) { a.pause(); stopAt.current = null; }
    if (loop != null) {
      const c = p.cues[loop];
      if (c && now >= c.end) a.currentTime = c.start;
    }
  }

  // Save the position every 15 seconds in practice mode.
  const saved = useRef(0);
  useEffect(() => {
    if (exam || !p.onPosition) return;
    if (Math.abs(t - saved.current) >= 15) { saved.current = t; p.onPosition(t); }
  }, [t, exam, p]);

  const current = p.cues.findIndex((c) => t >= c.start && t < c.end + 0.25);
  const remaining = Math.max(0, dur - t);

  if (p.media.kind === "embed") {
    const src = p.media.url ? embedUrl(p.media.url) : null;
    return (
      <div className="la-player space-y-3">
        {src ? (
          <div className="relative w-full overflow-hidden rounded-xl" style={{ paddingTop: "56.25%" }}>
            <iframe src={src} title="Lesson video" className="absolute inset-0 h-full w-full" allow="encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        ) : <p>This video link is not supported.</p>}
        <p className="text-sm" style={{ color: "#c6d4ee" }}>Embedded video: use the video&apos;s own controls. Play limits and speed controls apply only to uploaded audio and video.</p>
      </div>
    );
  }

  const Media = p.media.kind === "video" ? "video" : "audio";
  return (
    <div className="la-player space-y-4" aria-label="Listening player">
      <Media
        ref={el}
        src={p.media.url}
        preload="metadata"
        playsInline
        className={Media === "video" ? "w-full rounded-xl bg-black" : "hidden"}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); p.onPosition?.(0); }}
        onTimeUpdate={onTime}
        onLoadedMetadata={(e) => setDur((e.target as HTMLMediaElement).duration || 0)}
        onError={() => setError("The recording could not be loaded. Refresh the page or try again later.")}
        controls={false}
        controlsList="nodownload"
      />
      <div className="flex items-center gap-4">
        <button
          type="button" className="la-play"
          onClick={() => (playing ? (canControl ? pause() : undefined) : play())}
          disabled={(playing && !canControl) || exhausted || p.locked}
          aria-label={playing ? "Pause" : exhausted ? "No plays left" : "Play"}
        >{playing ? "❚❚" : "▶"}</button>
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor="la-seek">Position</label>
          <input
            id="la-seek" type="range" className="la-range" min={0} max={dur || 0} step={0.1} value={Math.min(t, dur || 0)}
            onChange={(e) => canControl && seek(Number(e.target.value))} disabled={!canControl || !dur}
            aria-valuetext={`${fmtTime(t)} of ${fmtTime(dur)}`}
          />
          <div className="flex justify-between text-sm" style={{ color: "#c6d4ee" }}>
            <span>{fmtTime(t)}</span>
            <span>−{fmtTime(remaining)} · {fmtTime(dur)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="la-pbtn" onClick={() => skip(-5)} disabled={!canControl} aria-label="Back 5 seconds">⟲ 5s</button>
        <button type="button" className="la-pbtn" onClick={() => skip(5)} disabled={!canControl} aria-label="Forward 5 seconds">5s ⟳</button>
        <label className="sr-only" htmlFor="la-speed">Playback speed</label>
        <select id="la-speed" className="la-pbtn" value={exam ? 1 : speed} onChange={(e) => setSpeed(Number(e.target.value))} disabled={exam} style={{ background: "rgba(255,255,255,.08)", color: "#fff" }}>
          {SPEEDS.map((s) => <option key={s} value={s} style={{ color: "#000" }}>{s}×</option>)}
        </select>
        <span className="flex items-center gap-2">
          <button type="button" className="la-pbtn" onClick={() => setVol((v) => (v > 0 ? 0 : 1))} aria-label={vol > 0 ? "Mute" : "Unmute"}>{vol > 0 ? "🔊" : "🔇"}</button>
          <label className="sr-only" htmlFor="la-vol">Volume</label>
          <input id="la-vol" type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} className="la-range" style={{ width: 90 }} />
        </span>
        {p.segments && p.mode === "practice" && (
          <button type="button" className="la-pbtn" aria-pressed={captions} onClick={() => setCaptions((c) => !c)}>CC</button>
        )}
        <button type="button" className="la-pbtn ml-auto" aria-expanded={help} onClick={() => setHelp((h) => !h)} aria-label="Keyboard shortcuts">⌨</button>
      </div>

      {help && (
        <p className="text-sm" style={{ color: "#c6d4ee" }}>
          Shortcuts: <b>Space</b> or <b>K</b> play/pause · <b>J</b>/<b>←</b> back 5s · <b>L</b>/<b>→</b> forward 5s · <b>[</b> <b>]</b> speed · <b>M</b> mute
        </p>
      )}
      {exam && (
        <p className="text-sm" style={{ color: "#ffd08a" }} role="status">
          Exam mode: {Math.max(0, p.maxPlays - plays)} of {p.maxPlays} play{p.maxPlays === 1 ? "" : "s"} left{p.allowPause ? "" : " · no pausing or skipping"} · normal speed only.
        </p>
      )}
      {error && <p role="alert" className="text-sm" style={{ color: "#ffb4a8" }}>{error}</p>}

      {captions && p.segments && current >= 0 && (
        <p className="rounded-lg p-3 text-center text-lg" style={{ background: "rgba(0,0,0,.35)" }} aria-live="off">
          {p.segments[current]?.text}
        </p>
      )}

      {p.sections.length > 1 && canControl && (
        <div>
          <p className="mb-1 text-sm font-semibold" style={{ color: "#c6d4ee" }}>Sections</p>
          <div className="la-seg">
            {p.sections.map((s, i) => (
              <button key={i} type="button" className="la-pbtn" onClick={() => playRange(s.start, s.end)} aria-label={`Play section ${s.title}`}>
                {s.title.length > 28 ? s.title.slice(0, 26) + "…" : s.title} · {fmtTime(s.end - s.start)}
              </button>
            ))}
          </div>
        </div>
      )}

      {p.mode === "intensive" && p.cues.length > 0 && (
        <div className="rounded-xl p-2" style={{ background: "rgba(255,255,255,.05)", maxHeight: 340, overflowY: "auto" }}>
          <p className="px-2 pb-1 text-sm font-semibold" style={{ color: "#c6d4ee" }}>
            Sentence by sentence{p.segments ? "" : " (text appears after you submit)"} · {loop != null ? "looping one sentence" : "click to replay a sentence"}
          </p>
          {p.cues.map((c, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg px-2 py-1" style={{ background: i === current ? "rgba(111,151,255,.22)" : undefined }}>
              <button type="button" className="la-pbtn" style={{ minWidth: 40, height: 36 }} onClick={() => { setLoop(null); playRange(c.start, c.end); }} aria-label={`Play sentence ${i + 1}`}>▶</button>
              <button type="button" className="la-pbtn" style={{ minWidth: 40, height: 36 }} aria-pressed={loop === i} onClick={() => { if (loop === i) { setLoop(null); pause(); } else { setLoop(i); stopAt.current = null; seek(c.start); el.current?.play(); } }} aria-label={`Loop sentence ${i + 1}`}>🔁</button>
              <span className="pt-1.5 text-sm" style={{ color: "#e5ecfa" }}>
                <b style={{ color: "#9fbaff" }}>{p.speakers[c.speaker ?? ""] ?? c.speaker ?? ""}{c.speaker ? ": " : ""}</b>
                {p.segments?.[i]?.text ?? `Sentence ${i + 1} · ${fmtTime(c.end - c.start)}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {p.media.synthetic && <p className="text-xs" style={{ color: "#9fb1d1" }}>🤖 AI-generated voices. {p.media.credit}</p>}
      {!p.media.synthetic && p.media.credit && <p className="text-xs" style={{ color: "#9fb1d1" }}>Source: {p.media.credit}{p.media.license ? ` · ${p.media.license}` : ""}</p>}
    </div>
  );
});

export default Player;
