"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import { BufferAttribute, BufferGeometry, type PointsMaterial } from "three";

const COUNT = 70;
const LIFE_S = 1.1;

/**
 * A puff of golden sand at the camel's front feet, each time `count` goes up (a stomp, a landing).
 * Lives inside the camel's group, so it is placed in the model's own axes.
 */
export function SandDust({ count, floor }: { count: RefObject<number>; floor: number }) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(COUNT * 3), 3));
    return g;
  }, []);
  const material = useRef<PointsMaterial>(null);
  const seen = useRef(count.current);
  const born = useRef(-1);
  const velocity = useMemo(() => new Float32Array(COUNT * 3), []);
  const origin = useMemo(() => new Float32Array(COUNT * 3), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (count.current !== seen.current) {
      seen.current = count.current;
      born.current = t;
      for (let i = 0; i < COUNT; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.12 + Math.random() * 0.25;
        origin.set(
          [
            side * 0.115 + (Math.random() - 0.5) * 0.06,
            floor + 0.02,
            0.03 + (Math.random() - 0.5) * 0.08,
          ],
          i * 3,
        );
        velocity.set(
          [Math.cos(angle) * speed, 0.15 + Math.random() * 0.3, Math.sin(angle) * speed],
          i * 3,
        );
      }
    }
    const age = t - born.current;
    const alive = born.current >= 0 && age < LIFE_S;
    if (material.current) material.current.opacity = alive ? 0.55 * (1 - age / LIFE_S) ** 1.5 : 0;
    if (!alive) return;
    const pos = geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      pos.setXYZ(
        i,
        (origin[k] ?? 0) + (velocity[k] ?? 0) * age,
        Math.max(floor, (origin[k + 1] ?? 0) + (velocity[k + 1] ?? 0) * age - 0.6 * age * age),
        (origin[k + 2] ?? 0) + (velocity[k + 2] ?? 0) * age,
      );
    }
    pos.needsUpdate = true;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={material}
        color="#C9A15A"
        size={0.035}
        sizeAttenuation
        transparent
        opacity={0}
        depthWrite={false}
      />
    </points>
  );
}
