"use client";

import { ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import type { DirectionalLight, Group } from "three";
import {
  Bone,
  Box3,
  Color,
  Euler,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PropertyBinding,
  Quaternion,
  type Object3D,
} from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Emotion } from "@shada/shared";
import type { CamelHandle } from "../camel-props.js";
import { createController } from "../controller.js";
import type { Random } from "../random.js";
import { SandDust } from "./SandDust.js";
import { BONE_NAMES, MORPH_NAMES, createRig3d, type BoneName, type MorphName } from "./rig3d.js";

export interface CamelSceneProps {
  url: string;
  emotion: Emotion;
  isListening: boolean;
  isTalking: boolean;
  mouthOpen: number;
  voiceBrightness?: number;
  dir: 1 | -1;
  random: Random;
  reducedMotion: boolean;
  quality: "high" | "low";
  /** Slows the camel's own clock (2 = half speed), for frame-by-frame captures in the lab. */
  timeScale?: number;
  onReady: () => void;
  handle?: Ref<CamelHandle>;
}

/**
 * How far the camel turns from facing the viewer. Square on (0), it faces the visitor directly
 * and, being narrow from the front, fills its stage's height.
 */
const TURN_DEG = 0;
const TURN = MathUtils.degToRad(TURN_DEG);
const FOV = 28;
/** Room left above the camel's head, as a share of its height. */
const HEADROOM = 0.14;
const KEY = 1.1;
const RIM = 1.6;
const WARM_KEY = new Color("#FFF4E2");
const COOL_KEY = new Color("#E4ECF4");

/** A bone, with what it takes to turn it in the model's axes on top of its rest pose. */
interface Driven {
  bone: Bone;
  rest: Quaternion;
  parentRest: Quaternion;
  parentRestInv: Quaternion;
}

function drivenBones(scene: Object3D): Partial<Record<BoneName, Driven>> {
  scene.updateMatrixWorld(true);
  const rootInv = scene.getWorldQuaternion(new Quaternion()).invert();
  const out: Partial<Record<BoneName, Driven>> = {};
  for (const name of BONE_NAMES) {
    // The loader strips dots from node names ("ear.L.0" becomes "earL0").
    const bone = scene.getObjectByName(PropertyBinding.sanitizeNodeName(name));
    if (!(bone instanceof Bone) || !bone.parent) continue;
    const parentRest = rootInv.clone().multiply(bone.parent.getWorldQuaternion(new Quaternion()));
    out[name] = {
      bone,
      rest: bone.quaternion.clone(),
      parentRest,
      parentRestInv: parentRest.clone().invert(),
    };
  }
  return out;
}

/** Every mesh's morph slots, by shape-key name. */
function morphSlots(scene: Object3D): Partial<Record<MorphName, [Mesh, number][]>> {
  const out: Partial<Record<MorphName, [Mesh, number][]>> = {};
  scene.traverse((o) => {
    if (!(o instanceof Mesh) || !o.morphTargetDictionary) return;
    for (const name of MORPH_NAMES) {
      const i = o.morphTargetDictionary[name];
      if (i !== undefined) (out[name] ??= []).push([o, i]);
    }
  });
  return out;
}

function findMaterial(scene: Object3D, name: string): MeshStandardMaterial | null {
  let found: MeshStandardMaterial | null = null;
  scene.traverse((o) => {
    if (
      o instanceof Mesh &&
      o.material instanceof MeshStandardMaterial &&
      o.material.name === name
    ) {
      found = o.material;
    }
  });
  return found;
}

/** How far the camera sits so the whole camel fits whatever shape its box is. */
function useFitDistance(height: number, width: number): number {
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const half = Math.tan(MathUtils.degToRad(FOV / 2));
  return Math.max(height / (2 * half), width / (2 * half * aspect)) * 1.02;
}

/**
 * The camel model on a warm, softly lit stage. Every frame the controller (trigger › talking ›
 * listening › emotion › idle) and the 3D rig drive its bones, lip and eyelid shapes, the camera,
 * the light and the sand, outside React's render.
 */
