import LibraryPage from "@/components/listening/LibraryPage";

export const metadata = { title: "Explore" };

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <LibraryPage title="Explore all lessons" intro="Filter by level, length, topic, accent and question type. Every lesson is original and checked by a teacher before it is published." fixed={{}} sp={await searchParams} action="/listening/explore" />;
}
