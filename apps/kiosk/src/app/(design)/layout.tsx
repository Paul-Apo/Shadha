import type { Metadata } from "next";
import type { ReactNode } from "react";
import { designFontVariables } from "./design-fonts";
import "./design.css";

export const metadata: Metadata = {
  title: "Design system · Shada",
  robots: { index: false, follow: false },
};

/** A separate root layout so the review page loads only the new design system. */
export default function DesignLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={designFontVariables}>
      <body>{children}</body>
    </html>
  );
}
