import { uiFontVariables } from "../ui-fonts";
import "../globals.css";
import "./studio.css";
export const metadata = {
  manifest: "/admin/manifest.webmanifest",
  icons: { apple: "/admin/icon/192" },
  title: "Maker studio · Shada",
  robots: { index: false, follow: false },
  // Google verifies the site origin when rendering its sign-in button.
  referrer: "strict-origin",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html data-preset="desktop" lang="en" className={uiFontVariables}>
      <body className="studio">{children}</body>
    </html>
  );
}
