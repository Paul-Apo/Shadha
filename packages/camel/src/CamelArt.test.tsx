import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CamelArt } from "./CamelArt.js";
import { CAMEL_PARTS, PART_PIVOTS } from "./parts.js";
import { renderCamelSvg } from "./svg-export.js";

const asset = readFileSync(new URL("../assets/camel-layered.svg", import.meta.url), "utf8");

/** The rig parts the avatar design asks for, by name. */
const REQUIRED = [
  "body",
  "hump",
  "neck-lower",
  "neck-upper",
  "head",
  "ear-left",
  "ear-right",
  "eye-left",
  "eye-right",
  "eyelid-left",
  "eyelid-right",
  "brow-left",
  "brow-right",
  "upper-lip-left",
  "upper-lip-right",
  "lower-lip",
  "jaw",
  "tassels",
  "tassel-1",
  "tassel-2",
  "tassel-3",
  "halter",
  "sadu-band",
];

/** Parts added for the full-body camel and its face. */
const EXTRA = [
  "shadow",
  "leg-front-near",
  "leg-front-far",
  "leg-hind-near",
  "leg-hind-far",
  "tail",
  "pupil-left",
  "pupil-right",
  "lowerlid-left",
  "lowerlid-right",
  "mouth",
];

const groupIds = (svg: string) => [...svg.matchAll(/<g id="([^"]+)" data-part="([^"]+)"/g)];

describe("CamelArt", () => {
  it("has every required part, plus the body, lid and mouth parts", () => {
    expect([...CAMEL_PARTS].sort()).toEqual([...REQUIRED, ...EXTRA].sort());
  });

  it("renders each part once as a named group with its pivot", () => {
    const svg = renderToStaticMarkup(<CamelArt />);
    for (const part of CAMEL_PARTS) {
      const [x, y] = PART_PIVOTS[part];
      const matches = svg.match(
        new RegExp(`<g id="${part}" data-part="${part}" data-pivot="${x} ${y}"`, "g"),
      );
      expect(matches, part).toHaveLength(1);
      expect(svg).toContain(`transform-origin:${x}px ${y}px`);
    }
  });

  it("prefixes every id so several camels can share a page", () => {
    const svg = renderToStaticMarkup(<CamelArt idPrefix="a-" />);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(CAMEL_PARTS.length);
    expect(ids.every((id) => id?.startsWith("a-"))).toBe(true);
    for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref);
  });

  it("is decorative unless given a title", () => {
    expect(renderToStaticMarkup(<CamelArt />)).toContain('aria-hidden="true"');
    const named = renderToStaticMarkup(<CamelArt title="The camel guide" />);
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="The camel guide"');
  });
});

describe("assets/camel-layered.svg", () => {
  it("has every part as a group id", () => {
    const found = new Map(groupIds(asset).map((m) => [m[1], m[2]]));
    for (const part of CAMEL_PARTS) expect(found.get(part), part).toBe(part);
  });

  it("is up to date with the component (run pnpm --filter @shada/camel export:svg)", () => {
    expect(asset).toBe(renderCamelSvg());
  });

  it("has no text and no external references", () => {
    expect(asset).not.toMatch(/<text|<image|href=/);
  });
});
