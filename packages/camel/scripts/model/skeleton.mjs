// The camel's skeleton, fitted to the source model (y up, the camel faces +z, ground at y ≈ -0.8).
//
// Joint positions were read off a 900 px orthographic side view of the model with a half-width of
// 1.05 units (scripts/model/render.mjs, view "side"), so they can be checked against that picture.

const HALF = 1.05;
const PX = 900;

/** A point measured on the side view (x right = towards the tail, y down), at lateral offset x. */
export function fromSide(px, py, x = 0) {
  const z = -((px / PX - 0.5) * 2 * HALF);
  const y = (0.5 - py / PX) * 2 * HALF;
  return [x, y, z];
}

const FRONT_X = 0.115;
const HIND_X = 0.12;

/**
 * Every bone: its parent, where it starts (its pivot) and where it ends (used to weight the skin),
 * and how far its influence reaches. Listed parents first.
 */
export const BONES = [
  { name: "root", parent: null, head: fromSide(600, 330), tail: fromSide(600, 330), reach: 0 },
  {
    name: "spine0",
    parent: "root",
    head: fromSide(760, 320),
    tail: fromSide(600, 300),
    reach: 0.16,
  },
  {
    name: "spine1",
    parent: "root",
    head: fromSide(600, 300),
    tail: fromSide(440, 320),
    reach: 0.16,
  },
  {
    name: "spine2",
    parent: "spine1",
    head: fromSide(440, 320),
    tail: fromSide(370, 330),
    reach: 0.15,
  },
  {
    name: "neck0",
    parent: "spine2",
    head: fromSide(370, 330),
    tail: fromSide(295, 380),
    reach: 0.1,
  },
  {
    name: "neck1",
    parent: "neck0",
    head: fromSide(295, 380),
    tail: fromSide(215, 375),
    reach: 0.09,
  },
  {
    name: "neck2",
    parent: "neck1",
    head: fromSide(215, 375),
    tail: fromSide(165, 300),
    reach: 0.08,
  },
  {
    name: "neck3",
    parent: "neck2",
    head: fromSide(165, 300),
    tail: fromSide(165, 215),
    reach: 0.08,
  },
  { name: "head", parent: "neck3", head: fromSide(165, 215), tail: fromSide(60, 195), reach: 0.09 },
  // The jaw hinges under the cheek; the mouth is closed, fused geometry, so it only drops the lower lip and chin.
  { name: "jaw", parent: "head", head: [0, 0.562, 0.825], tail: [0, 0.548, 0.955], reach: 0.06 },
  {
    name: "ear.L",
    parent: "head",
    head: fromSide(183, 158, 0.085),
    tail: fromSide(188, 128, 0.1),
    reach: 0.035,
  },
  {
    name: "ear.R",
    parent: "head",
    head: fromSide(183, 158, -0.085),
    tail: fromSide(188, 128, -0.1),
    reach: 0.035,
  },
  {
    name: "tail0",
    parent: "spine0",
    head: fromSide(822, 318),
    tail: fromSide(832, 420),
    reach: 0.05,
  },
  {
    name: "tail1",
    parent: "tail0",
    head: fromSide(832, 420),
    tail: fromSide(842, 535),
    reach: 0.06,
  },
  ...["L", "R"].flatMap((side) => {
    const s = side === "L" ? 1 : -1;
    return [
      {
        name: `front.upper.${side}`,
        parent: "spine2",
        side: s,
        head: fromSide(415, 420, s * FRONT_X),
        tail: fromSide(460, 625, s * FRONT_X),
        reach: 0.08,
      },
      {
        name: `front.lower.${side}`,
        parent: `front.upper.${side}`,
        side: s,
        head: fromSide(460, 625, s * FRONT_X),
        tail: fromSide(468, 785, s * FRONT_X),
        reach: 0.07,
      },
      {
        name: `hind.upper.${side}`,
        parent: "spine0",
        side: s,
        head: fromSide(755, 400, s * HIND_X),
        tail: fromSide(805, 600, s * HIND_X),
        reach: 0.09,
      },
      {
        name: `hind.lower.${side}`,
        parent: `hind.upper.${side}`,
        side: s,
        head: fromSide(805, 600, s * HIND_X),
        tail: fromSide(790, 785, s * HIND_X),
        reach: 0.07,
      },
    ];
  }),
];

/** The lip line, from the corner of the mouth to the front of the lips: below it moves with the jaw. */
export function lipY(z) {
  const t = Math.max(0, Math.min(1, (z - 0.83) / (0.96 - 0.83)));
  return 0.548 + t * (0.575 - 0.548);
}
