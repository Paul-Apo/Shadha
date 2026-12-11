import type { KioskApi } from "./api";
import type { Locale } from "./locale";
import type { KioskStore } from "./store";

type Store = Pick<KioskStore, "getState">;
type SessionApi = Pick<KioskApi, "startSession" | "updateSession" | "endSession">;

/**
 * Starts, updates and ends the visitor's session on the API.
 * Each visit has a generation number, so a reply that arrives after the visit
 * was reset can't attach itself to the next visitor.
 */
export function createVisitController(store: Store, api: SessionApi) {
  let generation = 0;

  async function openSession(): Promise<void> {
    const mine = generation;
    const result = await api.startSession(store.getState().language);
    if (!result.ok) return;
    if (mine !== generation) {
      // The visit was reset while we waited: close the orphan.
      void api.endSession(result.data.sessionId);
      return;
    }
    store.getState().setSessionId(result.data.sessionId);
  }

  return {
    /** First tap after attract: show the stall and open a session. */
    async start(): Promise<void> {
      const state = store.getState();
      if (state.view.name !== "attract") return;
      generation += 1;
      state.setView({ name: "browse" });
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
    async ensureSession(): Promise<string | null> {
      if (!store.getState().sessionId && store.getState().view.name !== "attract") {
        await openSession();
      }
      return store.getState().sessionId;
    },

    async switchLanguage(language: Locale): Promise<void> {
      const state = store.getState();
      if (state.language === language) return;
      state.setLanguage(language);
      if (!state.sessionId) return;

      const mine = generation;
      const result = await api.updateSession(state.sessionId, language);
      // The API ends a visit after 5 minutes without writes; start a fresh one.
      if (!result.ok && result.error.kind === "http" && result.error.code === "session_ended") {
        if (mine !== generation) return;
        store.getState().setSessionId(null);
        await openSession();
      }
    },
  };
}

export type VisitController = ReturnType<typeof createVisitController>;
