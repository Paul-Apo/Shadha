import type { ProductSummary } from "@shada/shared";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { KioskProvider } from "@/components/kiosk/KioskProvider";
import type { KioskApi } from "@/lib/api";
import type { Locale } from "@/lib/locale";
import { createKioskStore, type KioskStore } from "@/lib/store";
import { createVisitController } from "@/lib/visit";

export const SESSION_ID = "11111111-1111-4111-8111-111111111111";

const ok = <T,>(data: T) => Promise.resolve({ ok: true as const, data });

/** An API whose every call succeeds; override single methods with mockResolvedValue. */
export function fakeApi() {
  return {
    catalogIndex: vi.fn(() => ok([])),
    searchProducts: vi.fn(() => ok([] as ProductSummary[])),
    product: vi.fn(() =>
      Promise.resolve({ ok: false as const, error: { kind: "offline" as const } }),
    ),
    maker: vi.fn(() =>
      Promise.resolve({ ok: false as const, error: { kind: "offline" as const } }),
    ),
    startSession: vi.fn((language: Locale) => ok({ sessionId: SESSION_ID, language })),
    updateSession: vi.fn((sessionId: string, language: Locale) => ok({ sessionId, language })),
    endSession: vi.fn(() => ok(undefined)),
    checkout: vi.fn(() =>
      Promise.resolve({ ok: false as const, error: { kind: "offline" as const } }),
    ),
    requestTrial: vi.fn(() => ok(undefined)),
    recordEvent: vi.fn(() => ok(undefined)),
  } satisfies Record<keyof KioskApi, unknown>;
}

export function product(over: Partial<ProductSummary> = {}): ProductSummary {
  return {
    id: "00000000-0000-4000-b000-000000000002",
    name: "Sample Attar",
    short_description: "SAMPLE",
    category: "attar",
    strength: "soft",
    occasions: ["gift"],
    price_aed: 85,
    in_stock: true,
    image_url: null,
    maker_id: "00000000-0000-4000-a000-00000000000a",
    is_sample: true,
    ...over,
  };
}

/** Renders inside a KioskProvider with a fresh store and a fake API you can inspect. */
export function renderKiosk(
  ui: ReactElement,
  {
    language = "en" as Locale,
    setup,
    mockApi,
  }: {
    language?: Locale;
    setup?: (store: KioskStore) => void;
    /** Configure the fake API before the first render. */
    mockApi?: (api: ReturnType<typeof fakeApi>) => void;
  } = {},
): RenderResult & { store: KioskStore; api: ReturnType<typeof fakeApi> } {
  const store = createKioskStore({ language });
  const api = fakeApi();
  setup?.(store);
  mockApi?.(api);
  const kiosk = {
    store,
    api: api as unknown as KioskApi,
    visit: createVisitController(store, api as unknown as KioskApi),
  };
  const result = render(
    <KioskProvider initialLanguage={language} kiosk={kiosk}>
      {ui}
    </KioskProvider>,
  );
  return { ...result, store, api };
}
