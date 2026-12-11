import { C } from "./palette.js";
import { Part } from "./Part.js";
import { Shape } from "./Shape.js";
import { Halter, Tassels } from "./Halter.js";

// Three-quarter head facing the viewer's left: domed skull, heavy brow, long face, broad muzzle.
const HEAD =
  "M262 118 C298 108 330 128 336 160 C340 186 332 212 318 232 C304 250 286 258 268 262 C236 268 200 278 172 288 C152 295 134 300 120 298 C102 296 92 282 94 266 C96 250 108 238 124 230 C150 214 172 180 186 152 C198 128 232 114 262 118 Z";

const JAW =
  // The chin runs forward under the lower lip, so the lip stays attached when the jaw drops.
  "M320 226 C326 258 306 284 278 296 C246 310 206 318 176 322 C160 330 140 332 132 324 C124 316 128 302 138 298 C150 294 158 292 166 288 C200 278 236 266 268 256 C290 248 306 238 320 226 Z";

function Ear({ side }: { side: "left" | "right" }) {
  const far = side === "left";
  const outer = far
    ? "M295 127 C291 114 293 102 302 97 C312 101 315 114 311 127 Z"
    : "M317 140 C317 124 326 111 339 109 C348 117 345 133 333 145 Z";
  const inner = far
    ? "M299 122 C297 112 298 105 303 102 C308 106 309 114 307 122 Z"
    : "M322 136 C323 125 329 117 337 115 C341 123 338 132 331 139 Z";
  return (
    <Part name={far ? "ear-left" : "ear-right"}>
      <Shape
        id={`ear-${side}`}
        d={outer}
        fill={far ? C.coatDeep : C.coat}
        rim={far ? undefined : "M317 140 C317 124 326 111 339 109"}
      >
        <path d={inner} fill={C.innerEar} opacity={far ? 0.6 : 1} />
      </Shape>
    </Part>
  );
}

interface EyeGeometry {
  almond: string;
  iris: [number, number, number];
  lid: string;
  lashes: string[];
  brow: string;
  socket: string;
}

const EYES: Record<"left" | "right", EyeGeometry> = {
  // The far eye peeks past the brow, small and foreshortened.
  left: {
    almond: "M199 154 C202 146 212 144 217 150 C214 158 204 160 199 154 Z",
    iris: [208, 152, 5],
    lid: "M197 155 C200 142 214 139 219 149 C212 145 204 146 197 155 Z",
    lashes: ["M200 150 C196 147 194 143 194 139"],
    brow: "M194 146 C200 136 214 133 222 141 C214 139 202 140 194 146 Z",
    socket: "M194 156 C196 142 216 136 224 150 C220 164 200 168 194 156 Z",
  },
  // The near eye: large, hooded, with long lashes sweeping forward.
  right: {
    almond: "M218 176 C224 162 248 158 258 168 C254 182 230 188 218 176 Z",
    iris: [239, 172, 9.5],
    lid: "M214 177 C220 153 254 147 262 166 C250 160 228 162 214 177 Z",
    lashes: [
      "M218 172 C211 169 206 163 204 156",
      "M223 166 C218 160 216 153 217 146",
      "M231 162 C229 155 229 149 232 142",
      "M240 160 C241 153 244 148 248 143",
    ],
    brow: "M208 160 C218 138 258 132 274 150 C258 145 230 147 208 160 Z",
    socket: "M210 180 C214 152 260 144 270 168 C266 192 224 198 210 180 Z",
  },
};

function Eye({ side }: { side: "left" | "right" }) {
  const g = EYES[side];
  const [cx, cy, r] = g.iris;
  return (
    <>
      <path d={g.socket} fill={C.coatDeep} opacity={0.6} />
      <Part name={`eye-${side}`}>
        <Shape id={`eye-${side}`} d={g.almond} fill={C.eyeWhite} strokeWidth={2}>
          <Part name={`pupil-${side}`}>
            <circle cx={cx} cy={cy} r={r} fill={C.iris} />
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={C.irisRing}
              strokeWidth={r * 0.3}
              opacity={0.85}
            />
            <circle cx={cx} cy={cy} r={r * 0.55} fill={C.pupil} />
            <circle cx={cx - r * 0.35} cy={cy - r * 0.4} r={r * 0.3} fill={C.glint} />
            <circle
              cx={cx + r * 0.38}
              cy={cy + r * 0.32}
              r={r * 0.13}
              fill={C.glint}
              opacity={0.8}
            />
          </Part>
          {/* The lid's shadow across the top of the eye. */}
          <path d={g.lid} fill={C.pupil} opacity={0.25} transform={`translate(0 ${r * 0.35})`} />
        </Shape>
      </Part>
      <Part name={`eyelid-${side}`}>
        <path d={g.lid} fill={C.coatMid} stroke={C.line} strokeWidth={2} strokeLinejoin="round" />
        {g.lashes.map((d) => (
          <path key={d} d={d} fill="none" stroke={C.line} strokeWidth={2.2} strokeLinecap="round" />
        ))}
      </Part>
      <Part name={`brow-${side}`}>
        <path d={g.brow} fill={C.coatGlow} opacity={0.75} />
      </Part>
    </>
  );
}

