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

/** The khatam: a noseband round the muzzle, a cheek strap under the eye and a throat strap to the tassels. */
export function Halter() {
  return (
    <Part name="halter">
      {/* Cheek strap from the noseband ring, under the eye, to behind the ear. */}
      <Rope d="M150 258 C190 234 250 196 318 148" />
      {/* Noseband: the near side of the loop round the muzzle. */}
      <Rope d="M140 222 C150 244 156 272 156 300" />
      {/* Throat strap along the jaw to the tassel hub. */}
      <Rope d="M156 300 C178 306 204 308 226 306" width={4} />
      <BrassRing cx={150} cy={258} />
      {/* Brass studs along the cheek strap. */}
      {[
        [190, 234],
        [226, 211],
        [262, 187],
        [296, 163],
      ].map(([x = 0, y = 0]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={3.4} fill={C.brassDark} />
          <circle cx={x} cy={y} r={2.5} fill={C.brass} />
          <circle cx={x - 0.9} cy={y - 0.9} r={0.9} fill={C.brassLight} />
        </g>
      ))}
    </Part>
  );
}

const TASSEL_STYLE = [
  { x: 210, length: 78, tilt: -4, wool: C.wool, light: C.woolLight, dark: C.woolDark },
  { x: 227, length: 94, tilt: 0, wool: C.ochre, light: C.ochreLight, dark: C.ochreDark },
  { x: 244, length: 76, tilt: 4, wool: C.wool, light: C.woolLight, dark: C.woolDark },
] as const;

/** Slender red and ochre wool tassels on brass caps, hanging from a hub under the jaw. */
export function Tassels() {
  return (
    <Part name="tassels">
      {TASSEL_PARTS.map((name, i) => {
        const { x, length, tilt, wool, light, dark } = TASSEL_STYLE[i] ?? TASSEL_STYLE[0];
        const top = 320;
        const neck = top + 16;
        const bottom = top + length;
        const bx = x + tilt;
        // A slim body that flares a little at the ends of the wool.
        const body = `M${x - 3} ${neck} C${x - 7} ${neck + 20} ${bx - 11} ${bottom - 14} ${bx - 10} ${bottom} Q${bx} ${bottom + 3} ${bx + 10} ${bottom} C${bx + 11} ${bottom - 14} ${x + 7} ${neck + 20} ${x + 3} ${neck} Z`;
        const strands = [-8, -5.5, -3, -0.5, 2, 4.5, 7];
        return (
          <Part key={name} name={name}>
            <path d={`M226 308 L${x} ${top}`} stroke={C.line} strokeWidth={2} />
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
              d={`M${x - 4.5} ${top + 4} L${x + 4.5} ${top + 4} L${x + 3.5} ${neck} L${x - 3.5} ${neck} Z`}
              fill={C.brass}
              stroke={C.line}
              strokeWidth={1.4}
              strokeLinejoin="round"
            />
            <path
              d={`M${x - 2.6} ${top + 6} L${x - 2} ${neck - 2}`}
              stroke={C.brassLight}
              strokeWidth={1.2}
              strokeLinecap="round"
            />
            <path
              d={`M${x - 5} ${neck + 8} L${x + 5} ${neck + 8}`}
              stroke={C.brass}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <path
              d={`M${x - 5.6} ${neck + 13} L${x + 5.6} ${neck + 13}`}
              stroke={C.brassDark}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
            <circle cx={x} cy={top + 2} r={3.2} fill={C.brass} stroke={C.line} strokeWidth={1.3} />
          </Part>
        );
      })}
      <circle cx={226} cy={307} r={5} fill={C.brass} stroke={C.line} strokeWidth={1.8} />
      <circle cx={224.5} cy={305.5} r={1.5} fill={C.brassLight} />
    </Part>
  );
}
