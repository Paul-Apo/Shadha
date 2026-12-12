/**
 * The type system. Components use only these named styles (`type-body`, `type-h2`…).
 * Sizes come from the preset: the kiosk is read from 2–3 m, the recap on a phone,
 * the admin on a desktop. Arabic gets its own size factor and extra leading per pairing.
 */
export const TYPE_STYLES = [
  "display",
  "h1",
  "h2",
  "h3",
  "body",
  "body-strong",
  "caption",
  "label",
  "price",
] as const;
export type TypeStyle = (typeof TYPE_STYLES)[number];

export const PRESETS = ["kiosk", "phone", "desktop"] as const;
export type Preset = (typeof PRESETS)[number];

type Role = "display" | "text";

export interface StyleSpec {
  role: Role;
  /** "display" takes the pairing's display weight. */
  weight: number | "display";
  /** Latin letter spacing in em. Arabic is never tracked: it breaks the joins. */
  tracking: number;
  uppercase: boolean;
  /** Lining, tabular figures for prices. */
  figures: boolean;
}

export const STYLE_SPECS: Record<TypeStyle, StyleSpec> = {
  display: {
    role: "display",
    weight: "display",
    tracking: -0.01,
    uppercase: false,
    figures: false,
  },
  h1: { role: "display", weight: "display", tracking: -0.005, uppercase: false, figures: false },
  h2: { role: "display", weight: "display", tracking: 0, uppercase: false, figures: false },
  h3: { role: "display", weight: "display", tracking: 0, uppercase: false, figures: false },
  body: { role: "text", weight: 400, tracking: 0, uppercase: false, figures: false },
  "body-strong": { role: "text", weight: 600, tracking: 0, uppercase: false, figures: false },
  caption: { role: "text", weight: 400, tracking: 0.005, uppercase: false, figures: false },
  label: { role: "text", weight: 500, tracking: 0.12, uppercase: true, figures: false },
  price: { role: "display", weight: "display", tracking: 0.01, uppercase: false, figures: true },
};

/** [size in px, line height] for each style in each preset (Latin). */
export const TYPE_SCALE: Record<Preset, Record<TypeStyle, readonly [number, number]>> = {
  // Viewed from 2–3 m on a 1920×1080 screen: nothing under 28 px.
  kiosk: {
    display: [104, 1.04],
    h1: [80, 1.08],
    h2: [60, 1.14],
    h3: [44, 1.22],
    body: [32, 1.5],
    "body-strong": [32, 1.5],
    caption: [28, 1.45],
    label: [28, 1.3],
    price: [44, 1.1],
  },
  // The recap lookbook on a 390 px phone.
  phone: {
    display: [44, 1.06],
    h1: [34, 1.12],
    h2: [26, 1.2],
    h3: [21, 1.3],
    body: [17, 1.6],
    "body-strong": [17, 1.6],
    caption: [14, 1.5],
    label: [12, 1.4],
    price: [20, 1.2],
  },
  // The maker admin on a laptop.
  desktop: {
    display: [52, 1.06],
    h1: [38, 1.12],
    h2: [28, 1.2],
    h3: [21, 1.3],
    body: [16, 1.6],
    "body-strong": [16, 1.6],
    caption: [13, 1.5],
    label: [12, 1.4],
    price: [18, 1.2],
  },
};

export const PAIRING_IDS = ["a", "b"] as const;
export type PairingId = (typeof PAIRING_IDS)[number];

export interface FontSpec {
  family: string;
  /** The CSS variable the app sets with next/font. */
  variable: string;
}

export interface Pairing {
  id: PairingId;
  name: string;
  summary: string;
  latinDisplay: FontSpec;
  latinText: FontSpec;
  arabicDisplay: FontSpec;
  arabicText: FontSpec;
  displayWeight: number;
  /**
   * The optical size the display face is drawn at. Didones drawn at their largest optical size
   * lose their hairlines on a screen seen from 2–3 m, so it is pinned lower.
   */
  displayOpticalSize: number | "auto";
  /** Arabic size relative to the Latin size, matched by eye on x-height and mass. */
  arabicDisplayScale: number;
  arabicTextScale: number;
  /** Line height added for Arabic: its marks need room above and below. */
  arabicDisplayLeading: number;
  arabicTextLeading: number;
}

export const PAIRINGS: Record<PairingId, Pairing> = {
  a: {
    id: "a",
    name: "A · Garamond & Naskh",
    summary: "Book-like and classical: an old-style serif with a calligraphic Naskh.",
    latinDisplay: { family: "Cormorant Garamond", variable: "--font-a-latin-display" },
    latinText: { family: "Source Serif 4", variable: "--font-a-latin-text" },
    arabicDisplay: { family: "Amiri", variable: "--font-a-arabic-display" },
    arabicText: { family: "Noto Naskh Arabic", variable: "--font-a-arabic-text" },
    displayWeight: 500,
    displayOpticalSize: "auto",
    arabicDisplayScale: 0.94,
    arabicTextScale: 1.02,
    arabicDisplayLeading: 0.3,
    arabicTextLeading: 0.25,
  },
  b: {
    id: "b",
    name: "B · Bodoni & Messiri",
    summary:
      "Couture and modern: a high-contrast Didone with a clean sans, Messiri and Plex Arabic.",
    latinDisplay: { family: "Bodoni Moda", variable: "--font-b-latin-display" },
    latinText: { family: "Jost", variable: "--font-b-latin-text" },
    arabicDisplay: { family: "El Messiri", variable: "--font-b-arabic-display" },
    arabicText: { family: "IBM Plex Sans Arabic", variable: "--font-b-arabic-text" },
    displayWeight: 500,
    displayOpticalSize: 12,
    arabicDisplayScale: 0.9,
    arabicTextScale: 0.96,
    arabicDisplayLeading: 0.25,
    arabicTextLeading: 0.2,
  },
};
