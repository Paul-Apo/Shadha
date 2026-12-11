import type { ReactNode } from "react";
import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { Sheen } from "./Defs.js";
import { useIds } from "./ids.js";

// The body turned about 45° toward the viewer: the broad chest faces us on the left and the
// barrel recedes up and to the right, so the rump sits higher and smaller.
// The neck sits under the torso, so the torso's outline stops where the neck joins the chest.
const TORSO_OUTLINE =
  "M386 346 C460 326 560 300 624 302 C664 304 690 336 690 384 C690 432 674 478 646 510 C626 532 600 542 572 546 C520 556 470 578 430 598 C396 614 356 626 318 624 C276 622 240 600 226 560 C214 524 214 470 236 420";
const TORSO = `${TORSO_OUTLINE} C254 380 320 352 386 346 Z`;

// The single dromedary hump; its base melts into the back, so only the top is outlined.
const HUMP_TOP =
  "M392 344 C404 290 444 228 500 218 C556 210 604 246 622 280 C626 290 628 298 628 304";
// Overlaps the back a little, so no hairline shows where the two meet.
const HUMP = `${HUMP_TOP} L628 312 C560 310 460 336 392 352 Z`;

interface LegSpec {
  x: number;
  top: number;
  knee: number;
  ground: number;
  /** Width at the top, the knee and the cannon bone. */
  w: number;
  kw: number;
  cw: number;
  /** Hind legs: the hock sits a little behind the line of the leg. */
  back?: number;
}

/** A long camel leg: muscled top, knobbly knee, slim cannon and a broad padded foot. */
function legPaths({ x, top, knee, ground, w, kw, cw, back = 0 }: LegSpec) {
  const L = (n: number) => x - n / 2;
  const R = (n: number) => x + n / 2;
  const fet = ground - 30;
  const mid = top + (knee - top) * 0.45;
  const body =
    `M${L(w)} ${top} C${L(w)} ${mid} ${L(kw) + back - 2} ${knee - 44} ${L(kw) + back} ${knee - 16} ` +
    `C${L(kw) + back - 5} ${knee - 6} ${L(kw) + back - 5} ${knee + 8} ${L(kw) + back} ${knee + 16} ` +
    `C${L(cw) + back * 0.5} ${knee + 60} ${L(cw)} ${fet - 34} ${L(cw)} ${fet} ` +
    `C${L(cw) - 2} ${ground - 16} ${L(cw) - 16} ${ground - 12} ${L(cw) - 21} ${ground - 5} ` +
    `C${L(cw) - 24} ${ground} ${L(cw) - 19} ${ground + 1} ${L(cw) - 12} ${ground + 1} ` +
    `L${R(cw) + 9} ${ground + 1} C${R(cw) + 14} ${ground + 1} ${R(cw) + 13} ${ground - 7} ${R(cw) + 7} ${ground - 13} ` +
    `C${R(cw) + 2} ${ground - 19} ${R(cw)} ${ground - 24} ${R(cw)} ${fet} ` +
    `C${R(cw)} ${fet - 34} ${R(cw) + back * 0.5} ${knee + 60} ${R(kw) + back} ${knee + 16} ` +
    `C${R(kw) + back + 5} ${knee + 8} ${R(kw) + back + 5} ${knee - 6} ${R(kw) + back} ${knee - 16} ` +
    `C${R(kw) + back + 2} ${knee - 44} ${R(w)} ${mid} ${R(w)} ${top}`;
  return {
    fill: `${body} C${R(w)} ${top - 22} ${L(w)} ${top - 22} ${L(w)} ${top} Z`,
    outline: body,
  };
}

type LegName = "leg-front-near" | "leg-front-far" | "leg-hind-near" | "leg-hind-far";

function Leg({ name, spec, far }: { name: LegName; spec: LegSpec; far?: boolean }) {
  const { fill, outline } = legPaths(spec);
  const { x, top, knee, ground, cw, kw, back = 0 } = spec;
  return (
    <Part name={name}>
      <Shape id={name} d={fill} fill={far ? C.coatDeep : C.coat} outline={outline}>
        {far ? null : (
          <>
            {/* Light down the front of the leg, shade down the back. */}
            <path
              d={`M${x - 60} ${top + 90} L${x - 8} ${top + 40} C${x - 12} ${knee - 40} ${x - 8} ${knee + 40} ${x - 6} ${ground} L${x - 60} ${ground} Z`}
              fill={C.coatWarm}
              opacity={0.5}
            />
            <path
              d={`M${x + 10} ${top + 40} C${x + 14} ${knee - 40} ${x + 6} ${knee + 40} ${x + 5} ${ground} L${x + 60} ${ground} L${x + 60} ${top + 90} Z`}
              fill={C.coatDeep}
              opacity={0.7}
            />
            {/* The knee callus and the soft padded foot. */}
            <ellipse
              cx={x + back}
              cy={knee}
              rx={kw * 0.36}
              ry={9}
              fill={C.coatGlow}
              opacity={0.35}
            />
            <path
              d={`M${x - cw / 2 - 20} ${ground - 4} C${x - cw / 2 - 10} ${ground - 14} ${x + cw / 2} ${ground - 14} ${x + cw / 2 + 12} ${ground - 6} L${x + cw / 2 + 14} ${ground + 2} L${x - cw / 2 - 24} ${ground + 2} Z`}
              fill={C.muzzle}
              opacity={0.8}
            />
          </>
        )}
      </Shape>
    </Part>
  );
}

