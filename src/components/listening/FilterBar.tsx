import { ACCENT_LABEL, BAND_INFO, BANDS, CONTENT_TYPE_LABEL, LEVELS, QUESTION_TYPE_LABEL, type Category } from "@/lib/listening/types";
import type { Filters } from "@/lib/listening/data";

/** A plain GET form, so filters work without JavaScript and every result has a shareable URL. */
export default function FilterBar({ f, cats, action, hide = [] }: { f: Filters; cats: Category[]; action: string; hide?: (keyof Filters)[] }) {
  const show = (k: keyof Filters) => !hide.includes(k);
  return (
    <form action={action} method="get" className="la-card la-card-tight space-y-3" role="search" aria-label="Filter lessons">
      <div className="flex gap-2">
        <label htmlFor="la-q" className="sr-only">Search lessons</label>
        <input id="la-q" name="q" defaultValue={f.q ?? ""} className="la-input" placeholder="Search topics, e.g. bees, memory, travel…" list="la-suggest" />
        <datalist id="la-suggest">{cats.map((c) => <option key={c.slug} value={c.name} />)}</datalist>
        <button className="la-btn la-btn-primary">Search</button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {show("level") && <Sel name="level" label="Level" v={f.level} opts={LEVELS.map((l) => [l, l])} />}
        {show("band") && <Sel name="band" label="Duration" v={f.band} opts={BANDS.map((b) => [b, `${BAND_INFO[b].name.replace(" Listening", "")} (${BAND_INFO[b].range})`])} />}
        {show("category") && <Sel name="category" label="Topic" v={f.category} opts={cats.map((c) => [c.slug, c.name])} />}
        <Sel name="sort" label="Sort by" v={f.sort} all="Recently added" opts={[["popular", "Most popular"], ["level", "Level (A1 → C2)"], ["short", "Shortest first"], ["long", "Longest first"]]} />
      </div>
      <details open={!!(f.accent || f.type || f.qtype || f.questions || f.exam || f.status)}>
        <summary className="cursor-pointer text-sm font-bold">More filters</summary>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {show("accent") && <Sel name="accent" label="Accent" v={f.accent} opts={Object.entries(ACCENT_LABEL)} />}
          {show("type") && <Sel name="type" label="Content type" v={f.type} opts={Object.entries(CONTENT_TYPE_LABEL)} />}
          {show("qtype") && <Sel name="qtype" label="Question type" v={f.qtype} opts={Object.entries(QUESTION_TYPE_LABEL)} />}
          {show("questions") && <Sel name="questions" label="Questions" v={f.questions} opts={[["few", "Up to 10"], ["many", "More than 10"]]} />}
          {show("exam") && <Sel name="exam" label="Exam practice" v={f.exam} opts={[["any", "Any exam style"], ["ielts", "IELTS-style"], ["b2_first", "B2 First-style"], ["c1_advanced", "C1 Advanced-style"]]} />}
          {show("status") && <Sel name="status" label="Status" v={f.status} opts={[["todo", "Not completed"], ["done", "Completed"]]} />}
        </div>
      </details>
      <div className="flex gap-2">
        <button className="la-btn la-btn-secondary la-btn-sm">Apply filters</button>
        <a href={action} className="la-btn la-btn-ghost la-btn-sm">Clear</a>
      </div>
    </form>
  );
}

function Sel({ name, label, v, opts, all = "Any" }: { name: string; label: string; v?: string; opts: [string, string][]; all?: string }) {
  return (
    <label className="block">
      <span className="la-label">{label}</span>
      <select name={name} defaultValue={v ?? ""} className="la-select">
        <option value="">{all}</option>
        {opts.map(([val, text]) => <option key={val} value={val}>{text}</option>)}
      </select>
    </label>
  );
}
