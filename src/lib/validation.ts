import { z } from "zod";

export const email = z.email().max(254).transform((v) => v.trim().toLowerCase());
export const password = z.string().min(8).max(72);

export const signUpSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  email,
  password,
  invite_code: z.string().trim().max(32).optional().or(z.literal("")),
  target_exam: z.enum(["ielts_academic", "multilevel"]).optional().or(z.literal("")),
  interface_language: z.enum(["uz", "en"]).default("uz"),
});

export const signInSchema = z.object({ email, password: z.string().min(1).max(72) });
export const forgotSchema = z.object({ email });
export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });

export const profileSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  target_exam: z.enum(["ielts_academic", "multilevel"]).nullable(),
  current_cefr: z.enum(["below_a1", "a1", "a2", "b1", "b2", "c1", "c2"]).nullable(),
  target_cefr: z.enum(["below_a1", "a1", "a2", "b1", "b2", "c1", "c2"]).nullable(),
  target_ielts_band: z
    .number()
    .min(0)
    .max(9)
    .refine((v) => Number.isInteger(v * 2), "half bands only")
    .nullable(),
  interface_language: z.enum(["uz", "en"]),
  instruction_language: z.enum(["uz", "en", "both"]),
  share_with_teacher: z.boolean(),
});

export const inviteSchema = z.object({
  email: z.email().max(254).transform((v) => v.trim().toLowerCase()).optional().or(z.literal("")),
  role: z.enum(["student", "teacher", "admin"]).default("student"),
  note: z.string().trim().max(200).optional().or(z.literal("")),
});

/** Turns FormData into a plain object (empty strings kept; schemas decide). */
export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}
