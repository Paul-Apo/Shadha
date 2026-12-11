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

Every engine keeps this API. `NEXT_PUBLIC_CAMEL_ENGINE` picks one: `motion` (the default) animates the SVG below in code with Motion; `rive` is reserved for the Rive camel and falls back to `motion` until it exists.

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

A test fails if the file is out of date. In development (or on a paired kiosk screen), `/lab/camel` on the kiosk shows the artwork at several sizes and on light and dark backgrounds.
