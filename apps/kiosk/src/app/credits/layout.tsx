import type { ReactNode } from "react";
import { uiFontVariables } from "../ui-fonts";
import "../globals.css";

export const metadata = { title: "Photo credits · Shada", referrer: "no-referrer" } as const;
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-preset="phone" className={uiFontVariables}>
      <body className="min-h-dvh bg-canvas type-body text-ink antialiased">{children}</body>
    </html>
  );
}
