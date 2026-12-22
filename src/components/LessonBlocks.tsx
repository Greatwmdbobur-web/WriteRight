import { getLocale, getTranslations } from "next-intl/server";
import RichText from "@/components/RichText";
import { pick } from "@/lib/content";

type Block = Record<string, unknown> & { type: string };

function Bilingual({ b, base = "" }: { b: Record<string, unknown>; base?: string }) {
  return <BilingualInner en={String(b[base ? `${base}_en` : "en"] ?? "")} uz={String(b[base ? `${base}_uz` : "uz"] ?? "")} />;
}

async function BilingualInner({ en, uz }: { en: string; uz: string }) {
  const locale = await getLocale();
  const t = await getTranslations("learn");
  const main = locale === "en" ? en : uz || en;
  const second = locale === "en" ? uz : en;
  return (
    <div>
      <RichText text={main} />
      {second && second !== main && (
        <details className="mt-2 text-sm text-slate-600">
          <summary className="cursor-pointer text-indigo-700">{locale === "en" ? t("showUzbek") : t("showEnglish")}</summary>
          <RichText text={second} className="mt-2" />
        </details>
      )}
    </div>
  );
}

export default async function LessonBlocks({ blocks }: { blocks: Block[] }) {
  const locale = await getLocale();
  const t = await getTranslations("learn");
  return (
    <div className="space-y-5">
      {blocks.map((b, i) => {
        const heading = pick(b, "heading", locale);
        switch (b.type) {
          case "explanation":
            return (
              <section key={i}>
                {heading && <h2 className="mb-2 text-lg font-semibold">{heading}</h2>}
                <Bilingual b={b} />
              </section>
            );
          case "tip":
            return <aside key={i} className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50 p-4"><p className="mb-1 text-xs font-semibold uppercase text-emerald-700">{t("tip")}</p><Bilingual b={b} /></aside>;
          case "examiner_note":
            return <aside key={i} className="rounded-xl border-l-4 border-indigo-500 bg-indigo-50 p-4"><p className="mb-1 text-xs font-semibold uppercase text-indigo-700">{t("examinerNote")}</p><Bilingual b={b} /></aside>;
          case "common_mistake":
            return (
              <aside key={i} className="rounded-xl border border-slate-200 p-4 text-sm">
                <p className="mb-1 text-xs font-semibold uppercase text-red-700">{t("commonMistake")}</p>
                <p><span className="text-red-700 line-through">{String(b.wrong)}</span></p>
                <p className="mt-1 text-emerald-800">✓ {String(b.right)}</p>
                <div className="mt-2 text-slate-700"><BilingualInner en={String(b.why_en ?? "")} uz={String(b.why_uz ?? "")} /></div>
              </aside>
            );
          case "example":
            return (
              <figure key={i} className="rounded-xl border border-slate-200 bg-white p-4">
                <figcaption className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {pick(b, "label", locale)}
                  {b.level ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-600">{String(b.level)}</span> : null}
                </figcaption>
                <div className="whitespace-pre-line rounded-lg bg-slate-50 p-3 font-serif text-[15px] leading-relaxed">{String(b.text ?? "")}</div>
                {(b.note_en || b.note_uz) ? <div className="mt-2 text-sm text-slate-700"><BilingualInner en={String(b.note_en ?? "")} uz={String(b.note_uz ?? "")} /></div> : null}
              </figure>
            );
          case "table": {
            const cols = (b[`columns_${locale}`] ?? b.columns_en) as string[];
            const rows = b.rows as { en: string[]; uz: string[] }[];
            return (
              <section key={i}>
                {heading && <h2 className="mb-2 text-lg font-semibold">{heading}</h2>}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead><tr>{cols.map((c, j) => <th key={j} className="border border-slate-300 bg-slate-100 p-2 text-left">{c}</th>)}</tr></thead>
                    <tbody>{rows.map((r, j) => <tr key={j}>{(r[locale as "en" | "uz"] ?? r.en).map((cell, k) => <td key={k} className="border border-slate-300 p-2 align-top"><RichText text={cell} /></td>)}</tr>)}</tbody>
                  </table>
                </div>
              </section>
            );
          }
          case "phrase_bank": {
            const groups = b.groups as { name_en: string; name_uz: string; rows: { en: string; uz: string; note_uz?: string }[] }[];
            return (
              <section key={i} className="space-y-3">
                <h2 className="text-lg font-semibold">{heading || t("phraseBank")}</h2>
                {groups.map((g, j) => (
                  <div key={j}>
                    <h3 className="mb-1 font-medium">{pick(g as never, "name", locale)}</h3>
                    <ul className="space-y-1 text-sm">
                      {g.rows.map((r, k) => (
                        <li key={k} className="rounded-lg bg-slate-50 px-3 py-2">
                          <span className="font-medium">{r.en}</span> <span className="text-slate-600">— {r.uz}</span>
                          {r.note_uz && <span className="block text-xs text-slate-500">{r.note_uz}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            );
          }
          case "checklist": {
            const items = b.items as (string | { en: string; uz: string })[];
            return (
              <section key={i} className="rounded-xl border border-slate-200 p-4">
                <h2 className="mb-2 text-lg font-semibold">{heading || t("checklist")}</h2>
                <ul className="space-y-1 text-sm">
                  {items.map((it, j) => <li key={j}>☐ {typeof it === "string" ? it : (it[locale as "en" | "uz"] ?? it.en)}</li>)}
                </ul>
              </section>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}
