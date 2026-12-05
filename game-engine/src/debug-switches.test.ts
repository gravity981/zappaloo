import { describe, expect, it } from "vitest";
import { parseDebugSwitches } from "./debug-switches.ts";

describe("the development switches (GAME-27, 6.2f.1f)", () => {
  it("[GAME-27] the parts to leave out and the pixel ratio come from the address", () => {
    const switches = parseDebugSwitches("?debug=frames&off=clouds, flyers,glow&ratio=2");
    expect([...switches.off]).toEqual(["clouds", "flyers", "glow"]);
    expect(switches.ratio).toBe(2);
  });

  it("[GAME-27] without switches nothing is left out and the ratio is not capped", () => {
    const switches = parseDebugSwitches("?debug=frames");
    expect(switches.off.size).toBe(0);
    expect(switches.ratio).toBeUndefined();
    expect(parseDebugSwitches("?ratio=abc").ratio).toBeUndefined();
    expect(parseDebugSwitches("?ratio=0.5").ratio).toBeUndefined();
  });
});
