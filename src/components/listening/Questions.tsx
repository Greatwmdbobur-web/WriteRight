"use client";
import { Fragment, useMemo } from "react";
import { QUESTION_TYPE_LABEL, countItems, type Choice, type Question, type QuestionResult } from "@/lib/listening/types";
export { countItems };

export type Responses = Record<string, unknown>;
type R = Record<string, unknown>;

type Props = {
  questions: Question[]; responses: Responses; onChange: (qid: number, value: unknown) => void;
  results: Record<string, QuestionResult> | null; disabled: boolean;
  onPlayRange?: (start: number, end: number) => void; rangePlays?: Record<number, number>; maxRangePlays?: number;
};

const TFNG: Choice[] = [{ id: "T", text: "True" }, { id: "F", text: "False" }, { id: "NG", text: "Not Given" }];
const TF: Choice[] = [{ id: "T", text: "True" }, { id: "F", text: "False" }];

/** Deterministic shuffle so ordering tasks look the same after a reload. */
function seeded<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  // Never show the events already in the right order.
  if (a.length > 1 && a.every((x, i) => x === arr[i])) a.push(a.shift()!);
  return a;
}

export function wordDiff(reference: string, given: string) {
  const norm = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, "");
  const ref = reference.split(/\s+/).filter(Boolean);
  const got = given.split(/\s+/).filter(Boolean);
  const a = ref.map(norm), b = got.map(norm);
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops: { kind: "ok" | "miss" | "extra"; word: string }[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] && a[i] === b[j]) { ops.push({ kind: "ok", word: got[j] }); i++; j++; }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { ops.push({ kind: "extra", word: got[j] }); j++; }
    else { ops.push({ kind: "miss", word: ref[i] }); i++; }
  }
  const punct = (s: string) => (s.match(/[.,!?;:'"]/g) ?? []).join("");
  return { ops, punctuationMatches: punct(reference) === punct(given) };
}

function Verdict({ ok }: { ok: boolean }) {
  return ok ? <span className="la-tag-ok">✓ Correct</span> : <span className="la-tag-bad">✗ Not quite</span>;
}

/** The prompt already states the word limit (IELTS style, e.g. "ONE WORD AND/OR A NUMBER"), so don't repeat it differently. */
function showWordHint(q: Question) {
  return !/\b(WORDS?|NUMBER)\b/.test(q.prompt ?? "");
}

/** Show an option's id beside its text only when the id is a short letter code that the text doesn't already start with. */
function showId(o: Choice) {
  return o.id.length <= 3 && !o.text.trim().toLowerCase().startsWith(o.id.toLowerCase() + " ");
}

function optionText(opts: Choice[] | undefined, id: string) {
  return opts?.find((o) => o.id === id)?.text ?? id;
}

export default function Questions(p: Props) {
  let n = 0;
  return (
    <div>
      {p.questions.map((q) => {
        const res = p.results?.[String(q.id)] ?? null;
        const value = p.responses[String(q.id)];
        const set = (v: unknown) => p.onChange(q.id, v);
        const start = n + 1;
        const items = countItems(q);
        n += items;
        return (
          <section key={q.id} className="la-q" aria-labelledby={`q${q.id}-h`}>
            <div className="la-q-head">
              <span className="la-q-num" aria-hidden>{items > 1 ? `${start}–${start + items - 1}` : start}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide muted">{QUESTION_TYPE_LABEL[q.type]}</p>
                <h3 id={`q${q.id}-h`} className="font-bold">{q.prompt}</h3>
              </div>
              {res && <span className="la-chip" aria-label={`Score ${res.earned} of ${res.max}`}>{fmt(res.earned)}/{fmt(res.max)}</span>}
            </div>
            <Body q={q} value={value} set={set} res={res} disabled={p.disabled} p={p} start={start} />
            {res && (res.explanation || q.type === "dictation") && (
              <div className={`la-feedback ${res.earned >= res.max ? "ok" : "bad"}`}>
                {res.explanation && <p><b>Why: </b>{res.explanation}</p>}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function fmt(x: number) { return Number.isInteger(Number(x)) ? String(Number(x)) : Number(x).toFixed(1); }


function Body({ q, value, set, res, disabled, p, start }: { q: Question; value: unknown; set: (v: unknown) => void; res: QuestionResult | null; disabled: boolean; p: Props; start: number }) {
  const d = q.data;
  const hint = showWordHint(q);
  const v = (value ?? {}) as R;

  if (q.type === "multiple_choice") {
    const multi = !!d.multi;
    const picked: string[] = Array.isArray(v.q) ? (v.q as string[]) : typeof v.q === "string" ? [v.q] : [];
    const correct = res?.items.q?.correct ?? [];
    return (
      <fieldset disabled={disabled}>
        <legend className="sr-only">{q.prompt}</legend>
        {multi && d.pick && <p className="muted text-sm">Choose {d.pick}.</p>}
        {(d.options ?? []).map((o) => {
          const on = picked.includes(o.id);
          const cls = res ? (correct.includes(o.id) ? "ok" : on ? "bad" : "") : "";
          return (
            <label key={o.id} className={`la-option ${cls}`}>
              <input
                type={multi ? "checkbox" : "radio"} name={`q${q.id}`} checked={on} disabled={disabled}
                onChange={() => {
                  if (!multi) return set({ q: o.id });
                  const next = on ? picked.filter((x) => x !== o.id) : d.pick && picked.length >= d.pick ? picked : [...picked, o.id];
                  set({ q: next });
                }}
              />
              <span><b className="mr-2 uppercase" aria-hidden>{o.id}</b>{o.text}</span>
              {res && correct.includes(o.id) && <span className="ml-auto la-tag-ok" aria-label="correct answer">✓</span>}
            </label>
          );
        })}
      </fieldset>
    );
  }

  if (q.type === "true_false_not_given") {
    const opts = d.mode === "tf" ? TF : TFNG;
    return (
      <div>
        {(d.statements ?? []).map((s, i) => {
          const r = res?.items[s.id];
          return (
            <fieldset key={s.id} className="la-match" disabled={disabled}>
              <legend className="contents"><span>{start + i}. {s.text}</span></legend>
              <div className="flex flex-wrap gap-2">
                {opts.map((o) => {
                  const on = v[s.id] === o.id;
                  const cls = r ? (r.correct?.includes(o.id) ? "ok" : on ? "bad" : "") : "";
                  return (
                    <label key={o.id} className={`la-option ${cls}`} style={{ marginTop: 0, minHeight: 40, padding: "6px 12px" }}>
                      <input type="radio" name={`q${q.id}-${s.id}`} checked={on} disabled={disabled} onChange={() => set({ ...v, [s.id]: o.id })} />
                      {o.text}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    );
  }

  if (["matching_speakers", "matching_information", "matching_headings", "speaker_attitude", "multiple_matching"].includes(q.type)) {
    const multi = q.type === "multiple_matching" && d.multi;
    return (
      <div>
        {(d.options?.length ?? 0) > 0 && !multi && (
          <div className="la-bank" aria-label="Options">
            {d.options!.map((o) => <span key={o.id} className="la-chip">{showId(o) && <><b>{o.id}</b>&nbsp;</>}{o.text}</span>)}
          </div>
        )}
        {(d.items ?? []).map((it) => {
          const r = res?.items[it.id];
          const cur = v[it.id];
          return (
            <div key={it.id} className="la-match">
              <span id={`q${q.id}-${it.id}`}>{it.text}</span>
              {multi ? (
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`q${q.id}-${it.id}`}>
                  {(d.options ?? []).map((o) => {
                    const arr = Array.isArray(cur) ? (cur as string[]) : [];
                    const on = arr.includes(o.id);
                    const cls = r ? (r.correct?.includes(o.id) ? "ok" : on ? "bad" : "") : "";
                    return (
                      <label key={o.id} className={`la-option ${cls}`} style={{ marginTop: 0, minHeight: 40, padding: "6px 12px" }}>
                        <input type="checkbox" disabled={disabled} checked={on} onChange={() => set({ ...v, [it.id]: on ? arr.filter((x) => x !== o.id) : [...arr, o.id] })} />
                        {o.text}
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <select
                    className="la-select" aria-labelledby={`q${q.id}-${it.id}`} disabled={disabled}
                    value={typeof cur === "string" ? cur : ""} onChange={(e) => set({ ...v, [it.id]: e.target.value })}
                    style={r ? { borderColor: r.ok ? "var(--la-success)" : "var(--la-danger)" } : undefined}
                  >
                    <option value="">Choose…</option>
                    {(d.options ?? []).map((o) => <option key={o.id} value={o.id}>{showId(o) ? `${o.id} – ` : ""}{o.text}</option>)}
                  </select>
                  {r && !r.ok && <p className="mt-1 text-sm"><span className="la-tag-ok">Answer:</span> {(r.correct ?? []).map((c) => optionText(d.options, c)).join(", ")}</p>}
                </div>
              )}
              {multi && r && !r.ok && <p className="text-sm sm:col-span-2"><span className="la-tag-ok">Answer:</span> {(r.correct ?? []).map((c) => optionText(d.options, c)).join(" + ")}</p>}
            </div>
          );
        })}
      </div>
    );
  }

  if (["gap_fill", "sentence_completion", "note_completion", "summary_completion"].includes(q.type)) {
    return <GapText q={q} v={v} set={set} res={res} disabled={disabled} start={start} />;
  }

  if (q.type === "short_answer" || q.type === "number_recognition") {
    return (
      <div>
        {d.max_words && hint && <p className="muted mb-2 text-sm">Write no more than {d.max_words} word{d.max_words === 1 ? "" : "s"}{q.type === "number_recognition" ? " or numbers" : ""}.</p>}
        {(d.items ?? []).map((it) => {
          const r = res?.items[it.id];
          return (
            <div key={it.id} className="la-match">
              <label htmlFor={`q${q.id}-${it.id}`}>{it.text}</label>
              <div>
                <input
                  id={`q${q.id}-${it.id}`} className="la-input" disabled={disabled} autoComplete="off" spellCheck={false}
                  inputMode={q.type === "number_recognition" ? "text" : undefined}
                  value={typeof v[it.id] === "string" ? (v[it.id] as string) : ""} onChange={(e) => set({ ...v, [it.id]: e.target.value })}
                  style={r ? { borderColor: r.ok ? "var(--la-success)" : "var(--la-danger)" } : undefined}
                />
                {r && !r.ok && <p className="mt-1 text-sm"><span className="la-tag-ok">Accepted:</span> {(r.correct ?? []).slice(0, 3).join(" / ")}</p>}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (q.type === "ordering") {
    return <Ordering q={q} v={v} set={set} res={res} disabled={disabled} />;
  }

  if (q.type === "dictation") {
    const text = typeof v.text === "string" ? v.text : "";
    const r = res?.items.text;
    const used = p.rangePlays?.[q.id] ?? 0;
    const limit = p.maxRangePlays ?? Infinity;
    const reference = typeof res?.answer?.text === "string" ? (res.answer.text as string) : "";
    const diff = res ? wordDiff(reference, text) : null;
    return (
      <div className="space-y-2">
        {typeof d.start === "number" && typeof d.end === "number" && p.onPlayRange && (
          <button type="button" className="la-btn la-btn-secondary la-btn-sm" disabled={disabled || used >= limit} onClick={() => p.onPlayRange!(d.start!, d.end!)}>
            ▶ Play this sentence{Number.isFinite(limit) ? ` (${Math.max(0, limit - used)} left)` : ""}
          </button>
        )}
        <label className="sr-only" htmlFor={`q${q.id}-d`}>Write what you hear</label>
        <textarea
          id={`q${q.id}-d`} className="la-textarea" style={{ minHeight: 80 }} disabled={disabled} spellCheck={false} autoComplete="off"
          value={text} onChange={(e) => set({ text: e.target.value.slice(0, 2000) })} placeholder="Type exactly what you hear…"
        />
        {r && diff && (
          <div className="la-feedback">
            <p><b>Accuracy: {Math.round((r.accuracy ?? 0) * 100)}%</b> · {r.matched} of {r.reference_words} words matched{text.trim() ? " (wrong or extra words also lower the score)" : ""}</p>
            <p className="mt-1 leading-8" aria-label="Your answer compared with the original">
              {diff.ops.map((o, i) => <Fragment key={i}><span className={o.kind === "ok" ? "la-word-ok" : o.kind === "miss" ? "la-word-miss" : "la-word-extra"} title={o.kind === "miss" ? "missing word" : o.kind === "extra" ? "incorrect or extra word" : "correct"}>{o.word}</span>{" "}</Fragment>)}
            </p>
            <p className="text-sm muted">Green = correct · <span className="la-word-miss">underlined</span> = missing · <span className="la-word-extra">crossed</span> = incorrect or extra.</p>
            <p className="mt-1"><b>Original:</b> {reference}</p>
            {text.trim() !== "" && !diff.punctuationMatches && <p className="text-sm muted">Punctuation differs from the original (this doesn&apos;t change your score).</p>}
          </div>
        )}
      </div>
    );
  }
  return null;
}

function GapText({ q, v, set, res, disabled, start }: { q: Question; v: R; set: (x: unknown) => void; res: QuestionResult | null; disabled: boolean; start: number }) {
  const d = q.data;
  const order = [...(d.text ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].map((x) => x[1]);
  const num = (gid: string) => start + Math.max(0, order.indexOf(gid));
  const lines = (d.text ?? "").split("\n");
  const notes = q.type === "note_completion";
  const bank = d.word_bank;
  const body = (
    <>
      {lines.map((line, li) => {
        const parts = line.split(/(\[\[[^\]]+\]\])/g);
        return (
          <p key={li} className={notes ? "" : "leading-10"}>
            {parts.map((part, pi) => {
              const m = part.match(/^\[\[([^\]]+)\]\]$/);
              if (!m) return <Fragment key={pi}>{part}</Fragment>;
              const gid = m[1];
              const r = res?.items[gid];
              const style = r ? { borderColor: r.ok ? "var(--la-success)" : "var(--la-danger)" } : undefined;
              return (
                <span key={pi} className="whitespace-nowrap">
                  <span className="la-chip mr-1" aria-hidden>{num(gid)}</span>
                  {bank ? (
                    <select className="la-inline-input" aria-label={`Question ${num(gid)}`} disabled={disabled} style={style} value={typeof v[gid] === "string" ? (v[gid] as string) : ""} onChange={(e) => set({ ...v, [gid]: e.target.value })}>
                      <option value="">…</option>
                      {bank.map((w) => <option key={w} value={w}>{w}</option>)}
                    </select>
                  ) : (
                    <input className="la-inline-input" aria-label={`Question ${num(gid)}`} disabled={disabled} autoComplete="off" spellCheck={false} style={style} value={typeof v[gid] === "string" ? (v[gid] as string) : ""} onChange={(e) => set({ ...v, [gid]: e.target.value })} />
                  )}
                  {r && !r.ok && <span className="la-tag-ok ml-1 text-sm">→ {(r.correct ?? [])[0]}</span>}
                </span>
              );
            })}
          </p>
        );
      })}
    </>
  );
  return (
    <div>
      {d.max_words && showWordHint(q) && <p className="muted mb-2 text-sm">Write no more than {d.max_words} word{d.max_words === 1 ? "" : "s"} for each answer.</p>}
      {bank && <div className="la-bank" aria-label="Word box">{bank.map((w) => <span key={w} className="la-chip la-chip-blue">{w}</span>)}</div>}
      {notes ? <div className="la-notes">{d.title && <p className="font-bold" style={{ fontFamily: "inherit" }}>{d.title}</p>}{body}</div> : body}
    </div>
  );
}

function Ordering({ q, v, set, res, disabled }: { q: Question; v: R; set: (x: unknown) => void; res: QuestionResult | null; disabled: boolean }) {
  const events = q.data.events ?? [];
  const initial = useMemo(() => seeded(events, q.id * 7919).map((e) => e.id), [events, q.id]);
  const order = Array.isArray(v.order) && (v.order as string[]).length === events.length ? (v.order as string[]) : initial;
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    set({ order: next });
  };
  return (
    <ol className="space-y-2" aria-label="Events in order">
      {order.map((idv, i) => {
        const e = events.find((x) => x.id === idv)!;
        const r = res ? res.items[(res.answer.order as string[] | undefined)?.[i] ?? ""] : null;
        const ok = res ? (res.answer.order as string[] | undefined)?.[i] === idv : null;
        return (
          <li key={idv} className={`la-option ${ok === true ? "ok" : ok === false ? "bad" : ""}`} style={{ marginTop: 0 }}>
            <span className="la-q-num">{i + 1}</span>
            <span className="flex-1">{e?.text}</span>
            {!disabled && (
              <span className="flex gap-1">
                <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move "${e?.text}" up`}>↑</button>
                <button type="button" className="la-btn la-btn-ghost la-btn-sm" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Move "${e?.text}" down`}>↓</button>
              </span>
            )}
            {r && ok === false && <span className="text-sm muted">should be: {events.find((x) => x.id === (res!.answer.order as string[])[i])?.text}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** What a question counts as when the learner leaves it untouched (only ordering has a visible default). */
export function defaultResponse(q: Question): unknown {
  if (q.type === "ordering") return { order: seeded(q.data.events ?? [], q.id * 7919).map((e) => e.id) };
  return undefined;
}

export function answeredCount(questions: Question[], responses: Responses): { done: number; total: number } {
  let done = 0, total = 0;
  for (const q of questions) {
    const v = (responses[String(q.id)] ?? {}) as R;
    if (q.type === "ordering") {
      const n = countItems(q);
      total += n;
      if (Array.isArray(v.order)) done += n;
      continue;
    }
    if (q.type === "multiple_choice" || q.type === "dictation") {
      total += 1;
      if (q.type === "dictation" ? String(v.text ?? "").trim() !== "" : Array.isArray(v.q) ? (v.q as string[]).length > 0 : !!v.q) done += 1;
      continue;
    }
    const ids = q.type === "true_false_not_given" ? (q.data.statements ?? []).map((s) => s.id)
      : ["gap_fill", "sentence_completion", "note_completion", "summary_completion"].includes(q.type)
        ? [...(q.data.text ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1])
        : (q.data.items ?? []).map((i) => i.id);
    total += ids.length;
    done += ids.filter((i) => { const x = v[i]; return Array.isArray(x) ? x.length > 0 : typeof x === "string" && x.trim() !== ""; }).length;
  }
  return { done, total };
}
