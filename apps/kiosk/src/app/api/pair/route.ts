import type { NextRequest } from "next/server";
import { serverEnv } from "@/lib/server/env";
import { createPinLimiters, handlePair } from "@/lib/server/pair";

// Per server instance; enough for one kiosk screen and its operator.
const limiters = createPinLimiters();

export async function POST(request: NextRequest): Promise<Response> {
  return handlePair(request, { env: serverEnv(), limiters });
}
