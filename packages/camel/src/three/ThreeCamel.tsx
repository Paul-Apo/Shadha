"use client";

import { Canvas } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { CamelEngineProps } from "../camel-props.js";
import { CamelRandom } from "../random-context.js";
import { CamelScene } from "./CamelScene.js";

/** Where the model is served from. Inlined by Next.js at build time. */
const MODEL_URL =
  (typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_CAMEL_MODEL_URL) ||
  "/camel/camel.glb";
const QUALITY: "high" | "low" =
  (typeof process === "undefined" ? undefined : process.env.NEXT_PUBLIC_CAMEL_QUALITY) === "low"
    ? "low"
    : "high";

/** The low-quality model sits next to the full one: camel.glb → camel-lite.glb. */
export function liteUrl(url: string): string {
  return url.replace(/(\.glb)(\?.*)?$/, "-lite$1$2");
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return reduced;
}

function usePageDirection(): 1 | -1 {
  const [dir, setDir] = useState<1 | -1>(1);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setDir(getComputedStyle(root).direction === "rtl" ? -1 : 1);
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["dir"] });
    return () => observer.disconnect();
  }, []);
  return dir;
}

export type ThreeCamelStatus = "loading" | "ready" | "failed";

/**
 * The 3D camel. Its stage stays empty while the model loads, and the camel fades in when ready.
 * If WebGL is missing or neither model loads, the stage stays empty and the kiosk carries on.
 */
export default function ThreeCamel(
  props: CamelEngineProps & {
    onStatus?: (s: ThreeCamelStatus) => void;
    /** Slows the camel's clock, for frame-by-frame captures (the lab's ?slow=). */
    timeScale?: number;
  },
) {
  const { size, onStatus } = props;
  const random = useContext(CamelRandom);
  const reduced = useReducedMotion();
  const dir = usePageDirection();
  const [status, setStatus] = useState<ThreeCamelStatus>("loading");
  const [url, setUrl] = useState(QUALITY === "low" ? liteUrl(MODEL_URL) : MODEL_URL);

  const update = useCallback(
    (next: ThreeCamelStatus) => {
      setStatus(next);
      onStatus?.(next);
      if (next === "failed")
        console.warn("The 3D camel could not be shown (no WebGL or no model).");
    },
    [onStatus],
  );

  useEffect(() => {
    if (!webglAvailable()) update("failed");
  }, [update]);

  const failed = useCallback(() => {
    // The full model failed: try the small one once, then give up.
    if (url !== liteUrl(MODEL_URL)) setUrl(liteUrl(MODEL_URL));
    else update("failed");
  }, [url, update]);
  const ready = useCallback(() => update("ready"), [update]);

  // The camel frames itself to its box.
  const height = typeof size === "number" ? size : "100%";
  const { emotion, isListening, isTalking, mouthOpen, voiceBrightness, lookAt, ref } = props;
  if (status === "failed") return null;

  return (
    <div
      style={{ position: "relative", height, width: "100%" }}
      data-camel-engine="three"
      data-camel-status={status}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: status === "ready" ? 1 : 0,
          transition: "opacity 600ms ease",
        }}
      >
        <SceneBoundary key={url} onError={failed}>
          <Canvas
            dpr={QUALITY === "high" ? [1, 2] : 1}
            gl={{ antialias: QUALITY === "high", alpha: true, powerPreference: "high-performance" }}
            camera={{ fov: 28, near: 0.1, far: 50 }}
            frameloop="always"
            aria-label="The camel guide"
            role="img"
          >
            <Suspense fallback={null}>
              <CamelScene
                url={url}
                emotion={emotion}
                isListening={isListening}
                isTalking={isTalking}
                mouthOpen={mouthOpen}
                voiceBrightness={voiceBrightness}
                lookAt={lookAt}
                dir={dir}
                random={random}
                reducedMotion={reduced}
                quality={QUALITY}
                timeScale={props.timeScale}
                onReady={ready}
                handle={ref}
              />
            </Suspense>
          </Canvas>
        </SceneBoundary>
      </div>
    </div>
  );
}
