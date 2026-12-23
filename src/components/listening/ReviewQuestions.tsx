"use client";
import Questions, { type Responses } from "@/components/listening/Questions";
import type { Question, QuestionResult } from "@/lib/listening/types";

export default function ReviewQuestions({ questions, responses, results }: { questions: Question[]; responses: Responses; results: Record<string, QuestionResult> }) {
  const shown = questions.filter((q) => results[String(q.id)]);
  return <Questions questions={shown} responses={responses} results={results} disabled onChange={() => {}} />;
}
