"use client";

import { lazy, Suspense } from "react";
import type { CamelEngineProps } from "./camel-props.js";

/**
 * NEXT_PUBLIC_CAMEL_ENGINE=none leaves the camel's stage empty: for browser tests, since headless
 * Chrome draws WebGL in software at a frame or two a second. Inlined by Next.js at build time.
 */
const OFF =
  (typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_CAMEL_ENGINE)
    ?.trim()
    .toLowerCase() === "none";

// three.js and the model are only downloaded in the browser, after the page itself.
const LazyThreeCamel = lazy(() => import("./three/ThreeCamel.js"));

/** The 3D camel, always on: the lab uses it to review the camel even where the kiosk's is off. */
export function ThreeCamelEngine(props: CamelEngineProps & { timeScale?: number }) {
  return (
    <Suspense fallback={null}>
      <LazyThreeCamel {...props} />
    </Suspense>
  );
}

/**
 * The animated 3D camel. `<Camel emotion isListening isTalking mouthOpen size? ref />`; the ref
 * exposes greet(), hop() and bow(). The stage stays empty until the model is ready, then the camel
 * fades in.
 */
export function Camel(props: CamelEngineProps) {
  return OFF ? null : <ThreeCamelEngine {...props} />;
}
