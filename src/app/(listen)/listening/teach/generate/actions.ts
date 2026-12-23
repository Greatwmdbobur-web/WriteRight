"use server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { QUESTION_TYPES } from "@/lib/listening/types";
import { saveLesson, type LessonInput } from "../actions";

const spec = z.object({
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]), topic: z.string().trim().min(3).max(200),
  minutes: z.coerce.number().min(1).max(30), format: z.enum(["conversation", "interview", "story", "podcast", "news", "documentary", "lecture", "debate", "monologue", "dictation"]),
  accent: z.enum(["british", "american", "australian", "canadian", "irish", "scottish", "new_zealand", "south_african", "international", "mixed"]),
  speakers: z.coerce.number().int().min(1).max(5), speed: z.enum(["slow", "natural", "fast"]),
  vocab: z.enum(["basic", "level", "challenging"]), questions: z.coerce.number().int().min(3).max(20),
  types: z.array(z.enum(QUESTION_TYPES)).min(1).max(15), objectives: z.string().max(500).default(""),
});


const FORMAT = `Return ONLY one JSON object, no prose, in this exact shape:
{"title": str, "summary": str (max 400 chars), "speakers": [{"id":"A","name":str,"role":str,"accent":str,"description":str}],
 "audio_instructions": str (how to record or synthesise: voices, pace, pauses, sound effects to avoid),
 "lines": [{"s": speakerId, "t": one sentence or short turn}],
 "pre_listening": {"intro": str, "warmup": [str], "prediction": [str]},
 "questions": [ {"type": one of the allowed types, "prompt": str, "data": {...}, "answer": {...}, "explanation": str, "points": 1} ],
 "vocab": [{"word","pos","definition","uzbek","example","ipa","collocations":[str],"cefr"}],
 "post_listening": {"discussion":[str], "speaking":[str], "writing": str, "critical":[str]}}
Question data/answer formats:
- multiple_choice: data {"options":[{"id":"a","text":..}], "multi"?:bool, "pick"?:n}; answer {"items":{"q":["a"]}}
- true_false_not_given: data {"mode":"tfng"|"tf","statements":[{"id":"1","text":..}]}; answer {"items":{"1":["T"|"F"|"NG"]}}
- matching_speakers / matching_information / matching_headings / speaker_attitude / multiple_matching: data {"items":[{"id":"1","text":..}],"options":[{"id":"A","text":..}],"multi"?:bool}; answer {"items":{"1":["A"]}}
- gap_fill / sentence_completion / note_completion / summary_completion: data {"text":"... [[1]] ... [[2]]", "max_words":n, "title"?:str, "word_bank"?:[str]}; answer {"items":{"1":["accepted","alternative"]}}
- short_answer / number_recognition: data {"items":[{"id":"1","text":question}],"max_words":n}; answer {"items":{"1":["accepted",...]}}
- ordering: data {"events":[{"id":"a","text":..}]} in the CORRECT order; answer {"order":["a","b",...]}
- dictation: data {"line": index of the line to dictate}; answer {"text": that exact line}`;

