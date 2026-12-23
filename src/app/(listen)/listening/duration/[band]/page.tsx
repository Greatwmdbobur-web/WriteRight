import { notFound } from "next/navigation";
import LibraryPage from "@/components/listening/LibraryPage";
import { BAND_INFO, BANDS, type Band } from "@/lib/listening/types";

type P = { params: Promise<{ band: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: P) {
  const b = (await params).band as Band;
  return { title: BAND_INFO[b]?.name ?? "Listening" };
}

export default async function BandPage({ params, searchParams }: P) {
  const band = (await params).band as Band;
  if (!BANDS.includes(band)) notFound();
  const info = BAND_INFO[band];
  return (
    <LibraryPage
      title={`${info.icon} ${info.name}`}
      head={<nav className="la-pills" aria-label="Lengths">{BANDS.map((b) => <a key={b} href={`/listening/duration/${b}`} className="la-pill" aria-current={b === band ? "page" : undefined}>{BAND_INFO[b].name.replace(" Listening", "")} · {BAND_INFO[b].range}</a>)}</nav>}
      intro={`${info.range}. ${info.purpose}`}
      fixed={{ band }} hide={["band"]} sp={await searchParams} action={`/listening/duration/${band}`}
    />
  );
}
