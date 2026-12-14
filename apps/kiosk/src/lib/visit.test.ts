import type { CheckoutResponse } from "@shada/shared";
import { describe, expect, it, vi } from "vitest";
import type { ApiResult } from "./api";
import { createKioskStore } from "./store";
import { createVisitController } from "./visit";

const S1 = "11111111-1111-4111-8111-111111111111";
const S2 = "22222222-2222-4222-8222-222222222222";
const P1 = "33333333-3333-4333-8333-333333333333";

const CHECKOUT: CheckoutResponse = {
  orders: [
    {
      orderNo: "SH-001",
      maker: { id: P1, displayName: "Sample Maker A" },
      items: [
        { productId: P1, name: "Sample Attar", quantity: 2, priceAed: 85, lineTotalAed: 170 },
      ],
      totalAed: 170,
    },
  ],
  totalAed: 170,
  recapUrl: "http://localhost:3000/r/0123456789abcdef0123456789abcdef",
};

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
    requestTrial: vi.fn(async (): Promise<ApiResult<undefined>> => ({ ok: true, data: undefined })),
    recordEvent: vi.fn(async (): Promise<ApiResult<undefined>> => ({ ok: true, data: undefined })),
    checkout: vi.fn(async (): Promise<ApiResult<CheckoutResponse>> => ({
      ok: true,
      data: CHECKOUT,
    })),
  };
}

describe("visit controller", () => {
  it("rotates once per visitor through all twenty openings", async () => {
    const store = createKioskStore();
    const visit = createVisitController(store, fakeApi());
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) {
      await visit.start();
      const index = store.getState().welcomeIndex;
      seen.add(index);
      await visit.start();
      expect(store.getState().welcomeIndex).toBe(index);
      visit.end();
    }
    expect(seen.size).toBe(20);
    await visit.start();
    expect(store.getState().welcomeIndex).toBe(0);
  });
  it("opens a session on the first tap after attract, once", async () => {
    const store = createKioskStore({ language: "ar" });
    const api = fakeApi();
    const visit = createVisitController(store, api);

    await visit.start();
    await visit.start();
    expect(api.startSession).toHaveBeenCalledOnce();
    expect(api.startSession).toHaveBeenCalledWith("ar");
    expect(store.getState()).toMatchObject({ sessionId: S1, view: { name: "conversation" } });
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
    expect(store.getState()).toMatchObject({ sessionId: null, view: { name: "conversation" } });
    expect(await visit.ensureSession()).toBe(S1);
  });

  it("records product events against the session, opening one if needed", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    api.startSession.mockResolvedValueOnce({ ok: false, error: { kind: "offline" } } as never);
    const visit = createVisitController(store, api);
    await visit.start();

    await visit.track("product_viewed", P1);
    expect(api.recordEvent).toHaveBeenCalledWith({
      sessionId: S1,
      type: "product_viewed",
      productId: P1,
    });
  });

  it("opens the QR directly without a counter slip after confirmed collection", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    store.getState().addToBasket(P1, 1);
    const views: string[] = [];
    store.subscribe((s) => views.push(s.view.name));
    await visit.checkout(true);
    expect(views).not.toContain("handoff");
    expect(store.getState().view).toEqual({ name: "keepsake", url: CHECKOUT.recapUrl });
    expect(api.checkout).toHaveBeenCalledOnce();
  });

  it("checks out ids and quantities only, then shows the slip with the server's orders", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    store.getState().addToBasket(P1, 2);
    store.getState().setBasketOpen(true);

    const result = await visit.checkout();
    expect(result?.ok).toBe(true);
    expect(api.checkout).toHaveBeenCalledWith(S1, { items: [{ productId: P1, quantity: 2 }] });
    expect(store.getState()).toMatchObject({
      view: { name: "handoff", checkout: CHECKOUT },
      basket: [],
      basketOpen: false,
      // The API ended the visit, so "Done" mustn't try to end it again.
      sessionId: null,
    });

    visit.end();
    expect(api.endSession).not.toHaveBeenCalled();
  });

  it("restores only the intended recap after an idle reset without a second order", async () => {
    const store = createKioskStore({ language: "ar" });
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    store.getState().addToBasket(P1, 2);
    await visit.checkout();
    const slip = store.getState().view;
    if (slip.name !== "handoff" || !slip.returnCode) throw Error("missing return code");
    visit.end();
    expect(visit.confirmCollection("000000")).toBe(false);
    expect(visit.confirmCollection(slip.returnCode)).toBe(true);
    expect(store.getState()).toMatchObject({
      language: "ar",
      sessionId: null,
      basket: [],
      view: { name: "keepsake", url: CHECKOUT.recapUrl },
    });
    visit.end();
    expect(visit.confirmCollection(slip.returnCode)).toBe(false);
    expect(api.checkout).toHaveBeenCalledTimes(1);
    expect(api.startSession).toHaveBeenCalledTimes(1);
  });

  it("retries checkout once in a fresh session when the old one timed out", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    store.getState().addToBasket(P1);
    api.checkout.mockResolvedValueOnce({
      ok: false,
      error: { kind: "http", status: 409, code: "session_ended" },
    });
    api.startSession.mockResolvedValueOnce({ ok: true, data: { sessionId: S2, language: "en" } });

    const result = await visit.checkout();
    expect(result?.ok).toBe(true);
    expect(api.checkout).toHaveBeenLastCalledWith(S2, expect.anything());
  });

  it("keeps the basket when checkout fails, and ignores double taps", async () => {
    const store = createKioskStore();
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    store.getState().addToBasket(P1);
    api.checkout.mockResolvedValueOnce({
      ok: false,
      error: { kind: "http", status: 409, code: "out_of_stock" },
    });

    const [first, second] = await Promise.all([visit.checkout(), visit.checkout()]);
    expect(first?.ok).toBe(false);
    expect(second).toBeNull();
    expect(api.checkout).toHaveBeenCalledOnce();
    expect(store.getState().basket).toHaveLength(1);
    expect(store.getState().view.name).toBe("conversation");
  });
});

describe("language switching", () => {
  async function visiting() {
    const store = createKioskStore({ language: "en" });
    const api = fakeApi();
    const visit = createVisitController(store, api);
    await visit.start();
    return { store, api, visit };
  }

  it("switches to Arabic when detected and tells the API", async () => {
    const { store, api, visit } = await visiting();
    await visit.switchLanguage("ar", "auto");
    expect(store.getState()).toMatchObject({ language: "ar", languageSource: "auto" });
    expect(api.updateSession).toHaveBeenCalledWith(S1, "ar");
  });

  it("keeps a manual choice until an explicit switch", async () => {
    const { store, api, visit } = await visiting();
    await visit.switchLanguage("ar", "manual");
    await visit.switchLanguage("en", "auto");
    expect(store.getState().language).toBe("ar");
    await visit.switchLanguage("en", "request");
    expect(store.getState().language).toBe("en");
    expect(api.updateSession).toHaveBeenCalledTimes(2);
  });

  it("does nothing when the language is already the one detected", async () => {
    const { store, api, visit } = await visiting();
    await visit.switchLanguage("en", "auto");
    await visit.switchLanguage("ar", "auto");
    expect(store.getState().language).toBe("en");
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("starts the next visit in the default language", async () => {
    const { store, visit } = await visiting();
    await visit.switchLanguage("ar", "auto");
    visit.end();
    expect(store.getState()).toMatchObject({ language: "en", languageSource: null });
  });
});