export async function generateLesson(_: unknown, fd: FormData): Promise<{ ok: true; id: number } | { ok: false; error: string } | null> {
  const p = spec.safeParse({
    level: fd.get("level"), topic: fd.get("topic"), minutes: fd.get("minutes"), format: fd.get("format"), accent: fd.get("accent"),
    speakers: fd.get("speakers"), speed: fd.get("speed"), vocab: fd.get("vocab"), questions: fd.get("questions"),
    types: fd.getAll("types"), objectives: fd.get("objectives") ?? "",
  });
  if (!p.success) return { ok: false, error: "Fill in every field and choose at least one question type." };
  await requireRole(["teacher", "admin"], "/listening/teach/generate");
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "The AI generator is not configured: add ANTHROPIC_API_KEY to the Vercel project's environment variables." };
  const s = p.data;
  const wpm = { A1: 95, A2: 110, B1: 130, B2: 145, C1: 155, C2: 165 }[s.level];
  const words = Math.round(s.minutes * wpm);
  const client = new Anthropic();
  let text = "";
  try {
    const stream = client.beta.messages.stream({
      model: "claude-opus-5-6",
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: "You are an expert ELT materials writer and CEFR assessment specialist writing ORIGINAL listening lessons for Uzbek university students. Never copy published material. Invent people, places and organisations; do not state real statistics as fact. Write natural spoken English that matches the CEFR level in vocabulary, grammar and sentence length. Every question must be answerable only from the recording, with one clearly correct answer and plausible distractors. Explanations quote the words in the script that give the answer. Uzbek translations must be accurate Latin-script Uzbek.",
      messages: [{
        role: "user",
        content: `Write a ${s.level} ${s.format} about: ${s.topic}.
Length: about ${words} words of script (${s.minutes} minutes at about ${wpm} words per minute). Speakers: ${s.speakers}. Accent: ${s.accent}. Speech speed: ${s.speed}. Vocabulary: ${s.vocab === "level" ? `typical of ${s.level}` : s.vocab === "basic" ? "simpler than the level" : "slightly above the level"}.
Questions: ${s.questions} items in total, using these types: ${s.types.join(", ")}.
${s.objectives ? `Learning objectives: ${s.objectives}` : ""}
Include 6–10 vocabulary items from the script.
${FORMAT}`,
      }],
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") return { ok: false, error: "The AI declined this topic. Try different wording." };
    if (msg.stop_reason === "max_tokens") return { ok: false, error: "The lesson was too long to finish. Ask for fewer minutes or questions." };
    for (const b of msg.content) if (b.type === "text") text += b.text;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, error: "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: "The AI service is busy. Try again in a minute." };
    if (e instanceof Anthropic.APIError) return { ok: false, error: `The AI service returned an error (${e.status ?? "network"}). Try again.` };
    return { ok: false, error: "Could not reach the AI service. Try again." };
  }
  let g: { title: string; summary: string; speakers: { id: string; name: string; role?: string; accent?: string; description?: string }[]; audio_instructions?: string; lines: { s: string; t: string }[]; pre_listening?: Record<string, unknown>; post_listening?: Record<string, unknown>; questions: (LessonInput["questions"][number] & { data: { line?: number } })[]; vocab?: LessonInput["vocab"] };
  try {
    g = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return { ok: false, error: "The AI answer could not be read. Try again." };
  }
  const lines = (g.lines ?? []).filter((l) => l?.t);
  const estSec = Math.round((lines.reduce((n, l) => n + l.t.split(/\s+/).length, 0) / wpm) * 60);
  const slug = `${s.level.toLowerCase()}-${g.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50)}-${Date.now().toString(36).slice(-4)}`;
  const input: LessonInput = {
    slug, title: g.title.slice(0, 160), summary: (g.summary ?? "").slice(0, 600), level: s.level,
    duration_band: estSec < 210 ? "short" : estSec < 450 ? "medium" : estSec < 930 ? "long" : "extended", duration_sec: Math.min(estSec, 7200),
    content_type: s.format, accent: s.accent, exam: null, difficulty: 3, featured: false, ai_generated: true,
    speakers: (g.speakers ?? []).slice(0, 10).map((x) => ({ id: String(x.id).slice(0, 10), name: String(x.name).slice(0, 60), role: x.role?.slice(0, 80), accent: x.accent?.slice(0, 30) })),
    media: { kind: "audio", synthetic: false },
    cues: lines.map((l) => ({ start: 0, end: 0, speaker: l.s })),
    transcript: lines.map((l) => ({ start: 0, end: 0, speaker: l.s, text: l.t.slice(0, 2000) })),
    sections: [],
    pre_listening: { ...(g.pre_listening ?? {}), production_notes: `AI DRAFT. Speakers: ${(g.speakers ?? []).map((x) => `${x.name} – ${x.description ?? ""}`).join("; ")}. Audio: ${g.audio_instructions ?? ""}` },
    post_listening: g.post_listening ?? {},
    settings: { transcript: "after", exam_max_plays: 2, exam_allow_pause: false, time_limit_sec: null },
    categories: [],
    questions: (g.questions ?? []).filter((q) => QUESTION_TYPES.includes(q.type)).map((q) => {
      if (q.type === "dictation") {
        const ln = lines[Number(q.data?.line ?? 0)];
        return { ...q, data: { start: 0, end: 0 }, answer: { text: ln?.t ?? String((q.answer as { text?: string })?.text ?? "") }, points: 2 };
      }
      return { ...q, points: 1 };
    }),
    vocab: (g.vocab ?? []).map((v) => ({ ...v, approved: false })),
  };
  const r = await saveLesson(input);
  return r.ok ? { ok: true, id: r.id! } : { ok: false, error: `Generated, but could not be saved: ${r.error}` };
}
