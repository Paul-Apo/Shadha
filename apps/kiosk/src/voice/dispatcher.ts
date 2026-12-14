import {
  shownPicks,
  clientVoiceTools,
  serverVoiceTools,
  type Emotion,
  type VoiceCall,
} from "@shada/shared";
import type { KioskContextValue } from "@/components/kiosk/KioskProvider";
import { voiceApi } from "./api";

const invalid = { error: "Invalid tool arguments. Please use the documented format." };
const stale = { error: "This visit has ended." };
const unknownProduct = {
  error: "That product is not in the approved catalog. Please search for another product.",
};
const unknownMaker = {
  error: "That maker could not be found. Please find a maker from the approved catalog.",
};

function showPicks(store: KioskContextValue["store"], ids: string[]) {
  const state = store.getState();
  const items = state.catalog[state.language] ?? [];
  if (ids.some((id) => !items.some((p) => p.id === id && p.in_stock))) return false;
  const picks = [...new Set(ids)];
  store.setState({ picks, hostStopped: true, view: { name: "conversation" } });
  return true;
}

export async function dispatchVoiceTool(
  kiosk: KioskContextValue,
  sessionId: string,
  call: VoiceCall,
  signal: AbortSignal,
  express: (emotion: Emotion, trigger?: "greet" | "hop" | "bow") => void,
  api = voiceApi,
): Promise<unknown> {
  const { store, visit } = kiosk;
  const { name, arguments: args } = call;
  const current = () => !signal.aborted && store.getState().sessionId === sessionId;
  if (!current()) return stale;
  const state = store.getState();
  if (Object.hasOwn(serverVoiceTools, name)) {
    const schema = serverVoiceTools[name as keyof typeof serverVoiceTools];
    const parsed = schema.safeParse(args);
    if (!parsed.success) return invalid;
    try {
      return await api.tool(
        name,
        { sessionId, language: state.language, arguments: parsed.data },
        signal,
      );
    } catch {
      return { error: "The approved catalog is temporarily unavailable." };
    }
  }

  switch (name) {
    case "request_trial": {
      const parsed = clientVoiceTools.request_trial.safeParse(args);
      if (!parsed.success) return invalid;
      const { id } = parsed.data;
      const found = await kiosk.api.product(id, state.language);
      if (!current()) return stale;
      if (!found.ok || !found.data.in_stock) return unknownProduct;
      state.setView({ name: "product", productId: id, from: { name: "conversation" } });
      const ok = await visit.requestTrial(id);
      if (!current()) return stale;
      return ok
        ? { ok: true, request: "sent", next: "Go to the maker’s counter." }
        : { error: "Please ask the maker directly at the counter." };
    }
    case "add_to_basket": {
      const parsed = clientVoiceTools.add_to_basket.safeParse(args);
      if (!parsed.success) return invalid;
      const { id, qty } = parsed.data;
      const found = await kiosk.api.product(id, state.language);
      if (!current()) return stale;
      if (!found.ok) return unknownProduct;
      if (!found.data.in_stock) return { error: "This product is out of stock." };
      const quantity = () =>
        store.getState().basket.find((line) => line.productId === id)?.qty ?? 0;
      const before = quantity();
      state.addToBasket(id, qty);
      const added = quantity() - before;
      if (added === 0) return { error: "The basket limit was reached." };
      state.showToast(id);
      void visit.track("product_added", id);
      return { ok: true, added, quantity: quantity() };
    }
    case "remove_from_basket": {
      const parsed = clientVoiceTools.remove_from_basket.safeParse(args);
      if (!parsed.success) return invalid;
      if (!state.basket.some((line) => line.productId === parsed.data.id)) {
        return { error: "That product is not in this basket." };
      }
      state.removeFromBasket(parsed.data.id);
      return { ok: true };
    }
    case "show": {
      const parsed = clientVoiceTools.show.safeParse(args);
      if (!parsed.success) return invalid;
      const view = parsed.data;
      if (view.view === "picks") {
        if (!showPicks(store, view.ids)) return unknownProduct;
        return { ok: true, shown: shownPicks(view.ids, state.catalog[state.language] ?? []) };
      } else if (view.view === "grid") {
        state.setFilters({});
        state.setView({ name: "grid" });
      } else if (view.view === "basket") {
        state.setBasketOpen(true);
      } else if (view.view === "product") {
        const found = await kiosk.api.product(view.id, state.language);
        if (!current()) return stale;
        if (!found.ok) return unknownProduct;
        // ProductView already posts this event when a clipping opens.
        state.setView({ name: "product", productId: view.id, from: { name: "conversation" } });
      } else if (view.view === "maker") {
        const found = await kiosk.api.maker(view.id, state.language);
        if (!current()) return stale;
        if (!found.ok) return unknownMaker;
        state.setView({ name: "voice-maker", maker: found.data });
        express("curious");
      }
      return { ok: true };
    }
    case "greet":
    case "hop":
    case "bow": {
      if (!clientVoiceTools[name].safeParse(args).success) return invalid;
      express(name === "hop" ? "excited" : "happy", name);
      return { ok: true };
    }
    case "express": {
      const parsed = clientVoiceTools.express.safeParse(args);
      if (!parsed.success) return invalid;
      express(parsed.data.emotion);
      return { ok: true };
    }
    case "checkout": {
      const parsed = clientVoiceTools.checkout.safeParse(args);
      if (!parsed.success) return invalid;
      if (!state.basket.length) return { error: "Basket is empty. Ask which product to add." };
      const result = await visit.checkout(parsed.data.collected);
      return result?.ok
        ? { ok: true }
        : { error: "Checkout could not be completed. Please check the basket." };
    }
    default:
      return { error: "Unknown tool." };
  }
}
