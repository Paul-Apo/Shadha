import { COLOR_ROLES, PALETTE } from "./tokens/palette.js";
import { GRID, HAIRLINE, MOTION, RADII, SHADOWS, Z } from "./tokens/scale.js";
import {
  TYPEFACES,
  PRESETS,
  STYLE_SPECS,
  TYPE_SCALE,
  TYPE_STYLES,
  type TypeStyle,
} from "./tokens/type.js";

const block = (selector: string, lines: string[]) =>
  `${selector} {\n${lines.map((line) => `  ${line}`).join("\n")}\n}`;

function paletteBlock(): string {
  return block(
    ":root",
    COLOR_ROLES.map((role) => `--ui-${role}: ${PALETTE[role].toLowerCase()};`),
  );
}

function stack(primary: string, secondary: string) {
  return `var(${primary}), var(${secondary}), serif`;
}

function typefaceBlock(): string {
  const t = TYPEFACES;
  return block(":root", [
    `--ui-latin-display: ${stack(t.latinDisplay.variable, t.arabicDisplay.variable)};`,
    `--ui-latin-text: ${stack(t.latinText.variable, t.arabicText.variable)};`,
    `--ui-arabic-display: ${stack(t.arabicDisplay.variable, t.latinDisplay.variable)};`,
    `--ui-arabic-text: ${stack(t.arabicText.variable, t.latinText.variable)};`,
    `--ui-display-weight: ${t.displayWeight};`,
    `--ui-ar-display-scale: ${t.arabicDisplayScale};`,
    `--ui-ar-text-scale: ${t.arabicTextScale};`,
    `--ui-ar-display-leading: ${t.arabicDisplayLeading};`,
    `--ui-ar-text-leading: ${t.arabicTextLeading};`,
  ]);
}

function presetBlocks(): string[] {
  return PRESETS.map((preset, index) =>
    block(
      index === 0 ? `:root,\n[data-preset="${preset}"]` : `[data-preset="${preset}"]`,
      TYPE_STYLES.flatMap((style) => {
        const [size, leading] = TYPE_SCALE[preset][style];
        return [`--ui-${style}-size: ${size}px;`, `--ui-${style}-leading: ${leading};`];
      }),
    ),
  );
}

function typeUtility(style: TypeStyle): string {
  const spec = STYLE_SPECS[style];
  const role = spec.role;
  const weight = spec.weight === "display" ? "var(--ui-display-weight)" : String(spec.weight);
  const latin = [
    `font-family: var(--ui-latin-${role});`,
    `font-size: var(--ui-${style}-size);`,
    `line-height: var(--ui-${style}-leading);`,
    `font-weight: ${weight};`,
    `letter-spacing: ${spec.tracking}em;`,
    `text-transform: ${spec.uppercase ? "uppercase" : "none"};`,
    `font-variant-numeric: ${spec.figures ? "lining-nums tabular-nums" : "normal"};`,
  ];
  const arabic = [
    `font-family: var(--ui-arabic-${role});`,
    `font-size: calc(var(--ui-${style}-size) * var(--ui-ar-${role}-scale));`,
    `line-height: calc(var(--ui-${style}-leading) + var(--ui-ar-${role}-leading));`,
    // Tracking pulls Arabic letters apart and breaks the joins.
    "letter-spacing: 0;",
  ];
  return [
    `@utility type-${style} {`,
    ...latin.map((line) => `  ${line}`),
    "  &:lang(ar) {",
    ...arabic.map((line) => `    ${line}`),
    "  }",
    "}",
  ].join("\n");
}

