import { requireReady } from "@/lib/auth";
import { applyFilters, loadCategories, loadLibrary, type Filters } from "@/lib/listening/data";
import FilterBar from "@/components/listening/FilterBar";
import { LessonGrid } from "@/components/listening/LessonCard";

export function pickFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 80) : undefined) || undefined;
  return { q: one("q"), level: one("level"), band: one("band"), category: one("category"), accent: one("accent"), type: one("type"), qtype: one("qtype"), exam: one("exam"), status: one("status"), sort: one("sort"), questions: one("questions") };
}

export default async function LibraryPage({ title, intro, fixed, sp, action, hide, head }: {
  title: string; intro?: React.ReactNode; fixed: Filters; sp: Record<string, string | string[] | undefined>; action: string; hide?: (keyof Filters)[]; head?: React.ReactNode;
}) {
  const { supabase, user } = await requireReady(action);
  const [lib, cats] = await Promise.all([loadLibrary(supabase, user.id), loadCategories(supabase)]);
  const f = { ...pickFilters(sp), ...fixed };
  const list = applyFilters(lib, f);
  return (
    <div className="la-container py-8 space-y-6">
      {head}
      <header className="space-y-2">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {intro && <div className="muted max-w-3xl">{intro}</div>}
      </header>
      <FilterBar f={f} cats={cats} action={action} hide={hide} />
      <p className="text-sm muted" aria-live="polite">{list.length} lesson{list.length === 1 ? "" : "s"}</p>
      <LessonGrid lessons={list} empty={<>No lessons match these filters. <a className="link" href={action}>Clear filters</a></>} />
    </div>
  );
}
