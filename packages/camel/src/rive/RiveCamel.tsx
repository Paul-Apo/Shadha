"use client";

import { RuntimeLoader } from "@rive-app/react-canvas";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import type { CamelEngineProps } from "../camel-props.js";
import { MotionCamel } from "../motion/MotionCamel.js";
import { RIVE_ASSETS } from "./assets.js";
import { loadRiveCamel } from "./load.js";
import { RiveStage } from "./RiveStage.js";

/** What RiveCamel is showing: also written to `data-camel-engine` for tests and the lab. */
export type RiveCamelStatus = "loading" | "rive" | "fallback";

type Loaded =
  { status: "loading" } | { status: "rive"; buffer: ArrayBuffer } | { status: "fallback" };

/**
 * The camel drawn by Rive. Until camel.riv and the Rive WASM have loaded, and for
 * good if either fails, it shows the Motion camel instead, so the kiosk always
 * has a camel. Visitors who prefer reduced motion get the Motion camel, whose
 * reduced mode is tuned.
 */
export function RiveCamel(props: CamelEngineProps) {
  const reduced = useReducedMotion() ?? false;
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  const fail = useCallback((error: Error) => {
    console.warn(`Rive camel unavailable, using the Motion camel: ${error.message}`);
    setLoaded({ status: "fallback" });
  }, []);

  useEffect(() => {
    if (reduced) return;
    let live = true;
    loadRiveCamel({ assets: RIVE_ASSETS, runtime: RuntimeLoader }).then(
      (buffer) => live && setLoaded({ status: "rive", buffer }),
      (error: unknown) => live && fail(error instanceof Error ? error : new Error(String(error))),
    );
    return () => {
      live = false;
    };
  }, [reduced, fail]);

  const status: RiveCamelStatus = reduced ? "fallback" : loaded.status;
  return (
    <div data-camel-engine={status} style={{ display: "contents" }}>
      {loaded.status === "rive" && !reduced ? (
        <RiveStage {...props} buffer={loaded.buffer} onFail={fail} />
      ) : (
        <MotionCamel {...props} />
      )}
    </div>
  );
}

export default RiveCamel;
