import { describe, expect, it } from "vitest";
import { MIST_COLOUR, MIST_CSS, atmospherePlan } from "./atmosphere-plan.ts";
import {
  CLOUD_MIN_COUNT,
  CLOUD_OPACITY,
  CLOUD_MAX_COUNT,
  CLOUD_PER_AREA,
  CLOUD_SPEED,
  CloudField,
  cloudCount,
} from "./clouds.ts";
import {
  FLIGHT_EVERY_MS,
  FLIGHT_HEIGHT,
  FLIGHT_SPEED,
  FlightSchedule,
  HEARING_MARGIN,
  flightGone,
  flyerFrame,
  flyFlight,
  makeFlight,
  nextFlightIn,
} from "./flyers.ts";
import { flyerSoundGain, groundDistance } from "./sound-mix.ts";

/** A random number generator that gives these numbers in turn, and 0.5 afterwards. */
const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[index++] ?? 0.5;
};

describe("the cloud shadows (GAME-31)", () => {
  const bounds = { x: -300, y: 0, width: 2800, height: 1400 };

  it("[GAME-31] a shadow is faint, and there are more of them over a larger map, so that one is in view", () => {
    expect(CLOUD_OPACITY).toBeGreaterThan(0.05);
    expect(CLOUD_OPACITY).toBeLessThanOrEqual(0.15);
    expect(cloudCount({ ...bounds, width: 300 })).toBe(CLOUD_MIN_COUNT);
    expect(cloudCount(bounds)).toBe(Math.ceil((bounds.width * bounds.height) / CLOUD_PER_AREA));
    // A world of 100 × 100 tiles (6400 × 3200 pixels) has dozens, not five: a screen sees about one.
    const large = cloudCount({ x: -3200, y: 0, width: 6400, height: 3200 });
    expect(large).toBeGreaterThan(40);
    expect(large).toBeLessThanOrEqual(CLOUD_MAX_COUNT);
    expect(cloudCount({ x: 0, y: 0, width: 100_000, height: 100_000 })).toBe(CLOUD_MAX_COUNT);
  });

  it("[GAME-31] the shadows are spread over the map when it is entered, at random heights inside it", () => {
    const field = new CloudField(bounds, 3);
    expect(field.clouds).toHaveLength(cloudCount(bounds));
    for (const cloud of field.clouds) {
      expect(cloud.y).toBeGreaterThanOrEqual(bounds.y);
      expect(cloud.y).toBeLessThanOrEqual(bounds.y + bounds.height);
      expect(cloud.height).toBe(cloud.width / 2);
      expect(cloud.shape).toBeLessThan(3);
    }
    expect(new Set(field.clouds.map((cloud) => Math.round(cloud.y))).size).toBeGreaterThan(1);
  });

  it("[GAME-31] a shadow drifts from left to right at its own speed", () => {
    const field = new CloudField(bounds, 3);
    const [first] = field.clouds;
    if (first === undefined) throw new Error("no cloud");
    const before = first.x;
    field.update(1000);
    expect(first.x - before).toBeCloseTo(first.speed, 5);
    expect(first.speed).toBeGreaterThanOrEqual(CLOUD_SPEED.min);
    expect(first.speed).toBeLessThanOrEqual(CLOUD_SPEED.max);
  });

  it("[GAME-31] a shadow that has crossed the map is replaced by one that starts outside the left boundary", () => {
    const field = new CloudField(bounds, 3, sequence(0.9, 0.5, 0.5, 0.5, 0.1, 0.5, 0.5, 0.5));
    const edge = bounds.x + bounds.width;
    // Everything crosses within a long time; no shadow ever stays beyond the right boundary.
    for (let step = 0; step < 4000; step++) {
      field.update(500);
      for (const cloud of field.clouds) expect(cloud.x - cloud.width / 2).toBeLessThanOrEqual(edge);
    }
    // A new one starts completely outside the left boundary.
    const fresh = new CloudField(bounds, 3, () => 0);
    for (const cloud of fresh.clouds) {
      expect(cloud.x - cloud.width / 2).toBeLessThanOrEqual(bounds.x + bounds.width);
    }
    const [one] = fresh.clouds;
    if (one === undefined) throw new Error("no cloud");
    one.x = edge + one.width; // across
    fresh.update(1000);
    const replaced = fresh.clouds[0];
    expect(replaced?.x ?? 0).toBeLessThanOrEqual(bounds.x);
    expect((replaced?.x ?? 0) + (replaced?.width ?? 0) / 2).toBeLessThanOrEqual(bounds.x + 1);
  });
});

