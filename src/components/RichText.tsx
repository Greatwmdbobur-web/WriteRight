import { Fragment } from "react";

/** Renders the small subset of Markdown used in lessons: paragraphs, line breaks and **bold**. */
export default function RichText({ text, className }: { text: string; className?: string }) {
  const paras = (text ?? "").trim().split(/\n{2,}/);
  return (
    <div className={className}>
      {paras.map((p, i) => (
        <p key={i} className="mb-2 last:mb-0">
          {p.split("\n").map((line, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {line.split(/(\*\*[^*]+\*\*)/g).map((part, n) =>
                part.startsWith("**") && part.endsWith("**") ? <strong key={n}>{part.slice(2, -2)}</strong> : <Fragment key={n}>{part}</Fragment>,
              )}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
