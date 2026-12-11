import { NextResponse, type NextRequest } from "next/server";
import { RECAP_LANG_HEADER, pickRecapLang } from "@/lib/recap/lang";

/**
 * Runs only for the public recap pages (/r/...), which visitors open on their
 * own phones: no pairing applies there. It picks the language from ?lang or
 * Accept-Language for the recap layout, and keeps the pages out of search engines.
 */
export function proxy(request: NextRequest) {
  const lang = pickRecapLang(
    request.nextUrl.searchParams.get("lang"),
    request.headers.get("accept-language"),
  );
  const headers = new Headers(request.headers);
  headers.set(RECAP_LANG_HEADER, lang);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Vary", "Accept-Language");
  return response;
}

export const config = { matcher: "/r/:path*" };
