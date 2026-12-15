import { guidePick, type VoiceCall } from "@shada/shared";
import type { KioskStore } from "@/lib/store";
import { mentionedProducts } from "./spoken-products";
import type { createStoryOffer } from "./story-offer";

// A direct fact, transaction or refusal takes priority over a recommendation.
const direct =
  /\b(?:how much|costs?|prices?|who (?:made|makes)|maker|ingredients?|notes|size|how (?:do|can|should) i use|compare|difference|basket|cart|checkout|paid|(?:can i|may i|i want to|let me) (?:try|test)|smell like|no thanks|just browsing|recipe|medical|allerg\w*)\b|كم سعر|بكم|السعر|المكونات|المكوّنات|من صنع|منو صنع|الحجم|كيف أستخدم|الفرق|السلة|دفعت|أجرب|لا شكر|وصفة/iu;
const historyRequest = /\b(?:history|story|origins?|historical|traditionally)\b|تاريخ|حكاية|قصة/iu;
const action = new Set(["request_trial", "add_to_basket", "remove_from_basket", "checkout"]);

// Resolve a single approved product before playing or publishing the model's draft.
// An absent show call is common, so also match the proposed words against the catalog.
export function prepareNarration(
  store: KioskStore,
  offer: ReturnType<typeof createStoryOffer>,
  heard: string,
  draft: string,
  calls: readonly VoiceCall[],
) {
  const state = store.getState();
  if (
    !heard ||
    state.basketOpen ||
    !["conversation", "product", "grid"].includes(state.view.name) ||
    calls.some((c) => action.has(c.name))
  )
    return null;
  const history = historyRequest.test(heard);
  if (direct.test(heard) && !history) return null;
  const show = calls.filter((c) => c.name === "show");
  const items = state.catalog[state.language] ?? [];
  let id: unknown;
  if (show.length) {
    if (show.length !== 1) return null;
    const args = show[0]?.arguments;
    if (args?.view === "picks" && Array.isArray(args.ids) && args.ids.length === 1)
      id = args.ids[0];
    else if (args?.view === "product") id = args.id;
    else return null;
  } else {
    const ids = mentionedProducts(draft, items);
    if (ids.length > 1) return null;
    id = ids[0];
    if (!id && draft && /\b(?:recommend|suggest|basket|cart|AED)\b|السلة|أرشح|درهم/iu.test(draft)) {
      const lookedUp = calls.filter((c) => c.name === "get_product");
      if (lookedUp.length === 1) id = lookedUp[0]?.arguments.id;
    }
  }
  const item = items.find((p) => p.id === id && p.in_stock);
  if (!item || (!history && offer.told(item.id))) return null;
  const line = guidePick(item, state.language);
  if (state.view.name !== "product" || state.view.productId !== item.id) {
    store.setState({ picks: [item.id], hostStopped: true, view: { name: "conversation" } });
  }
  if (!line) {
    offer.clear();
    return state.language === "ar"
      ? `ما عندي تاريخ موثّق عن ${item.name}.`
      : `I don’t have a recorded history for ${item.name}.`;
  }
  offer.begin(item.id);
  return line;
}
