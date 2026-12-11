import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { useIds } from "./ids.js";
import { Halter, Tassels } from "./Halter.js";

// Three-quarter face turned toward the viewer: domed brow, long face, broad soft muzzle.
const HEAD =
  "M196 76 C236 74 274 90 290 120 C302 146 300 176 290 198 C280 220 262 236 250 252 C242 264 240 276 238 290 L94 290 C88 272 88 254 96 236 C104 216 112 196 112 172 C112 150 112 128 122 108 C136 86 164 78 196 76 Z";

function Ear({ side }: { side: "left" | "right" }) {
  const far = side === "left";
  const outer = far
    ? "M126 112 C110 100 98 82 100 62 C116 64 134 80 146 100 Z"
    : "M256 100 C268 80 286 64 304 62 C306 82 294 100 280 112 Z";
  const inner = far
    ? "M126 102 C114 92 106 80 106 70 C118 74 130 86 138 98 Z"
    : "M264 98 C274 84 286 74 298 70 C298 82 290 94 282 104 Z";
  return (
    <Part name={`ear-${side}`}>
      <Shape id={`ear-${side}`} d={outer} fill={far ? C.coatMid : C.coat}>
        <path d={inner} fill={C.innerEar} />
      </Shape>
    </Part>
  );
}

interface EyeGeometry {
  almond: string;
  iris: [number, number, number];
  /** Upper lid: its lower edge is the lash line; the fill above covers the eye as it moves down. */
  lidEdge: string;
  lid: string;
  /** Lower lid: rises from below for smiling eyes. */
  lowerEdge: string;
  lower: string;
  lashes: string[];
  brow: string;
}

const EYES: Record<"left" | "right", EyeGeometry> = {
  // The far eye, a little narrower because it turns away.
  left: {
    almond:
      "M124 148 C128 136 140 128 152 128 C164 129 172 137 175 146 C171 158 162 165 150 165 C138 165 128 158 124 148 Z",
    iris: [151, 147, 12.5],
    lidEdge: "M121 149 C128 140 140 134 152 134 C164 134 172 140 178 147",
    lid: "M121 149 C128 140 140 134 152 134 C164 134 172 140 178 147 L178 96 L121 96 Z",
    lowerEdge: "M121 183 C132 173 142 169 151 169 C160 169 170 173 178 183",
    lower: "M121 183 C132 173 142 169 151 169 C160 169 170 173 178 183 L178 213 L121 213 Z",
    lashes: [
      "M126 145 C120 142 116 137 115 131",
      "M131 140 C127 134 126 129 127 123",
      "M138 136 C136 130 137 125 140 120",
    ],
    brow: "M124 122 C132 108 160 104 174 114 C162 112 140 114 124 122 Z",
  },
  // The near eye: large and soft, with long lashes.
  right: {
    almond:
      "M199 152 C205 138 220 130 235 131 C250 132 259 140 262 149 C257 162 245 171 230 171 C214 171 204 163 199 152 Z",
    iris: [232, 151, 14.5],
    lidEdge: "M196 152 C205 143 220 137 235 137 C249 137 258 143 265 151",
    lid: "M196 152 C205 143 220 137 235 137 C249 137 258 143 265 151 L265 96 L196 96 Z",
    lowerEdge: "M196 189 C210 177 222 173 231 173 C242 173 254 177 265 189",
    lower: "M196 189 C210 177 222 173 231 173 C242 173 254 177 265 189 L265 219 L196 219 Z",
    lashes: [
      "M257 142 C263 138 267 132 268 125",
      "M250 136 C254 130 255 124 254 118",
      "M242 133 C244 127 243 121 241 116",
    ],
    brow: "M204 120 C218 106 248 104 262 118 C248 114 224 114 204 120 Z",
  },
};

