import type { Emotion } from "@shada/shared";

export { CamelArt, type CamelArtProps } from "./CamelArt.js";
export { CAMEL_PARTS, CAMEL_VIEWBOX, PART_PIVOTS, TASSEL_PARTS, type CamelPart } from "./parts.js";

/** Everything the kiosk tells the camel about the current moment. */
export interface CamelProps {
  /** The camel's current emotion. */
  emotion: Emotion;
  /** True while the visitor is holding the talk button. */
  isListening: boolean;
  /** True while the camel's voice is playing. */
  isTalking: boolean;
  /** How far the mouth is open, from 0 (closed) to 100 (wide), driven by the voice's volume. */
  mouthOpen: number;
}
