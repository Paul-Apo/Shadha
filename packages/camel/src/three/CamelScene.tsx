"use client";

import { ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import type { Bone, Group } from "three";
import { Box3, MathUtils, Mesh, PropertyBinding, type Object3D } from "three";
import type { CamelHandle } from "../camel-props.js";
import { createController } from "../controller.js";
import type { Random } from "../random.js";
import { BONE_NAMES, createRig3d, type BoneName } from "./rig3d.js";
import type { Emotion } from "@shada/shared";

export interface CamelSceneProps {
  url: string;
  emotion: Emotion;
  isListening: boolean;
  isTalking: boolean;
  mouthOpen: number;
  dir: 1 | -1;
  random: Random;
  reducedMotion: boolean;
  quality: "high" | "low";
  onReady: () => void;
  handle?: Ref<CamelHandle>;
}

/**
 * How far the camel turns from facing the viewer. Nods and head tosses happen along the camel's
 * length, so a near-profile three-quarter view is what makes them read from across the stall.
 */
const TURN = MathUtils.degToRad(46);
const FOV = 28;

/** Places the camera so the whole camel fits whatever shape its box is. */
function useFitCamera(height: number, width: number) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useEffect(() => {
    const half = Math.tan(MathUtils.degToRad(FOV / 2));
    const distance = Math.max(height / (2 * half), width / (2 * half * aspect)) * 1.05;
    // Aimed a little above the middle, so the camel stands low on its stage, near the floor line.
    camera.position.set(0, 0.2, distance);
    camera.lookAt(0, 0.1, 0);
    camera.updateProjectionMatrix();
  }, [camera, aspect, height, width]);
}

/**
 * The camel model on a warm, softly lit stage: its bones are driven every frame by the controller
 * (trigger › talking › listening › emotion › idle) and the 3D rig, outside React's render.
 */
export function CamelScene(props: CamelSceneProps) {
  const { url, quality, onReady } = props;
  const gltf = useGLTF(url, false, true);
  const scene = useMemo(() => gltf.scene, [gltf]);
  const group = useRef<Group>(null);
  const [controller] = useMemo(() => [createController(performance.now())], []);
  const rig = useMemo(
    () => createRig3d({ random: props.random, reducedMotion: props.reducedMotion }),
    [props.random, props.reducedMotion],
  );
  const live = useRef(props);
  live.current = props;

  const bones = useMemo(() => {
    const found = {} as Record<BoneName, Bone | undefined>;
    for (const name of BONE_NAMES) {
      // The loader strips dots from node names ("ear.L" becomes "earL").
      found[name] = scene.getObjectByName(PropertyBinding.sanitizeNodeName(name)) as
        Bone | undefined;
    }
    return found;
  }, [scene]);

  // The model's size, for framing, and its feet, for the shadow.
  const box = useMemo(() => new Box3().setFromObject(scene), [scene]);
  useFitCamera(box.max.y - box.min.y + 0.1, Math.max(box.max.z - box.min.z, 1) * 0.95);

  useEffect(() => {
    scene.traverse((o: Object3D) => {
      if (o instanceof Mesh) {
        o.castShadow = false;
        o.frustumCulled = false;
      }
    });
    onReady();
  }, [scene, onReady]);

  const now = () => performance.now();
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

  useFrame((_, delta) => {
    const t = now();
    const view = controller.send({ type: "tick" }, t);
    const { mouthOpen, dir } = live.current;
    const pose = rig.frame({ view, mouthOpen, dir }, t, delta * 1000);
    for (const name of BONE_NAMES) {
      const bone = bones[name];
      const [x, y, z] = pose.bones[name];
      bone?.rotation.set(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z));
    }
    if (group.current) {
      group.current.position.y = -0.02 + pose.lift;
      group.current.rotation.y = -TURN * dir;
    }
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
      <directionalLight position={[2.5, 3, 2.5]} intensity={1.1} color="#FFF4E2" />
      <directionalLight position={[-2, 1.8, -3]} intensity={1.6} color="#E9B85C" />
      <group ref={group}>
        <primitive object={scene} />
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
