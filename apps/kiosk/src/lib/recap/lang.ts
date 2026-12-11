import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/locale";

/** Request header the proxy uses to hand the chosen language to the recap layout. */
export const RECAP_LANG_HEADER = "x-shada-recap-lang";

/**
 * The recap's language: `?lang` when it is valid, otherwise the first of
 * English or Arabic in Accept-Language, otherwise English.
 */
export function pickRecapLang(query: string | null, acceptLanguage: string | null): Locale {
  if (isLocale(query)) return query;
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().toLowerCase().split(";");
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
      return { base: tag.split("-")[0] ?? "", q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  const hit = ranked.find((x) => isLocale(x.base));
  return hit && isLocale(hit.base) ? hit.base : DEFAULT_LOCALE;
}

export function recapLangFromHeader(value: string | null): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}
