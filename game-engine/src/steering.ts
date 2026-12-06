// Hold to steer (GAME-52, GAME-53, story 6.4m): a press that lasts or moves steers the avatar directly, next to the arrow
// keys and tap-to-move. A mouse steers toward the pointer, a finger or a pen gets a joystick. Pure: it follows one press
// from its events and the frame clock and answers with a direction; the scene feeds it and draws the joystick.
// All coordinates are CSS pixels of the canvas.
import type { Point } from "./geometry.ts";

/** A mouse press released within this time (and moved less than DRAG_PX) is a click (GAME-52). */
export const CLICK_MS = 250;
/** A finger held this long, without moving, shows the joystick (GAME-53). */
export const TOUCH_HOLD_MS = 300;
/** A press that moves further than this steers at once. */
export const DRAG_PX = 10;
/** Around the figure (mouse) or the joystick's middle (finger), the avatar stands. */
export const DEAD_ZONE_PX = 12;
/** The joystick's ring and knob; the knob stays within the ring's radius. */
export const JOYSTICK_RING_PX = 120;
export const JOYSTICK_KNOB_PX = 48;

export type PointerKind = "mouse" | "touch";

interface Press {
  readonly id: number;
  readonly kind: PointerKind;
  readonly start: Point;
  readonly downAt: number;
  point: Point;
  steering: boolean;
}

/** What a released press was: a tap at a point (the press never steered), or the end of a steer. */
export type Release = { kind: "tap"; point: Point } | { kind: "steered" };

export class SteeringGesture {
  #press: Press | undefined;

  /** A press has begun. Only the first one counts: further fingers, and other buttons, are ignored. */
  down(id: number, kind: PointerKind, point: Point, now: number): boolean {
    if (this.#press !== undefined) return false;
    this.#press = { id, kind, start: point, downAt: now, point, steering: false };
    return true;
  }

  move(id: number, point: Point): void {
    const press = this.#press;
    if (press?.id !== id) return;
    press.point = point;
    if (!press.steering && distance(press.start, point) > DRAG_PX) press.steering = true;
  }

  /** The frame clock: a press held long enough starts to steer. */
  update(now: number): void {
    const press = this.#press;
    if (press === undefined || press.steering) return;
    const hold = press.kind === "mouse" ? CLICK_MS : TOUCH_HOLD_MS;
    if (now - press.downAt >= hold) press.steering = true;
  }

  /** The press is released: a tap when it never steered (also a fast press that no frame saw, so the time counts). */
  up(id: number, point: Point, now: number): Release | undefined {
    const press = this.#press;
    if (press?.id !== id) return undefined;
    this.move(id, point);
    this.update(now);
    this.#press = undefined;
    return press.steering ? { kind: "steered" } : { kind: "tap", point };
  }

  /**
   * Ends the press without a tap: `pointercancel`, the pointer leaving the game, a lost focus, a held player. With the
   * `id` of a pointer, only that pointer's cancel ends the press: another finger's cancel leaves it (GAME-53).
   */
  cancel(id?: number): void {
    if (id !== undefined && this.#press?.id !== id) return;
    this.#press = undefined;
  }

  get pressed(): boolean {
    return this.#press !== undefined;
  }

  get steering(): boolean {
    return this.#press?.steering === true;
  }

  /** The kind of pointer of the press that steers, if any. */
  get kind(): PointerKind | undefined {
    return this.#press?.steering === true ? this.#press.kind : undefined;
  }

  /** The joystick to show: its middle, and the knob's offset from it (at most the ring's radius). */
  get joystick(): { centre: Point; knob: Point } | undefined {
    const press = this.#press;
    if (press?.steering !== true || press.kind !== "touch") return undefined;
    const dx = press.point.x - press.start.x;
    const dy = press.point.y - press.start.y;
    const length = Math.hypot(dx, dy);
    const scale = length > JOYSTICK_RING_PX / 2 ? JOYSTICK_RING_PX / 2 / length : 1;
    return { centre: press.start, knob: { x: dx * scale, y: dy * scale } };
  }

  /**
   * The direction to walk, a unit vector in screen directions, or none: no steering press, or the pointer (the knob)
   * within the dead zone. `feet` is the figure's feet on the canvas, needed for the mouse only.
   */
  direction(feet: Point): Point | undefined {
    const press = this.#press;
    if (press?.steering !== true) return undefined;
    const joystick = this.joystick;
    const vector =
      joystick === undefined
        ? { x: press.point.x - feet.x, y: press.point.y - feet.y }
        : joystick.knob;
    const length = Math.hypot(vector.x, vector.y);
    if (length <= DEAD_ZONE_PX) return undefined;
    return { x: vector.x / length, y: vector.y / length };
  }
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
