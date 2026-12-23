import Link from "next/link";
import LibraryPage from "@/components/listening/LibraryPage";

export const metadata = { title: "Listening Practice" };

const MODES = [
  { icon: "🎧", name: "Practice mode", text: "Pause, replay, change speed and jump back 5 seconds. See answers and explanations after you submit." },
  { icon: "⏱️", name: "Exam mode", text: "Limited plays, no transcript before you submit, and a timer when the teacher sets one. Like the real test." },
  { icon: "🔍", name: "Intensive mode", text: "Sentence by sentence. Replay any line, read it when the lesson allows, and try dictation." },
];

export default async function Practice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <LibraryPage
      title="Listening Practice"
      head={
        <div className="grid gap-3 md:grid-cols-3">
          {MODES.map((m) => (
            <div key={m.name} className="la-card la-card-tight"><div className="text-2xl" aria-hidden>{m.icon}</div><b>{m.name}</b><p className="muted text-sm">{m.text}</p></div>
          ))}
          <p className="text-sm muted md:col-span-3">Choose a mode at the top of any lesson. Want to train accuracy? Try <Link className="link" href="/listening/practice?type=dictation">dictation lessons</Link>.</p>
        </div>
      }
      intro="Practise every question type: multiple choice, True/False/Not Given, gap filling, note and summary completion, matching, ordering, dictation and more."
      fixed={{}} sp={await searchParams} action="/listening/practice"
    />
  );
}
