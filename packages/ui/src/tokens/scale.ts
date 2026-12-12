/** Spacing, shape, depth, motion and layering tokens. Spacing sits on an 8 px grid. */
export const GRID = 8;

/** Spacing steps in grid units: `p-3` is 24 px. Half a unit (4 px) is the only off-grid step. */
export const SPACE_STEPS = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24] as const;

export const RADII = { none: "0px", soft: "2px", card: "4px", round: "9999px" } as const;

export const HAIRLINE = { thin: "1px", rule: "2px" } as const;

/** Barely any shadow: one lift for floating things (toast, modal), nothing else. */
export const SHADOWS = {
  none: "none",
  lift: "0 1px 2px rgb(31 28 26 / 0.06), 0 12px 32px -12px rgb(31 28 26 / 0.18)",
} as const;

export const MOTION = {
  duration: { quick: "180ms", calm: "420ms", slow: "800ms", drawn: "1200ms" },
  ease: {
    /** Settles gently; for entrances. */
    out: "cubic-bezier(0.22, 1, 0.36, 1)",
    /** Symmetric; for things that move across and back. */
    "in-out": "cubic-bezier(0.65, 0, 0.35, 1)",
  },
} as const;

export const Z = {
  base: 0,
  raised: 10,
  sticky: 20,
  banner: 30,
  overlay: 40,
  modal: 50,
  toast: 60,
} as const;
