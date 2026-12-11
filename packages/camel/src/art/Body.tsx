import type { ReactNode } from "react";
import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { Sheen } from "./Defs.js";

// In three-quarter view the body recedes: the back falls from the hump into a rounded haunch.
const TORSO =
  // Runs below the frame so a hop never shows its lower edge.
  "M92 900 L92 800 C88 736 110 684 150 652 C190 624 260 612 330 616 C400 620 470 612 530 618 C566 624 586 626 592 650 C597 700 596 760 594 800 L594 900 Z";

// The hump sits over the torso; its lower edge melts into the back, so only its top is outlined.
const HUMP =
  "M320 700 C346 624 384 506 442 488 C494 474 534 514 556 562 C570 592 586 616 592 650 L592 700 Z";
const HUMP_TOP =
  "M344 652 C366 594 394 506 442 488 C494 474 534 514 556 562 C570 592 586 616 592 650 C597 700 596 760 594 800 L594 900";

function Hump() {
  return (
    <Part name="hump">
      <Shape
        id="hump"
        d={HUMP}
        fill={C.coat}
        outline={HUMP_TOP}
        rim="M356 624 C380 562 408 504 442 492 C488 480 524 510 546 548"
      >
        {/* Warm light over the crest, deep shade where the back turns away. */}
        <path
          d="M346 650 C370 580 402 516 446 500 C486 490 520 504 540 530 C504 516 466 522 436 546 C410 570 392 610 382 660 Z"
          fill={C.coatWarm}
        />
        <path
          d="M390 544 C406 516 428 502 454 500 C436 510 420 524 408 548 Z"
          fill={C.coatGlow}
          opacity={0.8}
        />
        <path
          d="M548 548 C566 576 584 604 592 640 L592 700 L534 700 C560 652 562 596 548 548 Z"
          fill={C.coatDeep}
          opacity={0.7}
        />
        <Sheen />
      </Shape>
    </Part>
  );
}

/** Torso, hump and everything that rides on them. */
export function Body({ children }: { children: ReactNode }) {
  return (
    <Part name="body">
      <Shape
        id="torso"
        d={TORSO}
        fill={C.coat}
        outline="M92 800 C88 736 110 684 150 652 C190 624 260 612 330 616"
      >
        <path
          d="M92 900 L92 800 C92 744 114 692 158 660 C196 634 246 622 300 618 C230 646 180 700 164 800 L164 900 Z"
          fill={C.coatMid}
        />
        {/* The haunch: a lit curve, then shade underneath. */}
        <path
          d="M500 690 C540 680 572 690 586 716 C592 744 594 772 594 800 L594 900 L564 900 L564 800 C564 760 548 718 500 690 Z"
          fill={C.coatMid}
          opacity={0.9}
        />
        <path
          d="M600 760 C566 770 530 784 510 800 L510 900 L600 900 Z"
          fill={C.coatDeep}
          opacity={0.8}
        />
        <Sheen />
      </Shape>
      <Hump />
      {children}
    </Part>
  );
}
