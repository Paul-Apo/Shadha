import { describe, expect, it, vi } from "vitest";
import type { KioskContextValue } from "@/components/kiosk/KioskProvider";
import { product } from "@/test/render";
import { createApi } from "@/lib/api";
import { createKioskStore } from "@/lib/store";
import { createVisitController } from "@/lib/visit";
import { voiceApi } from "./api";
import { dispatchVoiceTool } from "./dispatcher";

const sessionId = "0b038839-d913-441f-a1f4-0836de0854a1";
const id = "97920bef-80e5-4f4e-8ac9-b7ad8e4c823e";

it("shows only available approved picks and rejects a mixed set atomically", async () => {
  const { store, dispatch } = setup();
  const item = product();
  store.getState().setCatalog("en", [item, product({ id, in_stock: false })]);
  expect(await dispatch("show", { view: "picks", ids: [item.id, id] })).toHaveProperty("error");
  expect(store.getState().picks).toEqual([]);
  expect(await dispatch("show", { view: "picks", ids: [item.id] })).toMatchObject({
    ok: true,
    shown: [{ name: item.name }],
  });
  expect(store.getState().picks).toEqual([item.id]);
});
function setup() {
  const store = createKioskStore();
  store.getState().setSessionId(sessionId);
  const api = createApi();
  const kiosk: KioskContextValue = { store, api, visit: createVisitController(store, api) };
  const tool = vi.fn().mockResolvedValue([{ id }]);
  const express = vi.fn();
  const signal = new AbortController().signal;
  const dispatch = (name: string, args: Record<string, unknown>) =>
    dispatchVoiceTool(kiosk, sessionId, { name, arguments: args }, signal, express, {
      ...voiceApi,
      tool,
    });
  return { store, api, tool, dispatch, express, signal, visit: kiosk.visit };
}

describe("voice tool dispatch", () => {
  it("requests a trial by voice without adding an item or asking twice", async () => {
    const { store, api, dispatch } = setup();
    vi.spyOn(api, "product").mockResolvedValue({
      ok: true,
      data: {
        ...product({ id }),
        names: { en: "Oil", ar: "زيت" },
        description: "Oil",
        story: "",
        how_to_use: "",
        size_label: "5 ml",
        scent_notes: [],
        faq: [],
        maker: { id, display_name: "Maker", stall_label: "A", is_sample: true },
      },
    });
    const trial = vi.spyOn(api, "requestTrial").mockResolvedValue({ ok: true, data: undefined });
    expect(await dispatch("request_trial", { id })).toMatchObject({ ok: true });
    expect(await dispatch("request_trial", { id })).toMatchObject({ ok: true });
    expect(trial).toHaveBeenCalledExactlyOnceWith(sessionId, id);
    expect(store.getState().basket).toEqual([]);
    expect(store.getState().trials[id]).toBe("sent");
    store.getState().resetVisit();
    expect(store.getState().trials).toEqual({});
  });

  it("forwards valid server tools only", async () => {
    const { tool, dispatch, signal } = setup();
    expect(await dispatch("get_product", { id })).toEqual([{ id }]);
    expect(await dispatch("get_product", { id: "no" })).toHaveProperty("error");
    expect(await dispatch("unknown", {})).toHaveProperty("error");
    expect(tool).toHaveBeenCalledExactlyOnceWith(
      "get_product",
      { sessionId, language: "en", arguments: { id } },
      signal,
    );
  });

  it("routes valid client tools and refuses unknown product IDs", async () => {
    const { store, api, tool, dispatch, express } = setup();
    vi.spyOn(api, "product").mockResolvedValue({
      ok: false,
      error: { kind: "http", status: 404, code: "not_found" },
    });
    expect(await dispatch("show", { view: "basket" })).toEqual({ ok: true });
    expect(store.getState().basketOpen).toBe(true);
    expect(await dispatch("add_to_basket", { id, qty: 2 })).toHaveProperty("error");
    expect(store.getState().basket).toEqual([]);
    expect(await dispatch("express", { emotion: "excited" })).toEqual({ ok: true });
    expect(express).toHaveBeenCalledWith("excited");
    for (const action of ["greet", "hop", "bow"]) {
      expect(await dispatch(action, {})).toEqual({ ok: true });
      expect(express).toHaveBeenCalledWith(action === "hop" ? "excited" : "happy", action);
      expect(await dispatch(action, { extra: true })).toHaveProperty("error");
    }
    expect(tool).not.toHaveBeenCalled();
  });
});
