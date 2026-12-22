import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/env";

/**
 * Service-role client. Server only, bypasses RLS. Use only for actions a user takes on their
 * own account (deleting it). Never import this from a Client Component.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") throw new Error("admin client is server-only");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(supabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}
