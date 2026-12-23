import Link from "next/link";
import GenerateForm from "./GenerateForm";


export const metadata = { title: "Generate a lesson" };
export const maxDuration = 300;

export default async function Generate() {
  const configured = Boolean(process.env.ANTHROPIC_API_KEY);
  return (
    <div className="la-container la-narrow py-8 space-y-5">
      <p className="text-sm"><Link className="link" href="/listening/teach">← Teacher studio</Link></p>
      <h1 className="text-3xl font-extrabold">🤖 Generate an original lesson</h1>
      <p className="muted">The AI writes an original script, speaker descriptions, audio instructions, vocabulary with Uzbek translations, pre- and post-listening tasks, questions, answer key and explanations. The result is always saved as a <b>draft</b>: a teacher must check it, add a real recording or a text-to-speech file, approve the vocabulary and tick the quality checklist before students can see it. A text script is never presented as a recording.</p>
      {!configured && (
        <div className="la-card" style={{ background: "var(--la-accent-bg)" }}>
          <p className="font-bold">Not configured yet</p>
          <p className="text-sm">This feature uses the Anthropic API (Claude Opus 5.6), which is billed per use. To turn it on, add an <code>ANTHROPIC_API_KEY</code> environment variable to the Vercel project and redeploy. Anthropic requires 30-day data retention for this model. Until then, create lessons by hand in the <Link className="link" href="/listening/teach/lesson/new">lesson editor</Link>.</p>
        </div>
      )}
      <GenerateForm configured={configured} />
      <p className="text-xs muted">Audio: this platform has no built-in text-to-speech service yet. Record the script yourself, or create an MP3 with a text-to-speech tool you have the right to use, then upload it in the editor and sync the sentences.</p>
    </div>
  );
}