describe("the flyers (GAME-32)", () => {
  /** What the camera sees, in map pixels. */
  const view = { x: 1000, y: 500, width: 400, height: 300 };
  const margin = 20;
  const both = { directions: ["east", "west"], margin } as const;
  const flyers = [both];

  it("[GAME-32] a flight comes every 20 to 60 seconds", () => {
    expect(nextFlightIn(() => 0)).toBe(FLIGHT_EVERY_MS.min);
    expect(nextFlightIn(() => 0.999999)).toBeLessThan(FLIGHT_EVERY_MS.max);
    expect(nextFlightIn(() => 0.5)).toBe(40_000);
  });

  it("[GAME-32] a flight is one sprite that comes in from the side of the view, at a height inside it, in map pixels", () => {
    const east = makeFlight(view, flyers, () => 0);
    const west = makeFlight(view, flyers, () => 0.999999);
    expect(east.direction).toBe("east");
    expect(east.x).toBe(view.x - margin);
    expect(west.direction).toBe("west");
    expect(west.x).toBe(view.x + view.width + margin);
    for (const flight of [east, west]) {
      expect(flight.y).toBeGreaterThan(view.y);
      expect(flight.y).toBeLessThan(view.y + view.height);
      expect(flight.speed).toBeGreaterThanOrEqual(FLIGHT_SPEED.min);
      expect(flight.speed).toBeLessThanOrEqual(FLIGHT_SPEED.max);
    }
  });

  it("[GAME-32] a flight picks one flyer at random, and flies only the directions the flyer has a picture for", () => {
    const bird = { directions: ["east", "west"], margin: 10 } as const;
    const airplane = { directions: ["west"], margin: 30 } as const;
    const both = [bird, airplane];
    // The first draw picks the flyer, the second its direction.
    expect(makeFlight(view, both, () => 0).flyer).toBe(0);
    expect(makeFlight(view, both, () => 0.999999).flyer).toBe(1);
    // Every direction of the airplane that is drawn is the west: it never flies to the east, so its text is never mirrored.
    for (const draw of [0, 0.3, 0.6, 0.999999]) {
      const flight = makeFlight(view, [airplane], () => draw);
      expect(flight.direction).toBe("west");
      expect(flight.margin).toBe(30);
      expect(flight.x).toBe(view.x + view.width + 30);
    }
    // Both flyers are picked over many flights, the bird in both directions.
    let step = 0;
    const picks = new Set<string>();
    const random = () => ((step += 1) * 0.6180339887) % 1;
    for (let count = 0; count < 200; count += 1) {
      const flight = makeFlight(view, both, random);
      picks.add(`${String(flight.flyer)}:${flight.direction}`);
    }
    expect([...picks].sort()).toEqual(["0:east", "0:west", "1:west"]);
  });

  it("[GAME-32] a flight flies at a fixed place in the world: the view moving does not move it", () => {
    const flight = makeFlight(view, flyers, () => 0);
    const height = flight.y;
    flyFlight(flight, 1000);
    expect(flight.x).toBe(view.x - margin + flight.speed);
    expect(flight.y).toBe(height);
    const west = makeFlight(view, flyers, () => 0.99);
    const started = west.x;
    flyFlight(west, 2000);
    expect(west.x).toBe(started - 2 * west.speed);
  });

  it("[GAME-32] a grid flight follows the map's grid axis: east to the right and down, west to the left and down, at the horizontal speed of a level one", () => {
    const grid = [{ directions: ["east", "west"], margin, path: "grid" }] as const;
    const slope = 0.5;
    const east = makeFlight(view, grid, () => 0, slope);
    const level = makeFlight(view, flyers, () => 0, slope);
    const levelTop = level.y;
    expect(east.slope).toBe(slope);
    expect(level.slope).toBe(0);
    const top = east.y;
    flyFlight(east, 2000);
    expect(east.x).toBe(view.x - margin + 2 * east.speed);
    expect(east.y).toBeCloseTo(top + slope * 2 * east.speed);
    // Same speed along x as a level flight, which does not sink.
    flyFlight(level, 2000);
    expect(level.x).toBeCloseTo(east.x);
    expect(level.y).toBe(levelTop);
    const west = makeFlight(view, grid, () => 0.999999, slope);
    expect(west.direction).toBe("west");
    const start = { x: west.x, y: west.y };
    flyFlight(west, 1000);
    expect(west.x).toBe(start.x - west.speed);
    expect(west.y).toBeCloseTo(start.y + slope * west.speed);
    // The slope is the map's tile height over its width.
    const steep = makeFlight(view, grid, () => 0, 1);
    const y = steep.y;
    flyFlight(steep, 1000);
    expect(steep.y - y).toBeCloseTo(steep.speed);
  });

  it("[GAME-32] a grid flight starts at a height from which it still crosses the view's width; a level flight keeps the whole range", () => {
    const grid = [{ directions: ["east"], margin, path: "grid" }] as const;
    const level = [{ directions: ["east"], margin }] as const;
    const slope = 0.5;
    // A wide view: the drop over its width (0.5 × 440 map pixels of 300) takes the whole range, so every flight starts at the minimum.
    for (const draw of [0, 0.5, 0.999999]) {
      expect(makeFlight(view, grid, () => draw, slope).y).toBeCloseTo(
        view.y + FLIGHT_HEIGHT.min * view.height,
      );
    }
    // A narrow view: the drop is taken off the top of the range.
    const narrow = { x: 0, y: 0, width: 100, height: 300 };
    const drop = (slope * (narrow.width + 2 * margin)) / narrow.height;
    const highest = makeFlight(narrow, grid, () => 0.999999, slope);
    expect(highest.y / narrow.height).toBeCloseTo(FLIGHT_HEIGHT.max - drop, 3);
    // The same view with a level flight has the range as ever.
    expect(makeFlight(narrow, level, () => 0.999999, slope).y / narrow.height).toBeCloseTo(
      FLIGHT_HEIGHT.max,
      3,
    );
    // Whatever the start, a grid flight starting at the minimum is inside the view.
    const lowest = makeFlight(view, grid, () => 0, slope);
    expect(lowest.y).toBeGreaterThan(view.y);
  });

  it("[GAME-32] a grid flight is gone below the view as well as on the far side; a level flight never leaves at the bottom", () => {
    const grid = [{ directions: ["east"], margin, marginY: 10, path: "grid" }] as const;
    const flight = makeFlight(view, grid, () => 0, 0.5);
    expect(flightGone(flight, view)).toBe(false);
    flight.y = view.y + view.height + 10;
    expect(flightGone(flight, view)).toBe(false);
    flight.y = view.y + view.height + 11;
    expect(flightGone(flight, view)).toBe(true);
    // The schedule ends a grid flight that sinks out of a small view before it has crossed.
    const small = { x: 0, y: 0, width: 400, height: 40 };
    const schedule = new FlightSchedule(grid, () => 0, 0.5);
    schedule.update(FLIGHT_EVERY_MS.min + 1, small);
    expect(schedule.flight).toBeDefined();
    let steps = 0;
    while (schedule.flight !== undefined && steps < 10_000) {
      schedule.update(100, small);
      steps += 1;
    }
    expect(schedule.flight).toBeUndefined();
  });

  it("[GAME-32] the frames of a still flyer are played at 8 frames per second in a loop; one picture stays", () => {
    const frames = ["a", "b", "c"];
    expect(flyerFrame(frames, 0)).toBe("a");
    expect(flyerFrame(frames, 124)).toBe("a");
    expect(flyerFrame(frames, 125)).toBe("b");
    expect(flyerFrame(frames, 250)).toBe("c");
    expect(flyerFrame(frames, 375)).toBe("a");
    expect(flyerFrame(["only"], 99_999)).toBe("only");
    expect(flyerFrame<string>([], 0)).toBeUndefined();
  });

  it("[GAME-32] a flight is gone when it has left the view on the other side", () => {
    const east = makeFlight(view, flyers, () => 0);
    expect(flightGone(east, view)).toBe(false);
    east.x = view.x + view.width + margin;
    expect(flightGone(east, view)).toBe(false);
    east.x = view.x + view.width + margin + 1;
    expect(flightGone(east, view)).toBe(true);
    const west = makeFlight(view, flyers, () => 0.99);
    west.x = view.x - margin + 1;
    expect(flightGone(west, view)).toBe(false);
    west.x = view.x - margin - 1;
    expect(flightGone(west, view)).toBe(true);
  });

  it("[GAME-32] the schedule waits, then sends one flight at a time across the view, then waits again", () => {
    const schedule = new FlightSchedule(flyers, () => 0);
    expect(schedule.flight).toBeUndefined();
    schedule.update(FLIGHT_EVERY_MS.min - 1, view);
    expect(schedule.flight).toBeUndefined();
    schedule.update(2, view);
    expect(schedule.flight).toBeDefined();
    // It flies until it is gone; there is never a second one while it is in the view.
    let steps = 0;
    while (schedule.flight !== undefined && steps < 10_000) {
      schedule.update(100, view);
      steps += 1;
    }
    expect(schedule.flight).toBeUndefined();
    expect(steps).toBeGreaterThan(10);
    schedule.update(FLIGHT_EVERY_MS.min - 1, view);
    expect(schedule.flight).toBeUndefined();
    schedule.update(2, view);
    expect(schedule.flight).toBeDefined();
  });

  it("[GAME-32] a flyer without a picture for any direction never flies; without a flyer there is no flight", () => {
    const none = new FlightSchedule([{ directions: [], margin }], () => 0);
    none.update(FLIGHT_EVERY_MS.max * 2, view);
    expect(none.flight).toBeUndefined();
    const empty = new FlightSchedule([], () => 0);
    empty.update(FLIGHT_EVERY_MS.max * 2, view);
    expect(empty.flight).toBeUndefined();
  });
});

