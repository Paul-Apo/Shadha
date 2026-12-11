import type { ReactNode } from "react";
import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { Sheen } from "./Defs.js";

// Side-on barrel: deep chest, level back, the rump rounding down to the tail.
// The neck sits under the torso, so the torso's outline stops where the neck joins the chest.
const TORSO_OUTLINE =
  "M386 346 C480 332 600 336 672 358 C710 370 734 398 734 432 C734 474 722 522 700 554 C682 578 662 590 638 592 C580 598 500 602 440 604 C400 606 364 608 342 602 C308 592 284 562 276 522";
const TORSO =
  "M386 346 C480 332 600 336 672 358 C710 370 734 398 734 432 C734 474 722 522 700 554 C682 578 662 590 638 592 C580 598 500 602 440 604 C400 606 364 608 342 602 C308 592 284 562 276 522 C268 486 272 440 298 404 C322 374 354 352 386 346 Z";

// The single dromedary hump; its base melts into the back, so only the top is outlined.
const HUMP =
  "M378 372 C398 306 450 236 512 228 C572 222 622 272 660 332 C670 348 674 360 672 372 L672 392 L378 392 Z";
const HUMP_TOP =
  "M378 372 C398 306 450 236 512 228 C572 222 622 272 660 332 C670 348 674 360 672 372";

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
  "leg-hind-far": { x: 616, top: 470, knee: 708, ground: 860, w: 84, kw: 32, cw: 22, back: 10 },
  "leg-front-far": { x: 394, top: 572, knee: 704, ground: 860, w: 60, kw: 32, cw: 22 },
  "leg-hind-near": { x: 656, top: 470, knee: 712, ground: 868, w: 92, kw: 34, cw: 24, back: 12 },
  "leg-front-near": { x: 352, top: 576, knee: 708, ground: 868, w: 66, kw: 34, cw: 24 },
} as const satisfies Record<LegName, LegSpec>;

const TAIL = "M724 418 C736 450 740 500 736 548";

function Tail() {
  return (
    <Part name="tail">
      <path d={TAIL} fill="none" stroke={C.line} strokeWidth={11} strokeLinecap="round" />
      <path d={TAIL} fill="none" stroke={C.coat} strokeWidth={7} strokeLinecap="round" />
      {/* The tuft. */}
      <path
        d="M732 540 C724 556 724 576 730 590 C736 582 738 590 744 584 C750 570 748 552 740 538 Z"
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
        rim="M396 330 C420 284 460 240 512 234 C560 230 600 260 630 300"
      >
        {/* Warm light over the crest, shade where it rounds away. */}
        <path
          d="M390 360 C412 300 458 246 512 238 C554 234 592 256 618 290 C580 270 536 268 500 288 C460 310 430 340 412 380 Z"
          fill={C.coatWarm}
        />
        <path
          d="M452 270 C474 252 500 244 528 244 C504 254 482 266 464 284 Z"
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
      <ellipse cx={500} cy={868} rx={250} ry={15} fill={C.shadow} opacity={0.28} />
    </Part>
  );
}

/** The whole standing camel; the neck (and the head on it) comes in as children. */
export function Body({ children }: { children: ReactNode }) {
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
        rim="M386 350 C480 336 600 340 672 362 C706 374 728 398 730 428"
      >
        {/* Light across the shoulder and back; the belly and rump fall into shade. */}
        <path
          d="M318 452 C330 420 356 396 392 384 C372 404 352 432 342 470 C334 500 322 510 318 452 Z"
          fill={C.coatWarm}
          opacity={0.8}
        />
        <path
          d="M280 540 C360 566 480 574 620 566 C670 562 710 540 730 500 L740 620 L260 620 Z"
          fill={C.coatDeep}
          opacity={0.75}
        />
        {/* Shoulder blade and haunch. */}
        <path
          d="M318 430 C352 420 390 440 400 480 C408 516 392 546 360 556"
          fill="none"
          stroke={C.coatGlow}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.4}
        />
        <path
          d="M620 400 C670 396 710 430 712 480 C714 520 690 552 660 560"
          fill="none"
          stroke={C.coatDeep}
          strokeWidth={6}
          strokeLinecap="round"
          opacity={0.6}
        />
        <path
          d="M626 410 C666 408 698 436 700 474"
          fill="none"
          stroke={C.coatGlow}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.35}
        />
        {/* The chest pad camels kneel on. */}
        <ellipse cx={328} cy={596} rx={30} ry={11} fill={C.coatDeep} />
        <Sheen />
      </Shape>
      <Hump />
      <Leg name="leg-hind-near" spec={LEGS["leg-hind-near"]} />
      <Leg name="leg-front-near" spec={LEGS["leg-front-near"]} />
      {/* The near thigh, over the top of the hind leg. */}
      <path
        d="M640 420 C700 410 736 450 730 510 C726 560 700 600 672 622 C664 600 660 560 648 520 C636 480 626 450 640 420 Z"
        fill={C.coat}
      />
      <path
        d="M690 430 C720 450 732 490 726 530 C720 568 700 598 676 618 C690 590 706 560 710 520 C714 484 706 454 690 430 Z"
        fill={C.coatDeep}
        opacity={0.7}
      />
      <path
        d="M730 500 C728 556 704 598 674 624"
        fill="none"
        stroke={C.line}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path
        d="M648 436 C680 426 708 444 716 474"
        fill="none"
        stroke={C.coatGlow}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.35}
      />
    </Part>
  );
}
