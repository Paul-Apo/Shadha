import { it, expect } from "vitest";
import { product } from "@/test/render";
import { createKioskStore } from "@/lib/store";
import { createStoryOffer } from "./story-offer";
import { prepareNarration } from "./narration";

const story = "For centuries, caravans crossed Arabia. Hosts used incense to welcome guests.";
function setup() {
  const store = createKioskStore();
  const item = product({ name: "Sample Bakhoor 1", category: "bakhoor", story });
  store.setState({ view: { name: "conversation" }, catalog: { en: [item] } });
  const offer = createStoryOffer(store);
  return {
    store,
    offer,
    item,
    show: { name: "show", arguments: { view: "picks", ids: [item.id] } },
  };
}
it("takes the spoken story from the catalog even with no tool call", () => {
  const { store, offer, item } = setup();
  const line = prepareNarration(
    store,
    offer,
    "My friends are coming over tonight. Which bakhoor would you suggest?",
    "Try Sample Bukur one for 60 AED. Shall I add it?",
    [],
  );
  expect(line).toBe(item.name + " — " + story);
  expect(store.getState().picks).toEqual([item.id]);
  expect(store.getState().basket).toEqual([]);
  expect(offer.told(item.id)).toBe(true);
  expect(prepareNarration(store, offer, "And when did that happen?", item.name, [])).toBeNull();
});
it("uses a single displayed product before the model writes a pitch", () => {
  const { store, offer, show, item } = setup();
  expect(prepareNarration(store, offer, "For my mother", "", [show])).toContain(story);
  expect(prepareNarration(store, offer, "Why?", "", [show])).toBeNull();
  offer.reset();
  expect(offer.told(item.id)).toBe(false);
});
it.each([
  "What does it cost?",
  "What are the ingredients?",
  "Who makes this?",
  "I want to try it",
  "كم سعره؟",
])("leaves a direct request alone: %s", (question) => {
  const { store, offer, show } = setup();
  expect(prepareNarration(store, offer, question, "", [show])).toBeNull();
});
it("keeps comparisons and transactions out of the story flow", () => {
  const { store, offer, show, item } = setup();
  expect(
    prepareNarration(store, offer, "Options", item.name, [
      { name: "show", arguments: { view: "picks", ids: [item.id, "other"] } },
    ]),
  ).toBeNull();
  expect(
    prepareNarration(store, offer, "Yes", item.name, [
      show,
      { name: "add_to_basket", arguments: { id: item.id, qty: 1 } },
    ]),
  ).toBeNull();
});

it("handles an unnamed price pitch after one lookup without guessing between products", () => {
  const { store, offer, item } = setup();
  const lookup = { name: "get_product", arguments: { id: item.id } };
  expect(
    prepareNarration(store, offer, "What should I try?", "This one costs 60 AED.", [
      lookup,
      lookup,
    ]),
  ).toBeNull();
  expect(
    prepareNarration(store, offer, "What should I try?", "This one costs 60 AED.", [lookup]),
  ).toContain(story);
});
it("uses the Arabic catalog for a tool-free recommendation", () => {
  const { store, offer, item } = setup();
  const ar = {
    ...item,
    name: "بخور تجريبي ١",
    story: "كانت القوافل تحمل البخور منذ قرون. كان أهل البيت يرحبون بالضيوف.",
  };
  store.setState({ language: "ar", catalog: { ar: [ar] } });
  expect(
    prepareNarration(
      store,
      offer,
      "شو تنصحني للبيت؟",
      "بخور تجريبي ١ بسعر ٦٠ درهم. أضيفه للسلة؟",
      [],
    ),
  ).toBe("حكاية " + ar.name + " — " + ar.story);
});
