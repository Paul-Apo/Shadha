import type { KioskStore } from "@/lib/store";
import type { VoiceCall } from "@shada/shared";

// Leave room for a visitor to speak after playback has actually finished.
export const STORY_PAUSE_MS = 5000;
export function createStoryOffer(store: KioskStore) {
  const narrated = new Set<string>();
  const asked = new Set<string>();
  let product: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let offered = false;
  let followups = 0;
  function pause() {
    clearTimeout(timer);
  }
  function clear() {
    pause();
    product = undefined;
    offered = false;
    followups = 0;
  }
  function reset() {
    clear();
    asked.clear();
    narrated.clear();
  }
  function begin(id: string) {
    narrated.add(id);
    if (product === id) return;
    clear();
    if (!asked.has(id)) product = id;
  }
  function shown(call: VoiceCall) {
    if (call.name !== "show") return;
    const { ids, view, narrate } = call.arguments;
    if (view !== "picks" || !Array.isArray(ids) || ids.length !== 1) return clear();
    if (narrate === true && typeof ids[0] === "string") begin(ids[0]);
    else if (product !== ids[0]) clear();
  }
  function visible(id: string) {
    const s = store.getState();
    return (
      !s.basketOpen &&
      !s.basket.some((l) => l.productId === id) &&
      !s.trials[id] &&
      ((s.view.name === "product" && s.view.productId === id) ||
        (s.view.name === "conversation" &&
          (s.view.suggestion || (s.picks.length === 1 && s.picks[0] === id))))
    );
  }
  function wait(ask: (line: string) => void) {
    pause();
    const id = product;
    if (!id || offered) return;
    timer = setTimeout(() => {
      if (
        !visible(id) ||
        document.hidden ||
        document.querySelector<HTMLInputElement>("#guide-question")?.value.trim()
      )
        return clear();
      const s = store.getState();
      const item = s.catalog[s.language]?.find((p) => p.id === id && p.in_stock);
      if (!item) return clear();
      offered = true;
      asked.add(id);
      ask(
        s.language === "ar"
          ? `أضيف ${item.name} للسلة؟`
          : `Shall I add ${item.name} to your basket?`,
      );
    }, STORY_PAUSE_MS);
  }
  function reply(raw: string) {
    pause();
    const id = product;
    if (!id) return;
    const q = raw
      .toLowerCase()
      .trim()
      .replace(/[.!،؟?,]+$/u, "");
    if (offered) {
      clear();
      if (
        visible(id) &&
        /^(?:yes|yes please|please do|sure|go ahead|add it|نعم|اي|إي|هيه|أكيد|اكيد|أضفه|ضيفه)$/u.test(
          q.replace(/,/g, ""),
        )
      )
        return id;
      return;
    }
    if (
      !q ||
      /\b(?:no|stop|don't|not interested|just browsing|cancel|add|checkout|paid|try|test)\b|^(?:لا|خلاص|وقف|ما أبغي|أضف|ضيف)/iu.test(
        q,
      ) ||
      ++followups > 2
    )
      clear();
  }
  return {
    told: (id: string) => narrated.has(id),
    begin,
    shown,
    pause,
    wait,
    clear,
    reset,
    reply,
    interrupt() {
      if (!offered) clear();
    },
  };
}
