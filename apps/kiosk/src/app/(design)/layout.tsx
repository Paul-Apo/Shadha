import type { Metadata } from "next";
import type { ReactNode } from "react";
import { uiFontVariables } from "../ui-fonts";
import "./design.css";

export const metadata: Metadata = {
  title: "Design system · Shada",
  robots: { index: false, follow: false },
};

/** A separate root layout so the review page loads only the new design system. */
export default function DesignLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={uiFontVariables}>
      <body>{children}</body>
    </html>
  );
}
