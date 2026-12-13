import { expect, it } from "vitest";
import { vcard } from "./vcard.js";
it("folds UTF-8 safely and prevents injected contact fields", () => {
  const card = vcard({
    displayName: "صانعة".repeat(24) + "\r\nTEL:123",
    contacts: [{ channel: "pickup_note", value: "Market\nEMAIL:fake", label: "" }],
  });
  for (const line of card.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  expect(card).not.toMatch(/\r\n(TEL|EMAIL):/);
  expect(card.replaceAll("\r\n ", "")).toContain("صانعة".repeat(24));
});
