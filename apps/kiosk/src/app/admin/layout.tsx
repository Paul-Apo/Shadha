import { fontVariables } from "../fonts";
import "../globals.css";
import "./studio.css";
export const metadata = {
  title: "Maker studio · Shada",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="studio">{children}</body>
    </html>
  );
}
