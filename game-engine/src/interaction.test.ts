import { describe, expect, it } from "vitest";
import type { WorldObjectAction } from "@zappaloo/shared";
import {
  actionOf,
  arrivedAt,
  clickableAt,
  clickableInReach,
  collectibleUnder,
  distanceToPicture,
  MAX_SPARKLES,
  nextShineDelay,
  nextSparkleDelay,
  PICTURE_TAP_TOLERANCE,
  type PlacedPicture,
  PORTAL_ARRIVAL,
  shineGradient,
  TAP_TOLERANCE,
  visibleEdge,
  visiblePoint,
} from "./interaction.ts";
import type { ClickableArea, ParsedMap } from "./map-model.ts";

const square = (x: number, y: number, side: number) => [
  { x, y },
  { x: x + side, y },
  { x: x + side, y: y + side },
  { x, y: y + side },
];

const altar: ClickableArea = {
  name: "altar",
  hidden: false,
  polygon: square(0, 0, 40),
  approach: { x: 20, y: 70 },
  preset: { kind: "page", page: "programme" },
};
const egg: ClickableArea = {
  name: "osterei",
  hidden: true,
  polygon: square(400, 0, 16),
  approach: { x: 408, y: 40 },
};
const map = {
  id: "kirche",
  size: { width: 64, height: 32 },
  clickables: [altar, egg],
} as ParsedMap;

