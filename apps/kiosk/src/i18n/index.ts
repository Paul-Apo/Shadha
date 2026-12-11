import type { Locale } from "@/lib/locale";
import ar from "./ar.json";
import en from "./en.json";

/** Kiosk keys; the public recap page keeps its own strings under `recap` (see ./recap.ts). */
export type MessageKey = Exclude<keyof typeof en, "recap">;
export type Dictionary = Record<MessageKey, string>;

// `satisfies` makes the build fail if ar.json misses a key that en.json has.
export const dictionaries = { en, ar: ar satisfies Dictionary } as const satisfies Record<
  Locale,
  Dictionary
>;

export function isMessageKey(key: string): key is MessageKey {
  return key !== "recap" && Object.hasOwn(en, key);
}

export type TranslateVars = Record<string, string | number>;

/** Looks up `key` and fills `{name}` placeholders. */
export function translate(locale: Locale, key: MessageKey, vars?: TranslateVars): string {
  const template = dictionaries[locale][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}