describe("a flyer with a sound comes and goes out of earshot (GAME-32, story 6.5k)", () => {
  const view = { x: 1000, y: 500, width: 400, height: 300 };
  const size = { width: 64, height: 32 };
  // The player in the middle of the view; the radius of the sound is 12 tiles, as for the airplane of the test world.
  const listener = { player: { x: 1200, y: 650 }, size };
  const radius = 12;
  const plane = { directions: ["east", "west"], margin: 136, soundRadius: radius } as const;
  const grid = { ...plane, path: "grid" } as const;

  it("[GAME-32][GAME-48] it starts 30 % beyond its radius from the player, so its sound starts at silence", () => {
    for (const shape of [plane, grid]) {
      for (const draw of [0, 0.5, 0.999999]) {
        const flight = makeFlight(view, [shape], () => draw, 0.5, listener);
        expect(flight.hearing).toBeCloseTo(radius * HEARING_MARGIN);
        expect(groundDistance(flight, listener.player, size)).toBeCloseTo(
          radius * HEARING_MARGIN,
          6,
        );
        expect(flyerSoundGain(flight, listener.player, size, radius, 1)).toBe(0);
        // It starts on the side it comes from, far outside the view.
        if (flight.direction === "east") expect(flight.x).toBeLessThan(view.x - shape.margin);
        else expect(flight.x).toBeGreaterThan(view.x + view.width + shape.margin);
      }
    }
  });

  it("[GAME-32][GAME-48] it grows louder step by step up to the player and softer after, and is gone out of earshot on the other side", () => {
    for (const shape of [plane, grid]) {
      const flight = makeFlight(view, [shape], () => 0, 0.5, listener);
      const gains: number[] = [];
      let steps = 0;
      while (!flightGone(flight, view, listener) && steps < 100_000) {
        gains.push(flyerSoundGain(flight, listener.player, size, radius, 1));
        flyFlight(flight, 100);
        steps += 1;
      }
      expect(flightGone(flight, view, listener)).toBe(true);
      expect(flyerSoundGain(flight, listener.player, size, radius, 1)).toBe(0);
      const loudest = Math.max(...gains);
      const peak = gains.indexOf(loudest);
      expect(gains[0]).toBe(0);
      expect(loudest).toBeGreaterThan(0.5);
      for (let i = 1; i <= peak; i += 1) expect(gains[i]).toBeGreaterThanOrEqual(gains[i - 1] ?? 0);
      for (let i = peak + 1; i < gains.length; i += 1) {
        expect(gains[i]).toBeLessThanOrEqual(gains[i - 1] ?? 1);
      }
      // At the slowest speed it takes well over ten seconds from silence to its loudest.
      expect(peak * 100).toBeGreaterThan(10_000);
    }
  });

  it("[GAME-32] it is not gone while it is still in earshot, even outside the view, and stays while the player follows it", () => {
    const flight = makeFlight(view, [plane], () => 0, 0.5, listener);
    while (flight.x <= listener.player.x + 300) flyFlight(flight, 100);
    expect(flightGone(flight, view, listener)).toBe(false);
    const follower = { player: { x: flight.x - 100, y: flight.y }, size };
    for (let i = 0; i < 200; i += 1) {
      flyFlight(flight, 100);
      follower.player.x = flight.x - 100;
      expect(flightGone(flight, view, follower)).toBe(false);
    }
  });

  it("[GAME-32] a silent flyer keeps the short flight across the view", () => {
    const bird = { directions: ["east"], margin: 20 } as const;
    const flight = makeFlight(view, [bird], () => 0, 0.5, listener);
    expect(flight.hearing).toBeUndefined();
    expect(flight.x).toBe(view.x - 20);
  });
});