function themeBlock(): string {
  const lines = [
    // Only the tokens below exist: Tailwind's default colours, sizes and fonts are removed.
    "--color-*: initial;",
    "--text-*: initial;",
    "--font-*: initial;",
    "--font-weight-*: initial;",
    "--tracking-*: initial;",
    "--leading-*: initial;",
    "--radius-*: initial;",
    "--shadow-*: initial;",
    "--inset-shadow-*: initial;",
    "--drop-shadow-*: initial;",
    "--text-shadow-*: initial;",
    "--blur-*: initial;",
    "--ease-*: initial;",
    "--animate-*: initial;",
    `--spacing: ${GRID}px;`,
    ...COLOR_ROLES.map((role) => `--color-${role}: var(--ui-${role});`),
    ...Object.entries(RADII).map(([name, value]) => `--radius-${name}: ${value};`),
    ...Object.entries(SHADOWS).map(([name, value]) => `--shadow-${name}: ${value};`),
    ...Object.entries(MOTION.ease).map(([name, value]) => `--ease-${name}: ${value};`),
    `--animate-fade: ui-fade ${MOTION.duration.slow} ${MOTION.ease.out} both;`,
    `--animate-rise: ui-rise ${MOTION.duration.slow} ${MOTION.ease.out} both;`,
    `--animate-draw: ui-draw ${MOTION.duration.drawn} ${MOTION.ease["in-out"]} both;`,
    `--animate-drift: ui-drift 24s ${MOTION.ease["in-out"]} infinite alternate;`,
    "--animate-shimmer: ui-shimmer 1.8s ease-in-out infinite;",
  ];
  const keyframes = `
  @keyframes ui-fade {
    from {
      opacity: 0;
    }
  }
  @keyframes ui-rise {
    from {
      opacity: 0;
      translate: 0 16px;
    }
  }
  @keyframes ui-draw {
    from {
      scale: 0 1;
    }
  }
  @keyframes ui-drift {
    to {
      translate: 0 -12px;
    }
  }
  @keyframes ui-shimmer {
    50% {
      opacity: 0.55;
    }
  }`;
  return `@theme inline {\n${lines.map((line) => `  ${line}`).join("\n")}\n${keyframes}\n}`;
}

function scaleBlock(): string {
  return block(":root", [
    ...Object.entries(HAIRLINE).map(([name, value]) => `--ui-hairline-${name}: ${value};`),
    ...Object.entries(MOTION.duration).map(([name, value]) => `--ui-motion-${name}: ${value};`),
    ...Object.entries(Z).map(([name, value]) => `--ui-z-${name}: ${value};`),
  ]);
}

function helperUtilities(): string {
  const motion = Object.keys(MOTION.duration).map(
    (name) =>
      `@utility motion-${name} {\n  transition-duration: var(--ui-motion-${name});\n  transition-timing-function: var(--ease-out);\n}`,
  );
  const layers = Object.keys(Z).map(
    (name) => `@utility layer-${name} {\n  z-index: var(--ui-z-${name});\n}`,
  );
  const hairlines = [
    "@utility hairline {\n  border-width: var(--ui-hairline-thin);\n}",
    "@utility hairline-b {\n  border-block-end-width: var(--ui-hairline-thin);\n}",
    "@utility hairline-t {\n  border-block-start-width: var(--ui-hairline-thin);\n}",
    "@utility hairline-s {\n  border-inline-start-width: var(--ui-hairline-thin);\n}",
    "@utility hairline-rule {\n  border-width: var(--ui-hairline-rule);\n}",
  ];
  return [...motion, ...layers, ...hairlines].join("\n\n");
}

const REDUCED_MOTION = `@layer base {
  @media (prefers-reduced-motion: reduce) {
    *,
    ::before,
    ::after {
      animation-duration: 1ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 1ms !important;
    }
  }
}`;

/** The theme stylesheet for Tailwind v4, generated from the tokens. */
export function themeCss(): string {
  return (
    [
      "/* Generated from packages/ui/src/tokens by `pnpm --filter @shada/ui gen:css`. Do not edit by hand. */",
      themeBlock(),
      scaleBlock(),
      paletteBlock(),
      typefaceBlock(),
      ...presetBlocks(),
      ...TYPE_STYLES.map(typeUtility),
      helperUtilities(),
      REDUCED_MOTION,
    ].join("\n\n") + "\n"
  );
}
