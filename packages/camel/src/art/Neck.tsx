import type { ReactNode } from "react";
import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { useIds } from "./ids.js";
import { Sheen } from "./Defs.js";

// The base of the neck rises forward out of the chest and withers.
const NECK_LOWER =
  "M226 380 L340 310 C362 332 384 344 410 352 L420 560 L300 560 C290 540 278 530 276 522 C277 508 276 494 272 476 C262 446 246 422 232 392 Z";
const NECK_LOWER_EDGES = [
  "M232 392 C246 422 262 446 272 476 C276 494 277 508 276 522",
  "M342 316 C362 332 384 344 410 352",
];

// The upper neck curves up and forward to carry the head; its top stays hidden inside the head.
const NECK_UPPER =
  "M206 236 C214 200 244 184 262 192 C276 198 282 222 288 250 C296 284 314 302 342 316 L352 326 L240 412 C224 388 212 360 207 330 C202 300 200 266 206 236 Z";
const NECK_UPPER_EDGES = [
  "M204 290 C204 316 208 340 216 362 C222 380 230 396 240 412",
  "M282 222 C284 236 286 244 288 250 C296 284 314 302 342 316 L352 326",
];

/** The woven sadu collar: red ground, dark borders, cream and ochre diamonds. */
function SaduBand() {
  const ids = useIds();
  const band = "M220 380 C258 358 300 328 330 298 L350 318 C320 350 278 382 238 406 Z";
  const clip = ids("clip-sadu");
  // Points along the middle of the band, from the throat to the crest.
  const along = (t: number) => [229 + 111 * t, 393 - 85 * t - 3 * Math.sin(Math.PI * t)] as const;
  const diamonds = [0.08, 0.24, 0.4, 0.56, 0.72, 0.88];
  return (
    <Part name="sadu-band">
      <clipPath id={clip}>
        <path d={band} />
      </clipPath>
      <path d={band} fill={C.sadu} />
      <g clipPath={`url(#${clip})`}>
        <path
          d="M214 376 C254 354 296 324 326 294 L331 299 C301 329 259 359 219 382 Z"
          fill={C.saduDark}
        />
        <path
          d="M233 400 C273 376 315 346 345 313 L352 320 C322 353 280 383 240 408 Z"
          fill={C.saduDark}
        />
        {diamonds.map((t, i) => {
          const [x, y] = along(t);
          return (
            <g key={t}>
              <path
                d={`M${x} ${y - 7} L${x + 7} ${y} L${x} ${y + 7} L${x - 7} ${y} Z`}
                fill={C.saduLight}
              />
              <path
                d={`M${x} ${y - 3.5} L${x + 3.5} ${y} L${x} ${y + 3.5} L${x - 3.5} ${y} Z`}
                fill={i % 2 ? C.ochre : C.saduDark}
              />
            </g>
          );
        })}
        {/* Shade where the band turns away round the back of the neck. */}
        <path
          d="M312 280 L360 300 L360 340 L322 340 C330 320 326 300 312 280 Z"
          fill={C.coatDeep}
          opacity={0.4}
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
      <Shape id="neck-lower" d={NECK_LOWER} fill={C.coat} outline={null}>
        {/* Light down the front of the throat; shade where the neck meets the shoulder. */}

        <path
          d="M232 392 C246 422 262 446 276 470 C284 496 286 520 282 556 L304 556 C306 510 296 470 276 436 C264 416 254 400 248 382 Z"
          fill={C.coatWarm}
          opacity={0.8}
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
          rim="M204 290 C204 316 208 340 216 362 C222 380 230 396 240 412"
        >
          <path
            d="M204 290 C204 316 208 340 216 362 C222 380 230 396 240 412 L262 396 C246 370 236 340 234 310 C232 290 236 270 240 250 Z"
            fill={C.coatWarm}
          />
          <path
            d="M282 222 C286 244 288 250 288 250 C296 284 314 302 342 316 L352 326 L322 340 C302 310 286 280 272 236 Z"
            fill={C.coatDeep}
            opacity={0.7}
          />
          <Sheen />
        </Shape>
        {NECK_UPPER_EDGES.map((d) => (
          <path key={d} d={d} fill="none" stroke={C.line} strokeWidth={2.5} strokeLinecap="round" />
        ))}
        {/* The collar rides on the upper neck, under the head and the tassels. */}
        <SaduBand />
        {children}
      </Part>
    </Part>
  );
}
