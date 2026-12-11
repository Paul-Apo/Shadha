export const CAMEL_ENGINES = ["motion", "rive"] as const;
export type CamelEngine = (typeof CAMEL_ENGINES)[number];

/** Engines that exist in this build. The Rive camel arrives later. */
export const AVAILABLE_ENGINES: readonly CamelEngine[] = ["motion"];

/** Picks the engine from NEXT_PUBLIC_CAMEL_ENGINE, falling back to motion. */
export function resolveEngine(value: string | undefined): CamelEngine {
  const wanted = CAMEL_ENGINES.find((e) => e === value) ?? "motion";
  return AVAILABLE_ENGINES.includes(wanted) ? wanted : "motion";
}
