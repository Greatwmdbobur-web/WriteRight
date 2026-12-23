import Link from "next/link";
import { requireReady } from "@/lib/auth";
import { loadCategories, loadLibrary } from "@/lib/listening/data";

export const metadata = { title: "Categories" };

export default async function Categories() {
  const { supabase, user } = await requireReady("/listening/categories");
  const [cats, lib] = await Promise.all([loadCategories(supabase), loadLibrary(supabase, user.id)]);
  const n = (slug: string) => lib.filter((l) => l.categories.includes(slug)).length;
  return (
    <div className="la-container py-8 space-y-6">
      <h1 className="text-3xl font-extrabold">Listening categories</h1>
      <div className="la-grid-sm">
        {cats.map((c) => (
          <Link key={c.slug} href={`/listening/category/${c.slug}`} className="la-card la-card-tight flex flex-col gap-1 no-underline" style={{ opacity: n(c.slug) ? 1 : 0.7 }}>
            <span className="text-3xl" aria-hidden>{c.icon}</span>
            <b>{c.name}</b>
            <span className="muted text-sm">{c.description}</span>
            <span className="text-xs font-bold" style={{ color: "var(--la-blue)" }}>{n(c.slug) ? `${n(c.slug)} lesson${n(c.slug) === 1 ? "" : "s"}` : "Coming soon"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
