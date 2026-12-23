import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

/** Returns the verified user and profile, or sends the visitor to /login. */
export async function requireUser(next = "/dashboard") {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile) redirect("/login?error=no_profile");
  return { supabase, user, profile };
}

/** Like requireUser, but also checks the role stored in the database (never the client). */
export async function requireRole(roles: Role[], next: string) {
  const ctx = await requireUser(next);
  if (!roles.includes(ctx.profile.role)) redirect("/dashboard?error=forbidden");
  return ctx;
}

/** Listening Academy pages need only a signed-in member with a profile. */
export async function requireReady(next = "/listening") {
  return requireUser(next);
}
