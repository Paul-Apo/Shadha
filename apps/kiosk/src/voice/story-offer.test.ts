// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createKioskStore } from "@/lib/store";
import { product } from "@/test/render";
import { createStoryOffer, STORY_PAUSE_MS } from "./story-offer";
function setup() {
  const store = createKioskStore();
  const item = product();
  store.setState({ view: { name: "conversation" }, picks: [item.id], catalog: { en: [item] } });
  const offer = createStoryOffer(store);
  offer.shown({ name: "show", arguments: { view: "picks", ids: [item.id], narrate: true } });
  const ask = vi.fn();
  return { ask, store, offer, item };
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());
it("waits after each answer, offers only once and requires a clear yes", () => {
  const { offer, item, ask, store } = setup();
  offer.wait(ask);
  for (const question of ["Who used it?", "What did it cost?"]) {
    vi.advanceTimersByTime(STORY_PAUSE_MS - 1);
    expect(offer.reply(question)).toBeUndefined();
    vi.advanceTimersByTime(10000);
    expect(ask).not.toHaveBeenCalled();
    offer.wait(ask);
  }
  vi.advanceTimersByTime(STORY_PAUSE_MS);
  expect(ask).toHaveBeenCalledWith("Shall I add Sample Attar to your basket?");
  expect(store.getState().basket).toEqual([]);
  offer.wait(ask);
  vi.advanceTimersByTime(10000);
  expect(offer.reply("Yes, please!")).toBe(item.id);
  expect(offer.reply("yes")).toBeUndefined();
  offer.begin(item.id);
  offer.wait(ask);
  vi.advanceTimersByTime(10000);
  expect(ask).toHaveBeenCalledTimes(1);
});
it.each(["No thanks", "Stop", "لا شكرا"])("respects a refusal %s", (answer) => {
  const { offer, ask } = setup();
  offer.wait(ask);
  offer.reply(answer);
  offer.wait(ask);
  vi.advanceTimersByTime(10000);
  expect(ask).not.toHaveBeenCalled();
});
it("cancels on reset and never acts on a stale yes", () => {
  const { offer, ask } = setup();
  offer.wait(ask);
  offer.reset();
  vi.advanceTimersByTime(10000);
  expect(ask).not.toHaveBeenCalled();
  expect(offer.reply("yes")).toBeUndefined();
});
