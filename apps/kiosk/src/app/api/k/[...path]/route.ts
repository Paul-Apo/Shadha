import type { NextRequest } from "next/server";
import { serverEnv } from "@/lib/server/env";
import { handleProxy } from "@/lib/server/proxy";

type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, { params }: Context): Promise<Response> {
  const { path } = await params;
  return handleProxy(request, path, { env: serverEnv(), fetch });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
