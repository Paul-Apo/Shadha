/**
 * Every animatable group in the camel, with its pivot in viewBox units (x, y).
 * "left" and "right" are as the viewer sees the screen. The camel stands side-on, facing the
 * viewer's left, with its head turned three-quarters toward the viewer.
 * The same names are the group ids in assets/camel-layered.svg (used for the Rive rig).
 */
export const PART_PIVOTS = {
  shadow: [500, 868],
  body: [500, 868],
  "leg-hind-far": [616, 500],
  "leg-front-far": [394, 572],
  tail: [730, 420],
  hump: [525, 362],
  "leg-hind-near": [656, 500],
  "leg-front-near": [352, 576],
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

/** The artwork's coordinate space: the whole camel, standing on the ground at y 868. */
export const CAMEL_VIEWBOX = { width: 800, height: 900 } as const;
