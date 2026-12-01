// The special animations of tile objects (GAME-46, MAP-24): a `cloud` object bobs up and down a couple of pixels (each
// one with its own starting point, period and amplitude, so that they do not move together) and casts no shadow; a `ring` hovers and bobs like the arrow of a portal, with a shadow on the ground, a breathing glow
// and many sparkles and shines. This is the movement; the scene draws the shadow, the glow and the sparkles.
// With reduced motion everything stands still (the ring still hovers, with its shadow and glow).
import type { WorldSpecialAnimation } from "@zappaloo/shared";
import { PORTAL_ARROW_BOB, PORTAL_ARROW_HOVER } from "./portal-arrow.ts";
import { gameRandom } from "./random.ts";

/** A cloud object moves this many pixels up and down from its place, in one smooth bob of this many milliseconds. */
export const CLOUD_BOB = { amplitude: 2, period: 3000 } as const;
/** A ring hovers this high and rises this far on top of it: the portal arrow's, in one bob of 3 seconds. */
export const RING_BOB = {
  hover: PORTAL_ARROW_HOVER,
  amplitude: PORTAL_ARROW_BOB,
  period: 3000,
} as const;
/** The longest step of one frame, so that a stalled tab does not make an object jump. */
const MAX_DELTA_MS = 100;

/** How high a ring has risen of its bob, from 0 (lowest) to 1 (highest), `elapsed` milliseconds after the start. */
export function ringRise(elapsed: number): number {
  return (1 - Math.cos((2 * Math.PI * elapsed) / RING_BOB.period)) / 2;
}

/** How much the bob of one cloud object differs from the others, so that they do not move together (GAME-46). */
export interface CloudVariation {
  /** Where in its bob the cloud starts, in milliseconds of the standard period. */
  phase: number;
  /** The factors of the standard period and amplitude. */
  periodFactor: number;
  amplitudeFactor: number;
}

/** No variation: the standard bob. */
const NO_VARIATION: CloudVariation = { phase: 0, periodFactor: 1, amplitudeFactor: 1 };

/** A random variation: any starting point, a period within 20 percent and an amplitude within 25 percent. */
export function randomCloudVariation(random: () => number = gameRandom): CloudVariation {
  return {
    phase: random() * CLOUD_BOB.period,
    periodFactor: 0.8 + random() * 0.4,
    amplitudeFactor: 0.75 + random() * 0.5,
  };
}

/** The offset of a cloud object from its place, in pixels (up is negative): a sine around its place. */
export function cloudOffset(elapsed: number, variation: CloudVariation = NO_VARIATION): number {
  const period = CLOUD_BOB.period * variation.periodFactor;
  return (
    -CLOUD_BOB.amplitude *
    variation.amplitudeFactor *
    Math.sin((2 * Math.PI * (elapsed + variation.phase)) / period)
  );
}

/** The offset of a ring from its place: it hovers and rises by its bob. */
export function ringOffset(elapsed: number): number {
  return -(RING_BOB.hover + RING_BOB.amplitude * ringRise(elapsed));
}

/** Something with a position that the scene draws: a Phaser image, or a stand-in in the tests. */
export interface Placed {
  y: number;
}

/** An object that moves: its picture, which special animation it has and what else follows its rise. */
export interface SpecialObject {
  picture: Placed;
  special: WorldSpecialAnimation;
  /** Called with the rise of a ring (0 to 1) as it moves, for its shadow and its glow. */
  onRise?: (rise: number) => void;
}

/** What the test hook shows of the special animations of the map. */
export interface SpecialState {
  rings: number;
  clouds: number;
  /** The offset of each object from its place, in pixels, in the order of the objects. */
  offsets: number[];
}

/** Moves the cloud objects and the rings of a map; with reduced motion it only lifts the rings to their hover. */
export class SpecialAnimations {
  readonly #items: (SpecialObject & { baseY: number; variation: CloudVariation })[];
  readonly #still: boolean;
  #elapsed = 0;

  constructor(
    objects: readonly SpecialObject[],
    reducedMotion: boolean,
    random: () => number = gameRandom,
  ) {
    this.#items = objects.map((object) => ({
      ...object,
      baseY: object.picture.y,
      variation: object.special === "cloud" ? randomCloudVariation(random) : NO_VARIATION,
    }));
    this.#still = reducedMotion;
    this.#place();
  }

  get state(): SpecialState {
    return {
      rings: this.#items.filter((item) => item.special === "ring").length,
      clouds: this.#items.filter((item) => item.special === "cloud").length,
      offsets: this.#items.map((item) => item.picture.y - item.baseY),
    };
  }

  update(delta: number): void {
    if (this.#still) return;
    this.#elapsed += Math.min(delta, MAX_DELTA_MS);
    this.#place();
  }

  #place(): void {
    for (const item of this.#items) {
      if (item.special === "ring") {
        item.picture.y = item.baseY + ringOffset(this.#elapsed);
        item.onRise?.(ringRise(this.#elapsed));
      } else if (!this.#still) {
        item.picture.y = item.baseY + cloudOffset(this.#elapsed, item.variation);
      }
    }
  }
}
