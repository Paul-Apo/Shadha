import type { Locale } from "@/lib/locale";
import ar from "./ar.json";
import en from "./en.json";

export type MessageKey = keyof typeof en;
export type Dictionary = Record<MessageKey, string>;

// `satisfies` makes the build fail if ar.json misses a key that en.json has.
export const dictionaries = { en, ar: ar satisfies Dictionary } as const satisfies Record<
  Locale,
  Dictionary
>;

export function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(en, key);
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
