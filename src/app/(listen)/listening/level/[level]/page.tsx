import { notFound } from "next/navigation";
import LibraryPage from "@/components/listening/LibraryPage";
import { LevelBadge } from "@/components/listening/LessonCard";
import { LEVEL_INFO, LEVELS, type Level } from "@/lib/listening/types";

type P = { params: Promise<{ level: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: P) {
  return { title: `${(await params).level.toUpperCase()} lessons` };
}

export default async function LevelPage({ params, searchParams }: P) {
  const level = (await params).level.toUpperCase() as Level;
  if (!LEVELS.includes(level)) notFound();
  const info = LEVEL_INFO[level];
  return (
    <LibraryPage
      title={`${level} · ${info.name}`}
      head={<nav className="la-pills" aria-label="Levels">{LEVELS.map((l) => <a key={l} href={`/listening/level/${l}`} className="la-pill" aria-current={l === level ? "page" : undefined}>{l}</a>)}</nav>}
      intro={<><span className="mr-2 align-middle"><LevelBadge level={level} /></span>{info.blurb} Typical length: {info.minutes}. Levels describe how difficult the language in the recording is, not just the topic.</>}
      fixed={{ level }} hide={["level"]} sp={await searchParams} action={`/listening/level/${level}`}
    />
  );
}
