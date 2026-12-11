import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { directionFor } from "@/lib/locale";
import { RECAP_LANG_HEADER, recapLangFromHeader } from "@/lib/recap/lang";
import { fontVariables } from "../fonts";
import "../globals.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#efe6d2" };

/** The public recap's own document: a phone page, separate from the paired kiosk. */
export default async function RecapLayout({ children }: { children: ReactNode }) {
  const lang = recapLangFromHeader((await headers()).get(RECAP_LANG_HEADER));
  return (
    <html lang={lang} dir={directionFor(lang)} className={fontVariables}>
      <body className="min-h-dvh bg-newsprint text-[17px] leading-relaxed text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
