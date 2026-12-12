import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
const args = z.tuple([z.email(), z.uuid()]).safeParse(process.argv.slice(2));
if (!args.success) throw new Error("Usage: pnpm admin:invite <email> <makerId>");
const [email, maker_id] = args.data;
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const maker = await db.from("makers").select("id").eq("id", maker_id).single();
if (maker.error) throw new Error("Check the maker ID before inviting a user");
const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
if (error || !data.user)
  throw new Error("User creation failed. Check whether this address already has an account.");
const link = await db.from("maker_users").insert({ user_id: data.user.id, maker_id });
if (link.error) {
  const cleanup = await db.auth.admin.deleteUser(data.user.id);
  throw new Error(
    cleanup.error
      ? "Link failed. Remove the unlinked account manually."
      : "Link failed. New user removed.",
  );
}
console.log("Account linked. Request a sign-in link at /admin.");
