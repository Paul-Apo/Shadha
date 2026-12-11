"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { createApi, type KioskApi } from "@/lib/api";
import { LOCALE_COOKIE, directionFor, type Locale } from "@/lib/locale";
import { createKioskStore, type KioskState, type KioskStore } from "@/lib/store";
import { createVisitController, type VisitController } from "@/lib/visit";

export interface KioskContextValue {
  store: KioskStore;
  api: KioskApi;
  visit: VisitController;
}

const KioskContext = createContext<KioskContextValue | null>(null);

export function createKiosk(language: Locale): KioskContextValue {
  const store = createKioskStore({ language });
  const api = createApi({
    hooks: {
      onReachability: (online) => store.getState().setOnline(online),
      onUnpaired: () => store.getState().markUnpaired(),
    },
  });
  return { store, api, visit: createVisitController(store, api) };
}

/** Holds the kiosk's state, API client and visit controller, and keeps <html lang dir> in step. */
export function KioskProvider({
  initialLanguage,
  kiosk: injected,
  children,
}: {
  initialLanguage: Locale;
  /** Tests pass their own store and a fake API. */
  kiosk?: KioskContextValue;
  children: ReactNode;
}) {
  const router = useRouter();
  const [kiosk] = useState(() => injected ?? createKiosk(initialLanguage));
  const language = useStore(kiosk.store, (s) => s.language);
  const unpaired = useStore(kiosk.store, (s) => s.unpaired);

  // A screen whose pairing cookie expired or was cleared goes back to the PIN page.
  useEffect(() => {
    if (unpaired) router.replace("/pair");
  }, [unpaired, router]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = directionFor(language);
    // Remembered so a reload renders in the same language and direction.
    document.cookie = `${LOCALE_COOKIE}=${language}; path=/; max-age=31536000; samesite=strict`;
  }, [language]);

  return <KioskContext.Provider value={kiosk}>{children}</KioskContext.Provider>;
}

export function useKiosk(): KioskContextValue {
  const kiosk = useContext(KioskContext);
  if (!kiosk) throw new Error("useKiosk must be used inside <KioskProvider>");
  return kiosk;
}

export function useKioskStore<T>(selector: (state: KioskState) => T): T {
  return useStore(useKiosk().store, selector);
}
