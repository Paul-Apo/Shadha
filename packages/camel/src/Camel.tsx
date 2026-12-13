"use client";

import { lazy, Suspense } from "react";
import type { CamelEngineProps } from "./camel-props.js";
import { resolveEngine } from "./engine-choice.js";
import { MotionCamel } from "./motion/MotionCamel.js";

// Inlined by Next.js at build time.
const ENGINE = resolveEngine(
  typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_CAMEL_ENGINE,
  typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_CAMEL_MODEL_URL,
);

/** The engine this build uses for the camel. */
export const CAMEL_ENGINE = ENGINE;

// three.js and the model are only downloaded when the 3D engine is used.
const LazyThreeCamel = lazy(() => import("./three/ThreeCamel.js"));

/** The 3D camel, loaded on demand; the Motion camel stands in until it is ready. */
export function ThreeCamelEngine(props: CamelEngineProps & { timeScale?: number }) {
  return (
    <Suspense fallback={<MotionCamel {...props} />}>
      <LazyThreeCamel {...props} />
    </Suspense>
  );
}

// The Rive runtime is only downloaded when the Rive engine is used.
const LazyRiveCamel = lazy(() => import("./rive/RiveCamel.js"));

/** The Rive camel, loaded on demand; the Motion camel stands in until it is ready. */
export function RiveCamelEngine(props: CamelEngineProps) {
  return (
    <Suspense fallback={<MotionCamel {...props} />}>
      <LazyRiveCamel {...props} />
    </Suspense>
  );
}

/**
 * The animated camel. `<Camel emotion isListening isTalking mouthOpen size? ref />`;
 * the ref exposes greet(), hop() and bow(). The same API is kept by every engine,
 * chosen with NEXT_PUBLIC_CAMEL_ENGINE (three, motion or rive). Unset, it is three when
 * NEXT_PUBLIC_CAMEL_MODEL_URL is set and motion otherwise.
 */
export function Camel(props: CamelEngineProps) {
  switch (ENGINE) {
    case "motion":
      return <MotionCamel {...props} />;
    case "rive":
      return <RiveCamelEngine {...props} />;
    case "three":
      return <ThreeCamelEngine {...props} />;
  }
}
