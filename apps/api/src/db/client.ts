import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../env.js";

export type Db = SupabaseClient;

/**
 * The API's database client. It uses the service role key, which bypasses
 * row-level security, so it must only ever run on the server.
 */
export function createDb(env: Pick<Env, "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY">): Db {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
