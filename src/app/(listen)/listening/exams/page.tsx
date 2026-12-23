import Link from "next/link";
import { requireReady } from "@/lib/auth";
import { loadLibrary } from "@/lib/listening/data";
import { LessonGrid } from "@/components/listening/LessonCard";
import { IELTS_BANDS } from "@/lib/listening/types";

export const metadata = { title: "IELTS & Cambridge" };


export default async function Exams() {
  const { supabase, user } = await requireReady("/listening/exams");
  const lib = await loadLibrary(supabase, user.id);
  const ielts = lib.filter((l) => l.exam === "ielts" || l.categories.includes("ielts"));
  const camb = lib.filter((l) => (l.exam && l.exam !== "ielts") || l.categories.includes("cambridge"));
  return (
    <div className="la-container py-8 space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-extrabold">🎯 IELTS &amp; Cambridge practice</h1>
        <p className="muted max-w-3xl">Exam-style practice with original recordings and questions written by Listening Academy. These are <b>not</b> official IELTS or Cambridge papers, and the scores below are estimates, not official results.</p>
      </header>
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">IELTS-style listening</h2>
        <p className="muted text-sm">Four sections, 40 questions, increasing difficulty: everyday conversation, everyday monologue, academic discussion, academic lecture. Exam mode plays each recording once.</p>
        <LessonGrid lessons={ielts} empty="IELTS-style practice tests are being prepared." />
        <details className="la-card">
          <summary className="cursor-pointer font-bold">How we estimate a band from a 40-question test</summary>
          <p className="mt-2 text-sm muted">This table follows the commonly published approximate conversion for IELTS Listening. Official conversions vary slightly between test versions, so treat it as a rough guide.</p>
          <table className="la-table mt-2" style={{ maxWidth: 360 }}>
            <thead><tr><th>Correct answers</th><th>Estimated band</th></tr></thead>
            <tbody>{IELTS_BANDS.map(([lo, hi, b]) => <tr key={b}><td>{lo}–{hi}</td><td><b>{b}</b></td></tr>)}</tbody>
          </table>
        </details>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">Cambridge-style listening</h2>
        <p className="muted text-sm">Practice in the formats of B1 Preliminary, B2 First, C1 Advanced and C2 Proficiency: multiple choice, sentence completion and multiple matching.</p>
        <LessonGrid lessons={camb} empty="Cambridge-style practice is being prepared." />
      </section>
      <p className="text-sm muted">IELTS is a registered trademark of the British Council, IDP and Cambridge University Press &amp; Assessment. Cambridge English qualifications are owned by Cambridge University Press &amp; Assessment. Listening Academy is not affiliated with them. <Link className="link" href="/listening/explore?qtype=note_completion">Practise note completion</Link></p>
    </div>
  );
}
