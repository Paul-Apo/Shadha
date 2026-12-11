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
