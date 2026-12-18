import { z } from "zod";

/**
 * Tuning for camera presence. Only these numbers are ever stored (in this browser, so the lab can
 * tune the screen it runs on); never anything about a visitor.
 */
export const presenceSettings = z.object({
  /** A face counts as "near" when its width is at least this share of the frame's width. */
  nearSize: z.number().min(0.03).max(0.6),
  /** How far the nose may sit off the eyes' midpoint, in eye-widths, for a face to count as facing the screen. */
  facingMax: z.number().min(0.05).max(1),
  /** How long someone must stand near and facing before the camel invites them in. */
  dwellMs: z.number().int().min(300).max(10_000),
  /** How far (share of the frame) a face may drift while dwelling before it counts as walking past. */
  maxDrift: z.number().min(0.05).max(1),
  /** Gaps in detection shorter than this are ignored. */
  graceMs: z.number().int().min(0).max(3000),
  /** How long the visitor must be gone, mid-visit, before the camel says goodbye. */
  leaveMs: z.number().int().min(2000).max(60_000),
  /** How long after a visit ends before the camel invites anyone again. */
  cooldownMs: z.number().int().min(0).max(120_000),
  /** Detections per second, at most. */
  fps: z.number().int().min(1).max(15),
  /** The face detector's minimum confidence. */
  minConfidence: z.number().min(0.2).max(0.95),
  /** Set when the camera already mirrors its picture (like a selfie view). */
  mirror: z.boolean(),
});
export type PresenceSettings = z.infer<typeof presenceSettings>;

export const DEFAULT_PRESENCE: PresenceSettings = {
  nearSize: 0.14,
  facingMax: 0.35,
  dwellMs: 1500,
  maxDrift: 0.2,
  graceMs: 700,
  leaveMs: 10_000,
  cooldownMs: 20_000,
  fps: 10,
  minConfidence: 0.6,
  mirror: false,
};

/** The camera's capture size: small on purpose, it only needs to find faces. */
export const CAPTURE = { width: 320, height: 240 } as const;

const KEY = "shada.presence";

/** Saved tuning merged over the defaults; anything invalid falls back to the default. */
export function parsePresenceSettings(saved: string | null | undefined): PresenceSettings {
  try {
    const parsed = presenceSettings.partial().safeParse(JSON.parse(saved ?? "{}"));
    return { ...DEFAULT_PRESENCE, ...(parsed.success ? parsed.data : {}) };
  } catch {
    return { ...DEFAULT_PRESENCE };
  }
}

/** The raw saved tuning on this screen, if any. */
export function savedPresenceSettings(
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): string | null {
  try {
    return storage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

export function loadPresenceSettings(storage: Pick<Storage, "getItem"> | null = safeStorage()) {
  return parsePresenceSettings(savedPresenceSettings(storage));
}

export function savePresenceSettings(
  settings: PresenceSettings,
  storage: Pick<Storage, "setItem"> | null = safeStorage(),
) {
  try {
    storage?.setItem(KEY, JSON.stringify(presenceSettings.parse(settings)));
  } catch {
    // Storage may be off; the settings still apply until the page reloads.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The camera starts off; NEXT_PUBLIC_CAMERA_ENABLED=true turns it on by default on a screen. */
export function cameraEnabledByDefault(value = process.env.NEXT_PUBLIC_CAMERA_ENABLED): boolean {
  return value?.trim().toLowerCase() === "true";
}
