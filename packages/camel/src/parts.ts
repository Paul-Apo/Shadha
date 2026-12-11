/**
 * Every animatable group in the camel, with its pivot in viewBox units (x, y).
 * "left" and "right" are as the viewer sees the screen.
 * The same names are the group ids in assets/camel-layered.svg (used for the Rive rig).
 */
export const PART_PIVOTS = {
  body: [360, 780],
  hump: [480, 640],
  "neck-lower": [250, 660],
  "sadu-band": [210, 452],
  "neck-upper": [210, 446],
  head: [286, 262],
  "ear-left": [303, 122],
  "ear-right": [328, 138],
  "eye-left": [207, 152],
  "eye-right": [238, 172],
  "pupil-left": [208, 152],
  "pupil-right": [239, 172],
  "eyelid-left": [207, 146],
  "eyelid-right": [238, 160],
  "brow-left": [207, 140],
  "brow-right": [242, 146],
  jaw: [306, 244],
  "lower-lip": [150, 318],
  "upper-lip-left": [108, 282],
  "upper-lip-right": [134, 292],
  halter: [200, 230],
  tassels: [226, 308],
  "tassel-1": [210, 318],
  "tassel-2": [227, 322],
  "tassel-3": [244, 318],
} as const satisfies Record<string, readonly [number, number]>;

export type CamelPart = keyof typeof PART_PIVOTS;

export const CAMEL_PARTS = Object.keys(PART_PIVOTS) as CamelPart[];

export const TASSEL_PARTS = [
  "tassel-1",
  "tassel-2",
  "tassel-3",
] as const satisfies readonly CamelPart[];

/** The artwork's coordinate space: framed from mid-body up. */
export const CAMEL_VIEWBOX = { width: 600, height: 800 } as const;