describe("which effects a map gets (GAME-31, GAME-32, GAME-34)", () => {
  const map = (atmosphere: Partial<{ clouds: boolean; flyers: boolean }> = {}) => ({
    atmosphere: { clouds: true, flyers: true, ...atmosphere },
  });
  const flyer = { size: { width: 8, height: 8 }, flying: { east: [], west: [] } };
  const flyers = [flyer];

  it("[GAME-34] every effect is on by default", () => {
    expect(atmospherePlan(map(), { flyers }, false)).toEqual({ clouds: true, flyers: true });
  });

  it("[GAME-34] a map property switches one effect off, and the others stay", () => {
    expect(atmospherePlan(map({ clouds: false }), { flyers }, false)).toEqual({
      clouds: false,
      flyers: true,
    });
    expect(atmospherePlan(map({ flyers: false }), { flyers }, false)).toEqual({
      clouds: true,
      flyers: false,
    });
  });

  it("[GAME-34] there is no fog in the plan, whatever the map has (GAME-33 is withdrawn)", () => {
    expect(Object.keys(atmospherePlan(map(), { flyers }, false)).sort()).toEqual([
      "clouds",
      "flyers",
    ]);
  });

  it("[GAME-32] without a flyer in the world there are no flyers", () => {
    expect(atmospherePlan(map(), { flyers: [] }, false)).toEqual({ clouds: true, flyers: false });
  });

  it("[GAME-34] with reduced motion there are no clouds and no flyers", () => {
    expect(atmospherePlan(map(), { flyers }, true)).toEqual({ clouds: false, flyers: false });
  });

  it("[GAME-55] the mist colour is (223, 230, 233) in both spellings", () => {
    expect(MIST_COLOUR).toEqual({ r: 223, g: 230, b: 233 });
    expect(MIST_CSS).toBe("#dfe6e9");
  });
});
