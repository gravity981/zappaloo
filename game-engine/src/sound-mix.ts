// The rules of the game's sound (sw-architecture.md 14.4 "Sound", GAME-48, MAP-27), as pure functions: how far the
// player is from a sound on the ground, how loud the sound is there, when a sound that does not loop starts, and which
// music plays on through a change of map. The Web Audio part is in `game-audio.ts`.
import type { Point, TileSize } from "./geometry.ts";

/** A `sound` object of a map (format version 3): where it is, in the map's pixel space, and how it plays. */
export interface SoundSpec {
  name: string;
  /** The name of its MP3 in `audio/`. */
  file: string;
  position: Point;
  /** Within this distance on the ground it is heard (Tiled's units of object positions: half a tile width per tile). */
  radius: number;
  loop: boolean;
  /** Its gain at its point, 0 to 1, set in Tiled (default 1). */
  volume: number;
}

/** The music of a map: the MP3 that loops under the whole map and its gain, 0 to 1 (default 1). */
export interface MusicSpec {
  file: string;
  volume: number;
}

/**
 * The distance of two points of the map's pixel space measured on the ground, in Tiled's units of the object
 * positions of an isometric map (14.1 "Positions"): a tile measures half the tile width along each of its axes. On
 * screen a step along a tile axis is (w/2, h/2), so the screen offset is turned back into tile steps first.
 */
export function groundDistance(a: Point, b: Point, size: TileSize): number {
  const across = (b.x - a.x) / (size.width / 2);
  const down = (b.y - a.y) / (size.height / 2);
  // Tile steps: column = (across + down) / 2, row = (down − across) / 2; their length is √((across² + down²) / 2).
  return (size.width / 2) * Math.sqrt((across * across + down * down) / 2);
}

/** The gain of a sound at a distance: its volume at its point, falling linearly to 0 at its radius (GAME-48). */
export function soundGain(distance: number, radius: number, volume: number): number {
  if (radius <= 0 || distance >= radius) return 0;
  return volume * (1 - distance / radius);
}

/**
 * Whether a sound that does not loop starts now (GAME-48): when the player comes into its range from outside, and not
 * again while it still plays. A player who enters the map inside the range was outside before (`wasInRange` false).
 */
export function startsOnce(wasInRange: boolean, inRange: boolean, playing: boolean): boolean {
  return inRange && !wasInRange && !playing;
}

/** Whether the music plays on through a change of map: the next map names the same file (decided 2026-12-01). */
export function musicPlaysOn(current: MusicSpec | undefined, next: MusicSpec | undefined): boolean {
  return current !== undefined && current.file === next?.file;
}

/** The files a map needs: the music's and those of its sounds, each once. */
export function filesOf(sounds: readonly SoundSpec[], music: MusicSpec | undefined): string[] {
  return [
    ...new Set([
      ...(music === undefined ? [] : [music.file]),
      ...sounds.map((sound) => sound.file),
    ]),
  ];
}
