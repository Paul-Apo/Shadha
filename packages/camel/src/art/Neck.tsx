import type { ReactNode } from "react";
import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { useIds } from "./ids.js";
import { Sheen } from "./Defs.js";

// Thick at the chest, sweeping up in a swan curve; the upper bone carries the head forward.
const NECK_LOWER =
  // Runs below the frame so a hop never shows its lower edge.
  "M120 900 L120 800 C108 700 110 596 138 524 C150 494 158 470 164 446 L254 440 C258 500 284 568 332 614 C352 634 374 646 398 652 L400 900 Z";
const NECK_LOWER_EDGES = [
  "M120 800 C108 700 110 596 138 524 C150 494 158 470 164 446",
  "M254 440 C258 500 284 568 332 614 C352 634 374 646 398 652",
];

const NECK_UPPER =
  // The rounded top stays hidden inside the head even when the head bows.
  "M164 452 C160 400 186 344 224 306 C238 292 252 280 266 272 C286 262 304 250 316 234 C334 284 300 360 254 452 Z";
const NECK_UPPER_EDGES = [
  "M164 452 C160 400 186 344 224 306 C238 292 252 280 266 272",
  "M316 234 C334 284 300 360 254 452",
];

/** The woven sadu collar: red ground, dark borders, cream and ochre diamonds. */
function SaduBand() {
  const ids = useIds();
  const band = "M158 436 C188 452 230 452 258 436 L262 462 C232 478 188 478 156 462 Z";
  const clip = ids("clip-sadu");
  const diamonds = [168, 186, 204, 222, 240, 258];
  return (
    <Part name="sadu-band">
      <clipPath id={clip}>
        <path d={band} />
      </clipPath>
      <path d={band} fill={C.sadu} />
      <g clipPath={`url(#${clip})`}>
        <path
          d="M150 436 C188 454 232 454 266 436 L266 442 C232 460 188 460 150 442 Z"
          fill={C.saduDark}
        />
        <path
          d="M150 456 C188 474 232 474 266 456 L266 462 C232 480 188 480 150 462 Z"
          fill={C.saduDark}
        />
        {diamonds.map((x, i) => {
          // Follow the band's curve round the neck.
          const y = 449 + 7 * Math.sin(((x - 156) / 106) * Math.PI);
          return (
            <g key={x}>
              <path
                d={`M${x} ${y - 6} L${x + 6} ${y} L${x} ${y + 6} L${x - 6} ${y} Z`}
                fill={C.saduLight}
              />
              <path
                d={`M${x} ${y - 3} L${x + 3} ${y} L${x} ${y + 3} L${x - 3} ${y} Z`}
                fill={i % 2 ? C.ochre : C.saduDark}
              />
            </g>
          );
        })}
        {/* Shade where the band turns away round the neck. */}
        <path
          d="M238 428 L270 428 L270 482 L246 482 C256 466 254 446 238 428 Z"
          fill={C.coatDeep}
          opacity={0.45}
        />
        <path
          d="M150 440 C176 452 210 456 240 450"
          fill="none"
          stroke={C.saduLight}
          strokeWidth={1.2}
          opacity={0.35}
        />
      </g>
      <path d={band} fill="none" stroke={C.line} strokeWidth={2} strokeLinejoin="round" />
    </Part>
  );
}

/** Lower and upper neck: two bones, the head rides on the upper one. */
export function Neck({ children }: { children: ReactNode }) {
  return (
    <Part name="neck-lower">
      <Shape
        id="neck-lower"
        d={NECK_LOWER}
        fill={C.coat}
        outline={null}
        rim="M120 800 C108 700 110 596 138 524 C150 494 158 470 164 446"
      >
        {/* Light runs down the front of the throat; shade sits at the back where it meets the body. */}
        <path
          d="M120 900 L120 800 C108 700 110 596 138 524 C150 494 158 470 164 446 L192 446 C176 520 150 620 158 800 L158 900 Z"
          fill={C.coatWarm}
        />
        <path
          d="M134 790 C130 690 142 600 166 520 C156 600 152 690 156 790 Z"
          fill={C.coatGlow}
          opacity={0.5}
        />
        {/* Shoulder: the foreleg muscle under the neck. */}
        <path
          d="M250 640 C300 660 340 712 344 800 L344 900 L300 900 L300 800 C300 736 282 690 240 660 Z"
          fill={C.coatMid}
          opacity={0.9}
        />
        <path
          d="M258 650 C298 672 322 712 330 770"
          fill="none"
          stroke={C.coatWarm}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.55}
        />
        <path
          d="M244 440 L254 440 C258 500 284 568 332 614 C352 634 374 646 398 652 L396 664 C346 652 302 616 282 576 C264 540 250 494 244 440 Z"
          fill={C.coatDeep}
          opacity={0.6}
        />
        <Sheen />
      </Shape>
      {NECK_LOWER_EDGES.map((d) => (
        <path key={d} d={d} fill="none" stroke={C.line} strokeWidth={2.5} strokeLinecap="round" />
      ))}
      <Part name="neck-upper">
        <Shape
          id="neck-upper"
          d={NECK_UPPER}
          fill={C.coat}
          outline={null}
          rim="M164 452 C160 400 186 344 224 306 C238 292 252 280 266 272"
        >
          <path
            d="M164 452 C160 400 186 344 224 306 C238 292 252 280 266 272 L276 290 C236 320 198 380 190 452 Z"
            fill={C.coatWarm}
          />
          <path
            d="M176 440 C178 396 196 356 226 324 C206 360 192 400 190 440 Z"
            fill={C.coatGlow}
            opacity={0.45}
          />
          <path
            d="M298 250 L316 234 C334 284 300 360 254 452 L232 452 C270 380 294 310 298 250 Z"
            fill={C.coatDeep}
          />
          <Sheen />
        </Shape>
        {NECK_UPPER_EDGES.map((d) => (
          <path key={d} d={d} fill="none" stroke={C.line} strokeWidth={2.5} strokeLinecap="round" />
        ))}
        {children}
      </Part>
      <SaduBand />
    </Part>
  );
}
