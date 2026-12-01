// The birds (GAME-32): now and then, every 20 to 60 seconds, a flock flies past the player above everything, to the left
// or to the right. The picture of the bird is a whole flock already, so there is one sprite. The flock flies through
// the world at a fixed height, in map pixels: it does not move with the camera, so the player can walk away from it
// or after it. It comes in from the side of the view the player sees when it starts and is gone when it has left the
// view on the other side. This is the schedule and the flight; the sprite is drawn in atmosphere.ts.
import { gameRandom } from "./random.ts";
import type { Rectangle } from "./geometry.ts";

export const FLOCK_EVERY_MS = { min: 20_000, max: 60_000 } as const;
/** The speed of a flock, in map pixels per second (the world is drawn at twice that on the screen). */
export const FLOCK_SPEED = { min: 45, max: 70 } as const;
/** The flock starts at this part of the view's height, from the top. */
export const FLOCK_HEIGHT = { min: 0.08, max: 0.7 } as const;
/** The birds fly at this many frames per second (14.4). */
export const BIRD_FRAMES_PER_SECOND = 8;

export type FlightDirection = "east" | "west";

export interface Flock {
  direction: FlightDirection;
  /** Where the flock is in the world, in map pixels: the centre of the sprite. */
  x: number;
  y: number;
  speed: number;
}

/** The time to the next flock, in milliseconds. */
export function nextFlockIn(random: () => number = gameRandom): number {
  return FLOCK_EVERY_MS.min + random() * (FLOCK_EVERY_MS.max - FLOCK_EVERY_MS.min);
}

/**
 * A flock for the view the player sees now (`view`, in map pixels): it comes in from the left or from the right,
 * `margin` pixels outside the view, at a random height of it.
 */
export function makeFlock(
  view: Rectangle,
  margin: number,
  random: () => number = gameRandom,
): Flock {
  const direction: FlightDirection = random() < 0.5 ? "east" : "west";
  return {
    direction,
    x: direction === "east" ? view.x - margin : view.x + view.width + margin,
    y: view.y + (FLOCK_HEIGHT.min + random() * (FLOCK_HEIGHT.max - FLOCK_HEIGHT.min)) * view.height,
    speed: FLOCK_SPEED.min + random() * (FLOCK_SPEED.max - FLOCK_SPEED.min),
  };
}

/** Flies the flock by `delta` milliseconds, to the right or to the left. */
export function flyFlock(flock: Flock, delta: number): void {
  flock.x += (flock.direction === "east" ? 1 : -1) * ((flock.speed * delta) / 1000);
}

/** Whether a flock has left the view on the other side. */
export function flockGone(flock: Flock, view: Rectangle, margin: number): boolean {
  return flock.direction === "east"
    ? flock.x - margin > view.x + view.width
    : flock.x + margin < view.x;
}

/**
 * The schedule of the flocks: counts the time to the next one, flies the one that is there, and starts the next when
 * its time has come. There is never more than one flock.
 */
export class FlockSchedule {
  readonly #random: () => number;
  #wait: number;
  flock: Flock | undefined;

  constructor(random: () => number = gameRandom) {
    this.#random = random;
    this.#wait = nextFlockIn(random);
  }

  /**
   * Advances by `delta` milliseconds. `view` is what the camera sees in map pixels; a new flock starts at its edge,
   * with `margin` pixels outside it, and the flock is gone when it has left the view on the other side.
   */
  update(delta: number, view: Rectangle, margin: number): void {
    if (this.flock !== undefined) {
      flyFlock(this.flock, delta);
      if (flockGone(this.flock, view, margin)) {
        this.flock = undefined;
        this.#wait = nextFlockIn(this.#random);
      }
      return;
    }
    this.#wait -= delta;
    if (this.#wait <= 0) this.flock = makeFlock(view, margin, this.#random);
  }
}
