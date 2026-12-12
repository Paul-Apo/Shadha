import { createHash, randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { operatorAction, operatorIdleMs, operatorOrders } from "@shada/shared";
import { serverEnv } from "@/lib/server/env";
import { PAIR_COOKIE, verifyPairing } from "@/lib/server/pairing";
import { pinMatches } from "@/lib/server/pin";
import { createPinLimiters } from "@/lib/server/pair";

const attempts = createPinLimiters();
// The capability lives in memory only and expires independently of the UI timer.
const grants = new Map<string, { pair: string; expires: number }>();
function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
export async function POST(req: NextRequest) {
  const env = serverEnv();
  const cookie = req.cookies.get(PAIR_COOKIE)?.value;
  if (!cookie || !(await verifyPairing(cookie, env.KIOSK_COOKIE_SECRET)))
    return reply({ error: "Pair this screen first" }, 401);
  if (req.headers.get("content-type") !== "application/json") return reply({}, 415);
  const parsed = operatorAction.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Invalid request" }, 400);
  const pair = createHash("sha256").update(cookie).digest("hex");
  const now = Date.now();
  for (const [token, grant] of grants) if (grant.expires <= now) grants.delete(token);
  const data = parsed.data;
  if (data.action === "unlock") {
    if (!attempts.perClient.hit(pair).allowed || !attempts.global.hit("all").allowed)
      return reply({ error: "Too many attempts. Try again later." }, 429);
    if (!pinMatches(data.pin, env.KIOSK_PIN)) return reply({ error: "Wrong PIN" }, 403);
    const token = randomUUID();
    grants.set(token, { pair, expires: now + operatorIdleMs });
    return reply({ token });
  }
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? "";
  const grant = grants.get(token);
  if (!grant || grant.pair !== pair) return reply({ error: "Unlock the panel again" }, 401);
  if (data.action === "close") {
    grants.delete(token);
    return reply({});
  }
  grant.expires = now + operatorIdleMs;
  if (data.action === "touch") return reply({});
  const decision = data.action === "decide" ? { id: data.id, status: data.status } : undefined;
  try {
    const response = await fetch(env.API_URL + "/operator/orders", {
      method: "POST",
      headers: { "x-kiosk-token": env.KIOSK_TOKEN, "content-type": "application/json" },
      body: JSON.stringify({ kioskId: env.KIOSK_ID, decision }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok)
      return reply({ error: "Order request failed. Refresh to retry." }, response.status);
    return reply(operatorOrders.parse(await response.json()));
  } catch {
    return reply({ error: "Orders unavailable" }, 503);
  }
}
