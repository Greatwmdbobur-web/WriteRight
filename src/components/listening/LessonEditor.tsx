"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { saveLesson, setQa, setStatus, duplicateLesson, type LessonInput } from "@/app/(listen)/listening/teach/actions";
import {
  ACCENT_LABEL, BAND_INFO, BANDS, CONTENT_TYPE_LABEL, EXAM_LABEL, LEVELS, QA_ITEMS, QUESTION_TYPE_LABEL, QUESTION_TYPES,
  STATUS_LABEL, TRANSCRIPT_LABEL, fmtTime, gradingKind, type Category, type Choice, type QuestionType, type Status,
} from "@/lib/listening/types";

type Q = LessonInput["questions"][number];
type V = LessonInput["vocab"][number];
const TABS = ["Details", "Media & transcript", "Questions", "Vocabulary", "Before & after", "Settings", "Quality & publish"] as const;
const AUDIO_TYPES = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave", "audio/mp4", "audio/x-m4a", "audio/m4a", "video/mp4"];

function bandFor(sec: number) { return sec < 210 ? "short" : sec < 450 ? "medium" : sec < 930 ? "long" : "extended"; }
const lines = (a: unknown) => (Array.isArray(a) ? (a as string[]).join("\n") : "");
const toLines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export function emptyLesson(): LessonInput {
  return {
    slug: "", title: "", summary: "", level: "B1", duration_band: "short", duration_sec: 0, content_type: "conversation", accent: "british",
    exam: null, difficulty: 3, featured: false, speakers: [{ id: "A", name: "Speaker A" }], media: { kind: "audio", synthetic: false },
    cues: [], transcript: [], sections: [], pre_listening: {}, post_listening: {},
    settings: { transcript: "after", exam_max_plays: 2, exam_allow_pause: false, time_limit_sec: null }, categories: [], questions: [], vocab: [],
  };
}

