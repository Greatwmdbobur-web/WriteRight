import { notFound } from "next/navigation";
import LibraryPage from "@/components/listening/LibraryPage";
import { createClient } from "@/lib/supabase/server";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CategoryPage({ params, searchParams }: P) {
  const slug = (await params).slug;
  const supabase = await createClient();
  const { data: c } = await supabase.from("listening_categories").select("*").eq("slug", slug).maybeSingle();
  if (!c) notFound();
  return (
    <LibraryPage
      title={`${c.icon} ${c.name}`}
      head={<p><a className="link" href="/listening/categories">← All categories</a></p>}
      intro={c.description}
      fixed={{ category: slug }} hide={["category"]} sp={await searchParams} action={`/listening/category/${slug}`}
    />
  );
}
