// Runs once when the Next.js server starts: fail fast if the kiosk is misconfigured.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // `next build` doesn't need the runtime secrets.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { serverEnv } = await import("./lib/server/env");
  serverEnv();
}
