import { describe, expect, it } from "vitest";
import { directionOf, keyDirection, stepPosition, walkLength, WalkWatch } from "./movement.ts";

describe("walks that get stuck (GAME-16)", () => {
  it("[GAME-16] a walk that gets no nearer is stuck after 500 ms; a walk that gets nearer is not", () => {
    const watch = new WalkWatch();
    // Nearer each frame: never stuck.
    for (let distance = 100; distance >= 90; distance--) {
      expect(watch.update(distance, 16)).toBe(false);
    }
    // Sliding along a wall at the same distance: stuck on the 32nd frame, 512 ms after the last progress.
    const results = Array.from({ length: 40 }, () => watch.update(90, 16));
    expect(results.indexOf(true)).toBe(31);
  });

  it("[GAME-16] a new waypoint starts the count again", () => {
    const watch = new WalkWatch();
    Array.from({ length: 40 }, () => watch.update(90, 16));
    watch.reset();
    expect(watch.update(90, 16)).toBe(false);
  });
});

describe("movement (GAME-02, GAME-09)", () => {
  it("[GAME-09] one arrow key moves in its screen direction, two keys move diagonally at the same speed", () => {
    expect(keyDirection({ left: false, right: true, up: false, down: false })).toEqual({
      x: 1,
      y: 0,
    });
    const diagonal = keyDirection({ left: false, right: true, up: false, down: true });
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1);
    expect(keyDirection({ left: true, right: true, up: false, down: false })).toEqual({
      x: 0,
      y: 0,
    });
  });

  it("[GAME-02] a figure slides along an obstacle instead of stopping at it", () => {
    // Walls at x > 10: a diagonal step into the wall keeps the y-move.
    const walkable = (p: { x: number; y: number }) => p.x <= 10;
    const after = stepPosition({ x: 9, y: 0 }, { x: 3, y: 3 }, walkable);
    expect(after).toEqual({ x: 9, y: 3 });
  });

  it("[GAME-02] a figure does not move into a blocked point", () => {
    const after = stepPosition({ x: 0, y: 0 }, { x: 5, y: 0 }, () => false);
    expect(after).toEqual({ x: 0, y: 0 });
  });

  it("[GAME-02] the figure faces the nearest of its four directions on screen", () => {
    expect(directionOf({ x: 0, y: 1 })).toBe("south");
    expect(directionOf({ x: 1, y: 0 })).toBe("east");
    expect(directionOf({ x: 0, y: -1 })).toBe("north");
    expect(directionOf({ x: -1, y: 0 })).toBe("west");
    expect(directionOf({ x: 0.9, y: 0.5 })).toBe("east");
  });
});

describe("arriving at a waypoint (GAME-10)", () => {
  it("[GAME-10] a long frame next to a waypoint ends on the waypoint without a change of direction", () => {
    const waypoint = { x: 103, y: 50 };
    let position = { x: 100, y: 50 };
    const directions: string[] = [];
    // A step of 8 px (a slow frame) towards a waypoint 3 px away: it must land on the waypoint, not past it.
    for (let frame = 0; frame < 3; frame++) {
      const dx = waypoint.x - position.x;
      const dy = waypoint.y - position.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= 1) break;
      const move = { x: dx / distance, y: dy / distance };
      const length = walkLength(8, distance);
      directions.push(directionOf(move));
      position = stepPosition(position, { x: move.x * length, y: move.y * length }, () => true);
    }
    expect(position).toEqual(waypoint);
    expect(directions).toEqual(["east"]);
  });

  it("[GAME-10] a step far from the waypoint keeps its length; without a waypoint it is the full step", () => {
    expect(walkLength(3, 100)).toBe(3);
    expect(walkLength(3, undefined)).toBe(3);
    expect(walkLength(3, 0.5)).toBe(0.5);
  });
});
