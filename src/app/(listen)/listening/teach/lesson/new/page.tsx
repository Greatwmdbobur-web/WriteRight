import { requireRole } from "@/lib/auth";
import { loadCategories } from "@/lib/listening/data";
import { supabasePublicKey, supabaseUrl } from "@/lib/env";
import LessonEditor, { emptyLesson } from "@/components/listening/LessonEditor";

export const metadata = { title: "New lesson" };

export default async function NewLesson() {
  const { supabase } = await requireRole(["teacher", "admin"], "/listening/teach/lesson/new");
  const cats = await loadCategories(supabase);
  return <div className="la-container py-8"><LessonEditor initial={emptyLesson()} status={null} qa={{}} cats={cats} supabaseUrl={supabaseUrl()} supabaseKey={supabasePublicKey()} /></div>;
}
