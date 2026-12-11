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
        y1="120"
        x2="560"
        y2="800"
      >
        <stop offset="0" stopColor="#c58a5a" stopOpacity="0.22" />
        <stop offset="0.45" stopColor="#c58a5a" stopOpacity="0" />
        <stop offset="0.7" stopColor="#000000" stopOpacity="0" />
        <stop offset="1" stopColor="#000000" stopOpacity="0.35" />
      </linearGradient>
    </defs>
  );
}

/** A full-frame sheen; place it inside a clipped Shape. */
export function Sheen() {
  const id = useIds();
  return <rect x="0" y="0" width="600" height="800" fill={`url(#${id("sheen")})`} />;
}
