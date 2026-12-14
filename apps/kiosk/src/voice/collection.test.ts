import { it, expect } from "vitest";
import { confirmsCollection } from "./collection";
it.each([
  "I already paid and I've left with everything, take me to the checkout page.",
  "I've paid and picked up my order",
  "We paid and collected everything.",
  "دفعت واستلمت كل شيء",
])("accepts a completed collection: %s", (text) => expect(confirmsCollection(text)).toBe(true));
it.each([
  "I paid",
  "I have not paid and collected everything",
  "I paid but haven't picked it up",
  "If I paid and collected everything",
  "I paid and got some items",
  "دفعت وما استلمت",
  "Show my basket",
])("keeps the basket for: %s", (text) => expect(confirmsCollection(text)).toBe(false));
