import {
  Amiri,
  Bodoni_Moda,
  Cormorant_Garamond,
  El_Messiri,
  IBM_Plex_Sans_Arabic,
  Jost,
  Noto_Naskh_Arabic,
  Source_Serif_4,
} from "next/font/google";

// The two type pairings on review. The variable names match PAIRINGS in @shada/ui.

const aLatinDisplay = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-a-latin-display",
  display: "swap",
});
const aLatinText = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-a-latin-text",
  display: "swap",
});
const aArabicDisplay = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-a-arabic-display",
  display: "swap",
});
const aArabicText = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--font-a-arabic-text",
  display: "swap",
});
const bLatinDisplay = Bodoni_Moda({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-b-latin-display",
  display: "swap",
});
const bLatinText = Jost({ subsets: ["latin"], variable: "--font-b-latin-text", display: "swap" });
const bArabicDisplay = El_Messiri({
  subsets: ["arabic"],
  variable: "--font-b-arabic-display",
  display: "swap",
});
const bArabicText = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-b-arabic-text",
  display: "swap",
});

export const designFontVariables = [
  aLatinDisplay,
  aLatinText,
  aArabicDisplay,
  aArabicText,
  bLatinDisplay,
  bLatinText,
  bArabicDisplay,
  bArabicText,
]
  .map((font) => font.variable)
  .join(" ");
