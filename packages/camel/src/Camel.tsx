"use client";

import type { CamelEngineProps } from "./camel-props.js";
import { resolveEngine } from "./engine-choice.js";
import { MotionCamel } from "./motion/MotionCamel.js";

// Inlined by Next.js at build time; falls back to the Motion engine.
const ENGINE = resolveEngine(
  typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_CAMEL_ENGINE,
);

/**
 * The animated camel. `<Camel emotion isListening isTalking mouthOpen size? ref />`;
 * the ref exposes greet(), hop() and bow(). The same API is kept by every engine.
 */
export function Camel(props: CamelEngineProps) {
  switch (ENGINE) {
    case "motion":
    case "rive":
      return <MotionCamel {...props} />;
  }
}
