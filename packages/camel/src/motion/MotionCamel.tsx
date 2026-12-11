"use client";

import { MotionValue, useAnimationFrame, useReducedMotion } from "motion/react";
import { useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CamelArt } from "../CamelArt.js";
import { PartMotion, type PartTransforms } from "../art/Part.js";
import type { CamelEngineProps } from "../camel-props.js";
import { createController, type ControllerView } from "../controller.js";
import { toSvgTransform } from "../engine/pose.js";
import { createRig } from "../engine/rig.js";
import { CAMEL_PARTS, CAMEL_VIEWBOX } from "../parts.js";
import { CamelRandom } from "../random-context.js";

function useTransforms(): PartTransforms {
  const [transforms] = useState(
    () =>
      Object.fromEntries(
        CAMEL_PARTS.map((p) => [p, new MotionValue("")]),
      ) as unknown as PartTransforms,
  );
  return transforms;
}

/** Text direction of the page, kept up to date, so leans point toward the content. */
function useDirection(): { current: 1 | -1 } {
  const dir = useRef<1 | -1>(1);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      dir.current = getComputedStyle(root).direction === "rtl" ? -1 : 1;
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["dir"] });
    return () => observer.disconnect();
  }, []);
  return dir;
}

/** The camel animated in code with Motion: transforms only, no React renders per frame. */
export function MotionCamel({
  emotion,
  isListening,
  isTalking,
  mouthOpen,
  size,
  ref,
}: CamelEngineProps) {
  const random = useContext(CamelRandom);
  const reduced = useReducedMotion() ?? false;
  const transforms = useTransforms();
  const dir = useDirection();
  const [controller] = useState(() => createController(0));
  const rig = useRef(createRig({ random, reducedMotion: reduced }));
  const props = useRef({ mouthOpen });
  const lastTime = useRef<number | null>(null);
  const viewRef = useRef<ControllerView | null>(null);
  props.current.mouthOpen = mouthOpen;

  useEffect(() => {
    rig.current = createRig({ random, reducedMotion: reduced });
  }, [random, reduced]);

  const now = () => performance.now();
  useEffect(() => void controller.send({ type: "emotion", emotion }, now()), [controller, emotion]);
  useEffect(
    () => void controller.send({ type: "listening", value: isListening }, now()),
    [controller, isListening],
  );
  useEffect(
    () => void controller.send({ type: "talking", value: isTalking }, now()),
    [controller, isTalking],
  );

  useImperativeHandle(
    ref,
    () => ({
      greet: () => void controller.send({ type: "trigger", trigger: "greet" }, now()),
      hop: () => void controller.send({ type: "trigger", trigger: "hop" }, now()),
      bow: () => void controller.send({ type: "trigger", trigger: "bow" }, now()),
    }),
    [controller],
  );

  useAnimationFrame((time) => {
    const t = now();
    const dt = lastTime.current === null ? 16 : time - lastTime.current;
    lastTime.current = time;
    const view = controller.send({ type: "tick" }, t);
    viewRef.current = view;
    const pose = rig.current.frame(
      { view, mouthOpen: props.current.mouthOpen, dir: dir.current },
      t,
      dt,
    );
    for (const part of CAMEL_PARTS) {
      const next = toSvgTransform(pose[part]);
      const value = transforms[part];
      if (value.get() !== next) value.set(next);
    }
  });

  const height = size ?? "100%";
  return (
    <PartMotion.Provider value={transforms}>
      <CamelArt
        title="The camel guide"
        style={{
          height,
          width: "auto",
          aspectRatio: `${CAMEL_VIEWBOX.width} / ${CAMEL_VIEWBOX.height}`,
          display: "block",
        }}
      />
    </PartMotion.Provider>
  );
}
