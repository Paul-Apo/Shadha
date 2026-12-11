import { LANGUAGES, type Language } from "@shada/shared";

export const LOCALES = LANGUAGES;
export type Locale = Language;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** The language a fresh visit starts in; set NEXT_PUBLIC_DEFAULT_LANGUAGE=ar for an Arabic-first kiosk. */
export const DEFAULT_LOCALE: Locale = isLocale(process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE)
  ? process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE
  : "en";

/** Cookie that holds the kiosk's current language, so a reload renders the right direction. */
export const LOCALE_COOKIE = "shada-locale";

export function directionFor(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
