import { useId } from "react";

/** A unique id that is safe inside `url(#…)`. */
export function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
}
