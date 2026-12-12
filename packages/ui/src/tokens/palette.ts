/**
 * Colour tokens. Two palettes share one set of roles, so components never name a colour,
 * only a role. Gold is for hairlines and ornaments only, never for text.
 */
export const COLOR_ROLES = [
  "canvas",
  "surface",
  "sunken",
  "ink",
  "ink-muted",
  "line",
  "gold",
  "bronze",
  "bronze-ink",
  "on-bronze",
  "alert",
] as const;

export type ColorRole = (typeof COLOR_ROLES)[number];
export type Palette = Record<ColorRole, string>;

export const PALETTE_IDS = ["ivory", "dune"] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

const shared = {
  gold: "#D4AF37",
  bronze: "#9B5B3E",
  "bronze-ink": "#7A4430",
  "on-bronze": "#FBF6EC",
  alert: "#8A2E22",
} as const;

export const PALETTES: Record<PaletteId, Palette> = {
  ivory: {
    canvas: "#E9DFC9",
    surface: "#F3ECDD",
    sunken: "#DED2B7",
    ink: "#1F1C1A",
    "ink-muted": "#4E463E",
    line: "#C9BA98",
    ...shared,
  },
  dune: {
    canvas: "#F4E4BC",
    surface: "#FAF1D9",
    sunken: "#E9D5A3",
    ink: "#3C2415",
    "ink-muted": "#5C4231",
    line: "#D6BC85",
    ...shared,
  },
};

export const PALETTE_NAMES: Record<PaletteId, string> = { ivory: "Ivory", dune: "Dune" };

/** Every pair of text (or control) colour on background that the components use. */
export const CONTRAST_PAIRS: readonly {
  text: ColorRole;
  on: ColorRole;
  use: "text" | "large-text" | "ui" | "decorative";
  where: string;
}[] = [
  { text: "ink", on: "canvas", use: "text", where: "Body text on the page" },
  { text: "ink", on: "surface", use: "text", where: "Body text on cards" },
  { text: "ink", on: "sunken", use: "text", where: "Text in inputs and wells" },
  { text: "ink-muted", on: "canvas", use: "text", where: "Captions, maker line" },
  { text: "ink-muted", on: "surface", use: "text", where: "Captions on cards" },
  { text: "ink-muted", on: "sunken", use: "text", where: "Placeholders and hints" },
  { text: "bronze-ink", on: "canvas", use: "text", where: "Labels, links, secondary buttons" },
  { text: "bronze-ink", on: "surface", use: "text", where: "Labels on cards" },
  { text: "on-bronze", on: "bronze", use: "text", where: "Primary button" },
  { text: "on-bronze", on: "bronze-ink", use: "text", where: "Primary button pressed" },
  { text: "alert", on: "canvas", use: "text", where: "Errors" },
  { text: "alert", on: "surface", use: "text", where: "Errors on cards" },
  {
    text: "bronze",
    on: "canvas",
    use: "ui",
    where: "Focus ring, toggle track, borders of controls",
  },
  { text: "bronze", on: "surface", use: "ui", where: "Focus ring on cards" },
  { text: "gold", on: "canvas", use: "decorative", where: "Hairlines and ornaments only" },
  { text: "gold", on: "surface", use: "decorative", where: "Hairlines on cards" },
];
