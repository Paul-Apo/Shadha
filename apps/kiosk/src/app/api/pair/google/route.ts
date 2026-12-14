import type { NextRequest } from "next/server";
import { serverEnv } from "@/lib/server/env";
import { googleChallenge, pairWithGoogle } from "@/lib/server/google-pair";

export function GET() {
  if (!serverEnv().GOOGLE_CLIENT_ID) return new Response(null, { status: 404 });
  return googleChallenge();
}

export function POST(request: NextRequest) {
  return pairWithGoogle(request, serverEnv());
}
