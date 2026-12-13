"use client";

import { Canvas } from "@react-three/fiber";
import {
  Component,
  useImperativeHandle,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import type { CamelEngineProps, CamelHandle } from "../camel-props.js";
import { MotionCamel } from "../motion/MotionCamel.js";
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
/** Longer than this and the 2D camel stays. */
const LOAD_TIMEOUT_MS = 10_000;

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

export type ThreeCamelStatus = "loading" | "ready" | "fallback";

/**
 * The 3D camel. The 2D Motion camel shows while the model loads and stays if WebGL is missing,
 * the model fails, or it takes longer than 10 s. Same props and handle as every engine.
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
  const reduced = useReducedMotion() ?? false;
  const dir = usePageDirection();
  const [status, setStatus] = useState<ThreeCamelStatus>("loading");
  const [url, setUrl] = useState(QUALITY === "low" ? liteUrl(MODEL_URL) : MODEL_URL);
  const statusRef = useRef(status);
  statusRef.current = status;

  const update = useCallback(
    (next: ThreeCamelStatus) => {
      setStatus(next);
      onStatus?.(next);
    },
    [onStatus],
  );

  useEffect(() => {
    if (!webglAvailable()) {
      update("fallback");
      return;
    }
    const timer = setTimeout(() => {
      if (statusRef.current === "loading") update("fallback");
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [update]);

  const failed = useCallback(() => {
    // The full model failed: try the small one once, then stay 2D.
    if (url !== liteUrl(MODEL_URL)) setUrl(liteUrl(MODEL_URL));
    else update("fallback");
  }, [url, update]);
  const ready = useCallback(() => update("ready"), [update]);

  // The 3D camel frames itself to its box, so it fills the stage rather than the 2D artwork's shape.
  const height = typeof size === "number" ? size : "100%";
  const { emotion, isListening, isTalking, mouthOpen, voiceBrightness, ref } = props;
  // One handle for the page, forwarded to whichever camel is showing.
  const sceneHandle = useRef<CamelHandle>(null);
  const flatHandle = useRef<CamelHandle>(null);
  const showing = () => (statusRef.current === "ready" ? sceneHandle : flatHandle).current;
  useImperativeHandle(
    ref,
    () => ({
      greet: () => showing()?.greet(),
      hop: () => showing()?.hop(),
      bow: () => showing()?.bow(),
    }),
    [],
  );
  const flat = <MotionCamel {...props} ref={flatHandle} />;
  if (status === "fallback") return flat;

  return (
    <div
      style={{ position: "relative", height, width: "100%" }}
      data-camel-engine="three"
      data-camel-status={status}
    >
      {status !== "ready" && (
        <div style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "center" }}>
          {flat}
        </div>
      )}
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
                dir={dir}
                random={random}
                reducedMotion={reduced}
                quality={QUALITY}
                timeScale={props.timeScale}
                onReady={ready}
                handle={sceneHandle}
              />
            </Suspense>
          </Canvas>
        </SceneBoundary>
      </div>
    </div>
  );
}