function Mouth() {
  return (
    <>
      {/* Seen only when the jaw drops. */}
      <path
        d="M108 284 C150 284 226 266 292 232 L296 282 C248 304 204 314 168 318 C150 320 130 318 112 310 Z"
        fill={C.mouth}
      />
      <Part name="jaw">
        <Shape id="jaw" d={JAW} fill={C.coat}>
          {/* The round cheek muscle catches the light. */}
          <path
            d="M252 276 C270 262 296 252 314 240 C316 262 300 280 276 290 C266 286 258 282 252 276 Z"
            fill={C.coatMid}
          />
          <path
            d="M176 320 C166 316 164 306 170 298 C200 292 240 280 268 262 L274 276 C244 294 206 306 186 310 C180 312 176 316 176 320 Z"
            fill={C.muzzle}
          />
          <path
            d="M320 226 C326 258 306 284 278 296 L270 286 C296 270 314 250 320 226 Z"
            fill={C.coatDeep}
          />
        </Shape>
        <Part name="lower-lip">
          <Shape
            id="lower-lip"
            d="M128 314 C126 332 140 346 158 344 C174 342 180 328 170 316 C156 320 140 320 128 314 Z"
            fill={C.muzzle}
          >
            <path
              d="M132 318 C140 322 152 324 166 322 C156 328 142 328 132 324 Z"
              fill={C.muzzleLight}
              opacity={0.7}
            />
            <path
              d="M130 332 C138 344 158 348 174 334 L178 350 L126 350 Z"
              fill={C.coatDeep}
              opacity={0.5}
            />
          </Shape>
        </Part>
      </Part>
    </>
  );
}

function Lips() {
  return (
    <>
      <Part name="upper-lip-left">
        <Shape
          id="upper-lip-left"
          d="M98 272 C86 284 86 304 98 312 C110 320 124 312 124 300 C124 288 112 278 98 272 Z"
          fill={C.muzzle}
        >
          <path d="M94 284 C96 276 104 274 112 280 C104 282 98 286 94 294 Z" fill={C.muzzleLight} />
          <path
            d="M88 302 C96 314 112 318 124 308 L124 322 L88 322 Z"
            fill={C.coatDeep}
            opacity={0.45}
          />
        </Shape>
      </Part>
      <Part name="upper-lip-right">
        <Shape
          id="upper-lip-right"
          d="M118 288 C112 304 122 320 140 321 C158 322 164 306 156 294 C148 284 132 283 118 288 Z"
          fill={C.muzzle}
        >
          <path
            d="M122 292 C130 286 142 288 150 294 C140 292 130 294 122 302 Z"
            fill={C.muzzleLight}
          />
          <path
            d="M116 308 C124 320 146 324 162 310 L162 326 L116 326 Z"
            fill={C.coatDeep}
            opacity={0.45}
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
      <Mouth />
      <Shape
        id="head"
        d={HEAD}
        fill={C.coat}
        rim="M124 230 C150 214 172 180 186 152 C198 128 232 114 262 118 C290 112 318 124 330 146"
      >
        {/* Light along the bridge of the nose and the dome of the skull. */}
        <path
          d="M124 230 C150 214 172 180 186 152 C198 128 232 114 262 118 C246 132 228 150 214 168 C190 196 164 222 140 244 Z"
          fill={C.coatWarm}
        />
        <path
          d="M250 124 C270 116 296 118 314 132 C292 128 270 132 254 142 Z"
          fill={C.coatGlow}
          opacity={0.65}
        />
        <path
          d="M150 220 C166 206 180 190 192 172 C186 192 174 208 160 226 Z"
          fill={C.coatGlow}
          opacity={0.6}
        />
        {/* The muzzle is a warmer, softer brown. */}
        <path
          d="M90 300 C88 262 106 236 132 226 C150 244 166 270 178 290 C150 302 118 310 90 300 Z"
          fill={C.muzzle}
        />
        <path
          d="M100 258 C108 244 120 236 132 232 C124 246 118 258 116 272 Z"
          fill={C.muzzleLight}
          opacity={0.85}
        />
        {/* Shade at the back of the skull and under the cheek. */}
        <path
          d="M336 150 C342 192 330 222 314 238 C298 254 280 260 262 264 L256 252 C288 236 310 210 318 180 C322 168 328 158 336 150 Z"
          fill={C.coatDeep}
        />
        {/* Nostril slit. */}
        <path
          d="M104 254 C110 246 120 244 126 250"
          fill="none"
          stroke={C.line}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <path
          d="M108 258 C113 254 119 253 123 256"
          fill="none"
          stroke={C.coatGlow}
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity={0.6}
        />
      </Shape>
      <Ear side="right" />
      <Lips />
      <Eye side="left" />
      <Eye side="right" />
      <Halter />
      <Tassels />
    </Part>
  );
}
