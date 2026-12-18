# @shada/camel

The animated camel that greets and talks to visitors at the kiosk.

## Using it

```tsx
import { Camel, type CamelHandle } from "@shada/camel";

const camel = useRef<CamelHandle>(null);
<Camel ref={camel} emotion="happy" isListening={false} isTalking mouthOpen={level} size={860} />;
camel.current?.hop();
```

| Prop          | Type               | Meaning                                                                                                                                                     |
| ------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `emotion`     | `Emotion`          | `idle`, `happy`, `laugh`, `excited`, `curious`, `serious` or `thinking`                                                                                     |
| `isListening` | `boolean`          | The visitor is holding the talk button: ears perk forward, the head tilts                                                                                   |
| `isTalking`   | `boolean`          | The camel's voice is playing: `mouthOpen` drops the jaw and parts the lips, with light nods                                                                 |
| `mouthOpen`   | `number`           | 0–100, the voice's loudness; at 0 the lips close fully                                                                                                      |
| `size`        | `number \| string` | Rendered height (a number is pixels); defaults to the container's height                                                                                    |
| `lookAt`      | `{ x, y }?`        | Optional: where the visitor is on screen, -1 to 1 (x left→right, y bottom→top). The head turns to follow, smoothed and limited; absent means straight ahead |

The ref has `greet()` (head bob and lip wiggle), `hop()` (a small jump with a puff of sand) and `bow()` (a slow goodbye bow). Triggers asked for while one plays are queued. `notice()` snaps the ears forward with a quick blink, on top of whatever is playing (the kiosk calls it when the camera sees someone stop).

`NEXT_PUBLIC_CAMEL_ENGINE=none` leaves the camel's stage empty; the browser tests use it, since headless Chrome draws WebGL in software.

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
  - idle: breathing, neck sway, weight shifts, ear flicks every 2–3 s, a tail swish, a slow chew, blinks every 3–6 s (sometimes double); its body turns 30 degrees while the head faces the visitor, with a brief glance aside now and then;
  - noticing: when a visitor talks or the camel answers, the ears snap forward, it looks at the camera, blinks and its eyes brighten;
  - listening: a head tilt, ears forward, slow blinks, small nods, the camera leaning in;
  - talking: the jaw and `mouth_open` follow the voice's loudness; bright sounds widen and lift the lips (`voiceBrightness`, from `useVoiceShape`'s frequency bands); a lip wobbles on each syllable peak and the head nods on stressed ones; the mouth is shut in silence;
  - emotions: happy (head up, squint, smile, a bob, warmer light), laugh (head back, bursts of an open mouth, squint, ear wiggle, bouncing shoulders, a tiny camera shake), excited (fast nods, a front-leg stomp with a puff of sand, the camera pulling back), curious (a strong tilt and lean towards the page's content, mirrored in Arabic, one ear up, the camera pushing in), serious (still, lips shut, ears back, slow blinks, cooler light), thinking (head up and aside, eyes half closed, a slow chew);
  - greet (ears up, nods, a lip wobble), hop (a bounce and a puff of sand) and bow (a slow bow with the eyes closed).
- **Loading.** The stage stays empty while the model loads, then the camel fades in; there is no stand-in. A full model that fails to load tries the lite one; if WebGL is missing or neither model loads, the stage stays empty and the kiosk carries on.
- **Offline.** The kiosk's service worker keeps `camel.glb` and `camel-lite.glb` after their first download.
- **Lab.** `/lab/camel` (paired screens only) shows the camel with every emotion, state and trigger, the mouth slider, fake speech and a microphone lip-sync test; `?slow=8` runs its clock eight times slower, for frame-by-frame captures on slow machines.

### How it moves

- `src/controller.ts` is a pure state machine: priorities trigger › talking › listening › emotion › idle, each emotion stays at least 1.2 s so faces never flicker, an emotion not re-sent for 6 s returns to idle, and triggers queue (up to 3).
- Timing that looks random comes from an injected seeded source (`CamelRandom` context, `seededRandom`), so tests and recordings are repeatable.
- With `prefers-reduced-motion`, movements are smaller and the hop becomes a nod.
- Leans toward the content mirror on right-to-left pages.

### Lip-sync from audio

`useAudioLevel(stream)` follows the loudness of any `MediaStream` (a microphone, or the AI's voice) with a Web Audio `AnalyserNode` and returns smoothed `mouthOpen` 0–100, with a noise gate. `useVoiceShape(stream)` adds `brightness` 0–1 from the voice's frequency bands, which widens and lifts the lips on bright sounds. `createFakeSpeech(random)` gives a speech-like pattern for testing without audio.
