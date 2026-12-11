import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

/** Makes sure local Supabase (with the SAMPLE seed) is running before the servers start. */
export default function globalSetup(): void {
  const run = (args: string[]) =>
    execFileSync("pnpm", ["exec", "supabase", ...args], { cwd: repoRoot, stdio: "pipe" });
  try {
    run(["status"]);
  } catch {
    console.log("Starting local Supabase…");
    run(["start"]);
  }
}