function Eye({ side }: { side: "left" | "right" }) {
  const g = EYES[side];
  const ids = useIds();
  const clip = ids(`clip-eye-${side}`);
  const [cx, cy, r] = g.iris;
  return (
    <>
      <Part name={`eye-${side}`}>
        {/* A soft dark socket makes the eye read from across the stall. */}
        <path
          d={g.almond}
          fill="none"
          stroke={C.coatDeep}
          strokeWidth={9}
          strokeLinejoin="round"
          opacity={0.7}
        />
        <path d={g.almond} fill={C.eyeWhite} />
        <clipPath id={clip}>
          <path d={g.almond} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <Part name={`pupil-${side}`}>
            <circle cx={cx} cy={cy} r={r} fill={C.iris} />
            <circle
              cx={cx}
              cy={cy}
              r={r - 1.5}
              fill="none"
              stroke={C.irisRing}
              strokeWidth={r * 0.28}
              opacity={0.8}
            />
            <ellipse cx={cx} cy={cy + 0.5} rx={r * 0.55} ry={r * 0.42} fill={C.pupil} />
            <circle cx={cx - r * 0.38} cy={cy - r * 0.4} r={r * 0.3} fill={C.glint} />
            <circle
              cx={cx + r * 0.4}
              cy={cy + r * 0.34}
              r={r * 0.13}
              fill={C.glint}
              opacity={0.8}
            />
          </Part>
          <Part name={`eyelid-${side}`}>
            {/* The lid's soft shadow on the eye, then the lid itself. */}
            <path d={g.lid} fill={C.pupil} opacity={0.22} transform="translate(0 5)" />
            <path d={g.lid} fill={C.lid} />
            <path
              d={g.lidEdge}
              fill="none"
              stroke={C.line}
              strokeWidth={3.6}
              strokeLinecap="round"
            />
          </Part>
          <Part name={`lowerlid-${side}`}>
            <path d={g.lower} fill={C.coatMid} />
            <path
              d={g.lowerEdge}
              fill="none"
              stroke={C.line}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </Part>
        </g>
        <path d={g.almond} fill="none" stroke={C.line} strokeWidth={2.2} strokeLinejoin="round" />
        {g.lashes.map((d) => (
          <path key={d} d={d} fill="none" stroke={C.line} strokeWidth={2.6} strokeLinecap="round" />
        ))}
      </Part>
      <Part name={`brow-${side}`}>
        <path
          d={g.brow}
          fill={C.coatGlow}
          stroke={C.coatDeep}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      </Part>
    </>
  );
}

/** Behind the lips: the dark mouth, which stretches open as the jaw drops. */
function MouthInside() {
  return (
    <Part name="mouth">
      {/* Its top tucks behind the face, so parting lips never show a gap. */}
      <path
        d="M100 282 L234 282 C234 300 226 318 210 330 C196 338 136 338 122 330 C106 318 100 300 100 282 Z"
        fill={C.mouth}
      />
      <path
        d="M132 326 C146 312 186 312 200 326 C188 336 144 336 132 326 Z"
        fill={C.tongue}
        opacity={0.9}
      />
    </Part>
  );
}

/** The chin and the soft hanging lower lip. */
function Jaw() {
  return (
    <Part name="jaw">
      <Shape
        id="chin"
        d="M134 312 C146 332 188 334 200 312 C204 328 190 342 166 343 C142 342 130 328 134 312 Z"
        fill={C.coatMid}
        strokeWidth={2}
      />
      <Part name="lower-lip">
        <Shape
          id="lower-lip"
          strokeWidth={2}
          d="M106 298 C136 290 196 290 226 298 C230 314 206 332 166 334 C128 332 102 314 106 298 Z"
          fill={C.muzzle}
        >
          <path
            d="M126 300 C146 296 188 296 206 300 C192 306 142 306 126 300 Z"
            fill={C.muzzleLight}
            opacity={0.8}
          />
          <path
            d="M116 316 C132 334 200 334 218 316 L218 336 L116 336 Z"
            fill={C.coatDeep}
            opacity={0.4}
          />
        </Shape>
      </Part>
    </Part>
  );
}

