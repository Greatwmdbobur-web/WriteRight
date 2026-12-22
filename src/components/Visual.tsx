/* eslint-disable react/no-array-index-key */
type Series = { name: string; values: number[] };
type Visual = {
  chart_type: string;
  title?: string;
  x?: (string | number)[];
  categories?: string[];
  columns?: string[];
  series?: Series[];
  x_label?: string;
  y_label?: string;
  parts?: Visual[];
  stages?: { n: number; label: string }[];
  side_branches?: { from: number; label: string }[];
  compass?: string;
  maps?: { year: number | string; features: string[] }[];
};

const COLORS = ["#4f46e5", "#0891b2", "#d97706", "#16a34a", "#db2777", "#64748b"];

function Legend({ names }: { names: string[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-4 text-xs text-slate-700">
      {names.map((n, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
          {n}
        </li>
      ))}
    </ul>
  );
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function Axes({ w, h, pad, max, ylabel }: { w: number; h: number; pad: number; max: number; ylabel?: string }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g fontSize="10" fill="#475569">
      {ticks.map((t, i) => {
        const y = h - pad - t * (h - 2 * pad);
        return (
          <g key={i}>
            <line x1={pad} x2={w - 10} y1={y} y2={y} stroke="#e2e8f0" />
            <text x={pad - 6} y={y + 3} textAnchor="end">{+(max * t).toFixed(1)}</text>
          </g>
        );
      })}
      {ylabel && <text x={12} y={h / 2} transform={`rotate(-90 12 ${h / 2})`} textAnchor="middle">{ylabel}</text>}
    </g>
  );
}

function LineChart({ v }: { v: Visual }) {
  const xs = (v.x ?? v.categories ?? []).map(String);
  const series = v.series ?? [];
  const w = 560, h = 300, pad = 44;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values)));
  const px = (i: number) => pad + (i * (w - pad - 20)) / Math.max(xs.length - 1, 1);
  const py = (val: number) => h - pad - (val / max) * (h - 2 * pad);
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={v.title}>
        <Axes w={w} h={h} pad={pad} max={max} ylabel={v.y_label} />
        {xs.map((x, i) => <text key={i} x={px(i)} y={h - pad + 16} fontSize="10" textAnchor="middle" fill="#475569">{x}</text>)}
        {series.map((s, si) => (
          <g key={si} stroke={COLORS[si % COLORS.length]} fill={COLORS[si % COLORS.length]}>
            <polyline fill="none" strokeWidth="2.5" points={s.values.map((val, i) => `${px(i)},${py(val)}`).join(" ")} />
            {s.values.map((val, i) => <circle key={i} cx={px(i)} cy={py(val)} r="3" />)}
          </g>
        ))}
        {v.x_label && <text x={w / 2} y={h - 6} fontSize="10" textAnchor="middle" fill="#475569">{v.x_label}</text>}
      </svg>
      <Legend names={series.map((s) => s.name)} />
    </>
  );
}

function BarChart({ v }: { v: Visual }) {
  const cats = (v.categories ?? v.x ?? []).map(String);
  const series = v.series ?? [];
  const w = 560, h = 300, pad = 44;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values)));
  const groupW = (w - pad - 20) / Math.max(cats.length, 1);
  const barW = Math.min(36, (groupW * 0.7) / Math.max(series.length, 1));
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={v.title}>
        <Axes w={w} h={h} pad={pad} max={max} ylabel={v.y_label} />
        {cats.map((c, ci) => {
          const gx = pad + ci * groupW + (groupW - barW * series.length) / 2;
          return (
            <g key={ci}>
              {series.map((s, si) => {
                const val = s.values[ci] ?? 0;
                const bh = (val / max) * (h - 2 * pad);
                return <rect key={si} x={gx + si * barW} y={h - pad - bh} width={barW - 2} height={bh} fill={COLORS[si % COLORS.length]}><title>{`${s.name}: ${val}`}</title></rect>;
              })}
              <text x={pad + ci * groupW + groupW / 2} y={h - pad + 16} fontSize="10" textAnchor="middle" fill="#475569">{c}</text>
            </g>
          );
        })}
        {v.x_label && <text x={w / 2} y={h - 6} fontSize="10" textAnchor="middle" fill="#475569">{v.x_label}</text>}
      </svg>
      {series.length > 1 && <Legend names={series.map((s) => s.name)} />}
    </>
  );
}

