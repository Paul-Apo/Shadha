"use client";

import { Fit, Layout, useRive, type StateMachineInput } from "@rive-app/react-canvas";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { CamelEngineProps } from "../camel-props.js";
import { createController, TRIGGERS, type Trigger } from "../controller.js";
import { CAMEL_VIEWBOX } from "../parts.js";
import { emotionInput, INPUTS, smoothMouth, STATE_MACHINE, TRIGGER_INPUTS } from "./inputs.js";

export interface RiveStageProps extends CamelEngineProps {
  /** The loaded camel.riv. */
  buffer: ArrayBuffer;
  /** Called if the file loads but cannot be played, so the caller can fall back. */
  onFail: (error: Error) => void;
}

type Inputs = {
  emotion: StateMachineInput;
  isListening: StateMachineInput;
  isTalking: StateMachineInput;
  mouthOpen: StateMachineInput;
  triggers: Record<Trigger, StateMachineInput>;
};

function findInputs(list: StateMachineInput[] | undefined): Inputs | null {
  const byName = new Map((list ?? []).map((i) => [i.name, i]));
  const get = (name: string) => byName.get(name);
  const emotion = get(INPUTS.emotion);
  const isListening = get(INPUTS.isListening);
  const isTalking = get(INPUTS.isTalking);
  const mouthOpen = get(INPUTS.mouthOpen);
  const triggers = Object.fromEntries(TRIGGERS.map((t) => [t, get(TRIGGER_INPUTS[t])]));
  if (!emotion || !isListening || !isTalking || !mouthOpen) return null;
  if (TRIGGERS.some((t) => !triggers[t])) return null;
  return { emotion, isListening, isTalking, mouthOpen, triggers: triggers as Inputs["triggers"] };
}

/** The camel drawn by the Rive runtime from camel.riv, driven through Camel_SM. */
export function RiveStage({
  buffer,
  onFail,
  emotion,
  isListening,
  isTalking,
  mouthOpen,
  size,
  ref,
}: RiveStageProps) {
  const [controller] = useState(() => createController(0));
  const target = useRef(mouthOpen);
  target.current = mouthOpen;

  const { rive, RiveComponent } = useRive({
    buffer,
    stateMachines: STATE_MACHINE,
    autoplay: true,
    layout: new Layout({ fit: Fit.Contain }),
    onLoadError: () => onFail(new Error("camel.riv could not be played")),
  });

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

  // Each frame: let the controller decide what shows, then hand it to Camel_SM.
  useEffect(() => {
    if (!rive) return;
    const inputs = findInputs(rive.stateMachineInputs(STATE_MACHINE));
    if (!inputs) {
      onFail(new Error(`camel.riv has no complete ${STATE_MACHINE}`));
      return;
    }
    let frame = 0;
    let last = now();
    let mouth = 0;
    let firedAt: number | null = null;
    const step = () => {
      const t = now();
      const dt = t - last;
      last = t;
      const view = controller.send({ type: "tick" }, t);
      const active = controller.state.active;
      if (active && active.startedAt !== firedAt) {
        firedAt = active.startedAt;
        inputs.triggers[active.trigger].fire();
      }
      inputs.emotion.value = emotionInput(view.emotion);
      inputs.isListening.value = view.listening;
      inputs.isTalking.value = view.talking;
      mouth = smoothMouth(mouth, view.talking ? target.current : 0, dt);
      inputs.mouthOpen.value = mouth;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [rive, controller, onFail]);

  return (
    <div
      role="img"
      aria-label="The camel guide"
      style={{
        height: size ?? "100%",
        width: "auto",
        aspectRatio: `${CAMEL_VIEWBOX.width} / ${CAMEL_VIEWBOX.height}`,
        display: "block",
      }}
    >
      <RiveComponent aria-hidden="true" style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