const LEGS = {
  "leg-hind-far": { x: 566, top: 500, knee: 688, ground: 806, w: 66, kw: 28, cw: 20, back: 6 },
  "leg-front-far": { x: 360, top: 592, knee: 730, ground: 854, w: 62, kw: 32, cw: 23 },
  "leg-hind-near": { x: 618, top: 500, knee: 696, ground: 820, w: 78, kw: 30, cw: 22, back: 8 },
  "leg-front-near": { x: 292, top: 594, knee: 742, ground: 872, w: 70, kw: 36, cw: 26 },
} as const satisfies Record<LegName, LegSpec>;

const TAIL = "M684 360 C696 392 700 440 696 488";

function Tail() {
  return (
    <Part name="tail">
      <path d={TAIL} fill="none" stroke={C.line} strokeWidth={11} strokeLinecap="round" />
      <path d={TAIL} fill="none" stroke={C.coat} strokeWidth={7} strokeLinecap="round" />
      {/* The tuft. */}
      <path
        d="M692 480 C684 496 684 516 690 530 C696 522 698 530 704 524 C710 510 708 492 700 478 Z"
        fill={C.coatDeep}
        stroke={C.line}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Part>
  );
}

function Hump() {
  return (
    <Part name="hump">
      <Shape
        id="hump"
        d={HUMP}
        fill={C.coat}
        outline={HUMP_TOP}
        rim="M404 300 C424 258 458 228 500 222 C544 216 584 240 606 270"
      >
        {/* The same shade as the flank below it, so the hump melts into the back. */}
        <rect x={380} y={200} width={260} height={160} fill={C.coatDeep} opacity={0.3} />
        {/* Warm light over the crest. */}
        <path
          d="M394 340 C410 284 450 232 500 224 C540 218 578 236 600 262 C564 248 524 250 492 268 C454 290 428 320 414 360 Z"
          fill={C.coatWarm}
        />
        <path
          d="M450 252 C470 236 494 230 518 230 C496 238 476 250 460 266 Z"
          fill={C.coatGlow}
          opacity={0.6}
        />
        <Sheen />
      </Shape>
    </Part>
  );
}

/** Ground shadow, outside the body so it stays put (and shrinks) when the camel hops. */
export function Shadow() {
  return (
    <Part name="shadow">
      <ellipse cx={470} cy={846} rx={260} ry={34} fill={C.shadow} opacity={0.26} />
    </Part>
  );
}

/** The whole standing camel; the neck (and the head on it) comes in as children. */
export function Body({ children }: { children: ReactNode }) {
  const glow = `url(#${useIds()("glow")})`;
  return (
    <Part name="body">
      <Leg name="leg-hind-far" spec={LEGS["leg-hind-far"]} far />
      <Leg name="leg-front-far" spec={LEGS["leg-front-far"]} far />
      <Tail />
      {children}
      <Shape
        id="torso"
        d={TORSO}
        fill={C.coat}
        outline={TORSO_OUTLINE}
        rim="M628 306 C662 310 684 340 686 382"
      >
        {/* The flank, turned away from the light, is a shade darker than the chest. */}
        <path
          d="M322 404 C350 470 356 550 334 626 L720 626 L720 290 L390 290 C350 320 330 360 322 404 Z"
          fill={C.coatDeep}
          opacity={0.3}
        />
        {/* The round chest faces the viewer and catches the light. */}
        <ellipse cx={270} cy={480} rx={100} ry={150} fill={glow} />
        {/* The edge where the chest turns into the flank. */}
        <path
          d="M322 430 C344 480 348 548 334 612"
          fill="none"
          stroke={C.coatDeep}
          strokeWidth={4}
          strokeLinecap="round"
          opacity={0.3}
        />
        {/* Shade under the belly. */}
        <path
          d="M226 574 C300 632 430 608 560 552 C620 526 670 492 690 436 L700 640 L200 640 Z"
          fill={C.coatDeep}
          opacity={0.7}
        />
        {/* The haunch. */}
        <ellipse cx={640} cy={410} rx={46} ry={70} fill={glow} opacity={0.6} />
        {/* The chest pad camels kneel on. */}
        <ellipse cx={290} cy={616} rx={30} ry={10} fill={C.coatDeep} />
        <Sheen />
      </Shape>
      <Hump />
      <Leg name="leg-hind-near" spec={LEGS["leg-hind-near"]} />
      {/* The near thigh, over the top of the hind leg. */}
      <path
        d="M604 340 C650 330 690 360 690 410 C690 456 664 498 640 522 C628 498 618 470 610 440 C600 410 590 360 604 340 Z"
        fill={C.coat}
      />
      <path
        d="M604 340 C650 330 690 360 690 410 C690 456 664 498 640 522 C628 498 618 470 610 440 C600 410 590 360 604 340 Z"
        fill={C.coatDeep}
        opacity={0.3}
      />
      <path
        d="M672 360 C690 384 694 420 688 452 C682 486 662 508 642 520 C656 496 668 470 672 440 C676 410 676 384 672 360 Z"
        fill={C.coatDeep}
        opacity={0.7}
      />
      <path
        d="M690 404 C688 454 664 496 640 522"
        fill="none"
        stroke={C.line}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <Leg name="leg-front-near" spec={LEGS["leg-front-near"]} />
    </Part>
  );
}
