import { describe, expect, it } from "vitest";
import { rememberSound, SOUND_KEY, soundRemembered } from "./sound-preference.ts";

/** A storage that keeps values in a map. */
function memory(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("the guest's choice of sound (GAME-48)", () => {
  it("[GAME-48] is off until the guest turns it on, and is remembered on the device", () => {
    const storage = memory();
    expect(soundRemembered(storage)).toBe(false);
    rememberSound(true, storage);
    expect(storage.getItem(SOUND_KEY)).toBe("on");
    expect(soundRemembered(storage)).toBe(true);
    rememberSound(false, storage);
    expect(soundRemembered(storage)).toBe(false);
  });

  it("[GAME-48] without storage, or when it throws, the sound is off and nothing fails", () => {
    expect(soundRemembered(undefined)).toBe(false);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(soundRemembered(broken)).toBe(false);
    expect(() => {
      rememberSound(true, broken);
    }).not.toThrow();
  });
});
