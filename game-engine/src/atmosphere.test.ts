import { describe, expect, it } from "vitest";
import { atmospherePlan } from "./atmosphere-plan.ts";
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
  FLIGHT_SPEED,
  FlightSchedule,
  flightGone,
  flyFlight,
  makeFlight,
  nextFlightIn,
} from "./flyers.ts";
import {
  FOG_CELL,
  FOG_FADE_TILES,
  distanceOutsideBorders,
  FOG_INSET_TILES,
  fogOpacity,
  signedBorderDistance,
  fogRaster,
  insideBorders,
} from "./fog.ts";

const TILE = 64;
/** A border: a square from (0, 0) to (400, 400). */
const square = [
  { x: 0, y: 0 },
  { x: 400, y: 0 },
  { x: 400, y: 400 },
  { x: 0, y: 400 },
];

/** A random number generator that gives these numbers in turn, and 0.5 afterwards. */
const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[index++] ?? 0.5;
};

describe("the fog (GAME-33)", () => {
  it("[GAME-33] inside the border the view is clear; outside it the fog thickens over about one tile width and then covers everything", () => {
    expect(FOG_FADE_TILES).toBe(1);
    const fade = FOG_FADE_TILES * TILE;
    expect(fogOpacity(0, TILE)).toBe(0);
    expect(fogOpacity(-5, TILE)).toBe(0);
    expect(fogOpacity(fade / 2, TILE)).toBeCloseTo(0.5, 5);
    expect(fogOpacity(fade, TILE)).toBe(1);
    expect(fogOpacity(fade * 3, TILE)).toBe(1);
    // It thickens steadily: more fog, further out.
    const steps = [0.1, 0.3, 0.5, 0.7, 0.9].map((part) => fogOpacity(part * fade, TILE));
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
  });

  it("[GAME-33] the signed distance to the border is negative inside and positive outside", () => {
    expect(signedBorderDistance({ x: 100, y: 200 }, [square])).toBe(-100);
    expect(signedBorderDistance({ x: 500, y: 200 }, [square])).toBe(100);
    expect(signedBorderDistance({ x: 100, y: 200 }, [])).toBe(Number.POSITIVE_INFINITY);
  });

  it("[GAME-33] a point inside a border is at distance 0, one outside has its distance from the border, the nearest of several borders counts", () => {
    expect(insideBorders({ x: 200, y: 200 }, [square])).toBe(true);
    expect(distanceOutsideBorders({ x: 200, y: 200 }, [square])).toBe(0);
    expect(distanceOutsideBorders({ x: 500, y: 200 }, [square])).toBe(100);
    const other = square.map((point) => ({ x: point.x + 1000, y: point.y }));
    expect(distanceOutsideBorders({ x: 900, y: 200 }, [square, other])).toBe(100);
    expect(distanceOutsideBorders({ x: 200, y: 200 }, [])).toBe(Number.POSITIVE_INFINITY);
  });

  it("[GAME-33] the raster is clear inside, fully covering far out, and in between it thickens outwards", () => {
    const bounds = { x: 0, y: 0, width: 400, height: 400 };
    const raster = fogRaster(bounds, [square], TILE);
    // The area is the map's bounds with the fade around it, so the fog is complete wherever the camera can look.
    expect(raster.area.x).toBe(-FOG_FADE_TILES * TILE);
    expect(raster.area.width).toBe(400 + 2 * FOG_FADE_TILES * TILE);
    const at = (x: number, y: number) => {
      const column = Math.floor((x - raster.area.x) / FOG_CELL);
      const row = Math.floor((y - raster.area.y) / FOG_CELL);
      return raster.alpha[row * raster.columns + column] ?? -1;
    };
    expect(at(200, 200)).toBe(0);
    // The fog starts inside the border, half a tile width before the line: clear before that, thick at the line.
    const inset = FOG_INSET_TILES * TILE;
    expect(at(inset + 12, 200)).toBe(0);
    expect(at(inset - 12, 200)).toBeGreaterThan(0);
    expect(at(4, 200)).toBeGreaterThan(at(inset - 12, 200));
    expect(at(4, 200)).toBeGreaterThan(80);
    const near = at(-4, 200);
    const further = at(-20, 200);
    const far = at(-FOG_FADE_TILES * TILE + 4, 200);
    expect(near).toBeGreaterThan(0);
    expect(further).toBeGreaterThan(near);
    expect(far).toBeGreaterThan(further);
    // At the edge of the area the fog is nearly complete.
    expect(far).toBeGreaterThan(240);
  });
});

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

describe("which effects a map gets (GAME-31 – GAME-34)", () => {
  const map = (
    atmosphere: Partial<{ clouds: boolean; flyers: boolean; fog: boolean }> = {},
    borders = [square],
  ) => ({
    atmosphere: { clouds: true, flyers: true, fog: true, ...atmosphere },
    obstacles: { borders },
  });
  const flyer = { size: { width: 8, height: 8 }, flying: { east: [], west: [] } };
  const flyers = [flyer];

  it("[GAME-34] every effect is on by default", () => {
    expect(atmospherePlan(map(), { flyers }, false)).toEqual({
      fog: true,
      clouds: true,
      flyers: true,
    });
  });

  it("[GAME-34] a map property switches one effect off, and the others stay", () => {
    expect(atmospherePlan(map({ clouds: false }), { flyers }, false)).toEqual({
      fog: true,
      clouds: false,
      flyers: true,
    });
    expect(atmospherePlan(map({ flyers: false }), { flyers }, false)).toEqual({
      fog: true,
      clouds: true,
      flyers: false,
    });
    expect(atmospherePlan(map({ fog: false }), { flyers }, false)).toEqual({
      fog: false,
      clouds: true,
      flyers: true,
    });
    expect(
      atmospherePlan(map({ clouds: false, flyers: false, fog: false }), { flyers }, false),
    ).toEqual({
      fog: false,
      clouds: false,
      flyers: false,
    });
  });

  it("[GAME-33] a map without a border has no fog", () => {
    expect(atmospherePlan(map({}, []), { flyers }, false).fog).toBe(false);
  });

  it("[GAME-32] without a flyer in the world there are no flyers", () => {
    expect(atmospherePlan(map(), { flyers: [] }, false)).toEqual({
      fog: true,
      clouds: true,
      flyers: false,
    });
  });

  it("[GAME-34] with reduced motion there are no clouds and no flyers, and the fog stays", () => {
    expect(atmospherePlan(map(), { flyers }, true)).toEqual({
      fog: true,
      clouds: false,
      flyers: false,
    });
  });
});
