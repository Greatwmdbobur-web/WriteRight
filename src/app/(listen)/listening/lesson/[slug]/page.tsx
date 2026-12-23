import Link from "next/link";
import { notFound } from "next/navigation";
import { requireReady } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import LessonRunner from "@/components/listening/LessonRunner";
import VocabList from "@/components/listening/VocabList";
import Bookmark from "@/components/listening/Bookmark";
import { Difficulty, LevelBadge, TYPE_EMOJI } from "@/components/listening/LessonCard";
import { ACCENT_LABEL, BAND_INFO, CONTENT_TYPE_LABEL, EXAM_LABEL, STATUS_LABEL, countItems, fmtMinutes, type Lesson, type Question, type Segment, type Vocab } from "@/lib/listening/types";
import type { Mode } from "@/components/listening/Player";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string; assignment?: string }> };

export async function generateMetadata({ params }: P) {
  const slug = (await params).slug;
  const supabase = await createClient();
  const { data } = await supabase.from("listening_lessons").select("title").eq("slug", slug).maybeSingle<{ title: string }>();
  return { title: data?.title ?? "Lesson" };
}

export default async function LessonPage({ params, searchParams }: P) {
  const slug = (await params).slug;
  const sp = await searchParams;
  const { supabase, user, profile } = await requireReady(`/listening/lesson/${slug}`);
  const { data: lesson } = await supabase.from("listening_lessons").select("*").eq("slug", slug).maybeSingle<Lesson>();
  if (!lesson) notFound();
  const staff = profile.role !== "student";

  const [{ data: qs }, { data: vocab }, { data: tr }, { data: cats }, { data: bm }, { data: prog }, { data: saved }, { data: tries }, { data: badges }] = await Promise.all([
    supabase.from("listening_questions").select("*").eq("lesson_id", lesson.id).order("position").order("id").returns<Question[]>(),
    supabase.from("listening_vocab").select("*").eq("lesson_id", lesson.id).eq("approved", true).order("position").returns<Vocab[]>(),
    supabase.from("listening_transcripts").select("segments").eq("lesson_id", lesson.id).maybeSingle(),
    supabase.from("listening_lesson_categories").select("category, listening_categories(name,icon)").eq("lesson_id", lesson.id),
    supabase.from("listening_bookmarks").select("lesson_id").eq("user_id", user.id).eq("lesson_id", lesson.id).maybeSingle(),
    supabase.from("listening_progress").select("position_sec").eq("user_id", user.id).eq("lesson_id", lesson.id).maybeSingle(),
    supabase.from("listening_saved_words").select("vocab_id").eq("user_id", user.id),
    supabase.from("listening_attempts").select("id,percent,submitted_at,mode").eq("user_id", user.id).eq("lesson_id", lesson.id).order("submitted_at", { ascending: false }).limit(5),
    supabase.from("listening_badges").select("code,name"),
  ]);

  const modes: Mode[] = ["practice", "exam", "intensive"];
  const mode: Mode = modes.includes(sp.mode as Mode) ? (sp.mode as Mode) : lesson.exam ? "exam" : "practice";
  const assignment = sp.assignment && /^\d+$/.test(sp.assignment) ? Number(sp.assignment) : null;
  const pre = lesson.pre_listening ?? {};
  const post = lesson.post_listening ?? {};
  const segs = (tr?.segments as Segment[] | undefined) ?? null;
  // Students only receive the transcript here when the lesson shows it before listening; otherwise it is loaded after they submit.
  const initialSegments = staff || lesson.settings?.transcript === "before" ? segs : null;
  const best = tries?.length ? Math.max(...tries.map((t) => Number(t.percent))) : null;
  const accent = lesson.accent === "american" ? "en-US" : "en-GB";
  const modeLink = (m: Mode) => `/listening/lesson/${slug}?mode=${m}${assignment ? `&assignment=${assignment}` : ""}`;

  return (
    <div className="la-container la-narrow py-6 space-y-6">
      <nav className="text-sm"><Link className="link" href="/listening/explore">← All lessons</Link></nav>

      {lesson.status !== "published" && (
        <p className="la-card la-card-tight" style={{ background: "var(--la-accent-bg)" }}>
          Preview: this lesson is <b>{STATUS_LABEL[lesson.status]}</b> and only teachers can see it. <Link className="link" href={`/listening/teach/lesson/${lesson.id}`}>Edit lesson</Link>
        </p>
      )}

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <LevelBadge level={lesson.level} />
          <span className="la-chip la-chip-blue">{BAND_INFO[lesson.duration_band].name}</span>
          <span className="la-chip">{TYPE_EMOJI[lesson.content_type]} {CONTENT_TYPE_LABEL[lesson.content_type]}</span>
          <span className="la-chip">🗣 {ACCENT_LABEL[lesson.accent]}</span>
          {lesson.exam && <span className="la-chip la-chip-amber">🎯 {EXAM_LABEL[lesson.exam]} · not an official paper</span>}
        </div>
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{lesson.title}</h1>
        <p className="muted text-lg">{lesson.summary}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm muted">
          <span>⏱ {fmtMinutes(lesson.duration_sec)}</span>
          <span>❓ {(qs ?? []).reduce((n, q) => n + countItems(q), 0)} questions</span>
          <span className="flex items-center gap-1">Difficulty <Difficulty value={lesson.difficulty} /></span>
          {best != null && <span className="la-chip la-chip-green">Your best: {Math.round(best)}%</span>}
          <Bookmark lessonId={lesson.id} initial={!!bm} />
          {staff && <Link className="link" href={`/listening/teach/lesson/${lesson.id}`}>Edit</Link>}
        </div>
        {lesson.speakers?.length > 0 && (
          <p className="text-sm">
            <b>Speakers: </b>
            {lesson.speakers.map((s, i) => <span key={s.id}>{i > 0 && " · "}{s.name}{s.role ? ` (${s.role}` : ""}{s.accent ? `${s.role ? ", " : " ("}${ACCENT_LABEL[s.accent as keyof typeof ACCENT_LABEL] ?? s.accent} accent)` : s.role ? ")" : ""}</span>)}
          </p>
        )}
        {(cats ?? []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {(cats as unknown as { category: string; listening_categories: { name: string; icon: string } | null }[]).map((c) => (
              <Link key={c.category} href={`/listening/category/${c.category}`} className="la-chip no-underline">{c.listening_categories?.icon} {c.listening_categories?.name}</Link>
            ))}
          </div>
        )}
      </header>

      <nav className="la-pills" aria-label="Listening mode">
        <Link href={modeLink("practice")} className="la-pill" aria-current={mode === "practice" ? "page" : undefined}>🎧 Practice</Link>
        <Link href={modeLink("exam")} className="la-pill" aria-current={mode === "exam" ? "page" : undefined}>⏱️ Exam</Link>
        <Link href={modeLink("intensive")} className="la-pill" aria-current={mode === "intensive" ? "page" : undefined}>🔍 Intensive</Link>
      </nav>

      {(pre.intro || pre.warmup?.length || pre.prediction?.length || (vocab ?? []).length > 0) && (
        <details className="la-card" open={mode !== "exam"}>
          <summary className="cursor-pointer text-xl font-extrabold">Before you listen</summary>
          <div className="mt-3 space-y-4">
            {pre.intro && <p>{pre.intro}</p>}
            {pre.warmup?.length ? <div><h3 className="font-bold">Warm-up questions</h3><ul className="list-disc pl-5">{pre.warmup.map((w) => <li key={w}>{w}</li>)}</ul></div> : null}
            {pre.prediction?.length ? <div><h3 className="font-bold">Predict</h3><ul className="list-disc pl-5">{pre.prediction.map((w) => <li key={w}>{w}</li>)}</ul></div> : null}
            {pre.tips?.length ? <div><h3 className="font-bold">Listening tips</h3><ul className="list-disc pl-5">{pre.tips.map((w) => <li key={w}>{w}</li>)}</ul></div> : null}
            {(vocab ?? []).length > 0 && mode !== "exam" && (
              <div>
                <h3 className="font-bold">Key words to prepare</h3>
                <p className="flex flex-wrap gap-2 pt-1">{vocab!.map((v) => <a key={v.id} href="#la-vocab" className="la-chip la-chip-blue no-underline" title={v.definition}>{v.word}</a>)}</p>
              </div>
            )}
          </div>
        </details>
      )}

      {(qs ?? []).length === 0 || !lesson.media?.url ? (
        <div className="la-card">This lesson is not ready yet: it needs a recording and at least one question.</div>
      ) : (
        <LessonRunner
          key={mode}
          lessonId={lesson.id} exam={lesson.exam} media={lesson.media} cues={lesson.cues ?? []} sections={lesson.sections ?? []} speakers={lesson.speakers ?? []}
          settings={lesson.settings ?? {}} questions={qs ?? []} initialSegments={initialSegments}
          startAt={mode === "practice" ? Number(prog?.position_sec ?? 0) : 0} mode={mode} assignmentId={assignment}
          badgeNames={Object.fromEntries((badges ?? []).map((b) => [b.code, b.name]))} bestBefore={best}
        />
      )}

      {(vocab ?? []).length > 0 && (mode === "exam" ? (
        <details id="la-vocab" className="la-card">
          <summary className="cursor-pointer text-xl font-extrabold">Vocabulary <span className="text-sm font-normal muted">(open it after the exam: the words can give answers away)</span></summary>
          <div className="mt-3"><VocabList words={vocab ?? []} saved={(saved ?? []).map((s) => s.vocab_id)} accent={accent} /></div>
        </details>
      ) : (
        <section id="la-vocab" className="space-y-3" aria-labelledby="la-vh">
          <h2 id="la-vh" className="text-xl font-extrabold">Vocabulary</h2>
          <VocabList words={vocab ?? []} saved={(saved ?? []).map((s) => s.vocab_id)} accent={accent} />
        </section>
      ))}

      {(post.discussion?.length || post.speaking?.length || post.writing || post.critical?.length) && (
        <section className="la-card space-y-3" aria-labelledby="la-post">
          <h2 id="la-post" className="text-xl font-extrabold">After you listen</h2>
          {post.discussion?.length ? <div><h3 className="font-bold">💬 Discuss</h3><ul className="list-disc pl-5">{post.discussion.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
          {post.speaking?.length ? <div><h3 className="font-bold">🗣 Speaking task</h3><ul className="list-disc pl-5">{post.speaking.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
          {post.writing ? <div><h3 className="font-bold">✍️ Writing task</h3><p>{post.writing}</p><p className="text-sm muted">Share it with your teacher for feedback.</p></div> : null}
          {post.critical?.length ? <div><h3 className="font-bold">🧠 Think critically</h3><ul className="list-disc pl-5">{post.critical.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
        </section>
      )}

      {(tries ?? []).length > 0 && (
        <section className="la-card la-card-tight">
          <h2 className="mb-2 font-extrabold">Your attempts</h2>
          <ul className="space-y-1 text-sm">
            {tries!.map((t) => (
              <li key={t.id}><Link className="link" href={`/listening/attempt/${t.id}`}>{new Date(t.submitted_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Samarkand" })}</Link> · {t.mode} · <b>{Math.round(Number(t.percent))}%</b></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
