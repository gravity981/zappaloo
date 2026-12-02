// The flyers (GAME-32): now and then, every 20 to 60 seconds, a flight crosses the view above everything, to the left or
// to the right. Every flight picks one flyer of the world (a bird, an airplane with a banner, ...) at random, and one of
// the directions it has a picture for: a banner's text is never mirrored. The picture of a flyer is a whole flock
// already, so there is one sprite. The flight goes through the world at a fixed height, in map pixels: it does not move
// with the camera, so the player can walk away from it or after it. It comes in from the side of the view the player
// sees when it starts and is gone when it has left the view on the other side. This is the schedule and the flight;
// the sprite is drawn in atmosphere.ts.
import { gameRandom } from "./random.ts";
import type { Rectangle } from "./geometry.ts";

export const FLIGHT_EVERY_MS = { min: 20_000, max: 60_000 } as const;
/** The speed of a flight, in map pixels per second (the world is drawn at twice that on the screen). */
export const FLIGHT_SPEED = { min: 45, max: 70 } as const;
/** The flight starts at this part of the view's height, from the top. */
export const FLIGHT_HEIGHT = { min: 0.08, max: 0.7 } as const;
/** An animated flyer plays at this many frames per second (14.4). */
export const FLYER_FRAMES_PER_SECOND = 8;

export type FlightDirection = "east" | "west";

/** What the schedule needs to know of a flyer: the directions it has pictures for, and its margin outside the view. */
export interface FlyerShape {
  directions: readonly FlightDirection[];
  /** Half the picture and a little more, so that it is wholly outside the view when it comes in and when it is gone. */
  margin: number;
}

export interface Flight {
  /** The index of the flyer this flight picked. */
  flyer: number;
  direction: FlightDirection;
  /** The flyer's margin outside the view. */
  margin: number;
  /** Where the flight is in the world, in map pixels: the centre of the sprite. */
  x: number;
  y: number;
  speed: number;
}

/** The time to the next flight, in milliseconds. */
export function nextFlightIn(random: () => number = gameRandom): number {
  return FLIGHT_EVERY_MS.min + random() * (FLIGHT_EVERY_MS.max - FLIGHT_EVERY_MS.min);
}

/**
 * A flight for the view the player sees now (`view`, in map pixels): one flyer and one of its directions, picked at
 * random; it comes in from the left or from the right, its margin outside the view, at a random height of it.
 */
export function makeFlight(
  view: Rectangle,
  flyers: readonly FlyerShape[],
  random: () => number = gameRandom,
): Flight {
  const at = Math.min(flyers.length - 1, Math.floor(random() * flyers.length));
  const shape = flyers[at];
  if (shape === undefined || shape.directions.length === 0) throw new Error("no flyer to send");
  const direction =
    shape.directions[
      Math.min(shape.directions.length - 1, Math.floor(random() * shape.directions.length))
    ] ?? "east";
  const margin = shape.margin;
  return {
    flyer: at,
    direction,
    margin,
    x: direction === "east" ? view.x - margin : view.x + view.width + margin,
    y:
      view.y +
      (FLIGHT_HEIGHT.min + random() * (FLIGHT_HEIGHT.max - FLIGHT_HEIGHT.min)) * view.height,
    speed: FLIGHT_SPEED.min + random() * (FLIGHT_SPEED.max - FLIGHT_SPEED.min),
  };
}

/** Flies the flight by `delta` milliseconds, to the right or to the left. */
export function flyFlight(flight: Flight, delta: number): void {
  flight.x += (flight.direction === "east" ? 1 : -1) * ((flight.speed * delta) / 1000);
}

/** Whether a flight has left the view on the other side. */
export function flightGone(flight: Flight, view: Rectangle): boolean {
  return flight.direction === "east"
    ? flight.x - flight.margin > view.x + view.width
    : flight.x + flight.margin < view.x;
}

/**
 * The schedule of the flights: counts the time to the next one, flies the one that is there, and starts the next when
 * its time has come. There is never more than one flight.
 */
export class FlightSchedule {
  readonly #flyers: readonly FlyerShape[];
  readonly #random: () => number;
  #wait: number;
  flight: Flight | undefined;

  constructor(flyers: readonly FlyerShape[], random: () => number = gameRandom) {
    this.#flyers = flyers.filter((flyer) => flyer.directions.length > 0);
    this.#random = random;
    this.#wait = nextFlightIn(random);
  }

  /**
   * Advances by `delta` milliseconds. `view` is what the camera sees in map pixels; a new flight starts at its edge,
   * outside it by the flyer's margin, and the flight is gone when it has left the view on the other side. Without a
   * flyer there is never a flight.
   */
  update(delta: number, view: Rectangle): void {
    if (this.#flyers.length === 0) return;
    if (this.flight !== undefined) {
      flyFlight(this.flight, delta);
      if (flightGone(this.flight, view)) {
        this.flight = undefined;
        this.#wait = nextFlightIn(this.#random);
      }
      return;
    }
    this.#wait -= delta;
    if (this.#wait <= 0) this.flight = makeFlight(view, this.#flyers, this.#random);
  }
}
