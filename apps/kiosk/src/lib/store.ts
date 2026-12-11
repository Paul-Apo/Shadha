import { MAX_BASKET_LINES, MAX_ITEM_QUANTITY } from "@shada/shared";
import { createStore, type StoreApi } from "zustand/vanilla";
import { DEFAULT_LOCALE, type Locale } from "./locale";

export type View =
  | { name: "attract" }
  | { name: "browse" }
  | { name: "product"; productId: string }
  | { name: "basket" }
  | { name: "handoff" };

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
  sessionId: string | null;
  basket: BasketLine[];
  view: View;
  /** False after a request fails to reach the API; drives the offline banner. */
  online: boolean;
  /** True once the proxy says this screen isn't paired. */
  unpaired: boolean;

  setLanguage(language: Locale): void;
  setSessionId(sessionId: string | null): void;
  setView(view: View): void;
  setOnline(online: boolean): void;
  markUnpaired(): void;
  addToBasket(productId: string, qty?: number): void;
  setQuantity(productId: string, qty: number): void;
  removeFromBasket(productId: string): void;
  clearBasket(): void;
  /** Ends the visit locally: back to attract with nothing remembered. */
  resetVisit(): void;
}

const clampQty = (qty: number) => Math.min(MAX_ITEM_QUANTITY, Math.max(0, Math.floor(qty)));

export type KioskStore = StoreApi<KioskState>;

/**
 * One store per React tree (never a module-level singleton), so server renders
 * for different requests can't share state.
 */
export function createKioskStore(init: { language?: Locale } = {}): KioskStore {
  const freshVisit = () => ({
    language: DEFAULT_LOCALE,
    sessionId: null,
    basket: [],
    view: { name: "attract" } as View,
  });

  return createStore<KioskState>()((set) => ({
    ...freshVisit(),
    language: init.language ?? DEFAULT_LOCALE,
    online: true,
    unpaired: false,

    setLanguage: (language) => set({ language }),
    setSessionId: (sessionId) => set({ sessionId }),
    setView: (view) => set({ view }),
    setOnline: (online) => set((s) => (s.online === online ? s : { online })),
    markUnpaired: () => set({ unpaired: true }),

    addToBasket: (productId, qty = 1) =>
      set((s) => {
        const existing = s.basket.find((l) => l.productId === productId);
        if (existing) {
          return {
            basket: s.basket.map((l) =>
              l.productId === productId ? { ...l, qty: clampQty(l.qty + qty) } : l,
            ),
          };
        }
        if (s.basket.length >= MAX_BASKET_LINES) return s;
        const q = clampQty(qty);
        return q > 0 ? { basket: [...s.basket, { productId, qty: q }] } : s;
      }),

    setQuantity: (productId, qty) =>
      set((s) => {
        const q = clampQty(qty);
        return {
          basket:
            q === 0
              ? s.basket.filter((l) => l.productId !== productId)
              : s.basket.map((l) => (l.productId === productId ? { ...l, qty: q } : l)),
        };
      }),

    removeFromBasket: (productId) =>
      set((s) => ({ basket: s.basket.filter((l) => l.productId !== productId) })),

    clearBasket: () => set({ basket: [] }),

    resetVisit: () => set(freshVisit()),
  }));
}

export const basketCount = (basket: readonly BasketLine[]) =>
  basket.reduce((sum, l) => sum + l.qty, 0);
