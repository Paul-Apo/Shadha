import type { LocalSlip } from "@/offline/checkout";
import {
  MAX_BASKET_LINES,
  MAX_ITEM_QUANTITY,
  type CheckoutResponse,
  type MakerProfile,
  type ProductSummary,
  type VoiceMode,
} from "@shada/shared";
import type { LanguageSource } from "./language-choice";
import { createStore, type StoreApi } from "zustand/vanilla";
import { NO_FILTERS, type CatalogFilters, type SuggestionId } from "./catalog-filters";
import { DEFAULT_LOCALE, type Locale } from "./locale";
import { cameraEnabledByDefault } from "@/presence/settings";

/** Where a product page was opened from, so "Back" returns to exactly that screen. */
export type ProductOrigin = { name: "conversation"; suggestion?: SuggestionId } | { name: "grid" };

export type View =
  | { name: "attract" }
  /** The camel's stage and the newspaper panel; `suggestion` shows its recommendations. */
  | { name: "conversation"; suggestion?: SuggestionId }
  | { name: "grid" }
  | { name: "voice-maker"; maker: MakerProfile }
  | { name: "product"; productId: string; from: ProductOrigin }
  /** The order slip after checkout, with the server's orders and totals. */
  | { name: "handoff"; checkout: CheckoutResponse | LocalSlip; returnCode?: string }
  | { name: "keepsake"; url: string };

/** The most of one product a visitor can put in the basket at the kiosk. */
export const MAX_QTY = Math.min(10, MAX_ITEM_QUANTITY);

/**
 * A basket line holds only the product and quantity. Any price on screen is for display;
 * the API prices the basket from the catalog at checkout.
 */
export interface BasketLine {
  productId: string;
  qty: number;
}

export interface KioskState {
  language: Locale;
  /** Who set the language last in this visit; a visitor's tap stops auto-switching. */
  languageSource: LanguageSource | null;
  sessionId: string | null;
  trials: Record<string, "sending" | "sent" | "failed">;
  basket: BasketLine[];
  view: View;
  filters: CatalogFilters;
  basketOpen: boolean;
  /** The "added" toast; `key` changes on every add so a repeat add shows it again. */
  toast: { productId: string; key: number } | null;
  /** The approved catalog per language. Not visitor data, so it survives a reset. */
  catalog: Partial<Record<Locale, ProductSummary[]>>;
  /** False after a request fails to reach the API; drives the offline banner. */
  online: boolean;
  pending: number;
  pairingDiscussed: boolean;
  welcomeIndex: number;
  welcomed: boolean;
  hostStopped: boolean;
  picks: string[];
  voiceEnabled: boolean;
  /** Camera presence; off unless the operator (or NEXT_PUBLIC_CAMERA_ENABLED) turns it on. */
  cameraEnabled: boolean;
  operatorMode: VoiceMode;
  /** True once the proxy says this screen isn't paired. */
  unpaired: boolean;

  setLanguage(language: Locale, source?: LanguageSource): void;
  setSessionId(sessionId: string | null): void;
  setView(view: View): void;
  setFilters(filters: CatalogFilters): void;
  setBasketOpen(open: boolean): void;
  showToast(productId: string): void;
  hideToast(): void;
  setCatalog(language: Locale, items: ProductSummary[]): void;
  setOnline(online: boolean): void;
  markUnpaired(): void;
  addToBasket(productId: string, qty?: number): void;
  /** Sets a line's quantity, kept between 1 and MAX_QTY; use removeFromBasket to drop it. */
  setQuantity(productId: string, qty: number): void;
  removeFromBasket(productId: string): void;
  clearBasket(): void;
  /** Ends the visit locally: back to attract with nothing remembered. */
  resetVisit(): void;
}

const clamp = (qty: number, min: number) => Math.min(MAX_QTY, Math.max(min, Math.floor(qty)));

export type KioskStore = StoreApi<KioskState>;

/**
 * One store per React tree (never a module-level singleton), so server renders
 * for different requests can't share state.
 */
export function createKioskStore(init: { language?: Locale } = {}): KioskStore {
  const freshVisit = () => ({
    languageSource: null as LanguageSource | null,
    sessionId: null,
    trials: {},
    pairingDiscussed: false,
    welcomeIndex: 0,
    welcomed: false,
    hostStopped: false,
    picks: [],
    basket: [],
    view: { name: "attract" } as View,
    filters: NO_FILTERS,
    basketOpen: false,
    toast: null,
  });

  return createStore<KioskState>()((set) => ({
    ...freshVisit(),
    language: init.language ?? DEFAULT_LOCALE,
    catalog: {},
    online: true,
    pending: 0,
    voiceEnabled: true,
    cameraEnabled: cameraEnabledByDefault(),
    operatorMode: "push_to_talk",
    unpaired: false,

    setLanguage: (language, source = "manual") => set({ language, languageSource: source }),
    setSessionId: (sessionId) => set({ sessionId }),
    setView: (view) => set({ view }),
    setFilters: (filters) => set({ filters }),
    setBasketOpen: (basketOpen) => set({ basketOpen }),
    showToast: (productId) => set((s) => ({ toast: { productId, key: (s.toast?.key ?? 0) + 1 } })),
    hideToast: () => set({ toast: null }),
    setCatalog: (language, items) => set((s) => ({ catalog: { ...s.catalog, [language]: items } })),
    setOnline: (online) => set((s) => (s.online === online ? s : { online })),
    markUnpaired: () => set({ unpaired: true }),

    addToBasket: (productId, qty = 1) =>
      set((s) => {
        const existing = s.basket.find((l) => l.productId === productId);
        if (existing) {
          return {
            basket: s.basket.map((l) =>
              l.productId === productId ? { ...l, qty: clamp(l.qty + qty, 1) } : l,
            ),
          };
        }
        if (s.basket.length >= MAX_BASKET_LINES) return s;
        const q = clamp(qty, 0);
        return q > 0 ? { basket: [...s.basket, { productId, qty: q }] } : s;
      }),

    setQuantity: (productId, qty) =>
      set((s) => ({
        basket: s.basket.map((l) => (l.productId === productId ? { ...l, qty: clamp(qty, 1) } : l)),
      })),

    removeFromBasket: (productId) =>
      set((s) => ({ basket: s.basket.filter((l) => l.productId !== productId) })),

    clearBasket: () => set({ basket: [] }),

    resetVisit: () => set({ ...freshVisit(), language: DEFAULT_LOCALE }),
  }));
}

export const basketCount = (basket: readonly BasketLine[]) =>
  basket.reduce((sum, l) => sum + l.qty, 0);

/** The total shown in the basket, from catalog prices. Display only: the API prices the order. */
export function displayTotal(
  basket: readonly BasketLine[],
  catalog: readonly ProductSummary[] | undefined,
): number {
  const prices = new Map(catalog?.map((p) => [p.id, p.price_aed]));
  // Work in fils so the sum never picks up floating-point noise.
  const fils = basket.reduce(
    (sum, l) => sum + Math.round((prices.get(l.productId) ?? 0) * 100) * l.qty,
    0,
  );
  return fils / 100;
}
