import type { ReactNode } from "react";
import { C } from "./palette.js";
import { useIds } from "./ids.js";

interface ShapeProps {
  /** Unique within the camel; used for the clip path. */
  id: string;
  d: string;
  fill: string;
  /** Tone shapes (shade and light), clipped to the silhouette. */
  children?: ReactNode;
  /** Warm rim light along the lit edge, clipped so only its inner half shows. */
  rim?: string;
  /** Outline; defaults to the silhouette. Pass a partial path to leave hidden edges open. */
  outline?: string | null;
  strokeWidth?: number;
}

/** A filled silhouette with clipped tone shapes, a rim light and a clean outline on top. */
export function Shape({ id, d, fill, children, rim, outline, strokeWidth = 2.5 }: ShapeProps) {
  const ids = useIds();
  const clip = ids(`clip-${id}`);
  const clipped = children || rim;
  return (
    <>
      <path d={d} fill={fill} />
      {clipped ? (
        <>
          <clipPath id={clip}>
            <path d={d} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {children}
            {rim ? (
              <path
                d={rim}
                fill="none"
                stroke={C.rim}
                strokeWidth={5}
                strokeLinecap="round"
                opacity={0.75}
              />
            ) : null}
          </g>
        </>
      ) : null}
      {outline === null ? null : (
        <path
          d={outline ?? d}
          fill="none"
          stroke={C.line}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </>
  );
}
