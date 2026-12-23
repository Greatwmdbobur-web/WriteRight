import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { loadCategories } from "@/lib/listening/data";
import { supabasePublicKey, supabaseUrl } from "@/lib/env";
import LessonEditor from "@/components/listening/LessonEditor";
import { loadLessonInput } from "../../load";

export const metadata = { title: "Edit lesson" };

export default async function EditLesson({ params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  if (!/^\d+$/.test(raw)) notFound();
  const { supabase } = await requireRole(["teacher", "admin"], `/listening/teach/lesson/${raw}`);
  const [res, cats] = await Promise.all([loadLessonInput(supabase, Number(raw)), loadCategories(supabase)]);
  if (!res) notFound();
  return (
    <div className="la-container py-8">
      <LessonEditor key={res.lesson.updated_at} initial={res.input} status={res.lesson.status} qa={res.lesson.qa ?? {}} cats={cats}
        supabaseUrl={supabaseUrl()} supabaseKey={supabasePublicKey()} aiDraft={res.lesson.ai_generated && res.lesson.status !== "published"} />
    </div>
  );
}