function PieChart({ v }: { v: Visual }) {
  const cats = v.categories ?? [];
  return (
    <>
      <div className="flex flex-wrap justify-center gap-6">
        {(v.series ?? []).map((s, si) => {
          const total = s.values.reduce((a, b) => a + b, 0) || 1;
          let angle = -Math.PI / 2;
          return (
            <figure key={si} className="text-center">
              <svg viewBox="-110 -110 220 220" className="h-52 w-52" role="img" aria-label={`${v.title} ${s.name}`}>
                {s.values.map((val, i) => {
                  const a0 = angle;
                  const a1 = angle + (val / total) * 2 * Math.PI;
                  angle = a1;
                  const large = a1 - a0 > Math.PI ? 1 : 0;
                  const mid = (a0 + a1) / 2;
                  return (
                    <g key={i}>
                      <path d={`M0 0 L${100 * Math.cos(a0)} ${100 * Math.sin(a0)} A100 100 0 ${large} 1 ${100 * Math.cos(a1)} ${100 * Math.sin(a1)} Z`} fill={COLORS[i % COLORS.length]} stroke="#fff" />
                      <text x={68 * Math.cos(mid)} y={68 * Math.sin(mid) + 4} fontSize="12" fill="#fff" textAnchor="middle">{val}%</text>
                    </g>
                  );
                })}
              </svg>
              <figcaption className="text-sm font-medium">{s.name}</figcaption>
            </figure>
          );
        })}
      </div>
      <Legend names={cats} />
    </>
  );
}

function TableVisual({ v }: { v: Visual }) {
  const cols = v.columns ?? (v.series ?? []).map((s) => s.name);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead><tr><th className="border border-slate-300 bg-slate-100 p-2" />{cols.map((c, i) => <th key={i} className="border border-slate-300 bg-slate-100 p-2">{c}</th>)}</tr></thead>
        <tbody>
          {(v.categories ?? []).map((cat, ri) => (
            <tr key={ri}>
              <th className="border border-slate-300 p-2 text-left font-medium">{cat}</th>
              {(v.series ?? []).map((s, ci) => <td key={ci} className="border border-slate-300 p-2 text-center">{s.values[ri]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProcessVisual({ v }: { v: Visual }) {
  return (
    <ol className="space-y-2 text-sm">
      {(v.stages ?? []).map((s) => (
        <li key={s.n} className="flex items-start gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">{s.n}</span>
          <div className="pt-1">
            {s.label}
            {(v.side_branches ?? []).filter((b) => b.from === s.n).map((b, i) => (
              <div key={i} className="mt-1 text-xs text-amber-700">↳ {b.label}</div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

function MapsVisual({ v }: { v: Visual }) {
  return (
    <div>
      {v.compass && <p className="mb-2 text-xs text-slate-500">{v.compass}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {(v.maps ?? []).map((m, i) => (
          <div key={i} className="rounded-xl border border-slate-200 p-3">
            <h4 className="mb-2 font-semibold">{m.year}</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm">{m.features.map((f, j) => <li key={j}>{f}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function VisualView({ visual }: { visual: Visual | null }) {
  if (!visual) return null;
  const body = (() => {
    switch (visual.chart_type) {
      case "line": return <LineChart v={visual} />;
      case "bar": return <BarChart v={visual} />;
      case "pie": return <PieChart v={visual} />;
      case "table": return <TableVisual v={visual} />;
      case "process": return <ProcessVisual v={visual} />;
      case "maps": return <MapsVisual v={visual} />;
      case "mixed": return <div className="space-y-6">{(visual.parts ?? []).map((p, i) => <VisualView key={i} visual={p} />)}</div>;
      default: return null;
    }
  })();
  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-4">
      {visual.title && <figcaption className="mb-3 text-center text-sm font-semibold">{visual.title}</figcaption>}
      {body}
    </figure>
  );
}
