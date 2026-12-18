// @vitest-environment jsdom
import type { CamelHandle } from "@shada/camel";
import { act } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ATTRACT_EVERY_MS, MOMENT_MS } from "@/lib/camel-direction";
import type { KioskStore } from "@/lib/store";
import { renderKiosk } from "@/test/render";
import { AskTheMaker } from "./AskTheMaker";
import { CamelDirectorContext, useCamelDirector, type CamelDirector } from "./use-camel-director";

const PRODUCT = "00000000-0000-4000-b000-000000000002";

/** Renders the director with a fake camel that records its triggers. */
function setup(view?: (store: KioskStore) => void, child?: React.ReactNode) {
  const triggers: string[] = [];
  const fake: CamelHandle = {
    greet: () => triggers.push("greet"),
    hop: () => triggers.push("hop"),
    bow: () => triggers.push("bow"),
    notice: () => triggers.push("notice"),
  };
  const seen: { director: CamelDirector | null } = { director: null };
  function Probe({ children }: { children?: React.ReactNode }) {
    const director = useCamelDirector();
    seen.director = director;
    useEffect(() => {
      director.attach(fake);
    });
    return (
      <CamelDirectorContext.Provider value={director}>{children}</CamelDirectorContext.Provider>
    );
  }
  const r = renderKiosk(<Probe>{child}</Probe>, { setup: view });
  return {
    ...r,
    triggers,
    get emotion() {
      return seen.director?.emotion;
    },
    get director() {
      if (!seen.director) throw new Error("not rendered");
      return seen.director;
    },
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useCamelDirector", () => {
  it("passes the camera's notice and bow straight to the camel, then greets as the visit opens", () => {
    const k = setup();
    act(() => {
      k.director.notice();
      k.director.bow();
      k.store.getState().setView({ name: "conversation" });
    });
    expect(k.triggers).toEqual(["notice", "bow", "greet"]);
  });

  it("greets and is happy on the first tap", () => {
    const k = setup();
    expect(k.emotion).toBe("idle");
    act(() => k.store.getState().setView({ name: "conversation" }));
    expect(k.emotion).toBe("happy");
    expect(k.triggers).toEqual(["greet"]);
  });

  it("is curious about a product and hops with excitement when it is added", () => {
    const k = setup((s) => s.getState().setView({ name: "grid" }));
    act(() =>
      k.store.getState().setView({ name: "product", productId: PRODUCT, from: { name: "grid" } }),
    );
    expect(k.emotion).toBe("curious");
    act(() => {
      k.store.getState().addToBasket(PRODUCT);
      k.store.getState().showToast(PRODUCT);
    });
    expect(k.emotion).toBe("excited");
    expect(k.triggers).toEqual(["hop"]);
  });

  it("bows when Done ends the visit, and returns quietly on the idle reset", () => {
    const k = setup((s) => s.getState().setView({ name: "grid" }));
    act(() => k.store.getState().resetVisit());
    expect(k.emotion).toBe("idle");
    expect(k.triggers).toEqual([]);

    act(() =>
      k.store.getState().setView({
        name: "handoff",
        checkout: { orders: [], total_aed: 0 } as never,
      }),
    );
    expect(k.emotion).toBe("happy");
    act(() => k.store.getState().resetVisit());
    expect(k.emotion).toBe("idle");
    expect(k.triggers).toEqual(["greet", "bow"]);
  });

  it("turns serious and kind when the visitor is sent to the maker", () => {
    const k = setup((s) => s.getState().setView({ name: "grid" }), <AskTheMaker />);
    expect(k.emotion).toBe("serious");
  });

  it("lets the AI override the emotion and play a trigger", () => {
    const k = setup((s) => s.getState().setView({ name: "conversation" }));
    act(() => k.director.express("laugh", "hop"));
    expect(k.emotion).toBe("laugh");
    expect(k.triggers).toEqual(["hop"]);
  });

  it("holds a voice expression through a catalog cue, then restores the cue", () => {
    const k = setup((s) => s.getState().setView({ name: "conversation" }));
    act(() => k.director.express("laugh"));
    act(() =>
      k.store
        .getState()
        .setView({ name: "product", productId: PRODUCT, from: { name: "conversation" } }),
    );
    act(() => vi.advanceTimersByTime(MOMENT_MS - 1));
    expect(k.emotion).toBe("laugh");
    act(() => vi.advanceTimersByTime(1));
    expect(k.emotion).toBe("curious");
  });

  it("plays a short playful moment about every 20 s on the attract screen", () => {
    const k = setup();
    act(() => vi.advanceTimersByTime(ATTRACT_EVERY_MS));
    expect(k.emotion).toBe("curious");
    act(() => vi.advanceTimersByTime(MOMENT_MS));
    expect(k.emotion).toBe("idle");
    act(() => vi.advanceTimersByTime(ATTRACT_EVERY_MS - MOMENT_MS));
    expect(k.emotion).toBe("excited");
    act(() => vi.advanceTimersByTime(ATTRACT_EVERY_MS));
    expect(k.emotion).toBe("happy");

    // Not during a visit.
    act(() => vi.advanceTimersByTime(MOMENT_MS));
    act(() => k.store.getState().setView({ name: "conversation" }));
    act(() => vi.advanceTimersByTime(ATTRACT_EVERY_MS * 3));
    expect(k.emotion).toBe("happy");
  });
});
