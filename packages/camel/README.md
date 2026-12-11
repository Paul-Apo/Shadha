# @shada/camel

The animated camel that greets and talks to visitors at the kiosk.

The kiosk drives the camel through four props (`CamelProps`):

| Prop          | Type      | Meaning                                                                 |
| ------------- | --------- | ----------------------------------------------------------------------- |
| `emotion`     | `Emotion` | `idle`, `happy`, `laugh`, `excited`, `curious`, `serious` or `thinking` |
| `isListening` | `boolean` | The visitor is holding the talk button                                  |
| `isTalking`   | `boolean` | The camel's voice is playing                                            |
| `mouthOpen`   | `number`  | 0–100, follows the volume of the voice for lip sync                     |

The animation itself is not built yet. It will be a Rive animation, with an SVG version animated in code as a fallback, both behind the same React component.

## Artwork

`<CamelArt />` draws the camel as layered SVG (viewBox 600 × 800, framed from mid-body up). Every animatable part is its own `<g>`:

- `id` and `data-part` are the part's name, `data-pivot` is its joint in viewBox units, and the inline `transform-origin` matches it, so a CSS or Motion rotation turns the part around its joint.
- Groups are nested like a rig: `body` › `neck-lower` › `neck-upper` › `head` › face parts, `halter` and `tassels` › `tassel-1…3`.
- "Left" and "right" are as the viewer sees the screen.
- The list of parts and pivots lives in `src/parts.ts` (`CAMEL_PARTS`, `PART_PIVOTS`).

Pass `idPrefix` when more than one camel is on a page, so ids stay unique. Pass `title` to give it an accessible name; without one it is hidden from screen readers.

`assets/camel-layered.svg` is the same artwork as a standalone file with the plain part ids, for building the Rive version. It is generated from the component; after changing the artwork, run:

```bash
pnpm --filter @shada/camel export:svg
```

A test fails if the file is out of date. In development (or on a paired kiosk screen), `/lab/camel` on the kiosk shows the artwork at several sizes and on light and dark backgrounds.
