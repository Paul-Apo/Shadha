import { PAIRING_IDS, PALETTE_IDS, type Lang, type PairingId, type PaletteId } from "@shada/ui";
import { SCREENS, type ScreenId } from "./screens";

export interface LabSettings {
  pairing: PairingId;
  palette: PaletteId;
  lang: Lang;
}

type Params = Record<string, string | string[] | undefined>;

const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

export function readSettings(params: Params): LabSettings & { screen: ScreenId | null } {
  return {
    pairing: pick(params.pairing, PAIRING_IDS, "a"),
    palette: pick(params.palette, PALETTE_IDS, "ivory"),
    lang: pick(params.lang, ["en", "ar"] as const, "en"),
    screen: SCREENS.includes(params.screen as ScreenId) ? (params.screen as ScreenId) : null,
  };
}

export function settingsQuery(settings: LabSettings, screen?: ScreenId): string {
  const query = new URLSearchParams({ ...settings, ...(screen ? { screen } : {}) });
  return `?${query.toString()}`;
}
