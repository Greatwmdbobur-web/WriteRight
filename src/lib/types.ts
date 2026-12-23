export type Role = "student" | "teacher" | "admin";
export type ExamSystem = "ielts_academic" | "multilevel";
export type Cefr = "below_a1" | "a1" | "a2" | "b1" | "b2" | "c1" | "c2";
export type UiLanguage = "uz" | "en";

export interface Profile {
  id: string;
  full_name: string;
  role: Role;
  target_exam: ExamSystem | null;
  current_cefr: Cefr | null;
  target_cefr: Cefr | null;
  target_ielts_band: number | null;
  interface_language: UiLanguage;
  timezone: string;
}

export interface Preferences {
  instruction_language: "uz" | "en" | "both";
  default_mode: "examiner" | "instructor";
  daily_minutes: number;
  show_uz_explanations: boolean;
  share_with_teacher: boolean;
}

export const ROLE_LABEL: Record<Role, string> = { student: "Student", teacher: "Teacher", admin: "Admin" };
