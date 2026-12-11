import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkoutResponseSchema } from "@shada/shared";
import { API_PORT } from "./constants";

/**
 * Test-only helpers that make recap visits straight through the test API, plus
 * one database touch (backdating a visit this test created) for the expired case.
 * Nothing else in the database is changed.
 */
const apiEnv = readFileSync(fileURLToPath(new URL("../../api/.env", import.meta.url)), "utf8");
const env = (name: string) => {
  const value = new RegExp(`^${name}=(.+)$`, "m").exec(apiEnv)?.[1]?.trim();
  if (!value) throw new Error(`${name} is not set in apps/api/.env`);
  return value;
};

const API = `http://localhost:${API_PORT}`;
const kiosk = () => ({ "x-kiosk-token": env("KIOSK_TOKEN"), "content-type": "application/json" });

export const SAMPLE_ATTAR_ID = "00000000-0000-4000-b000-000000000002";

/** A visit that bought one SAMPLE attar; returns its session id and recap URL. */
export async function recapVisit(): Promise<{ sessionId: string; recapUrl: string }> {
  const start = await fetch(`${API}/sessions`, {
    method: "POST",
    headers: kiosk(),
    body: JSON.stringify({ kioskId: "kiosk-e2e", language: "en" }),
  });
  const { sessionId } = (await start.json()) as { sessionId: string };
  const checkout = await fetch(`${API}/sessions/${sessionId}/checkout`, {
    method: "POST",
    headers: kiosk(),
    body: JSON.stringify({ items: [{ productId: SAMPLE_ATTAR_ID, quantity: 1 }] }),
  });
  const { recapUrl } = checkoutResponseSchema.parse(await checkout.json());
  return { sessionId, recapUrl };
}

/** Moves one test visit far into the past, so its recap has expired. */
export async function backdateVisit(sessionId: string): Promise<void> {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/sessions?id=eq.${sessionId}`, {
    method: "PATCH",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      prefer: "return=minimal",
    },
    body: JSON.stringify({
      started_at: "2020-01-01T08:00:00Z",
      last_active_at: "2020-01-01T08:05:00Z",
      ended_at: "2020-01-01T08:05:00Z",
    }),
  });
  if (!res.ok) throw new Error(`backdating failed: ${res.status} ${await res.text()}`);
}
