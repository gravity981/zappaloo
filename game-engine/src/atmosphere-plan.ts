// Which effects of the atmosphere a map gets (GAME-31, GAME-32, GAME-34): the cloud shadows and the flyers are not shown
// when the device asks for reduced motion (decided 2026-11-18), and the flyers need a flyer in the world. Each effect
// can be switched off by a map property. There is no fog since story 6.4q (GAME-33 withdrawn).
import type { MapAtmosphere } from "./map-model.ts";

/** The mist colour (GAME-55): the camera background of every map, and the colour the cloud banks fade into. */
export const MIST_COLOUR = { r: 223, g: 230, b: 233 } as const;
export const MIST_CSS = "#dfe6e9";

export interface AtmospherePlan {
  clouds: boolean;
  flyers: boolean;
}

export function atmospherePlan(
  map: { atmosphere: MapAtmosphere },
  world: { flyers: readonly unknown[] },
  reducedMotion: boolean,
): AtmospherePlan {
  return {
    clouds: map.atmosphere.clouds && !reducedMotion,
    flyers: map.atmosphere.flyers && world.flyers.length > 0 && !reducedMotion,
  };
}

/** Whether the device asks for reduced motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
