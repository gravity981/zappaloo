import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { buildSdkScript } from "./build.ts";

describe("the SDK script (MG-19)", () => {
  it("[MG-19] is one plain script that defines window.zappaloo and greets its parent", async () => {
    const script = await buildSdkScript();
    expect(script).not.toMatch(/^\s*(import|export)\s/m);
    expect(script).not.toContain("phaser");
    const posted: unknown[] = [];
    const frame: Record<string, unknown> = {
      addEventListener: () => undefined,
      parent: { postMessage: (message: unknown) => posted.push(message) },
    };
    // The script runs as a classic script in a frame: `window` and `globalThis` are the frame's window.
    runInNewContext(script, Object.assign(frame, { globalThis: frame, window: frame }));
    const sdk = frame.zappaloo as Record<string, unknown>;
    for (const method of [
      "init",
      "start",
      "finish",
      "saveProgress",
      "getLeaderboard",
      "exit",
      "on",
    ]) {
      expect(typeof sdk[method], method).toBe("function");
    }
    expect(posted).toEqual([{ channel: "zappaloo-minigame", protocol: 1, type: "hello" }]);
  });
});
