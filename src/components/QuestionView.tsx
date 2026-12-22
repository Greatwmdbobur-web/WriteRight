import { getLocale, getTranslations } from "next-intl/server";
import VisualView from "@/components/Visual";

export type QuestionRow = {
  id: string;
  exam: string;
  task: string;
  set_code: string | null;
  topic: string;
  question_type: string;
  instruction_en: string;
  instruction_uz: string;
  input_text: string | null;
  required_points: { id: string; en: string; uz: string }[];
  visual: Record<string, unknown> | null;
  time_limit_minutes: number | null;
};

export default async function QuestionView({ q, showPoints = true }: { q: QuestionRow; showPoints?: boolean }) {
  const locale = await getLocale();
  const t = await getTranslations("write");
  const other = locale === "uz" ? "en" : "uz";
  return (
    <div className="space-y-4">
      {q.input_text && (
        <div className="whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">{q.input_text}</div>
      )}
      <p className="font-medium">{q.instruction_en}</p>
      {locale === "uz" && <p className="text-sm text-slate-600">{q.instruction_uz}</p>}
      {q.visual && <VisualView visual={q.visual as never} />}
      {showPoints && q.required_points?.length > 0 && (
        <details className="rounded-xl border border-slate-200 p-3 text-sm">
          <summary className="cursor-pointer font-medium">{t("requiredPoints")}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {q.required_points.map((p) => <li key={p.id}>{(p as Record<string, string>)[locale] || (p as Record<string, string>)[other]}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
