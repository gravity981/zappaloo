import { describe, expect, it } from "vitest";
import {
  FULL_TILES,
  MARKER_RED,
  MARKER_WHITE,
  NEAR_TILES,
  STRIPE_BAND,
  STRIPE_LAYERS,
  STRIPE_WIDTH,
  proximityAlpha,
  wallMarker,
} from "./wall-marker.ts";

/** A 100 × 100 square, its top edge `y = 0` and its right edge `x = 100`. */
const SQUARE = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

const onTop = (point: { x: number; y: number }): boolean => Math.abs(point.y) < 1e-6;
const onRight = (point: { x: number; y: number }): boolean => Math.abs(point.x - 100) < 1e-6;

describe("the marker of a wall near the player", () => {
  it("[GAME-49] marks the outline around the nearest point, as far as the reach each side", () => {
    const marker = wallMarker(SQUARE, { x: 50, y: -10 }, 20);
    expect(marker?.distance).toBeCloseTo(10);
    const xs = marker?.lines.flatMap((line) => [line.a.x, line.b.x]) ?? [];
    expect(Math.min(...xs)).toBeCloseTo(30);
    expect(Math.max(...xs)).toBeCloseTo(70);
    expect(marker?.lines.every((line) => onTop(line.a) && onTop(line.b))).toBe(true);
  });

  it("[GAME-49] near a corner the marker shows a part of both edges, not only one", () => {
    const marker = wallMarker(SQUARE, { x: 96, y: -4 }, 40);
    const lines = marker?.lines.filter((line) => line.alpha > 0) ?? [];
    expect(lines.some((line) => onTop(line.a) && onTop(line.b))).toBe(true);
    expect(lines.some((line) => onRight(line.a) && onRight(line.b))).toBe(true);
    // Both reach as far along their edge as the stretch goes: 40 px in all round the corner.
    const lengths = lines.reduce(
      (sum, line) => sum + Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y),
      0,
    );
    expect(lengths).toBeCloseTo(80, 0);
  });

  it("[GAME-49] the line fades out towards the ends of the stretch", () => {
    const marker = wallMarker(SQUARE, { x: 50, y: -10 }, 20);
    const lines = [...(marker?.lines ?? [])].sort((a, b) => a.a.x - b.a.x);
    const alphas = lines.map((line) => line.alpha);
    const middle = Math.max(...alphas);
    expect(middle).toBeGreaterThan(0.8);
    expect(alphas[0]).toBeLessThan(0.3);
    expect(alphas.at(-1)).toBeLessThan(0.3);
  });

  it("[GAME-49] the stripe is 10 pixels wide behind the line, on the far side from the player, and fades towards the back", () => {
    const marker = wallMarker(SQUARE, { x: 50, y: -10 }, 20);
    const quads = marker?.quads ?? [];
    const depths = quads.flatMap((quad) => quad.points.map((point) => point.y));
    // The player is above the wall, so the stripe lies below the top edge: inside the square.
    expect(Math.min(...depths)).toBeCloseTo(0);
    expect(Math.max(...depths)).toBeCloseTo(STRIPE_WIDTH);
    const nearLayer = quads.find((quad) => quad.points[2].y <= STRIPE_WIDTH / STRIPE_LAYERS + 1e-6);
    const farLayer = quads.find(
      (quad) => quad.points[0].y >= STRIPE_WIDTH - STRIPE_WIDTH / STRIPE_LAYERS - 1e-6,
    );
    expect(nearLayer?.alpha ?? 0).toBeGreaterThan(0);
    // Layer by layer towards the back the strongest piece gets fainter.
    const strongest = (layer: number): number =>
      Math.max(
        ...quads
          .filter(
            (quad) => Math.abs(quad.points[0].y - (layer * STRIPE_WIDTH) / STRIPE_LAYERS) < 1e-6,
          )
          .map((quad) => quad.alpha),
      );
    for (let layer = 1; layer < STRIPE_LAYERS; layer++) {
      expect(strongest(layer)).toBeLessThan(strongest(layer - 1));
    }
    expect(farLayer).toBeDefined();
    expect(marker?.quads.some((quad) => quad.colour === MARKER_RED)).toBe(true);
    expect(marker?.quads.some((quad) => quad.colour === MARKER_WHITE)).toBe(true);
  });

  it("[GAME-49] the bands stay where they are when the player moves along the wall", () => {
    const first = wallMarker(SQUARE, { x: 50, y: -10 }, 30);
    const moved = wallMarker(SQUARE, { x: 55, y: -10 }, 30);
    // A piece along the line that both stretches show, as its start on the line, colour and shape.
    const key = (marker: typeof first, x: number) =>
      marker?.quads.find((quad) => onTop(quad.points[0]) && Math.abs(quad.points[0].x - x) < 1e-6);
    const a = key(first, 40);
    const b = key(moved, 40);
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    expect(b?.colour).toBe(a?.colour);
    expect(b?.points).toEqual(a?.points);
    // Its opacity does change with the stretch, but its place does not.
    expect(STRIPE_BAND).toBe(5);
  });

  it("[GAME-49] the marker fades with the distance: full near, gone from 1.5 tiles", () => {
    const tile = 64;
    expect(proximityAlpha(0, tile)).toBe(1);
    expect(proximityAlpha(FULL_TILES * tile, tile)).toBe(1);
    expect(proximityAlpha(NEAR_TILES * tile, tile)).toBe(0);
    expect(proximityAlpha(1000, tile)).toBe(0);
    const middle = proximityAlpha(((FULL_TILES + NEAR_TILES) / 2) * tile, tile);
    expect(middle).toBeCloseTo(0.5);
    expect(proximityAlpha(40, tile)).toBeGreaterThan(proximityAlpha(60, tile));
  });
});
