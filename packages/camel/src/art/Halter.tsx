import { C } from "./palette.js";
import { Part } from "./Part.js";
import { TASSEL_PARTS } from "../parts.js";

/** A twisted wool rope: dark edge, cream body and a fine diagonal twist. */
function Rope({ d, width = 5 }: { d: string; width?: number }) {
  return (
    <>
      <path
        d={d}
        fill="none"
        stroke={C.line}
        strokeWidth={width + 2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={C.rope}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={d} fill="none" stroke={C.ropeShade} strokeWidth={width} strokeDasharray="1.6 3.2" />
    </>
  );
}

function BrassRing({ cx, cy, r = 6 }: { cx: number; cy: number; r?: number }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.line} strokeWidth={5.4} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.brass} strokeWidth={3.2} />
      <path
        d={`M${cx - r * 0.8} ${cy - r * 0.6} A${r} ${r} 0 0 1 ${cx + r * 0.4} ${cy - r * 0.92}`}
        fill="none"
        stroke={C.brassLight}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
    </>
  );
}

const NOSEBAND = "M98 222 C130 204 204 200 248 222";

/** The khatam: a noseband over the muzzle, cheek straps up past the eyes, and a cord to the tassels. */
export function Halter() {
  return (
    <Part name="halter">
      <Rope d="M104 220 C108 190 112 160 118 128" />
      <Rope d="M244 222 C262 196 280 162 288 128" />
      <Rope d={NOSEBAND} width={6} />
      {/* Cord from the near ring down to the tassel hub under the cheek. */}
      <Rope d="M246 224 C256 244 262 266 262 288" width={3.5} />
      <BrassRing cx={102} cy={221} />
      <BrassRing cx={246} cy={223} />
      {/* Brass studs along the noseband. */}
      {[130, 152, 174, 196, 218].map((x) => {
        const t = (x - 98) / 150;
        const y = 222 - 72 * t * (1 - t) - 0 * t;
        return (
          <g key={x}>
            <circle cx={x} cy={y} r={3.6} fill={C.brassDark} />
            <circle cx={x} cy={y} r={2.6} fill={C.brass} />
            <circle cx={x - 0.9} cy={y - 0.9} r={0.9} fill={C.brassLight} />
          </g>
        );
      })}
    </Part>
  );
}

const TASSEL_STYLE = [
  { x: 250, length: 70, tilt: -4, wool: C.wool, light: C.woolLight, dark: C.woolDark },
  { x: 262, length: 86, tilt: 0, wool: C.ochre, light: C.ochreLight, dark: C.ochreDark },
  { x: 274, length: 68, tilt: 4, wool: C.wool, light: C.woolLight, dark: C.woolDark },
] as const;

const HUB = { x: 262, y: 290 };

/** Slender red and ochre wool tassels on brass caps, hanging from a hub under the cheek. */
export function Tassels() {
  return (
    <Part name="tassels">
      {TASSEL_PARTS.map((name, i) => {
        const { x, length, tilt, wool, light, dark } = TASSEL_STYLE[i] ?? TASSEL_STYLE[0];
        const top = 302;
        const neck = top + 14;
        const bottom = top + length;
        const bx = x + tilt;
        // A slim body that flares a little at the ends of the wool.
        const body = `M${x - 3} ${neck} C${x - 7} ${neck + 18} ${bx - 10} ${bottom - 14} ${bx - 9} ${bottom} Q${bx} ${bottom + 3} ${bx + 9} ${bottom} C${bx + 10} ${bottom - 14} ${x + 7} ${neck + 18} ${x + 3} ${neck} Z`;
        const strands = [-7, -4.5, -2, 0.5, 3, 5.5];
        return (
          <Part key={name} name={name}>
            <path d={`M${HUB.x} ${HUB.y} L${x} ${top}`} stroke={C.line} strokeWidth={2} />
            <path d={body} fill={wool} />
            {strands.map((dx, k) => (
              <path
                key={dx}
                d={`M${x + dx * 0.35} ${neck + 2} Q${x + dx * 0.6 + tilt * 0.5} ${(neck + bottom) / 2} ${bx + dx} ${bottom}`}
                fill="none"
                stroke={k % 3 === 1 ? light : dark}
                strokeWidth={1.1}
                strokeLinecap="round"
                opacity={0.9}
              />
            ))}
            <path d={body} fill="none" stroke={C.line} strokeWidth={1.6} strokeLinejoin="round" />
            {/* Wrapped brass cap and a binding band. */}
            <path
              d={`M${x - 4.5} ${top + 3} L${x + 4.5} ${top + 3} L${x + 3.5} ${neck} L${x - 3.5} ${neck} Z`}
              fill={C.brass}
              stroke={C.line}
              strokeWidth={1.4}
              strokeLinejoin="round"
            />
            <path
              d={`M${x - 5} ${neck + 8} L${x + 5} ${neck + 8}`}
              stroke={C.brass}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <circle cx={x} cy={top + 1} r={3.2} fill={C.brass} stroke={C.line} strokeWidth={1.3} />
          </Part>
        );
      })}
      <circle cx={HUB.x} cy={HUB.y} r={5} fill={C.brass} stroke={C.line} strokeWidth={1.8} />
      <circle cx={HUB.x - 1.5} cy={HUB.y - 1.5} r={1.5} fill={C.brassLight} />
    </Part>
  );
}
