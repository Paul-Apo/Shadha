import type { Lang } from "@shada/ui";
import { SCREENS, type ScreenId } from "./screens";

type Params = Record<string, string | string[] | undefined>;

export function readSettings(params: Params): { lang: Lang; screen: ScreenId | null } {
  return {
    lang: params.lang === "ar" ? "ar" : "en",
    screen: SCREENS.includes(params.screen as ScreenId) ? (params.screen as ScreenId) : null,
  };
}

export function settingsQuery(lang: Lang, screen?: ScreenId): string {
  const query = new URLSearchParams({ lang, ...(screen ? { screen } : {}) });
  return `?${query.toString()}`;
}
