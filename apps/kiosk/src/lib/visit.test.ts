import { describe, expect, it, vi } from "vitest";
import type { ApiResult } from "./api";
import { createKioskStore } from "./store";
import { createVisitController } from "./visit";

const S1 = "11111111-1111-4111-8111-111111111111";
const S2 = "22222222-2222-4222-8222-222222222222";

function fakeApi() {
  return {
    startSession: vi.fn(async (language: "en" | "ar") => ({
      ok: true as const,
      data: { sessionId: S1, language },
    })),
    updateSession: vi.fn(
      async (
        sessionId: string,
        language: "en" | "ar",
      ): Promise<ApiResult<{ sessionId: string; language: "en" | "ar" }>> => ({
        ok: true,
        data: { sessionId, language },
      }),
    ),
    endSession: vi.fn(async (): Promise<ApiResult<undefined>> => ({ ok: true, data: undefined })),
  };
}

describe("visit controller", () => {
  it("opens a session on the first tap after attract, once", async () => {
    const store = createKioskStore({ language: "ar" });
    const api = fakeApi();
    const visit = createVisitController(store, api);

    await visit.start();
    await visit.start();
    expect(api.startSession).toHaveBeenCalledOnce();
    expect(api.startSession).toHaveBeenCalledWith("ar");
    expect(store.getState()).toMatchObject({ sessionId: S1, view: { name: "browse" } });
  });

  it("end() ends the session on the API and clears everything", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    store.getState().addToBasket("p");

    visit.end();
    expect(api.endSession).toHaveBeenCalledWith(S1);
    expect(store.getState()).toMatchObject({
      sessionId: null,
      basket: [],
      view: { name: "attract" },
    });
  });

  it("closes a session that comes back after the visit was already reset", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    let resolve: (v: Awaited<ReturnType<typeof api.startSession>>) => void = () => {};
    api.startSession.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const visit = createVisitController(store, api);

    const starting = visit.start();
    visit.end();
    resolve({ ok: true, data: { sessionId: S2, language: "en" } });
    await starting;

    expect(store.getState().sessionId).toBeNull();
    expect(api.endSession).toHaveBeenCalledWith(S2);
  });

  it("switching language patches the session", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();

    await visit.switchLanguage("ar");
    expect(store.getState().language).toBe("ar");
    expect(api.updateSession).toHaveBeenCalledWith(S1, "ar");
  });

  it("starts a fresh session if the API says the old one ended", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    api.updateSession.mockResolvedValueOnce({
      ok: false,
      error: { kind: "http", status: 409, code: "session_ended" },
    });
    api.startSession.mockResolvedValueOnce({ ok: true, data: { sessionId: S2, language: "ar" } });

    await visit.switchLanguage("ar");
    expect(store.getState().sessionId).toBe(S2);
  });

  it("keeps the visit going without a session when the API is unreachable, and retries later", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    api.startSession.mockResolvedValueOnce({ ok: false, error: { kind: "offline" } } as never);
    const visit = createVisitController(store, api);

    await visit.start();
    expect(store.getState()).toMatchObject({ sessionId: null, view: { name: "browse" } });
    expect(await visit.ensureSession()).toBe(S1);
  });
});