describe("clickable objects in play (GAME-16, GAME-06, GAME-15, MAP-15)", () => {
  it("[GAME-16] a tap on an object, or just beside it, means that object; a tap further away means none", () => {
    expect(clickableAt(map, { x: 20, y: 20 })?.name).toBe("altar");
    expect(clickableAt(map, { x: 40 + TAP_TOLERANCE - 1, y: 20 })?.name).toBe("altar");
    expect(clickableAt(map, { x: 40 + TAP_TOLERANCE + 5, y: 20 })).toBeUndefined();
    expect(clickableAt(map, { x: 408, y: 8 })?.name).toBe("osterei");
  });

  it("[GAME-16] Enter or Space activates the nearest object within a tile width of the avatar", () => {
    expect(clickableInReach(map, { x: 20, y: 70 })?.name).toBe("altar");
    expect(clickableInReach(map, { x: 20, y: 90 })?.name).toBe("altar");
    expect(clickableInReach(map, { x: 20, y: 200 })).toBeUndefined();
  });

  it("[GAME-16] the action runs only when the walk has ended at the approach point, or at the nearest reachable point where the way was blocked", () => {
    expect(arrivedAt(altar, altar.approach)).toBe(true);
    expect(
      arrivedAt(altar, { x: altar.approach.x + PORTAL_ARRIVAL - 1, y: altar.approach.y }),
    ).toBe(true);
    // Beside the object or a tile from it is not enough: the figure walks up first.
    expect(arrivedAt(altar, { x: 70, y: 20 })).toBe(false);
    expect(arrivedAt(altar, { x: altar.approach.x + 30, y: altar.approach.y })).toBe(false);
    expect(arrivedAt(altar, { x: 200, y: 200 })).toBe(false);
  });

  // A train of 40 × 20 picture pixels at (100, 100), drawn 1:1: only a body (x 10–29, y 4–13) and a wheel two
  // pixels wide (x 12–13, y 14–19) are visible; the rest of the canvas is transparent (story 6.2g.1).
  const trainPicture: PlacedPicture = {
    x: 100,
    y: 100,
    width: 40,
    height: 20,
    scaleX: 1,
    scaleY: 1,
    alphaAt: (x, y) =>
      (x >= 10 && x <= 29 && y >= 4 && y <= 13) || (x >= 12 && x <= 13 && y >= 14 && y <= 19)
        ? 255
        : 0,
  };
  const train: ClickableArea = {
    name: "zug",
    hidden: false,
    objectId: 7,
    polygon: square(100, 100, 40).map((point) => ({ x: point.x, y: Math.min(point.y, 120) })),
    approach: { x: 120, y: 160 },
    portal: { targetMap: "bahnhof" },
  };
  const station: ParsedMap = { ...map, clickables: [altar, train] };
  const pictures = (area: ClickableArea): PlacedPicture | undefined =>
    area.name === "zug" ? trainPicture : undefined;

  it("[GAME-16] a tap on the transparent canvas of a tile object's picture means no object (a walk on the ground); a tap on a visible pixel or within 4 px of one means the object", () => {
    // On the empty corner of the canvas, inside the picture's rectangle: no object.
    expect(clickableAt(station, { x: 102, y: 101 }, pictures)).toBeUndefined();
    // Under the body beside the wheel, more than 4 px from any visible pixel: no object.
    expect(clickableAt(station, { x: 125, y: 119 }, pictures)).toBeUndefined();
    // On the body, on the thin wheel, and within 4 px left of the wheel (beyond 4 px: none).
    expect(clickableAt(station, { x: 120, y: 108 }, pictures)?.name).toBe("zug");
    expect(clickableAt(station, { x: 113, y: 117 }, pictures)?.name).toBe("zug");
    expect(
      clickableAt(station, { x: 112 - PICTURE_TAP_TOLERANCE + 0.5, y: 119.5 }, pictures)?.name,
    ).toBe("zug");
    expect(
      clickableAt(station, { x: 112 - PICTURE_TAP_TOLERANCE - 0.5, y: 119.5 }, pictures),
    ).toBeUndefined();
    // Without a readable picture, the object counts by its rectangle and the 12 px tolerance, as before.
    expect(clickableAt(station, { x: 102, y: 101 })?.name).toBe("zug");
    // An object drawn as a shape keeps its shape and tolerance.
    expect(clickableAt(station, { x: 40 + TAP_TOLERANCE - 1, y: 20 }, pictures)?.name).toBe(
      "altar",
    );
  });

  it("[GAME-16] the distance to a picture counts its visible pixels where it is drawn, scaled", () => {
    const scaled = { ...trainPicture, scaleX: 2, scaleY: 2 };
    // Pixel (10, 4) covers map pixels 120–122 × 108–110.
    expect(distanceToPicture(scaled, { x: 121, y: 109 }, 4)).toBe(0);
    expect(distanceToPicture(scaled, { x: 117, y: 109 }, 4)).toBe(3);
    expect(distanceToPicture(scaled, { x: 110, y: 109 }, 4)).toBe(Infinity);
  });

  it("[GAME-26][GAME-16] the tap of an indicator aims at a visible pixel of the picture, near its middle", () => {
    const point = visiblePoint(trainPicture);
    expect(point).toBeDefined();
    expect(distanceToPicture(trainPicture, point ?? { x: 0, y: 0 }, 0)).toBe(0);
    expect(point).toEqual({ x: 119.5, y: 109.5 });
    expect(visiblePoint({ ...trainPicture, alphaAt: () => 0 })).toBeUndefined();
  });

  it("[GAME-16] a portal and a clickable object alike are used only on the spot the walk led to, not beside their pictures", () => {
    // Right beside the picture, but away from the approach point: not arrived, so the figure walks first.
    expect(arrivedAt(train, { x: 120, y: 125 })).toBe(false);
    expect(arrivedAt(train, { x: 120, y: 150 })).toBe(false);
    expect(arrivedAt(train, { x: 120 + PORTAL_ARRIVAL - 1, y: 160 })).toBe(true);
    // When the approach point cannot be reached, the walk's end takes its place.
    expect(arrivedAt(train, { x: 140, y: 140 }, { x: 140, y: 141 })).toBe(true);
    expect(arrivedAt(train, { x: 120, y: 160 }, { x: 140, y: 141 })).toBe(false);
    // A clickable object is no different since 2026-12-11.
    expect(arrivedAt(altar, { x: 70, y: 20 })).toBe(false);
    expect(arrivedAt(altar, altar.approach)).toBe(true);
  });

  it("[GAME-16] Enter beside a portal's picture but away from its approach point does not mean the portal", () => {
    expect(clickableInReach(station, { x: 120, y: 95 })).toBeUndefined();
    expect(clickableInReach(station, { x: 120, y: 175 })?.name).toBe("zug");
  });

  it("[MAP-15][GAME-06] an assignment of the admin replaces the preset; without either, nothing happens", () => {
    const none: WorldObjectAction = { kind: "none" };
    const assigned = new Map<string, WorldObjectAction>([
      ["kirche/altar", { kind: "page", page: "profile" }],
    ]);
    expect(actionOf(assigned, "kirche", altar)).toEqual({ kind: "page", page: "profile" });
    expect(actionOf(new Map(), "kirche", altar)).toEqual({ kind: "page", page: "programme" });
    expect(actionOf(new Map(), "kirche", egg)).toEqual(none);
  });

  it("[GAME-15] small sparkles come every 0.15 to 0.45 seconds, at most five at a time, and a shine every 3 to 7 seconds", () => {
    expect(MAX_SPARKLES).toBe(5);
    expect(nextSparkleDelay(() => 0)).toBe(150);
    expect(nextSparkleDelay(() => 0.5)).toBe(300);
    expect(nextSparkleDelay(() => 0.999)).toBeLessThan(450);
    expect(nextShineDelay(() => 0)).toBe(3000);
    expect(nextShineDelay(() => 0.5)).toBe(5000);
    expect(nextShineDelay(() => 0.999)).toBeLessThan(7000);
  });

  it("[GAME-15] the shine is a slanted band that sweeps across the whole picture from left to right", () => {
    const width = 64;
    const height = 48;
    // The position of a corner along the gradient's axis: how far it is from the band's start.
    const along = (line: ReturnType<typeof shineGradient>, x: number, y: number) => {
      const dx = line.x1 - line.x0;
      const dy = line.y1 - line.y0;
      return ((x - line.x0) * dx + (y - line.y0) * dy) / (dx * dx + dy * dy);
    };
    const corners = [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height],
    ] as const;
    // At the start, every corner is behind the band's end: it has not reached the picture.
    const start = shineGradient(width, height, 0);
    expect(corners.every(([x, y]) => along(start, x, y) >= 1 - 1e-9)).toBe(true);
    // At the end, the band has passed every corner.
    const end = shineGradient(width, height, 1);
    expect(corners.every(([x, y]) => along(end, x, y) <= 1e-9)).toBe(true);
    // In between, the band lies across the picture, and it is slanted, not vertical.
    const middle = shineGradient(width, height, 0.5);
    const inside = corners.map(([x, y]) => along(middle, x, y));
    expect(Math.min(...inside)).toBeLessThan(0.5);
    expect(Math.max(...inside)).toBeGreaterThan(0.5);
    expect(middle.y1).not.toBe(middle.y0);
    // It moves to the right.
    expect(shineGradient(width, height, 0.7).x0).toBeGreaterThan(middle.x0);
  });

  it("[GAME-15] sparkles sit on the visible edge of a picture, never on transparent pixels", () => {
    // A 20 × 20 picture whose opaque part is a 10 × 10 square at (4, 4); the rest is transparent.
    const alphaAt = (x: number, y: number) => (x >= 4 && x < 14 && y >= 4 && y < 14 ? 255 : 0);
    const edge = visibleEdge(alphaAt, 20, 20, 2);
    expect(edge.length).toBeGreaterThan(0);
    // Every point is an opaque pixel, and the inside of the square is not an edge.
    expect(edge.every((point) => alphaAt(point.x, point.y) === 255)).toBe(true);
    expect(edge).not.toContainEqual({ x: 8, y: 8 });
    expect(edge).toContainEqual({ x: 4, y: 4 });
    // A fully transparent picture has no edge at all.
    expect(visibleEdge(() => 0, 20, 20)).toEqual([]);
  });
});

