"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { countWords, lengthStatus, type ExamSpec } from "@/lib/content";
import { saveDraft, submitWriting } from "../../actions";

function clock(s: number) {
  const m = Math.floor(s / 60), r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function Editor({ id, task, initialText, initialSeconds, spec }: {
  id: string; task: string; initialText: string; initialSeconds: number; spec?: ExamSpec;
}) {
  const t = useTranslations("write");
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(true);
  const [state, setState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const last = useRef(initialText);
  const secRef = useRef(initialSeconds);
  secRef.current = seconds;

  useEffect(() => {
    if (!running) return;
    const h = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(h);
  }, [running]);

  const save = useCallback(async (snapshot = false) => {
    if (text === last.current && !snapshot) return;
    setState("saving");
    const r = await saveDraft({ id, text, seconds: secRef.current, snapshot });
    if (r.ok) { last.current = text; setState("saved"); } else setState("error");
  }, [id, text]);

  useEffect(() => {
    const h = setInterval(() => { void save(); }, 20000);
    return () => clearInterval(h);
  }, [save]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (text !== last.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [text]);

  const words = countWords(text);
  const status = lengthStatus(words, spec);
  const target = spec?.recommended_minutes ?? null;
  const over = target ? seconds > target * 60 : false;

  const submit = () => start(async () => {
    const r = await submitWriting({ id, text, seconds: secRef.current });
    if (r.ok) { last.current = text; router.push(`/submissions/${id}`); } else setState("error");
  });

  return (
    <div className="card flex flex-col gap-3 p-3 sm:p-6">
      <div className="sticky top-12 z-20 -mx-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-100 bg-white/95 px-3 py-2 text-sm backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0">
        <span className={`rounded-full px-3 py-1 font-semibold ${status === "short" ? "bg-amber-100 text-amber-800" : status === "long" ? "bg-orange-100 text-orange-800" : "bg-emerald-100 text-emerald-800"}`}>
          {t("words", { n: words })}
        </span>
        <span className="hidden text-slate-600 sm:inline">{t(`length.${task}`)}</span>
        <span className="ml-auto flex items-center gap-2">
          <span className={`font-mono text-base ${over ? "text-red-700" : ""}`} aria-label={t("timer")}>{clock(seconds)}</span>
          {target && <span className="text-xs text-slate-500">/ {target}:00</span>}
          <button type="button" className="btn-secondary min-h-10 px-3 py-1 text-sm" onClick={() => setRunning((r) => !r)}>{running ? t("pause") : t("resume")}</button>
        </span>
      </div>
      {!target && (task === "ml_1_1" || task === "ml_1_2") && <p className="text-xs text-slate-500">{t("part1Time")}</p>}
      <textarea
        className="input min-h-[40vh] flex-1 font-serif text-[16px] leading-relaxed lg:min-h-[50vh]"
        value={text}
        onChange={(e) => { setText(e.target.value); setState("dirty"); }}
        onBlur={() => void save()}
        spellCheck={false}
        maxLength={20000}
        aria-label={t("yourText")}
        placeholder={t("placeholder")}
      />
      <p className="text-xs text-slate-500">{t("spellcheckOff")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" onClick={() => void save(true)} disabled={state === "saving"}>{t("save")}</button>
        <span className="text-xs text-slate-500" role="status">
          {state === "saving" ? t("saving") : state === "saved" ? t("savedAuto") : state === "error" ? t("saveError") : t("unsaved")}
        </span>
        {!confirm ? (
          <button type="button" className="btn-primary w-full sm:ml-auto sm:w-auto" disabled={!text.trim()} onClick={() => setConfirm(true)}>{t("submit")}</button>
        ) : (
          <span className="flex w-full flex-wrap items-center gap-2 text-sm sm:ml-auto sm:w-auto">
            {t("confirmSubmit")}
            <button type="button" className="btn-primary" disabled={pending} onClick={submit}>{pending ? "…" : t("yesSubmit")}</button>
            <button type="button" className="btn-secondary" onClick={() => setConfirm(false)}>{t("cancel")}</button>
          </span>
        )}
      </div>
    </div>
  );
}
