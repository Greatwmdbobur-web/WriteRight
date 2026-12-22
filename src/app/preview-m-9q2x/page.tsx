// Temporary phone-layout preview with sample data only; removed after the check.
import AppShell from "@/components/AppShell";
import Editor from "@/app/(app)/write/s/[id]/Editor";
import ExerciseCard from "@/app/(app)/learn/[slug]/ExerciseCard";
import QuestionView from "@/components/QuestionView";
import data from "@/data/curriculum-rows.json";
export const metadata = { robots: { index: false } };
export default function Preview() {
  const q = (data as unknown as { questions: never[] }).questions[0];
  const tasks = [{ task: "ielts_t1", label: "IELTS Task 1", fresh: 8 }];
  const spec = { task: "ielts_t1" as const, word_min: 150, word_max: null, word_target_note: null, recommended_minutes: 20, section_minutes: 60, title_en: "", title_uz: "" };
  return (
    <AppShell name="Namuna" role="student" tasks={tasks} disclaimer="Namuna">
      <div className="space-y-4">
        <div className="card max-h-[45vh] overflow-y-auto lg:max-h-[80vh]"><QuestionView q={q} /></div>
        <Editor id="00000000-0000-0000-0000-000000000000" task="ielts_t1" initialText={"The line graph compares how many people visited three museums. ".repeat(12)} initialSeconds={754} spec={spec} />
        <ExerciseCard type="multiple_choice" title="Task 1 facts" instructions="Choose the correct answer." question={null}
          items={[{ id: "a", position: 1, max_points: 1, prompt: { stem: "What is the minimum length for Task 1?", options: ["100 words", "150 words", "200 words", "250 words"] } }]} />
        <ExerciseCard type="paragraph_ordering" title="Order the paragraphs" instructions="Put the sentences in order." question={null}
          items={[{ id: "b", position: 1, max_points: 1, prompt: { parts: ["Students from the Americas made up only a tenth of the total.", "Of the students at the university in 2024, almost half came from Asia.", "Europe was the second largest source, at 22%."] } }]} />
      </div>
    </AppShell>
  );
}
