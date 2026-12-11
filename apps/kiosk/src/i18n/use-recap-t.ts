"use client";

import { useCallback } from "react";
import { useKioskStore } from "@/components/kiosk/KioskProvider";
import { recapT, type RecapKey } from "./recap";

/** `recapT` in the kiosk's current language, for recap-related pieces shown on the kiosk. */
export function useRecapT(): (key: RecapKey, vars?: Record<string, string | number>) => string {
  const language = useKioskStore((s) => s.language);
  return useCallback((key, vars) => recapT(language, key, vars), [language]);
}
