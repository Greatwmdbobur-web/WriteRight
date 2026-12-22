"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { checkAnswer, type CheckResult } from "../actions";

export type ItemRow = { id: string; position: number; max_points: number; prompt: Record<string, unknown> & { question_set?: string } };

const TEXT_TYPES = new Set(["gap_fill", "word_formation", "sentence_correction", "sentence_transformation", "paraphrasing", "short_writing"]);

function Item({ type, item, idx }: { type: string; item: ItemRow; idx: number }) {
  const t = useTranslations("learn");
  const locale = useLocale();
  const p = item.prompt as {
    stem?: string; text?: string; options?: string[]; multi?: boolean; buckets?: string[]; cards?: string[];
    parts?: string[]; pairs_left?: string[]; min_words?: number; max_words?: number;
  };
  const started = useRef(Date.now());
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<number[]>([]);
  const [order, setOrder] = useState<number[]>(() => (p.parts ?? []).map((_, i) => i));
  const [place, setPlace] = useState<(number | null)[]>(() => (p.cards ?? []).map(() => null));
  const [pairs, setPairs] = useState<(number | null)[]>(() => (p.pairs_left ?? []).map(() => null));
  const [result, setResult] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const isText = TEXT_TYPES.has(type);
  const isChoice = type === "multiple_choice" || type === "error_identification";
  const answer = () => {
    if (isText) return { text };
    if (isChoice) return { choice };
    if (type === "paragraph_ordering") return { order };
    if (type === "drag_drop") return { buckets: (p.buckets ?? []).map((_, b) => place.flatMap((v, c) => (v === b ? [c] : []))) };
    if (type === "vocabulary_matching") return { pairs: pairs.flatMap((r, l) => (r === null ? [] : [[l, r] as [number, number]])) };
    return { text };
  };
  const ready = isText ? text.trim().length > 0 : isChoice ? choice.length > 0 : type === "drag_drop" ? place.every((v) => v !== null) : type === "vocabulary_matching" ? pairs.every((v) => v !== null) : true;

  const submit = () => {
    setError(null);
    start(async () => {
      const r = await checkAnswer(item.id, answer(), (Date.now() - started.current) / 1000);
      if (r.error || !r.result) setError(t("checkFailed"));
      else setResult(r.result);
    });
  };

  const ref = result?.reference as Record<string, unknown> | undefined;
  const move = (i: number, d: number) => setOrder((o) => { const n = [...o]; const j = i + d; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });

  return (
    <li className="space-y-3 border-t border-slate-100 pt-4 first:border-0 first:pt-0">
      <div className="flex gap-2">
        <span className="text-sm font-semibold text-slate-500">{idx + 1}.</span>
        <div className="flex-1 space-y-3">
          {(p.stem || p.text) && <p className="whitespace-pre-line">{p.stem ?? p.text}</p>}
          {(p.min_words || p.max_words) && <p className="text-xs text-slate-500">{t("wordRange", { min: p.min_words ?? "–", max: p.max_words ?? "–" })}</p>}

          {isChoice && (
            <div className="space-y-1.5">
              {(p.options ?? []).map((o, i) => (
                <label key={i} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3 py-3 text-base hover:bg-slate-50">
                  <input
                    type={p.multi ? "checkbox" : "radio"} name={`${item.id}-c`} className="mt-1 h-5 w-5 shrink-0" disabled={!!result}
                    checked={choice.includes(i)}
                    onChange={() => setChoice((c) => (p.multi ? (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]) : [i]))}
                  />
                  {o}
                </label>
              ))}
              {p.multi && <p className="text-xs text-slate-500">{t("chooseAll")}</p>}
            </div>
          )}

          {isText && (type === "gap_fill" || type === "word_formation"
            ? <input className="input max-w-md" value={text} onChange={(e) => setText(e.target.value)} disabled={!!result} maxLength={200} aria-label={t("yourAnswer")} />
            : <textarea className="input min-h-24" value={text} onChange={(e) => setText(e.target.value)} disabled={!!result} maxLength={4000} aria-label={t("yourAnswer")} />)}

          {type === "paragraph_ordering" && (
            <ol className="space-y-1.5">
              {order.map((pi, i) => (
                <li key={pi} className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                  <span className="font-semibold">{i + 1}.</span><span className="flex-1">{p.parts?.[pi]}</span>
                  {!result && <span className="flex gap-1"><button type="button" className="btn-secondary h-10 w-10 p-0" onClick={() => move(i, -1)} aria-label={t("up")}>↑</button><button type="button" className="btn-secondary h-10 w-10 p-0" onClick={() => move(i, 1)} aria-label={t("down")}>↓</button></span>}
                </li>
              ))}
            </ol>
          )}

          {type === "drag_drop" && (
            <ul className="space-y-1.5">
              {(p.cards ?? []).map((c, ci) => (
                <li key={ci} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-full rounded-lg bg-slate-50 px-3 py-2 sm:w-auto sm:flex-1">{c}</span>
                  <select className="input w-full sm:w-auto" value={place[ci] ?? ""} disabled={!!result}
                    onChange={(e) => setPlace((pl) => pl.map((v, k) => (k === ci ? (e.target.value === "" ? null : Number(e.target.value)) : v)))}>
                    <option value="">{t("choose")}</option>
                    {(p.buckets ?? []).map((b, bi) => <option key={bi} value={bi}>{b}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}

          {type === "vocabulary_matching" && (
            <ul className="space-y-1.5">
              {(p.pairs_left ?? []).map((l, li) => (
                <li key={li} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-full font-medium sm:w-32">{l}</span>
                  <select className="input w-full sm:w-auto" value={pairs[li] ?? ""} disabled={!!result}
                    onChange={(e) => setPairs((pr) => pr.map((v, k) => (k === li ? (e.target.value === "" ? null : Number(e.target.value)) : v)))}>
                    <option value="">{t("choose")}</option>
                    {(p.options ?? []).map((o, oi) => <option key={oi} value={oi}>{o}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}

          {!result && (
            <button type="button" className="btn-primary w-full sm:w-auto" disabled={!ready || pending} onClick={submit}>
              {pending ? t("checking") : t("check")}
            </button>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          {result && (
            <div className={`rounded-xl p-3 text-sm ${!result.graded ? "bg-sky-50" : result.is_correct ? "bg-emerald-50" : "bg-amber-50"}`}>
              <p className="font-semibold">
                {!result.graded ? t("selfCheck") : result.is_correct ? t("correct") : (result.points ?? 0) > 0 ? t("partly", { points: result.points ?? 0, max: result.max_points }) : t("notQuite")}
              </p>
              {ref && <Reference type={type} prompt={p} ref_={ref} />}
              {(locale === "en" ? result.explanation_en : result.explanation_uz) && (
                <p className="mt-2 text-slate-700">{locale === "en" ? result.explanation_en : result.explanation_uz}</p>
              )}
              <button type="button" className="mt-2 text-xs text-brand-700" onClick={() => { setResult(null); started.current = Date.now(); }}>{t("tryAgain")}</button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function Reference({ type, prompt, ref_ }: { type: string; prompt: Record<string, unknown>; ref_: Record<string, unknown> }) {
  const t = useTranslations("learn");
  const opts = (prompt.options ?? []) as string[];
  const out: React.ReactNode[] = [];
  if (Array.isArray(ref_.accept)) {
    const acc = ref_.accept as (string | number)[];
    const shown = acc.map((a) => (typeof a === "number" ? opts[a] : a));
    out.push(<div key="a"><span className="font-medium">{t("answerKey")}:</span><ul className="list-disc pl-5">{shown.map((s, i) => <li key={i}>{s}</li>)}</ul></div>);
  }
  if (Array.isArray(ref_.order)) {
    const parts = (prompt.parts ?? []) as string[];
    out.push(<div key="o"><span className="font-medium">{t("answerKey")}:</span><ol className="list-decimal pl-5">{(ref_.order as number[]).map((i) => <li key={i}>{parts[i]}</li>)}</ol></div>);
  }
  if (Array.isArray(ref_.buckets)) {
    const cards = (prompt.cards ?? []) as string[]; const buckets = (prompt.buckets ?? []) as string[];
    out.push(<div key="b">{(ref_.buckets as number[][]).map((b, i) => <p key={i}><span className="font-medium">{buckets[i]}:</span> {b.map((c) => cards[c]).join("; ")}</p>)}</div>);
  }
  if (Array.isArray(ref_.pairs)) {
    const left = (prompt.pairs_left ?? []) as string[];
    out.push(<ul key="p" className="list-disc pl-5">{(ref_.pairs as [number, number][]).map(([l, r]) => <li key={l}>{left[l]} — {opts[r]}</li>)}</ul>);
  }
  if (typeof ref_.model === "string") out.push(<div key="m"><span className="font-medium">{t("model")}:</span><p className="mt-1 whitespace-pre-line rounded-lg bg-white p-2 font-serif">{ref_.model}</p></div>);
  const list = (ref_.rubric ?? ref_.key_features) as string[] | undefined;
  if (Array.isArray(list)) out.push(<div key="r"><span className="font-medium">{t("checkYourself")}:</span><ul className="list-disc pl-5">{list.map((s, i) => <li key={i}>{s}</li>)}</ul></div>);
  if (type === "short_writing" || type === "paraphrasing") out.push(<p key="n" className="text-xs text-slate-500">{t("aiLater")}</p>);
  return <div className="mt-2 space-y-2">{out}</div>;
}

export default function ExerciseCard({ type, title, instructions, items, question, writeHref }: {
  type: string; title: string; instructions: string; items: ItemRow[]; question: React.ReactNode; writeHref?: string;
}) {
  const t = useTranslations("learn");
  return (
    <section className="card space-y-4">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-slate-600">{instructions}</p>
      </div>
      {question}
      {type === "timed_writing" ? (
        writeHref ? <Link href={writeHref} className="btn-primary">{t("openEditor")}</Link> : null
      ) : (
        <ol className="space-y-4">{items.map((it, i) => <Item key={it.id} type={type} item={it} idx={i} />)}</ol>
      )}
    </section>
  );
}
