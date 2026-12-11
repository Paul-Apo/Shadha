"use client";

import { useCallback } from "react";
import { useKioskStore } from "@/components/kiosk/KioskProvider";
import { translate, type MessageKey, type TranslateVars } from "./index";

/** Returns `t(key, vars)` for the kiosk's current language. */
export function useT(): (key: MessageKey, vars?: TranslateVars) => string {
  const language = useKioskStore((s) => s.language);
  return useCallback((key, vars) => translate(language, key, vars), [language]);
}
