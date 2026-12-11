import type { Locale } from "@/lib/locale";
import ar from "./ar.json";
import en from "./en.json";

/** Strings for the public recap page, kept apart from the kiosk's under the `recap` key. */
export type RecapKey = keyof typeof en.recap;

const recapDictionaries = {
  en: en.recap,
  ar: ar.recap satisfies Record<RecapKey, string>,
} as const satisfies Record<Locale, Record<RecapKey, string>>;

export function recapT(
  locale: Locale,
  key: RecapKey,
  vars: Record<string, string | number> = {},
): string {
  return recapDictionaries[locale][key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}
