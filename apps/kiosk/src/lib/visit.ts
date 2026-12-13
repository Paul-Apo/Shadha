import { queueCheckout, type LocalSlip } from "@/offline/checkout";
import { WELCOME_COUNT, type CheckoutResponse } from "@shada/shared";
import type { LanguageSource } from "./language-choice";
import type { ApiResult, KioskApi } from "./api";
import type { Locale } from "./locale";
import type { KioskStore } from "./store";

type Store = Pick<KioskStore, "getState" | "setState">;
type SessionApi = Pick<
  KioskApi,
  "startSession" | "updateSession" | "endSession" | "checkout" | "recordEvent"
>;

const isSessionEnded = (r: ApiResult<unknown>) =>
  !r.ok && r.error.kind === "http" && r.error.code === "session_ended";

/**
 * Starts, updates and ends the visitor's session on the API.
 * Each visit has a generation number, so a reply that arrives after the visit
 * was reset can't attach itself to the next visitor.
 */
export function createVisitController(store: Store, api: SessionApi) {
  let generation = 0;
  // Keep only the rotation position across reloads, never visitor data.
  const key = "shada.nextWelcome";
  let next = 0;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isInteger(saved) && saved >= 0 && saved < WELCOME_COUNT) next = saved;
  } catch {
    // Storage may be disabled. The controller still rotates in memory.
  }

  let opening: { generation: number; done: Promise<void> } | null = null;

  function openSession(): Promise<void> {
    const mine = generation;
    if (opening?.generation === mine) return opening.done;
    const done = (async () => {
      const result = await api.startSession(store.getState().language);
      if (!result.ok) return;
      if (mine !== generation) {
        // The visit was reset while we waited: close the orphan.
        void api.endSession(result.data.sessionId);
        return;
      }
      store.getState().setSessionId(result.data.sessionId);
    })().finally(() => {
      if (opening?.done === done) opening = null;
    });
    opening = { generation: mine, done };
    return done;
  }

  async function ensureSession(): Promise<string | null> {
    if (!store.getState().sessionId && store.getState().view.name !== "attract") {
      await openSession();
    }
    return store.getState().sessionId;
  }

  let checkingOut = false;

  return {
    /** First tap after attract: show the stall and open a session. */
    async start(): Promise<void> {
      const state = store.getState();
      if (state.view.name !== "attract") return;
      generation += 1;
      store.setState({ welcomeIndex: next, view: { name: "conversation" } });
      next = (next + 1) % WELCOME_COUNT;
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // Continue in memory.
      }
      await openSession();
    },

    /** Idle timeout or "start over": forget everything and go back to attract. */
    end(): void {
      const { sessionId, resetVisit } = store.getState();
      generation += 1;
      resetVisit();
      if (sessionId) void api.endSession(sessionId);
    },

    /** Opens a session if the first attempt failed (e.g. the API was briefly unreachable). */
    ensureSession,

    /** Records an anonymous product_viewed / product_added count. Never blocks the screen. */
    async track(type: "product_viewed" | "product_added", productId: string): Promise<void> {
      const sessionId = await ensureSession();
      if (sessionId) await api.recordEvent({ sessionId, type, productId });
    },

    /**
     * Sends the basket (product ids and quantities only) and, on success, shows the
     * handoff slip with the server's prices. The API ends the visit at checkout.
     */
    async checkout(): Promise<ApiResult<CheckoutResponse | LocalSlip> | null> {
      if (checkingOut) return null;
      checkingOut = true;
      try {
        const mine = generation;
        const items = store
          .getState()
          .basket.map((l) => ({ productId: l.productId, quantity: l.qty }));
        if (items.length === 0) return null;

        const send = async (): Promise<ApiResult<CheckoutResponse>> => {
          const sessionId = await ensureSession();
          if (!sessionId) return { ok: false, error: { kind: "offline" } };
          return api.checkout(sessionId, { items });
        };

        let result: ApiResult<CheckoutResponse | LocalSlip>;
        // Never enqueue after an ambiguous online POST. The server may already have accepted it.
        if (
          !store.getState().online ||
          (typeof navigator !== "undefined" && navigator.onLine === false)
        ) {
          try {
            result = { ok: true, data: await queueCheckout(store.getState().language, items) };
          } catch {
            return { ok: false, error: { kind: "offline" } };
          }
        } else result = await send();
        if (isSessionEnded(result) && mine === generation) {
          // The visit timed out on the API (5 minutes without writes): open a new one and retry once.
          store.getState().setSessionId(null);
          result = await send();
        }
        if (result.ok && mine === generation) {
          const s = store.getState();
          s.setSessionId(null);
          s.clearBasket();
          s.setBasketOpen(false);
          s.setView({ name: "handoff", checkout: result.data });
        }
        return result;
      } finally {
        checkingOut = false;
      }
    },

    /**
     * Changes the visit's language: "manual" for the visitor's tap, "auto" when they speak
     * or type the other language. The latest one always wins, in both directions.
     */
    async switchLanguage(language: Locale, source: LanguageSource = "manual"): Promise<void> {
      const state = store.getState();
      if (state.language === language) return;
      state.setLanguage(language, source);
      if (!state.sessionId) return;

      const mine = generation;
      const result = await api.updateSession(state.sessionId, language);
      // The API ends a visit after 5 minutes without writes; start a fresh one.
      if (isSessionEnded(result)) {
        if (mine !== generation) return;
        store.getState().setSessionId(null);
        await openSession();
      }
    },
  };
}

export type VisitController = ReturnType<typeof createVisitController>;