export default function LessonEditor({ initial, status, qa, cats, supabaseUrl, supabaseKey, aiDraft }: {
  initial: LessonInput; status: Status | null; qa: Record<string, boolean>; cats: Category[]; supabaseUrl: string; supabaseKey: string; aiDraft?: boolean;
}) {
  const router = useRouter();
  const [L, setL] = useState<LessonInput>(initial);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Details");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>(qa);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const up = (patch: Partial<LessonInput>) => { setL((x) => ({ ...x, ...patch })); setDirty(true); };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function problems(): string[] {
    const out: string[] = [];
    if (!L.title.trim()) out.push("Add a title.");
    if (!/^[a-z0-9-]{3,80}$/.test(L.slug)) out.push("The slug needs 3–80 lowercase letters, numbers or hyphens.");
    L.questions.forEach((q, i) => {
      const n = `Question ${i + 1}`;
      if (!q.prompt.trim()) out.push(`${n}: write the instructions.`);
      const k = gradingKind(q.type as QuestionType);
      const ans = (q.answer ?? {}) as { items?: Record<string, string[]>; order?: string[]; text?: string };
      if (k === "choice") {
        const ids = q.type === "multiple_choice" ? ["q"] : q.type === "true_false_not_given" ? (q.data.statements ?? []).map((s) => s.id) : (q.data.items ?? []).map((s) => s.id);
        if (!ids.length) out.push(`${n}: add at least one item.`);
        ids.forEach((id) => { if (!ans.items?.[id]?.length) out.push(`${n}: choose the correct answer for “${id}”.`); });
      } else if (k === "text") {
        const ids = ["gap_fill", "sentence_completion", "note_completion", "summary_completion"].includes(q.type) ? [...(q.data.text ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]) : (q.data.items ?? []).map((s) => s.id);
        if (!ids.length) out.push(`${n}: add a gap like [[1]] or an item.`);
        ids.forEach((id) => { if (!ans.items?.[id]?.filter(Boolean).length) out.push(`${n}: add the accepted answer for gap/item “${id}”.`); });
      } else if (k === "order") {
        if ((q.data.events ?? []).length < 2) out.push(`${n}: add at least two events.`);
      } else if (!ans.text?.trim()) out.push(`${n}: add the sentence the student must write.`);
    });
    return out;
  }

  function save(after?: (id: number) => void) {
    const p = problems();
    if (p.length) { setMsg({ ok: false, text: p.slice(0, 4).join(" ") + (p.length > 4 ? ` (+${p.length - 4} more)` : "") }); return; }
    start(async () => {
      const r = await saveLesson(L);
      if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
      setDirty(false);
      setMsg({ ok: true, text: "Saved." });
      if (!L.id && r.id) { router.replace(`/listening/teach/lesson/${r.id}`); return; }
      after?.(r.id!);
      router.refresh();
    });
  }

  const statusBtn = (s: Status, label: string, cls = "la-btn-ghost") => (
    <button type="button" className={`la-btn la-btn-sm ${cls}`} disabled={pending || !L.id || dirty}
      onClick={() => start(async () => { const r = await setStatus(L.id!, s); setMsg(r.ok ? { ok: true, text: r.message ?? "Done." } : { ok: false, text: r.error }); router.refresh(); })}>{label}</button>
  );

  return (
    <div className="space-y-4">
      {aiDraft && <p className="la-card la-card-tight" style={{ background: "var(--la-accent-bg)" }}>🤖 This lesson was generated by AI. It stays a draft until a teacher checks every part and ticks the quality checklist.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-extrabold">{L.id ? `Edit: ${L.title || "Untitled"}` : "New listening lesson"}</h1>
        {status && <span className="la-chip">{STATUS_LABEL[status]}</span>}
        {L.id && <Link className="la-btn la-btn-ghost la-btn-sm" href={`/listening/lesson/${L.slug}`} target="_blank">Preview ↗</Link>}
        <button type="button" className="la-btn la-btn-primary la-btn-sm" onClick={() => save()} disabled={pending}>{pending ? "Saving…" : dirty ? "Save changes" : "Save"}</button>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className="la-card la-card-tight" style={{ background: msg.ok ? "var(--la-success-bg)" : "var(--la-danger-bg)", color: msg.ok ? "var(--la-success)" : "var(--la-danger)" }}>{msg.text}</p>}
      <nav className="la-pills" role="tablist" aria-label="Editor sections">
        {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={`la-pill ${tab === t ? "is-on" : ""}`} onClick={() => setTab(t)}>{t}</button>)}
      </nav>

      {tab === "Details" && (
        <section className="la-card grid gap-4 md:grid-cols-2">
          <Field label="Title" full><input className="la-input" value={L.title} maxLength={160} onChange={(e) => up({ title: e.target.value, slug: L.id ? L.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) })} /></Field>
          <Field label="Web address (slug)" hint="Lowercase letters, numbers and hyphens."><input className="la-input" value={L.slug} onChange={(e) => up({ slug: e.target.value })} /></Field>
          <Field label="CEFR level" hint="Judge the language of the recording, not the topic.">
            <select className="la-select" value={L.level} onChange={(e) => up({ level: e.target.value as LessonInput["level"] })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
          </Field>
          <Field label="Summary" full><textarea className="la-textarea" maxLength={600} value={L.summary ?? ""} onChange={(e) => up({ summary: e.target.value })} /></Field>
          <Field label="Content type">
            <select className="la-select" value={L.content_type} onChange={(e) => up({ content_type: e.target.value as LessonInput["content_type"] })}>{Object.entries(CONTENT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <Field label="Main accent" hint="Label accents accurately; no accent is better than another.">
            <select className="la-select" value={L.accent} onChange={(e) => up({ accent: e.target.value as LessonInput["accent"] })}>{Object.entries(ACCENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <Field label="Difficulty within the level (1–5)"><input type="range" min={1} max={5} value={L.difficulty} onChange={(e) => up({ difficulty: Number(e.target.value) })} className="w-full" /> <span className="text-sm">{L.difficulty}</span></Field>
          <Field label="Exam practice">
            <select className="la-select" value={L.exam ?? ""} onChange={(e) => up({ exam: (e.target.value || null) as LessonInput["exam"] })}><option value="">Not an exam task</option>{Object.entries(EXAM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <div className="md:col-span-2">
            <p className="la-label">Speakers</p>
            {L.speakers.map((s, i) => (
              <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[70px_1fr_1fr_1fr_auto]">
                <input className="la-input" aria-label="Speaker id" value={s.id} maxLength={10} onChange={(e) => up({ speakers: L.speakers.map((x, j) => j === i ? { ...x, id: e.target.value } : x) })} />
                <input className="la-input" aria-label="Name" value={s.name} placeholder="Name" onChange={(e) => up({ speakers: L.speakers.map((x, j) => j === i ? { ...x, name: e.target.value } : x) })} />
                <input className="la-input" aria-label="Role" value={s.role ?? ""} placeholder="Role" onChange={(e) => up({ speakers: L.speakers.map((x, j) => j === i ? { ...x, role: e.target.value } : x) })} />
                <select className="la-select" aria-label="Accent" value={s.accent ?? ""} onChange={(e) => up({ speakers: L.speakers.map((x, j) => j === i ? { ...x, accent: e.target.value } : x) })}><option value="">Accent…</option>{Object.entries(ACCENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <button type="button" className="la-btn la-btn-danger la-btn-sm" onClick={() => up({ speakers: L.speakers.filter((_, j) => j !== i) })} aria-label="Remove speaker">✕</button>
              </div>
            ))}
            <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => up({ speakers: [...L.speakers, { id: String.fromCharCode(65 + L.speakers.length), name: "" }] })}>+ Speaker</button>
          </div>
          <Field label="Categories" full>
            <div className="flex flex-wrap gap-2">
              {cats.map((c) => (
                <label key={c.slug} className="la-chip cursor-pointer">
                  <input type="checkbox" checked={L.categories.includes(c.slug)} onChange={(e) => up({ categories: e.target.checked ? [...L.categories, c.slug] : L.categories.filter((x) => x !== c.slug) })} /> {c.icon} {c.name}
                </label>
              ))}
            </div>
          </Field>
        </section>
      )}

      {tab === "Media & transcript" && <MediaTab L={L} up={up} url={supabaseUrl} keyPub={supabaseKey} />}
      {tab === "Questions" && <QuestionsTab L={L} up={up} />}
      {tab === "Vocabulary" && <VocabTab L={L} up={up} />}
      {tab === "Before & after" && (
        <section className="la-card grid gap-4 md:grid-cols-2">
          <h2 className="font-extrabold md:col-span-2">Pre-listening</h2>
          <Field label="Topic introduction" full><textarea className="la-textarea" value={(L.pre_listening.intro as string) ?? ""} onChange={(e) => up({ pre_listening: { ...L.pre_listening, intro: e.target.value } })} /></Field>
          <Field label="Warm-up questions (one per line)"><textarea className="la-textarea" value={lines(L.pre_listening.warmup)} onChange={(e) => up({ pre_listening: { ...L.pre_listening, warmup: toLines(e.target.value) } })} /></Field>
          <Field label="Prediction activities (one per line)"><textarea className="la-textarea" value={lines(L.pre_listening.prediction)} onChange={(e) => up({ pre_listening: { ...L.pre_listening, prediction: toLines(e.target.value) } })} /></Field>
          <Field label="Listening tips (one per line)" full><textarea className="la-textarea" value={lines(L.pre_listening.tips)} onChange={(e) => up({ pre_listening: { ...L.pre_listening, tips: toLines(e.target.value) } })} /></Field>
          <h2 className="font-extrabold md:col-span-2">Post-listening</h2>
          <Field label="Discussion questions (one per line)"><textarea className="la-textarea" value={lines(L.post_listening.discussion)} onChange={(e) => up({ post_listening: { ...L.post_listening, discussion: toLines(e.target.value) } })} /></Field>
          <Field label="Speaking prompts (one per line)"><textarea className="la-textarea" value={lines(L.post_listening.speaking)} onChange={(e) => up({ post_listening: { ...L.post_listening, speaking: toLines(e.target.value) } })} /></Field>
          <Field label="Writing task"><textarea className="la-textarea" value={(L.post_listening.writing as string) ?? ""} onChange={(e) => up({ post_listening: { ...L.post_listening, writing: e.target.value } })} /></Field>
          <Field label="Critical thinking (one per line)"><textarea className="la-textarea" value={lines(L.post_listening.critical)} onChange={(e) => up({ post_listening: { ...L.post_listening, critical: toLines(e.target.value) } })} /></Field>
          <p className="text-sm muted md:col-span-2">Every stage is optional: a short task can skip pre- and post-listening.</p>
        </section>
      )}

      {tab === "Settings" && (
        <section className="la-card grid gap-4 md:grid-cols-2">
          <Field label="Length category" hint={`Measured length: ${fmtTime(L.duration_sec)}. Suggested: ${BAND_INFO[bandFor(L.duration_sec)].name}.`}>
            <select className="la-select" value={L.duration_band} onChange={(e) => up({ duration_band: e.target.value as LessonInput["duration_band"] })}>{BANDS.map((b) => <option key={b} value={b}>{BAND_INFO[b].name} ({BAND_INFO[b].range})</option>)}</select>
          </Field>
          <Field label="Duration (seconds)"><input type="number" className="la-input" min={0} max={7200} value={L.duration_sec} onChange={(e) => up({ duration_sec: Number(e.target.value) })} /></Field>
          <Field label="Transcript visibility" full>
            <select className="la-select" value={L.settings.transcript} onChange={(e) => up({ settings: { ...L.settings, transcript: e.target.value as "after" } })}>{Object.entries(TRANSCRIPT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <p className="la-hint">In Exam mode the transcript is never shown before submission. “Hidden until a teacher releases it”: change this setting to “after” or “before” when you want to release it.</p>
          </Field>
          <Field label="Exam mode: number of plays"><input type="number" className="la-input" min={1} max={5} value={L.settings.exam_max_plays} onChange={(e) => up({ settings: { ...L.settings, exam_max_plays: Number(e.target.value) } })} /></Field>
          <Field label="Exam mode: time limit (minutes, empty = none)"><input type="number" className="la-input" min={1} max={120} value={L.settings.time_limit_sec ? Math.round(L.settings.time_limit_sec / 60) : ""} onChange={(e) => up({ settings: { ...L.settings, time_limit_sec: e.target.value ? Number(e.target.value) * 60 : null } })} /></Field>
          <label className="flex items-center gap-2"><input type="checkbox" checked={L.settings.exam_allow_pause} onChange={(e) => up({ settings: { ...L.settings, exam_allow_pause: e.target.checked } })} /> Allow pausing and skipping in Exam mode</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!L.featured} onChange={(e) => up({ featured: e.target.checked })} /> Feature on the home page</label>
        </section>
      )}

      {tab === "Quality & publish" && (
        <section className="la-card space-y-4">
          <h2 className="font-extrabold">Quality checklist</h2>
          <p className="muted text-sm">A lesson can only be published when every item is ticked, it has a recording and at least one question with an answer.</p>
          <ul className="space-y-2">
            {QA_ITEMS.map((q) => (
              <li key={q.key}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={!!checks[q.key]} onChange={(e) => setChecks((c) => ({ ...c, [q.key]: e.target.checked }))} /> {q.label}</label></li>
            ))}
          </ul>
          <button type="button" className="la-btn la-btn-secondary la-btn-sm" disabled={!L.id || pending} onClick={() => start(async () => { const r = await setQa(L.id!, checks); setMsg(r.ok ? { ok: true, text: r.message ?? "Saved." } : { ok: false, text: r.error }); })}>Save checklist</button>
          <hr style={{ borderColor: "var(--la-border)" }} />
          <h2 className="font-extrabold">Status</h2>
          {!L.id && <p className="muted text-sm">Save the lesson first.</p>}
          {dirty && L.id && <p className="text-sm" style={{ color: "var(--la-danger)" }}>Save your changes before changing the status.</p>}
          <div className="flex flex-wrap gap-2">
            {statusBtn("draft", "Back to draft")}
            {statusBtn("review", "Send for review")}
            {statusBtn("published", "Publish", "la-btn-primary")}
            {statusBtn("archived", "Archive", "la-btn-danger")}
            {L.id && <button type="button" className="la-btn la-btn-ghost la-btn-sm" disabled={pending} onClick={() => start(async () => { const r = await duplicateLesson(L.id!); if (r.ok) router.push(`/listening/teach/lesson/${r.id}`); else setMsg({ ok: false, text: r.error }); })}>Duplicate</button>}
            {L.id && <Link className="la-btn la-btn-ghost la-btn-sm" href={`/listening/teach/lesson/${L.id}/stats`}>Question statistics</Link>}
          </div>
        </section>
      )}
    </div>
  );
}

function Field({ label, hint, full, children }: { label: string; hint?: string; full?: boolean; children: React.ReactNode }) {
  return <div className={full ? "md:col-span-2" : undefined}><label className="la-label">{label}</label>{children}{hint && <p className="la-hint">{hint}</p>}</div>;
}

/* ---------------- Media & transcript ---------------- */
function MediaTab({ L, up, url, keyPub }: { L: LessonInput; up: (p: Partial<LessonInput>) => void; url: string; keyPub: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [tapIdx, setTapIdx] = useState<number | null>(null);
  const raw = L.transcript.map((s) => `${s.speaker ? s.speaker + ": " : ""}${s.text}`).join("\n");
  const [text, setText] = useState(raw);

  async function upload(file: File) {
    setErr(null);
    if (!AUDIO_TYPES.includes(file.type)) { setErr("Use MP3, WAV, M4A or MP4 files."); return; }
    if (file.size > 50 * 1024 * 1024) { setErr("The file is larger than 50 MB. Compress it first (MP3 at 64–128 kbps is plenty for speech)."); return; }
    setBusy("Uploading…");
    const sb = createBrowserClient(url, keyPub);
    const ext = (file.name.split(".").pop() ?? "mp3").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 4) || "mp3";
    const path = `lessons/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from("listening-media").upload(path, file, { contentType: file.type, upsert: false });
    if (error) { setErr(`Upload failed: ${error.message}`); setBusy(null); return; }
    const { data } = sb.storage.from("listening-media").getPublicUrl(path);
    up({ media: { ...L.media, kind: file.type.startsWith("video") ? "video" : "audio", url: data.publicUrl, synthetic: false } });
    setBusy(null);
  }

  function applyText() {
    const parsed = toLines(text).map((ln, i) => {
      const m = ln.match(/^([A-Za-z0-9]{1,10}):\s*(.+)$/);
      const old = L.transcript[i];
      return { start: old?.start ?? 0, end: old?.end ?? 0, speaker: m ? m[1] : undefined, text: m ? m[2] : ln };
    });
    up({ transcript: parsed, cues: parsed.map(({ start, end, speaker }) => ({ start, end, speaker })) });
  }

  function tap() {
    const a = audio.current;
    if (!a || tapIdx == null) return;
    const t = Math.round(a.currentTime * 100) / 100;
    const tr = L.transcript.map((s, i) => (i === tapIdx ? { ...s, start: t } : i === tapIdx - 1 ? { ...s, end: t } : s));
    const next = tapIdx + 1;
    if (next >= tr.length) tr[tr.length - 1] = { ...tr[tr.length - 1], end: Math.round((a.duration || t) * 100) / 100 };
    up({ transcript: tr, cues: tr.map(({ start, end, speaker }) => ({ start, end, speaker })) });
    setTapIdx(next >= tr.length ? null : next);
  }

  return (
    <section className="space-y-4">
      <div className="la-card space-y-3">
        <h2 className="font-extrabold">Recording</h2>
        <div className="flex flex-wrap gap-2">
          {(["audio", "video", "embed"] as const).map((k) => (
            <label key={k} className="la-chip cursor-pointer"><input type="radio" name="kind" checked={(L.media.kind ?? "audio") === k} onChange={() => up({ media: { ...L.media, kind: k } })} /> {k === "embed" ? "YouTube / Vimeo embed" : k === "audio" ? "Audio file" : "Video file"}</label>
          ))}
        </div>
        {L.media.kind === "embed" ? (
          <div>
            <label className="la-label" htmlFor="emb">Video link</label>
            <input id="emb" className="la-input" placeholder="https://www.youtube.com/watch?v=…" value={L.media.url ?? ""} onChange={(e) => up({ media: { ...L.media, url: e.target.value } })} />
            <p className="la-hint">Only embed videos whose owners allow embedding. Write the questions yourself and fill in the source and licence below. Play limits don&apos;t apply to embedded videos.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="la-label" htmlFor="file">Upload MP3, WAV, M4A or MP4 (max 50 MB)</label>
            <input id="file" type="file" accept=".mp3,.wav,.m4a,.mp4,audio/*,video/mp4" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} disabled={!!busy} />
            {busy && <p role="status">{busy}</p>}
            {L.media.url && (
              <div className="space-y-2">
                <audio ref={audio} src={L.media.url} controls preload="metadata" className="w-full"
                  onLoadedMetadata={(e) => { const d = Math.round((e.target as HTMLAudioElement).duration || 0); if (d && d !== L.duration_sec) up({ duration_sec: d, duration_band: bandFor(d) as LessonInput["duration_band"] }); }} />
                <p className="text-sm muted">Length: {fmtTime(L.duration_sec)} · suggested category: {BAND_INFO[bandFor(L.duration_sec)].name}</p>
              </div>
            )}
          </div>
        )}
        {err && <p role="alert" style={{ color: "var(--la-danger)" }}>{err}</p>}
        <div className="grid gap-3 md:grid-cols-2">
          <div><label className="la-label">Source / credit</label><input className="la-input" value={L.media.credit ?? ""} onChange={(e) => up({ media: { ...L.media, credit: e.target.value } })} placeholder="e.g. Recorded by the teacher for this course" /></div>
          <div><label className="la-label">Licence or permission</label><input className="la-input" value={L.media.license ?? ""} onChange={(e) => up({ media: { ...L.media, license: e.target.value } })} placeholder="e.g. Original content, CC BY 4.0, used with permission" /></div>
          <div><label className="la-label">Source link (for external content)</label><input className="la-input" value={L.media.source_url ?? ""} onChange={(e) => up({ media: { ...L.media, source_url: e.target.value } })} /></div>
          <label className="mt-6 flex items-center gap-2"><input type="checkbox" checked={!!L.media.synthetic} onChange={(e) => up({ media: { ...L.media, synthetic: e.target.checked } })} /> Voices are computer-generated (text-to-speech)</label>
        </div>
      </div>

      <div className="la-card space-y-3">
        <h2 className="font-extrabold">Transcript</h2>
        <p className="text-sm muted">One sentence per line. Start a line with the speaker id and a colon, for example <code>A: Good morning!</code></p>
        <textarea className="la-textarea" style={{ minHeight: 220 }} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="la-btn la-btn-secondary la-btn-sm" onClick={applyText}>Use this transcript ({toLines(text).length} sentences)</button>
        {L.transcript.length > 0 && L.media.url && L.media.kind !== "embed" && (
          <div className="space-y-2">
            <h3 className="font-bold">Sync the sentences with the recording</h3>
            <p className="text-sm muted">Press Start, play the recording above, and press “Next sentence starts now” at the start of each sentence. This powers captions, sentence replay and dictation.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => { setTapIdx(0); if (audio.current) { audio.current.currentTime = 0; audio.current.play(); } }}>Start syncing</button>
              <button type="button" className="la-btn la-btn-primary la-btn-sm" disabled={tapIdx == null} onClick={tap}>{tapIdx == null ? "Next sentence starts now" : `Sentence ${tapIdx + 1} starts now`}</button>
            </div>
          </div>
        )}
        {L.transcript.length > 0 && (
          <table className="la-table">
            <thead><tr><th>#</th><th>Start</th><th>End</th><th>Speaker</th><th>Text</th></tr></thead>
            <tbody>
              {L.transcript.map((s, i) => (
                <tr key={i} style={tapIdx === i ? { background: "var(--la-blue-50)" } : undefined}>
                  <td>{i + 1}</td>
                  <td><input type="number" step="0.1" className="la-input" style={{ width: 90 }} value={s.start} onChange={(e) => { const tr = L.transcript.map((x, j) => j === i ? { ...x, start: Number(e.target.value) } : x); up({ transcript: tr, cues: tr.map(({ start, end, speaker }) => ({ start, end, speaker })) }); }} aria-label={`Start of sentence ${i + 1}`} /></td>
                  <td><input type="number" step="0.1" className="la-input" style={{ width: 90 }} value={s.end} onChange={(e) => { const tr = L.transcript.map((x, j) => j === i ? { ...x, end: Number(e.target.value) } : x); up({ transcript: tr, cues: tr.map(({ start, end, speaker }) => ({ start, end, speaker })) }); }} aria-label={`End of sentence ${i + 1}`} /></td>
                  <td>{s.speaker}</td><td>{s.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="la-card space-y-2">
        <h2 className="font-extrabold">Sections (optional)</h2>
        <p className="text-sm muted">Split a long recording so students can practise one part at a time.</p>
        {L.sections.map((s, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_110px_110px_auto]">
            <input className="la-input" value={s.title} placeholder="Section title" onChange={(e) => up({ sections: L.sections.map((x, j) => j === i ? { ...x, title: e.target.value } : x) })} />
            <input type="number" className="la-input" value={s.start} aria-label="Start (seconds)" onChange={(e) => up({ sections: L.sections.map((x, j) => j === i ? { ...x, start: Number(e.target.value) } : x) })} />
            <input type="number" className="la-input" value={s.end} aria-label="End (seconds)" onChange={(e) => up({ sections: L.sections.map((x, j) => j === i ? { ...x, end: Number(e.target.value) } : x) })} />
            <button type="button" className="la-btn la-btn-danger la-btn-sm" onClick={() => up({ sections: L.sections.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => up({ sections: [...L.sections, { title: `Part ${L.sections.length + 1}`, start: L.sections.at(-1)?.end ?? 0, end: L.duration_sec }] })}>+ Section</button>
      </div>
    </section>
  );
}

/* ---------------- Questions ---------------- */
function newQuestion(type: QuestionType): Q {
  const base = { type, prompt: "", points: 1, explanation: "", case_sensitive: false } as const;
  switch (gradingKind(type)) {
    case "choice":
      if (type === "multiple_choice") return { ...base, data: { options: [{ id: "a", text: "" }, { id: "b", text: "" }, { id: "c", text: "" }] }, answer: { items: { q: [] } } };
      if (type === "true_false_not_given") return { ...base, data: { mode: "tfng", statements: [{ id: "1", text: "" }] }, answer: { items: {} } };
      if (type === "speaker_attitude") return { ...base, data: { items: [{ id: "1", text: "" }], options: ["agreement", "disagreement", "surprise", "uncertainty", "confidence", "criticism", "enthusiasm", "doubt"].map((x) => ({ id: x, text: x })) }, answer: { items: {} } };
      return { ...base, data: { items: [{ id: "1", text: "" }], options: [{ id: "A", text: "" }, { id: "B", text: "" }], multi: type === "multiple_matching" }, answer: { items: {} } };
    case "text":
      if (type === "short_answer" || type === "number_recognition") return { ...base, data: { items: [{ id: "1", text: "" }], max_words: type === "short_answer" ? 3 : undefined }, answer: { items: {} } };
      return { ...base, data: { text: type === "note_completion" ? "Topic: [[1]]\nDate: [[2]]" : "The speaker lives in [[1]].", max_words: 2 }, answer: { items: {} } };
    case "order": return { ...base, data: { events: [{ id: "a", text: "" }, { id: "b", text: "" }] }, answer: { order: ["a", "b"] } };
    default: return { ...base, points: 2, data: { start: 0, end: 5 }, answer: { text: "" } };
  }
}

function QuestionsTab({ L, up }: { L: LessonInput; up: (p: Partial<LessonInput>) => void }) {
  const [type, setType] = useState<QuestionType>("multiple_choice");
  const set = (i: number, q: Q) => up({ questions: L.questions.map((x, j) => (j === i ? q : x)) });
  const move = (i: number, d: number) => { const a = [...L.questions]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; up({ questions: a }); };
  return (
    <section className="space-y-4">
      {L.questions.length === 0 && <p className="la-card muted">No questions yet. Mix several types: don&apos;t use the same type for every lesson.</p>}
      {L.questions.map((q, i) => (
        <div key={i} className="la-card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="la-q-num">{i + 1}</span>
            <b className="mr-auto">{QUESTION_TYPE_LABEL[q.type as QuestionType]}</b>
            <label className="text-sm">Points per item <input type="number" min={0.5} max={20} step={0.5} className="la-input" style={{ width: 80, display: "inline-block" }} value={q.points ?? 1} onChange={(e) => set(i, { ...q, points: Number(e.target.value) })} /></label>
            <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            <button type="button" className="la-btn la-btn-danger la-btn-sm" onClick={() => confirm("Delete this question?") && up({ questions: L.questions.filter((_, j) => j !== i) })}>Delete</button>
          </div>
          <div><label className="la-label">Instructions shown to the student</label><input className="la-input" value={q.prompt} onChange={(e) => set(i, { ...q, prompt: e.target.value })} placeholder="e.g. Choose the correct answer." /></div>
          <QEditor q={q} set={(x) => set(i, x)} L={L} />
          <div><label className="la-label">Explanation (shown after submitting)</label><textarea className="la-textarea" style={{ minHeight: 70 }} value={q.explanation ?? ""} onChange={(e) => set(i, { ...q, explanation: e.target.value })} placeholder="Quote the words in the recording that give the answer." /></div>
          {L.sections.length > 1 && (
            <div><label className="la-label">Linked section</label><select className="la-select" style={{ maxWidth: 300 }} value={q.section ?? ""} onChange={(e) => set(i, { ...q, section: e.target.value === "" ? null : Number(e.target.value) })}><option value="">Whole recording</option>{L.sections.map((s, j) => <option key={j} value={j}>{s.title}</option>)}</select></div>
          )}
        </div>
      ))}
      <div className="la-card flex flex-wrap items-end gap-2">
        <div><label className="la-label" htmlFor="qt">Add a question</label><select id="qt" className="la-select" value={type} onChange={(e) => setType(e.target.value as QuestionType)}>{QUESTION_TYPES.map((t) => <option key={t} value={t}>{QUESTION_TYPE_LABEL[t]}</option>)}</select></div>
        <button type="button" className="la-btn la-btn-primary" onClick={() => up({ questions: [...L.questions, newQuestion(type)] })}>+ Add</button>
      </div>
    </section>
  );
}

function ListEditor({ label, items, onChange, prefix = "" }: { label: string; items: Choice[]; onChange: (c: Choice[]) => void; prefix?: string }) {
  return (
    <div>
      <p className="la-label">{label}</p>
      {items.map((c, i) => (
        <div key={i} className="mb-2 grid gap-2 grid-cols-[80px_1fr_auto]">
          <input className="la-input" aria-label="Id" value={c.id} onChange={(e) => onChange(items.map((x, j) => j === i ? { ...x, id: e.target.value.trim() } : x))} />
          <input className="la-input" aria-label="Text" value={c.text} onChange={(e) => onChange(items.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} />
          <button type="button" className="la-btn la-btn-danger la-btn-sm" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
        </div>
      ))}
      <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => onChange([...items, { id: prefix + String(items.length + 1), text: "" }])}>+ Add</button>
    </div>
  );
}

function QEditor({ q, set, L }: { q: Q; set: (q: Q) => void; L: LessonInput }) {
  const d = q.data;
  const ans = (q.answer ?? {}) as { items?: Record<string, string[]>; order?: string[]; text?: string };
  const items = ans.items ?? {};
  const setItem = (id: string, v: string[]) => set({ ...q, answer: { ...ans, items: { ...items, [id]: v } } });
  const kind = gradingKind(q.type as QuestionType);

  if (q.type === "multiple_choice") {
    const opts = d.options ?? [];
    return (
      <div className="space-y-2">
        <ListEditor label="Options" items={opts} onChange={(o) => set({ ...q, data: { ...d, options: o } })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!d.multi} onChange={(e) => set({ ...q, data: { ...d, multi: e.target.checked } })} /> More than one correct answer</label>
        {d.multi && <label className="text-sm">Students choose <input type="number" min={1} max={10} className="la-input" style={{ width: 70, display: "inline-block" }} value={d.pick ?? 2} onChange={(e) => set({ ...q, data: { ...d, pick: Number(e.target.value) } })} /></label>}
        <p className="la-label">Correct answer{d.multi ? "s" : ""}</p>
        <div className="flex flex-wrap gap-2">
          {opts.map((o) => (
            <label key={o.id} className="la-chip cursor-pointer">
              <input type={d.multi ? "checkbox" : "radio"} name={`mc-${q.prompt}`} checked={(items.q ?? []).includes(o.id)}
                onChange={(e) => setItem("q", d.multi ? (e.target.checked ? [...(items.q ?? []), o.id] : (items.q ?? []).filter((x) => x !== o.id)) : [o.id])} /> {o.id}
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (q.type === "true_false_not_given") {
    const st = d.statements ?? [];
    const opts = d.mode === "tf" ? ["T", "F"] : ["T", "F", "NG"];
    return (
      <div className="space-y-2">
        <label className="text-sm">Answer options <select className="la-select" style={{ width: 220, display: "inline-block" }} value={d.mode ?? "tfng"} onChange={(e) => set({ ...q, data: { ...d, mode: e.target.value as "tf" } })}><option value="tfng">True / False / Not Given</option><option value="tf">True / False</option></select></label>
        <ListEditor label="Statements" items={st} onChange={(s) => set({ ...q, data: { ...d, statements: s } })} />
        <p className="la-label">Answers</p>
        {st.map((s) => (
          <div key={s.id} className="flex items-center gap-2 text-sm"><span className="w-10 font-bold">{s.id}</span>
            {opts.map((o) => <label key={o} className="la-chip cursor-pointer"><input type="radio" name={`tf-${q.prompt}-${s.id}`} checked={(items[s.id] ?? [])[0] === o} onChange={() => setItem(s.id, [o])} /> {o}</label>)}
          </div>
        ))}
      </div>
    );
  }
  if (kind === "choice") {
    const its = d.items ?? [];
    const opts = d.options ?? [];
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <ListEditor label={q.type === "matching_headings" ? "Parts / sections" : q.type === "matching_speakers" ? "Statements" : "Items"} items={its} onChange={(x) => set({ ...q, data: { ...d, items: x } })} />
        <ListEditor label={q.type === "matching_speakers" ? "Speakers" : q.type === "speaker_attitude" ? "Attitudes" : "Options"} items={opts} onChange={(x) => set({ ...q, data: { ...d, options: x } })} prefix="" />
        {q.type === "multiple_matching" && <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={!!d.multi} onChange={(e) => set({ ...q, data: { ...d, multi: e.target.checked } })} /> An item can match more than one option</label>}
        <div className="md:col-span-2">
          <p className="la-label">Correct matches</p>
          {its.map((it) => (
            <div key={it.id} className="mb-1 flex flex-wrap items-center gap-2 text-sm"><span className="min-w-40">{it.id}. {it.text}</span>
              {opts.map((o) => (
                <label key={o.id} className="la-chip cursor-pointer"><input type={d.multi ? "checkbox" : "radio"} name={`m-${q.prompt}-${it.id}`} checked={(items[it.id] ?? []).includes(o.id)}
                  onChange={(e) => setItem(it.id, d.multi ? (e.target.checked ? [...(items[it.id] ?? []), o.id] : (items[it.id] ?? []).filter((x) => x !== o.id)) : [o.id])} /> {o.id}</label>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (q.type === "short_answer" || q.type === "number_recognition") {
    const its = d.items ?? [];
    return (
      <div className="space-y-2">
        <label className="text-sm">Max words <input type="number" min={1} max={10} className="la-input" style={{ width: 70, display: "inline-block" }} value={d.max_words ?? ""} onChange={(e) => set({ ...q, data: { ...d, max_words: e.target.value ? Number(e.target.value) : undefined } })} /></label>
        <ListEditor label="Questions" items={its} onChange={(x) => set({ ...q, data: { ...d, items: x } })} />
        <p className="la-label">Accepted answers (separate alternatives with |)</p>
        {its.map((it) => <div key={it.id} className="mb-1 flex items-center gap-2"><span className="w-10 font-bold">{it.id}</span><input className="la-input" value={(items[it.id] ?? []).join(" | ")} onChange={(e) => setItem(it.id, e.target.value.split("|").map((x) => x.trim()).filter(Boolean))} placeholder="e.g. 6.50 | £6.50 | six pounds fifty" /></div>)}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!q.case_sensitive} onChange={(e) => set({ ...q, case_sensitive: e.target.checked })} /> Capital letters must match</label>
      </div>
    );
  }
  if (kind === "text") {
    const gaps = [...(d.text ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]);
    return (
      <div className="space-y-2">
        {q.type === "note_completion" && <div><label className="la-label">Notes title</label><input className="la-input" value={d.title ?? ""} onChange={(e) => set({ ...q, data: { ...d, title: e.target.value } })} /></div>}
        <div><label className="la-label">Text with gaps — write [[1]], [[2]]… where the student types</label><textarea className="la-textarea" value={d.text ?? ""} onChange={(e) => set({ ...q, data: { ...d, text: e.target.value } })} /></div>
        <label className="text-sm">Max words per gap <input type="number" min={1} max={10} className="la-input" style={{ width: 70, display: "inline-block" }} value={d.max_words ?? ""} onChange={(e) => set({ ...q, data: { ...d, max_words: e.target.value ? Number(e.target.value) : undefined } })} /></label>
        {q.type === "summary_completion" && <div><label className="la-label">Word box (optional, one word per line; students pick instead of typing)</label><textarea className="la-textarea" style={{ minHeight: 70 }} value={(d.word_bank ?? []).join("\n")} onChange={(e) => set({ ...q, data: { ...d, word_bank: toLines(e.target.value).length ? toLines(e.target.value) : undefined } })} /></div>}
        <p className="la-label">Accepted answers per gap (separate alternatives with |)</p>
        {gaps.map((g) => <div key={g} className="mb-1 flex items-center gap-2"><span className="w-10 font-bold">{g}</span><input className="la-input" value={(items[g] ?? []).join(" | ")} onChange={(e) => setItem(g, e.target.value.split("|").map((x) => x.trim()).filter(Boolean))} /></div>)}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!q.case_sensitive} onChange={(e) => set({ ...q, case_sensitive: e.target.checked })} /> Capital letters must match</label>
      </div>
    );
  }
  if (kind === "order") {
    const ev = d.events ?? [];
    return (
      <div>
        <ListEditor label="Events in the CORRECT order (students see them shuffled)" items={ev} onChange={(x) => set({ ...q, data: { ...d, events: x }, answer: { order: x.map((e) => e.id) } })} prefix="e" />
      </div>
    );
  }
  // dictation
  return (
    <div className="space-y-2">
      {L.transcript.length > 0 && (
        <div><label className="la-label">Pick a sentence from the transcript</label>
          <select className="la-select" value="" onChange={(e) => { const s = L.transcript[Number(e.target.value)]; if (s) set({ ...q, data: { ...d, start: Math.max(0, s.start - 0.15), end: s.end + 0.2 }, answer: { text: s.text } }); }}>
            <option value="">Choose…</option>{L.transcript.map((s, i) => <option key={i} value={i}>{i + 1}. {s.text.slice(0, 90)}</option>)}
          </select></div>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <div><label className="la-label">Start (seconds)</label><input type="number" step="0.1" className="la-input" value={d.start ?? 0} onChange={(e) => set({ ...q, data: { ...d, start: Number(e.target.value) } })} /></div>
        <div><label className="la-label">End (seconds)</label><input type="number" step="0.1" className="la-input" value={d.end ?? 0} onChange={(e) => set({ ...q, data: { ...d, end: Number(e.target.value) } })} /></div>
      </div>
      <div><label className="la-label">Exact sentence (the answer)</label><textarea className="la-textarea" style={{ minHeight: 60 }} value={ans.text ?? ""} onChange={(e) => set({ ...q, answer: { text: e.target.value } })} /></div>
      <p className="la-hint">Scored by word-level accuracy. Capital letters and punctuation don&apos;t change the score; students see punctuation feedback.</p>
    </div>
  );
}

/* ---------------- Vocabulary ---------------- */
function VocabTab({ L, up }: { L: LessonInput; up: (p: Partial<LessonInput>) => void }) {
  const set = (i: number, v: V) => up({ vocab: L.vocab.map((x, j) => (j === i ? v : x)) });
  return (
    <section className="space-y-3">
      <p className="la-card la-card-tight text-sm">Students only see words you mark as <b>approved</b>. Check every definition and translation: never publish unchecked vocabulary.</p>
      {L.vocab.map((v, i) => (
        <div key={i} className="la-card grid gap-2 md:grid-cols-4">
          <input className="la-input" placeholder="Word or phrase" value={v.word} onChange={(e) => set(i, { ...v, word: e.target.value })} aria-label="Word" />
          <input className="la-input" placeholder="Part of speech" value={v.pos ?? ""} onChange={(e) => set(i, { ...v, pos: e.target.value })} aria-label="Part of speech" />
          <input className="la-input" placeholder="/IPA/" value={v.ipa ?? ""} onChange={(e) => set(i, { ...v, ipa: e.target.value })} aria-label="Pronunciation" />
          <select className="la-select" value={v.cefr ?? ""} onChange={(e) => set(i, { ...v, cefr: (e.target.value || null) as V["cefr"] })} aria-label="CEFR level"><option value="">CEFR…</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
          <input className="la-input md:col-span-2" placeholder="Definition in English" value={v.definition ?? ""} onChange={(e) => set(i, { ...v, definition: e.target.value })} aria-label="Definition" />
          <input className="la-input md:col-span-2" placeholder="Uzbek translation" value={v.uzbek ?? ""} onChange={(e) => set(i, { ...v, uzbek: e.target.value })} aria-label="Uzbek translation" />
          <input className="la-input md:col-span-2" placeholder="Example sentence" value={v.example ?? ""} onChange={(e) => set(i, { ...v, example: e.target.value })} aria-label="Example" />
          <input className="la-input" placeholder="Collocations, comma-separated" value={(v.collocations ?? []).join(", ")} onChange={(e) => set(i, { ...v, collocations: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} aria-label="Collocations" />
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={!!v.approved} onChange={(e) => set(i, { ...v, approved: e.target.checked })} /> Approved</label>
            <button type="button" className="la-btn la-btn-danger la-btn-sm ml-auto" onClick={() => up({ vocab: L.vocab.filter((_, j) => j !== i) })}>✕</button>
          </div>
        </div>
      ))}
      <button type="button" className="la-btn la-btn-primary" onClick={() => up({ vocab: [...L.vocab, { word: "", pos: "", definition: "", uzbek: "", example: "", ipa: "", collocations: [], cefr: null, approved: false }] })}>+ Add word</button>
    </section>
  );
}
