import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { TASKS, TASK_EXAM } from "@/lib/content";
import AppShell from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await requireUser();
  const t = await getTranslations();
  const [{ data: qs }, { data: mine }] = await Promise.all([
    supabase.from("questions").select("id,task"),
    supabase.from("writing_submissions").select("question_id").eq("user_id", user.id),
  ]);
  const tried = new Set((mine ?? []).map((m) => m.question_id));
  const fresh: Record<string, number> = {};
  for (const q of qs ?? []) if (!tried.has(q.id)) fresh[q.task] = (fresh[q.task] ?? 0) + 1;
  const tasks = [...TASKS].sort((a, b) => Number(TASK_EXAM[b] === profile.target_exam) - Number(TASK_EXAM[a] === profile.target_exam));
  return (
    <AppShell
      name={profile.full_name}
      role={profile.role}
      tasks={tasks.map((task) => ({ task, label: t(`tasks.${task}`), fresh: fresh[task] ?? 0 }))}
      disclaimer={t("common.disclaimer")}
    >
      {children}
    </AppShell>
  );
}
