/**
 * Where the kiosk serves the Rive camel from. Both files are self-hosted
 * (apps/kiosk/public/camel/) so the camel works offline; nothing comes from a CDN.
 */
export const RIVE_ASSETS = {
  riv: "/camel/camel.riv",
  wasm: "/camel/rive.wasm",
} as const;

export type RiveAssets = { riv: string; wasm: string };
