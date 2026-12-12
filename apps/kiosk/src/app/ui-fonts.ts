import { Amiri, Cormorant_Garamond, Noto_Naskh_Arabic, Source_Serif_4 } from "next/font/google";

// The design system typefaces, for the kiosk and the review page. The variable names match
// TYPEFACES in @shada/ui.

const latinDisplay = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-latin-display",
  display: "swap",
});
const latinText = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-latin-text",
  display: "swap",
});
const arabicDisplay = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-arabic-display",
  display: "swap",
});
const arabicText = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--font-arabic-text",
  display: "swap",
});

export const uiFontVariables = [latinDisplay, latinText, arabicDisplay, arabicText]
  .map((font) => font.variable)
  .join(" ");
