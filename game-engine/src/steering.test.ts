import { describe, expect, it } from "vitest";
import {
  CLICK_MS,
  DEAD_ZONE_PX,
  JOYSTICK_RING_PX,
  SteeringGesture,
  TOUCH_HOLD_MS,
} from "./steering.ts";

const feet = { x: 100, y: 100 };

describe("hold to steer", () => {
  it("[GAME-52] a mouse press released within 250 ms is a click, and does not steer", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 300, y: 100 }, 0);
    gesture.update(CLICK_MS - 1);
    expect(gesture.steering).toBe(false);
    expect(gesture.up(0, { x: 300, y: 100 }, CLICK_MS - 1)).toEqual({
      kind: "tap",
      point: { x: 300, y: 100 },
    });
    expect(gesture.pressed).toBe(false);
  });

  it("[GAME-52] a mouse press held longer steers toward the pointer, and its release is not a click", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 300, y: 100 }, 0);
    gesture.update(CLICK_MS);
    expect(gesture.direction(feet)).toEqual({ x: 1, y: 0 });
    expect(gesture.up(0, { x: 300, y: 100 }, 400)).toEqual({ kind: "steered" });
    expect(gesture.direction(feet)).toBeUndefined();
  });

  it("[GAME-52] a mouse press that moves more than 10 px steers at once, and follows the pointer", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 100, y: 50 }, 0);
    gesture.move(0, { x: 105, y: 50 });
    expect(gesture.steering).toBe(false);
    gesture.move(0, { x: 100, y: 62 });
    expect(gesture.direction(feet)).toEqual({ x: 0, y: -1 });
    gesture.move(0, { x: 100, y: 160 });
    expect(gesture.direction(feet)).toEqual({ x: 0, y: 1 });
  });

  it("[GAME-52] a fast release that no frame saw still counts its time", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 300, y: 100 }, 0);
    expect(gesture.up(0, { x: 300, y: 100 }, 900)).toEqual({ kind: "steered" });
  });

  it("[GAME-52] the pointer within the dead zone around the figure does not walk", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 100 + DEAD_ZONE_PX, y: 100 }, 0);
    gesture.update(CLICK_MS);
    expect(gesture.direction(feet)).toBeUndefined();
    gesture.move(0, { x: 100 + DEAD_ZONE_PX + 1, y: 100 });
    expect(gesture.direction(feet)).toEqual({ x: 1, y: 0 });
  });

  it("[GAME-52] a walk at any angle has the length of one: the speed does not follow the distance", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 130, y: 140 }, 0);
    gesture.update(CLICK_MS);
    const near = gesture.direction(feet);
    gesture.move(0, { x: 700, y: 900 });
    const far = gesture.direction(feet);
    expect(Math.hypot(near?.x ?? 0, near?.y ?? 0)).toBeCloseTo(1);
    expect(Math.hypot(far?.x ?? 0, far?.y ?? 0)).toBeCloseTo(1);
  });

  it("[GAME-52] cancel ends the press without a click", () => {
    const gesture = new SteeringGesture();
    gesture.down(0, "mouse", { x: 300, y: 100 }, 0);
    gesture.update(CLICK_MS);
    gesture.cancel();
    expect(gesture.steering).toBe(false);
    expect(gesture.up(0, { x: 300, y: 100 }, 500)).toBeUndefined();
  });

  it("[GAME-53] a short tap of a finger stays a tap and shows no joystick", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 50, y: 60 }, 0);
    gesture.update(TOUCH_HOLD_MS - 1);
    expect(gesture.joystick).toBeUndefined();
    expect(gesture.up(1, { x: 52, y: 60 }, TOUCH_HOLD_MS - 1)?.kind).toBe("tap");
  });

  it("[GAME-53] a long tap shows the joystick centred where the finger went down, knob in the middle", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 50, y: 60 }, 0);
    gesture.update(TOUCH_HOLD_MS);
    expect(gesture.joystick).toEqual({ centre: { x: 50, y: 60 }, knob: { x: 0, y: 0 } });
    expect(gesture.direction(feet)).toBeUndefined();
  });

  it("[GAME-53] a drag over 10 px shows the joystick, and the avatar walks in the knob's direction", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 50, y: 60 }, 0);
    gesture.move(1, { x: 50, y: 40 });
    expect(gesture.joystick).toEqual({ centre: { x: 50, y: 60 }, knob: { x: 0, y: -20 } });
    expect(gesture.direction(feet)).toEqual({ x: 0, y: -1 });
  });

  it("[GAME-53] the direction of a finger does not depend on where the figure stands", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 50, y: 60 }, 0);
    gesture.move(1, { x: 80, y: 60 });
    expect(gesture.direction({ x: 0, y: 0 })).toEqual(gesture.direction({ x: 900, y: 900 }));
  });

  it("[GAME-53] the knob within the dead zone does not walk", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 50, y: 60 }, 0);
    gesture.update(TOUCH_HOLD_MS);
    gesture.move(1, { x: 50 + DEAD_ZONE_PX, y: 60 });
    expect(gesture.direction(feet)).toBeUndefined();
  });

  it("[GAME-53] beyond the ring the knob stays on it, in the finger's direction", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 0, y: 0 }, 0);
    gesture.move(1, { x: 300, y: 400 });
    const radius = JOYSTICK_RING_PX / 2;
    expect(gesture.joystick?.knob.x).toBeCloseTo(radius * 0.6);
    expect(gesture.joystick?.knob.y).toBeCloseTo(radius * 0.8);
  });

  it("[GAME-53] lifting the finger hides the joystick and stops the walk", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 0, y: 0 }, 0);
    gesture.move(1, { x: 40, y: 0 });
    expect(gesture.up(1, { x: 40, y: 0 }, 100)).toEqual({ kind: "steered" });
    expect(gesture.joystick).toBeUndefined();
    expect(gesture.direction(feet)).toBeUndefined();
  });

  it("[GAME-53] a cancel of another pointer leaves the steering press; only the steering pointer's cancel ends it", () => {
    const gesture = new SteeringGesture();
    gesture.down(1, "touch", { x: 0, y: 0 }, 0);
    gesture.cancel(2);
    expect(gesture.pressed).toBe(true);
    gesture.cancel(1);
    expect(gesture.pressed).toBe(false);
  });

  it("[GAME-53] only the first finger steers: a second one is ignored, and cannot end the first", () => {
    const gesture = new SteeringGesture();
    expect(gesture.down(1, "touch", { x: 0, y: 0 }, 0)).toBe(true);
    expect(gesture.down(2, "touch", { x: 200, y: 0 }, 10)).toBe(false);
    gesture.move(2, { x: 200, y: 90 });
    expect(gesture.up(2, { x: 200, y: 90 }, 20)).toBeUndefined();
    gesture.move(1, { x: 30, y: 0 });
    expect(gesture.direction(feet)).toEqual({ x: 1, y: 0 });
  });
});
