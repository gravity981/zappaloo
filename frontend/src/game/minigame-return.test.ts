import { describe, expect, it } from "vitest";
import { MINIGAME_RETURN_KEY, clearReturn, readReturn, rememberReturn } from "./minigame-return.ts";

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  } as unknown as Storage;
}

describe("the place a minigame returns to", () => {
  it("[MG-01] the map, the position and the direction are kept and read again", () => {
    const storage = memory();
    rememberReturn({ mapId: "hof", x: 120, y: 88, direction: "north" }, storage);
    expect(readReturn(storage)).toEqual({ mapId: "hof", x: 120, y: 88, direction: "north" });
    // Read, not taken: a second entry (React runs effects twice in development) finds it too.
    expect(readReturn(storage)).toBeDefined();
  });

  it("[MG-01] the place is forgotten once the world is entered, so a later entry starts at the spawn point", () => {
    const storage = memory();
    rememberReturn({ mapId: "hof", x: 1, y: 2, direction: "south" }, storage);
    clearReturn(storage);
    expect(readReturn(storage)).toBeUndefined();
  });

  it("[MG-01] a damaged or foreign value and a missing storage give no place", () => {
    const storage = memory();
    storage.setItem(MINIGAME_RETURN_KEY, "{not json");
    expect(readReturn(storage)).toBeUndefined();
    storage.setItem(MINIGAME_RETURN_KEY, JSON.stringify({ mapId: 3 }));
    expect(readReturn(storage)).toBeUndefined();
    expect(readReturn(undefined)).toBeUndefined();
    expect(() => {
      rememberReturn({ mapId: "a", x: 0, y: 0, direction: "south" }, undefined);
    }).not.toThrow();
  });
});
