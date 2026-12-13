# @shada/camel

The animated camel that greets and talks to visitors at the kiosk.

## Using it

```tsx
import { Camel, type CamelHandle } from "@shada/camel";

const camel = useRef<CamelHandle>(null);
<Camel ref={camel} emotion="happy" isListening={false} isTalking mouthOpen={level} size={860} />;
camel.current?.hop();
```

| Prop          | Type               | Meaning                                                                                     |
| ------------- | ------------------ | ------------------------------------------------------------------------------------------- |
| `emotion`     | `Emotion`          | `idle`, `happy`, `laugh`, `excited`, `curious`, `serious` or `thinking`                     |
| `isListening` | `boolean`          | The visitor is holding the talk button: ears perk forward, the head tilts                   |
| `isTalking`   | `boolean`          | The camel's voice is playing: `mouthOpen` drops the jaw and parts the lips, with light nods |
| `mouthOpen`   | `number`           | 0–100, the voice's loudness; at 0 the lips close fully                                      |
| `size`        | `number \| string` | Rendered height (a number is pixels); defaults to the container's height                    |

The ref has `greet()` (head bob and lip wiggle), `hop()` (a small jump with squash and stretch) and `bow()` (a slow goodbye bow). Triggers asked for while one plays are queued.

Every engine keeps this API. `NEXT_PUBLIC_CAMEL_ENGINE` picks one: `three` renders a realistic 3D camel (see [The 3D camel](#the-3d-camel)); `motion` animates the SVG below in code with Motion; `rive` plays the same camel from a Rive file (see [The Rive camel](#the-rive-camel)). Unset, it is `three` when `NEXT_PUBLIC_CAMEL_MODEL_URL` is set and `motion` otherwise. The 3D and Rive camels show the Motion camel whenever theirs can't load.

## The 3D camel

A realistic dromedary drawn with three.js through React Three Fiber, under a warm studio light (built from light panels, so no download), a golden rim light and a soft contact shadow.

- **Model.** "Golden_ Desert_ Camel 3d model free" by iRahulRajput, CC BY 4.0 (see [ATTRIBUTION.md](ATTRIBUTION.md)). It arrives as one closed, unrigged mesh with painted eyes, so it is prepared once in Blender, headless, by the scripts in `scripts/blender/`: `pnpm build:model <source.glb> <work-dir>` runs them all (about a minute) and writes `camel.glb` (about 2.5 MB, 2048 px textures) and `camel-lite.glb` (about 1.3 MB, 512 px), meshopt-compressed. Model files are never committed: host them (for example in a public Supabase storage bucket) and set `NEXT_PUBLIC_CAMEL_MODEL_URL`, or copy them to `apps/kiosk/public/camel/` for local use.
  - `inspect_and_decimate.py` merges the seams, keeps the head at full detail and thins the body to about 110k triangles.
  - `mouth.py` finds the lip seam (the most concave path between the mouth corners, `seam.py`) and cuts it open, weights the lower jaw, lines the mouth with a dark cavity, lower teeth and a tongue, and adds the shape keys `mouth_open`, `lips_wide`, `upper_lip_lift`, `lip_wobble_left`, `lip_wobble_right` and `chew`.
  - `skeleton.py` adds 30 bones (spine, a five-bone neck, head, jaw, two-bone ears, tail, three-bone legs) and binds them with automatic weights, then sets the jaw and ear weights itself.
  - `eyes.py` adds eyelids textured with the coat around each eye (`blink`, `half_closed`, `happy_squint`) and glossy eye caps that catch the light.
  - `export.py` writes the rigged GLB; `scripts/model/optimise-rigged.mjs` compresses it. `test_mouth.py`, `test_poses.py`, `test_eyes.py` and `render_rig.py` render Workbench check images.
  - Blender's glTF add-on needs numpy; if the Blender install lacks it, unpack a numpy wheel for Blender's Python and point `BLENDER_PYDEPS` at it.
- **Acting.** Every frame, `src/three/rig3d.ts` turns the controller's view and the voice into bone turns, lip and eyelid shapes and stage cues (poses in `src/three/rig3d-poses.ts`), blended over about 300 ms:
  - idle: breathing, neck sway, weight shifts, ear flicks every 2–3 s, a tail swish, a slow chew, blinks every 3–6 s (sometimes double); the body stands at a three-quarter angle but the head and neck turn to look at the visitor, with a brief glance aside now and then;
  - noticing: when a visitor talks or the camel answers, the ears snap forward, it looks at the camera, blinks and its eyes brighten;
  - listening: a head tilt, ears forward, slow blinks, small nods, the camera leaning in;
  - talking: the jaw and `mouth_open` follow the voice's loudness; bright sounds widen and lift the lips (`voiceBrightness`, from `useVoiceShape`'s frequency bands); a lip wobbles on each syllable peak and the head nods on stressed ones; the mouth is shut in silence;
  - emotions: happy (head up, squint, smile, a bob, warmer light), laugh (head back, bursts of an open mouth, squint, ear wiggle, bouncing shoulders, a tiny camera shake), excited (fast nods, a front-leg stomp with a puff of sand, the camera pulling back), curious (a strong tilt and lean towards the page's content, mirrored in Arabic, one ear up, the camera pushing in), serious (still, lips shut, ears back, slow blinks, cooler light), thinking (head up and aside, eyes half closed, a slow chew);
  - greet (ears up, nods, a lip wobble), hop (a bounce and a puff of sand) and bow (a slow bow with the eyes closed).
- **Fallbacks.** No WebGL, a load failure or no model within 10 s shows the Motion camel, which also shows while the model loads. A full model that fails to load tries the lite one first.
- **Offline.** The kiosk's service worker keeps `camel.glb` and `camel-lite.glb` after their first download.
- **Lab.** `/lab/camel` shows the 3D camel above the Motion and Rive camels when 3D is the kiosk's engine, or with `?three`; `?slow=8` runs its clock eight times slower, for frame-by-frame captures on slow machines.

### How it moves

- `src/controller.ts` is a pure state machine: priorities trigger › talking › listening › emotion › idle, each emotion stays at least 1.2 s so faces never flicker, an emotion not re-sent for 6 s returns to idle, and triggers queue (up to 3).
- `src/engine/rig.ts` builds each frame: the emotion pose (blended over about 300 ms), idle life (breathing, blinks every 3–7 s, a slow chew, an ear flick every 4–8 s), talking, triggers and spring-driven tassels that swing after the head. Only transforms change; React does not re-render per frame.
- Timing that looks random comes from an injected seeded source (`CamelRandom` context, `seededRandom`), so tests and recordings are repeatable.
- With `prefers-reduced-motion`, movements are smaller and the hop becomes a nod.
- Leans toward the content mirror on right-to-left pages.

### Lip-sync from audio

`useAudioLevel(stream)` follows the loudness of any `MediaStream` (a microphone, or the AI's voice) with a Web Audio `AnalyserNode` and returns smoothed `mouthOpen` 0–100, with a noise gate. `createFakeSpeech(random)` gives a speech-like pattern for testing without audio.

## Artwork

`<CamelArt />` draws the whole standing camel as layered SVG (viewBox 800 × 900, feet on the ground at y 868), turned about 45° toward the viewer and facing the viewer's left, so the chest faces the visitor and both eyes read. Every animatable part is its own `<g>`:

- `id` and `data-part` are the part's name, `data-pivot` is its joint in viewBox units, and the inline `transform-origin` matches it, so a CSS or Motion rotation turns the part around its joint.
- Groups are nested like a rig: `body` › legs, `tail`, `hump` and `neck-lower` › `neck-upper` › `head` › face parts, `halter` and `tassels` › `tassel-1…3`. The ground `shadow` sits outside the body.
- Each eye has an upper lid that slides down to blink or soften the eye and a lower lid that rises for smiling eyes; the mouth opens by dropping the `jaw` and stretching the dark `mouth` behind the lips.
- "Left" and "right" are as the viewer sees the screen.
- The list of parts and pivots lives in `src/parts.ts` (`CAMEL_PARTS`, `PART_PIVOTS`).

Pass `idPrefix` when more than one camel is on a page, so ids stay unique. Pass `title` to give it an accessible name; without one it is hidden from screen readers.

`assets/camel-layered.svg` is the same artwork as a standalone file with the plain part ids, for building the Rive version. It is generated from the component; after changing the artwork, run:

```bash
pnpm --filter @shada/camel export:svg
```

A test fails if the file is out of date. In development (or on a paired kiosk screen), `/lab/camel` on the kiosk shows both engines side by side, and the artwork at several sizes and on light and dark backgrounds.

## The Rive camel

The same camel, rigged and animated in Rive. Its source is `rive/camel.rml` (Rive Markup Language), edited with the [Rive CLI](https://rive.app/cli):

```bash
rive packages/camel/rive --verify       # compile and report problems
rive packages/camel/rive                # live preview window
rive packages/camel/rive --publish      # write the .riv (needs `rive login`)
```

- **Rig.** The art was imported from `assets/camel-layered.svg` with `rive svg`, keeping the part names. Bones: `neck-lower`, `neck-upper`, `head`, `jaw`, `lower-lip`, `upper-lip-left/right`, `ear-left/right`, `eyelid-left/right`, `brow-left/right`, and a two-bone chain per tassel (cord, then wool) for secondary motion. Each animated part has one zero-offset node per layer (`head@emo`, `head@listen`, `head@talk`, `head@life`, `head@trig`, …), so layers add up the way the Motion engine composes them.
- **State machine `Camel_SM`.** Inputs: `emotion` (number: 0 idle, 1 happy, 2 laugh, 3 excited, 4 curious, 5 serious, 6 thinking), `isListening`, `isTalking`, `mouthOpen` (0–100), and the triggers `greet`, `hop`, `bow`. Layers: idle life (breathing, blinks and ear flicks, tail, tassel sway), a slow chew that pauses while talking, laughing or excited, the emotion, listening ears, the mouth (a blend on `mouthOpen`, only while talking) and the triggers.
- **Component.** `RiveCamel` keeps the same controller as the Motion camel (minimum display time, return to idle, trigger queue) and writes its state into `Camel_SM` each frame, with `mouthOpen` smoothed. The Rive runtime (`@rive-app/react-canvas`) is only downloaded when the `rive` engine is used.
- **Offline and fallback.** The WASM and the `.riv` are served by the kiosk from `apps/kiosk/public/camel/`, never from a CDN. If either is missing, broken or takes longer than 8 s, or the visitor prefers reduced motion, the Motion camel is shown instead.

After publishing a new `.riv` (save it as `assets/camel.riv`) or changing the Rive runtime version, copy the files to the kiosk:

```bash
pnpm --filter @shada/camel sync:rive
```

A test fails if the served WASM doesn't match the installed runtime. `/lab/camel` shows the Motion and Rive camels side by side, driven by the same controls, and says when the Rive one is unavailable.
