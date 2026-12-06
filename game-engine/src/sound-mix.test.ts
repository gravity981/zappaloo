import { describe, expect, it } from "vitest";
import {
  filesOf,
  flyerSoundGain,
  groundDistance,
  musicPlaysOn,
  soundGain,
  startsOnce,
} from "./sound-mix.ts";

const TILE = { width: 64, height: 32 };

describe("the rules of the game's sound", () => {
  it("[GAME-48][MAP-27] measures the distance on the ground in tiles: one step along a tile axis is one tile", () => {
    const origin = { x: 0, y: 0 };
    // One tile along the column axis is (w/2, h/2) on screen; along the row axis (−w/2, h/2).
    expect(groundDistance(origin, { x: 32, y: 16 }, TILE)).toBeCloseTo(1);
    expect(groundDistance(origin, { x: -32, y: 16 }, TILE)).toBeCloseTo(1);
    expect(groundDistance(origin, { x: 96, y: 48 }, TILE)).toBeCloseTo(3);
    // Straight right on screen is one tile along both axes: √2 tiles on the ground.
    expect(groundDistance(origin, { x: 64, y: 0 }, TILE)).toBeCloseTo(Math.SQRT2);
    // Straight down as well: the range is a circle on the ground, twice as wide as high on screen.
    expect(groundDistance(origin, { x: 0, y: 32 }, TILE)).toBeCloseTo(Math.SQRT2);
    // Another tile size gives the same tiles.
    expect(groundDistance(origin, { x: 64, y: 32 }, { width: 128, height: 64 })).toBeCloseTo(1);
    expect(groundDistance({ x: 10, y: 20 }, { x: 10, y: 20 }, TILE)).toBe(0);
  });

  it("[GAME-48] a sound is at its volume at its point and falls linearly to silence at its radius", () => {
    expect(soundGain(0, 100, 0.8)).toBeCloseTo(0.8);
    expect(soundGain(50, 100, 0.8)).toBeCloseTo(0.4);
    expect(soundGain(100, 100, 1)).toBe(0);
    expect(soundGain(150, 100, 1)).toBe(0);
  });

  it("[GAME-32][GAME-48] a flyer's sound is at full volume above the player and fades linearly to silence at its radius, measured on the ground", () => {
    const player = { x: 500, y: 300 };
    expect(flyerSoundGain(player, player, TILE, 10, 1)).toBe(1);
    // Five tiles along a tile axis is half the radius of ten.
    expect(flyerSoundGain({ x: 500 + 5 * 32, y: 300 + 5 * 16 }, player, TILE, 10, 1)).toBeCloseTo(
      0.5,
    );
    expect(flyerSoundGain({ x: 500 + 10 * 32, y: 300 + 10 * 16 }, player, TILE, 10, 1)).toBe(0);
    expect(flyerSoundGain({ x: 5000, y: 300 }, player, TILE, 10, 1)).toBe(0);
    // The same place is louder with a larger radius: each flyer has its own.
    const place = { x: 500 + 5 * 32, y: 300 + 5 * 16 };
    expect(flyerSoundGain(place, player, TILE, 20, 1)).toBeCloseTo(0.75);
    expect(flyerSoundGain(place, player, TILE, 4, 1)).toBe(0);
    // The volume is its loudness at the flyer: half of it halves the gain everywhere.
    expect(flyerSoundGain(place, player, TILE, 20, 0.5)).toBeCloseTo(0.375);
    expect(flyerSoundGain(player, player, TILE, 10, 0)).toBe(0);
  });

  it("[GAME-48] a sound that does not loop starts on each entry into its range, not while it still plays", () => {
    expect(startsOnce(false, true, false)).toBe(true);
    expect(startsOnce(true, true, false)).toBe(false);
    expect(startsOnce(false, true, true)).toBe(false);
    expect(startsOnce(true, false, false)).toBe(false);
  });

  it("[GAME-48] the music plays on through a change of map only when the next map has the same file", () => {
    expect(musicPlaysOn({ file: "a.mp3", volume: 1 }, { file: "a.mp3", volume: 0.5 })).toBe(true);
    expect(musicPlaysOn({ file: "a.mp3", volume: 1 }, { file: "b.mp3", volume: 1 })).toBe(false);
    expect(musicPlaysOn({ file: "a.mp3", volume: 1 }, undefined)).toBe(false);
    expect(musicPlaysOn(undefined, { file: "a.mp3", volume: 1 })).toBe(false);
  });

  it("[GAME-48] a map needs its music's file and its sounds' files, each once", () => {
    const sound = (name: string, file: string) => ({
      name,
      file,
      position: { x: 0, y: 0 },
      radius: 2,
      loop: true,
      volume: 1,
    });
    expect(
      filesOf([sound("a", "x.mp3"), sound("b", "x.mp3"), sound("c", "y.mp3")], {
        file: "m.mp3",
        volume: 1,
      }),
    ).toEqual(["m.mp3", "x.mp3", "y.mp3"]);
  });
});