export function CamelScene(props: CamelSceneProps) {
  const { url, quality, onReady } = props;
  const gltf = useGLTF(url, false, true);
  // A copy per camel, with its own bones: the loader caches one scene per URL, and two camels
  // driving the same bones would fight over them.
  const scene = useMemo(() => cloneSkinned(gltf.scene), [gltf]);
  const camera = useThree((s) => s.camera);
  const group = useRef<Group>(null);
  const key = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const [controller] = useMemo(() => [createController(performance.now())], []);
  const rig = useMemo(
    () => createRig3d({ random: props.random, reducedMotion: props.reducedMotion }),
    [props.random, props.reducedMotion],
  );
  const live = useRef(props);
  live.current = props;
  const dust = useRef(0);

  const bones = useMemo(() => drivenBones(scene), [scene]);
  const morphs = useMemo(() => morphSlots(scene), [scene]);
  const gloss = useMemo(() => findMaterial(scene, "eye_gloss"), [scene]);

  // The model's size, for framing, and its feet, for the shadow and the sand.
  const box = useMemo(() => new Box3().setFromObject(scene), [scene]);
  // Framed by the width the camel shows at its turn (nose-to-tail length seen at an angle, plus
  // its own width), so a camel facing the visitor fills its stage's height.
  const shown = (box.max.z - box.min.z) * Math.sin(TURN) + (box.max.x - box.min.x) * Math.cos(TURN);
  // Room above the head, so a nod or a toss of the head stays inside the frame.
  const height = box.max.y - box.min.y;
  const headroom = height * HEADROOM;
  const distance = useFitDistance(height + headroom + 0.04, shown);
  const aim = (box.min.y + box.max.y + headroom) / 2;

  useEffect(() => {
    scene.traverse((o: Object3D) => {
      if (o instanceof Mesh) {
        o.castShadow = false;
        o.frustumCulled = false;
      }
    });
    onReady();
  }, [scene, onReady]);

  // The camel's clock: real time, unless the lab slows it down to capture frames.
  const clock = useRef({ real: performance.now(), camel: performance.now() });
  const now = () => {
    const real = performance.now();
    clock.current.camel += (real - clock.current.real) / Math.max(1, live.current.timeScale ?? 1);
    clock.current.real = real;
    return clock.current.camel;
  };
  useEffect(
    () => void controller.send({ type: "emotion", emotion: props.emotion }, now()),
    [controller, props.emotion],
  );
  useEffect(
    () => void controller.send({ type: "listening", value: props.isListening }, now()),
    [controller, props.isListening],
  );
  useEffect(
    () => void controller.send({ type: "talking", value: props.isTalking }, now()),
    [controller, props.isTalking],
  );
  useImperativeHandle(
    props.handle,
    () => ({
      greet: () => void controller.send({ type: "trigger", trigger: "greet" }, now()),
      hop: () => void controller.send({ type: "trigger", trigger: "hop" }, now()),
      bow: () => void controller.send({ type: "trigger", trigger: "bow" }, now()),
    }),
    [controller],
  );

  const euler = useMemo(() => new Euler(), []);
  const delta = useMemo(() => new Quaternion(), []);
  const push = useRef(0);
  useFrame((_, dt) => {
    const t = now();
    const view = controller.send({ type: "tick" }, t);
    const { mouthOpen, voiceBrightness, dir } = live.current;
    const pose = rig.frame(
      { view, mouthOpen, brightness: voiceBrightness, dir, cameraTurn: TURN_DEG },
      t,
      (dt * 1000) / Math.max(1, live.current.timeScale ?? 1),
    );
    for (const name of BONE_NAMES) {
      const d = bones[name];
      if (!d) continue;
      const [x, y, z] = pose.bones[name];
      euler.set(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z));
      // The turn is in the model's axes: carry it into the bone's own frame, then onto its rest.
      delta.setFromEuler(euler).premultiply(d.parentRestInv).multiply(d.parentRest);
      d.bone.quaternion.copy(delta).multiply(d.rest);
    }
    for (const name of MORPH_NAMES) {
      for (const [mesh, i] of morphs[name] ?? []) {
        if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[i] = pose.morphs[name];
      }
    }
    if (group.current) {
      group.current.position.set(pose.shift, -0.02 + pose.lift, 0);
      group.current.rotation.y = -TURN * dir;
    }
    dust.current = pose.dust;
    // Light: a little brighter when happy, cooler when serious; the eyes catch more of it when
    // the camel notices someone.
    const cool = Math.min(1, Math.max(0, pose.stage.cool));
    if (key.current) {
      key.current.intensity = KEY * (1 + pose.stage.keyLight);
      key.current.color.copy(WARM_KEY).lerp(COOL_KEY, cool * 0.6);
    }
    if (rim.current) rim.current.intensity = RIM * (1 - cool * 0.3);
    if (gloss) gloss.envMapIntensity = 2.6 * pose.stage.catchlight;
    // Camera: a slow drift, a push in or out with the mood, a tiny shake when laughing.
    push.current +=
      (pose.stage.push - push.current) *
      (1 - Math.exp(-dt / 0.5 / Math.max(1, live.current.timeScale ?? 1)));
    const s = t / 1000;
    camera.position.set(
      Math.sin(s * 0.11) * 0.05 + pose.shake[0],
      aim + 0.1 + Math.sin(s * 0.07) * 0.02 + pose.shake[1],
      distance * (1 - push.current),
    );
    // Aimed at the middle of the camel and the room above it, so it stands on the floor line.
    camera.lookAt(0, aim, 0);
  });

  const floor = box.min.y - 0.02;
  return (
    <>
      <Environment resolution={quality === "high" ? 256 : 64} frames={1}>
        {/* A warm studio: a large soft key above, a gentle fill, a golden rim behind. */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF1DC"
          position={[0, 4, 2]}
          scale={[6, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#F3E6CF"
          position={[-4, 1, 3]}
          scale={[3, 3, 1]}
        />
        <Lightformer
          form="ring"
          intensity={2.2}
          color="#E2B65A"
          position={[3, 2, -4]}
          scale={2.5}
        />
        <Lightformer
          form="rect"
          intensity={0.5}
          color="#C9B08A"
          position={[0, -3, 0]}
          rotation-x={Math.PI / 2}
          scale={[8, 8, 1]}
        />
      </Environment>
      <directionalLight ref={key} position={[2.5, 3, 2.5]} intensity={KEY} color="#FFF4E2" />
      <directionalLight ref={rim} position={[-2, 1.8, -3]} intensity={RIM} color="#E9B85C" />
      <group ref={group}>
        <primitive object={scene} />
        <SandDust count={dust} floor={box.min.y} />
      </group>
      <ContactShadows
        position={[0, floor, 0]}
        opacity={0.38}
        scale={3.2}
        blur={quality === "high" ? 2.6 : 1.8}
        far={1.2}
        resolution={quality === "high" ? 512 : 256}
        color="#5A4632"
        frames={quality === "high" ? Infinity : 1}
      />
    </>
  );
}