describe("collectibles in play (GAME-47)", () => {
  const ring: ClickableArea = {
    name: "ring-1",
    hidden: false,
    polygon: [
      { x: 100, y: 60 },
      { x: 164, y: 60 },
      { x: 164, y: 92 },
      { x: 100, y: 92 },
    ],
    approach: { x: 132, y: 108 },
    collectible: { set: "ringe" },
  };

  it("[GAME-47] walking onto an item's foot point (the bottom centre of its picture) picks it up", () => {
    expect(collectibleUnder([ring], { x: 132, y: 90 }, 20)?.name).toBe("ring-1");
    expect(collectibleUnder([ring], { x: 132, y: 92 }, 20)?.name).toBe("ring-1");
  });

  it("[GAME-47] standing beside or above the picture, away from its foot, does not", () => {
    expect(collectibleUnder([ring], { x: 132, y: 60 }, 20)).toBeUndefined();
    expect(collectibleUnder([ring], { x: 200, y: 92 }, 20)).toBeUndefined();
  });

  it("[GAME-47] the nearest of two items within reach is taken", () => {
    const other = {
      ...ring,
      name: "ring-2",
      polygon: ring.polygon.map((p) => ({ x: p.x + 20, y: p.y })),
    };
    expect(collectibleUnder([ring, other], { x: 146, y: 92 }, 20)?.name).toBe("ring-2");
  });
});
