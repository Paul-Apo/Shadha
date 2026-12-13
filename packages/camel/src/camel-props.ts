import type { Emotion } from "@shada/shared";
import type { Ref } from "react";

/** Everything the kiosk tells the camel about the current moment. */
export interface CamelProps {
  /** The camel's current emotion. Re-send it to hold it; otherwise it returns to idle after about 6 s. */
  emotion: Emotion;
  /** True while the visitor is holding the talk button. */
  isListening: boolean;
  /** True while the camel's voice is playing. */
  isTalking: boolean;
  /** How far the mouth is open, from 0 (closed) to 100 (wide), driven by the voice's volume. */
  mouthOpen: number;
  /**
   * Optional: how bright the voice sounds, 0–1 (see useVoiceShape). The 3D camel widens and lifts
   * its lips on bright sounds; other engines ignore it.
   */
  voiceBrightness?: number;
  /** Rendered height (a number is pixels). Defaults to filling its container's height. */
  size?: number | string;
}

/** One-shot moves, played in order if several are asked for at once. */
export interface CamelHandle {
  /** Head bob and lip wiggle, at the start of a visit. */
  greet(): void;
  /** A small jump, when something is added to the basket. */
  hop(): void;
  /** A slow goodbye bow, at checkout and reset. */
  bow(): void;
}

export interface CamelEngineProps extends CamelProps {
  ref?: Ref<CamelHandle>;
}
