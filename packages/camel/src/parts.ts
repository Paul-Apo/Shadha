/**
 * Every animatable group in the camel, with its pivot in viewBox units (x, y).
 * "left" and "right" are as the viewer sees the screen. The camel stands turned about 45° toward
 * the viewer, facing the viewer's left, its head turned a little further toward the viewer.
 * The same names are the group ids in assets/camel-layered.svg (used for the Rive rig).
 */
export const PART_PIVOTS = {
  shadow: [470, 846],
  body: [470, 872],
  "leg-hind-far": [566, 500],
  "leg-front-far": [360, 592],
  tail: [684, 360],
  hump: [510, 340],
  "leg-hind-near": [618, 500],
  "leg-front-near": [292, 594],
  "neck-lower": [340, 500],
  "sadu-band": [284, 352],
  "neck-upper": [284, 352],
  head: [244, 262],
  "ear-left": [132, 100],
  "ear-right": [272, 102],
  "eye-left": [150, 146],
  "eye-right": [230, 150],
  "pupil-left": [151, 147],
  "pupil-right": [232, 151],
  "eyelid-left": [150, 134],
  "eyelid-right": [230, 138],
  "lowerlid-left": [150, 166],
  "lowerlid-right": [230, 172],
  "brow-left": [148, 116],
  "brow-right": [232, 118],
  mouth: [166, 292],
  jaw: [166, 300],
  "lower-lip": [166, 296],
  "upper-lip-left": [164, 264],
  "upper-lip-right": [164, 264],
  halter: [174, 200],
  tassels: [262, 292],
  "tassel-1": [250, 300],
  "tassel-2": [262, 304],
  "tassel-3": [274, 300],
} as const satisfies Record<string, readonly [number, number]>;

export type CamelPart = keyof typeof PART_PIVOTS;

export const CAMEL_PARTS = Object.keys(PART_PIVOTS) as CamelPart[];

export const TASSEL_PARTS = [
  "tassel-1",
  "tassel-2",
  "tassel-3",
] as const satisfies readonly CamelPart[];

/** The artwork's coordinate space: the whole camel, its front feet on the ground at y 872. */
export const CAMEL_VIEWBOX = { width: 800, height: 900 } as const;