/** The split upper lip: two soft lobes that part when the camel talks. */
function UpperLips() {
  return (
    <>
      <Part name="upper-lip-left">
        <Shape
          id="upper-lip-left"
          strokeWidth={2.4}
          outline="M104 270 C90 280 90 294 104 300 C122 306 150 302 166 290"
          d="M166 258 C150 252 116 254 100 266 C88 276 90 294 104 300 C122 306 150 302 166 290 Z"
          fill={C.muzzle}
        >
          <path
            d="M100 274 C110 262 132 258 150 262 C132 266 114 272 104 284 Z"
            fill={C.muzzleLight}
            opacity={0.8}
          />
          <path
            d="M90 292 C104 306 140 306 166 292 L166 310 L90 310 Z"
            fill={C.coatDeep}
            opacity={0.35}
          />
        </Shape>
      </Part>
      <Part name="upper-lip-right">
        <Shape
          id="upper-lip-right"
          strokeWidth={2.4}
          outline="M164 268 C164 278 164 284 162 290 C180 304 208 308 228 302 C242 296 246 278 234 266"
          d="M162 258 C180 250 218 252 234 266 C246 278 242 296 228 302 C208 308 180 304 162 290 Z"
          fill={C.muzzle}
        >
          <path
            d="M172 262 C190 256 214 258 226 268 C208 266 190 266 176 272 Z"
            fill={C.muzzleLight}
            opacity={0.7}
          />
          <path
            d="M162 292 C186 308 222 308 244 292 L244 312 L162 312 Z"
            fill={C.coatDeep}
            opacity={0.35}
          />
        </Shape>
      </Part>
    </>
  );
}

/** Head with every face part; the halter and tassels ride on it. */
export function Head() {
  return (
    <Part name="head">
      <Ear side="left" />
      <Ear side="right" />
      <MouthInside />
      <Jaw />
      <Shape
        id="head"
        d={HEAD}
        fill={C.coat}
        rim="M112 172 C112 150 112 128 122 108 C136 86 164 78 196 76 C226 75 252 82 270 96"
      >
        {/* Light on the dome of the brow and down the bridge of the nose. */}
        <path
          d="M130 100 C150 82 200 74 240 84 C220 92 190 98 170 110 C152 120 140 112 130 100 Z"
          fill={C.coatGlow}
          opacity={0.5}
        />
        <path
          d="M178 104 C194 102 204 124 204 156 C204 182 198 200 186 208 C172 202 164 186 164 158 C164 130 168 106 178 104 Z"
          fill={C.coatWarm}
          opacity={0.9}
        />
        {/* The near cheek turns into shade. */}
        <path
          d="M300 150 C300 190 280 220 252 250 L236 250 C262 220 280 190 284 150 Z"
          fill={C.coatDeep}
          opacity={0.8}
        />
        {/* The muzzle is a warmer, softer brown. */}
        <path
          d="M94 244 C100 218 128 200 166 200 C204 200 236 216 246 244 C250 262 244 280 238 292 L94 292 C88 276 88 258 94 244 Z"
          fill={C.muzzle}
        />
        <path
          d="M110 230 C124 212 150 206 172 208 C150 214 128 222 116 238 Z"
          fill={C.muzzleLight}
          opacity={0.8}
        />
        {/* Nostrils: slits the camel can close against sand. */}
        <path d="M114 236 C118 230 130 230 136 236 C130 240 120 240 114 236 Z" fill={C.line} />
        <path d="M194 236 C200 230 212 230 216 236 C210 240 200 240 194 236 Z" fill={C.line} />
        {/* The groove between the two halves of the upper lip. */}
        <path
          d="M164 240 C163 248 164 254 164 260"
          fill="none"
          stroke={C.coatDeep}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </Shape>
      <UpperLips />
      <Eye side="left" />
      <Eye side="right" />
      <Halter />
      <Tassels />
    </Part>
  );
}
