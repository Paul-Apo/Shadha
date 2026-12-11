import { useIds } from "./ids.js";

/** Shared gradients. Rendered once per camel. */
export function Defs() {
  const id = useIds();
  return (
    <defs>
      {/* Warm light from the upper left, falling to shadow at the lower right. */}
      <linearGradient
        id={id("sheen")}
        gradientUnits="userSpaceOnUse"
        x1="120"
        y1="80"
        x2="680"
        y2="880"
      >
        <stop offset="0" stopColor="#c58a5a" stopOpacity="0.22" />
        <stop offset="0.45" stopColor="#c58a5a" stopOpacity="0" />
        <stop offset="0.7" stopColor="#000000" stopOpacity="0" />
        <stop offset="1" stopColor="#000000" stopOpacity="0.35" />
      </linearGradient>
      {/* Soft round light that gives the chest and haunch their volume. */}
      <radialGradient id={id("glow")} cx="0.4" cy="0.4" r="0.6">
        <stop offset="0" stopColor="#a87048" stopOpacity="0.55" />
        <stop offset="1" stopColor="#a87048" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** A full-frame sheen; place it inside a clipped Shape. */
export function Sheen() {
  const id = useIds();
  return <rect x="0" y="0" width="800" height="900" fill={`url(#${id("sheen")})`} />;
}
