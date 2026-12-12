export const CAMEL_ENGINES = ["three", "motion", "rive"] as const;
export type CamelEngine = (typeof CAMEL_ENGINES)[number];

/** Engines that exist in this build. */
export const AVAILABLE_ENGINES: readonly CamelEngine[] = ["three", "motion", "rive"];

/**
 * Picks the engine from NEXT_PUBLIC_CAMEL_ENGINE. Unset, the 3D camel is the default wherever its
 * model is configured (NEXT_PUBLIC_CAMEL_MODEL_URL), and the Motion camel everywhere else.
 */
export function resolveEngine(value: string | undefined, modelUrl?: string): CamelEngine {
  const fallback: CamelEngine = modelUrl?.trim() ? "three" : "motion";
  const wanted = CAMEL_ENGINES.find((e) => e === value?.trim().toLowerCase()) ?? fallback;
  return AVAILABLE_ENGINES.includes(wanted) ? wanted : fallback;
}
