import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { KioskProvider } from "@/components/kiosk/KioskProvider";
import { DEFAULT_LOCALE, LOCALE_COOKIE, directionFor, isLocale } from "@/lib/locale";
import { uiFontVariables } from "../ui-fonts";
import "./kiosk.css";

export const metadata: Metadata = {
  title: "Shada · شذى",
  description: "An animated camel guide for home makers at the Al Dhafra heritage souq.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;

  return (
    <html lang={locale} dir={directionFor(locale)} data-preset="kiosk" className={uiFontVariables}>
      <body className="min-h-screen bg-canvas type-body">
        <KioskProvider initialLanguage={locale}>{children}</KioskProvider>
      </body>
    </html>
  );
}
