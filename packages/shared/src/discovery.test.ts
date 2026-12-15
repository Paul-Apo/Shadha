import { it, expect } from "vitest";
import { clearMatch, quietReply } from "./discovery.js";

const gift = {
  id: "a",
  name: "Rose",
  maker_name: "Maker A",
  category: "attar" as const,
  strength: "soft" as const,
  occasions: ["gift"],
  price_aed: 85,
  in_stock: true,
  story: "Families wore it at Eid.",
  short_description: "SAMPLE — Rosewater with cardamom.",
};
const home = {
  ...gift,
  id: "b",
  name: "Embers",
  category: "bakhoor" as const,
  occasions: ["home"],
  short_description: "Smoky cedar.",
  story: "Hosts welcomed guests in the majlis.",
  price_aed: 60,
};
it("shows one matching item immediately, with no discovery question", () => {
  for (const [line, p] of [
    ["I need a gift for my mother.", gift],
    ["I love hosting friends", home],
  ] as const) {
    const offer = clearMatch(line, "en", [gift, home]);
    expect(offer?.show.arguments.ids).toEqual([p.id]);
    expect(offer?.reply).toContain(p.story);
    expect(offer?.reply).not.toMatch(/AED|Maker A|cedar|cardamom/);
    expect(offer?.reply).not.toMatch(/\?|tell me more/i);
  }
});
it("uses the Arabic catalog fields for an Arabic answer", () => {
  const offer = clearMatch("هدية لأمي", "ar", [
    {
      ...gift,
      name: "عطر",
      maker_name: "الصانع",
      story: "كانت الجدات يتعطّرن في العيد.",
      short_description: "ماء الورد والهيل.",
    },
  ]);
  expect(offer?.reply).not.toMatch(/درهم|الصانع|الورد والهيل/);
  expect(offer?.reply).toContain("كانت الجدات");
});
it("never guesses at a match, overrides extra preferences or pitches through a decline", () => {
  for (const line of [
    "I love stargazing",
    "I need a gift for my mother under 50 AED",
    "No gift for my mother",
    "I like hosting friends who hate smoke",
  ])
    expect(clearMatch(line, "en", [gift, home])).toBeNull();
  expect(clearMatch("hosting friends", "en", [gift, { ...home, in_stock: false }])).toBeNull();
  expect(
    clearMatch("hosting friends", "en", [
      { ...home, story: "", short_description: "SAMPLE — placeholder description" },
    ]),
  ).toBeNull();
  for (const answer of [
    "I don’t know.",
    "Stop asking me questions",
    "just browsing",
    "ما أدري",
    "لا شكرا",
  ])
    expect(quietReply(answer, "en")).toContain("browse");
  expect(quietReply("No, show me the attar", "en")).toBeNull();
});

it("uses the selected product's hosting story before any sales question", () => {
  const story = "This scent means welcome. Hosts light it before guests arrive.";
  const result = clearMatch("hosting friends", "en", [
    { ...gift, story: "A different story." },
    { ...home, story },
  ]);
  expect(result?.reply).toBe("Embers — Hosts light it before guests arrive.");
  expect(result?.show.arguments.ids).toEqual([home.id]);
});

it("uses the Arabic product story and skips placeholders", () => {
  const item = { ...gift, name: "ورد", maker_name: "الصانعة", short_description: "ورد ناعم." };
  const offer = (story: string) => clearMatch("هدية لأمي", "ar", [{ ...item, story }])?.reply;
  expect(offer("كانت الجدات يقطفن الورد في العيد.")).toContain("كانت الجدات يقطفن الورد في العيد.");
  expect(offer("عينة — قصة تجريبية للمنتج.")).toBeUndefined();
});
