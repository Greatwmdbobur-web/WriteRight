// Temporary layout preview with sample data only; removed after the visual check.
import AppShell from "@/components/AppShell";
export const metadata = { robots: { index: false } };
export default function Preview() {
  const tasks = [
    { task: "ml_1_1", label: "Multilevel 1.1 (norasmiy xat)", fresh: 4 },
    { task: "ml_1_2", label: "Multilevel 1.2 (rasmiy xat)", fresh: 4 },
    { task: "ml_2", label: "Multilevel 2 (onlayn maqola)", fresh: 3 },
    { task: "ielts_t1", label: "IELTS Task 1", fresh: 8 },
    { task: "ielts_t2", label: "IELTS Task 2", fresh: 0 },
  ];
  return (
    <AppShell name="Namuna foydalanuvchi" role="admin" tasks={tasks} disclaimer="Namuna">
      <section className="space-y-6">
        <h1 className="text-3xl font-semibold">IELTS Task 1</h1>
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <div className="card p-0">
            <h2 className="card-title mx-0 mt-0">Yangi topshiriqlar</h2>
            <ul>
              {["Line graph: Culture", "Bar chart: Transport", "Pie chart: Household"].map((x) => (
                <li key={x} className="relative border-b border-slate-100">
                  <span className="absolute left-0 top-0 bg-lime-400 px-1.5 text-xs font-semibold text-ink">yangi</span>
                  <a className="flex gap-4 px-6 pb-4 pt-6 text-ink no-underline hover:bg-brand-50" href="#">
                    <span className="mt-1.5 h-4 w-4 shrink-0 rounded-full border-2 border-slate-500" />
                    <span><span className="block text-lg font-semibold">{x}</span><span className="mt-1 line-clamp-2 block text-brand-700">The graph below shows the average number of visitors per month to three museums in one city between 2000 and 2020.</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-0">
            <h2 className="card-title mx-0 mt-0">Yozganlaringiz</h2>
            <p className="px-6 pb-5 font-semibold">Bu topshiriq bo‘yicha hali ish yozmagansiz.</p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
