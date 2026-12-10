// Builds the SDK script (sw-architecture.md 4.3, MG-19): `shared/src/minigame-sdk/entry.ts` with the client and
// the protocol constants, as one plain script without imports that defines `window.zappaloo`. The frontend
// build writes it to `/minigame-sdk/1/sdk.js` and the game preview serves it from the same address, so a game
// runs unchanged in both (vite-plugin.ts). The code has no Phaser and no other dependency.
import { resolve } from "node:path";
import { build } from "vite";

const ENTRY = resolve(import.meta.dirname, "../../shared/src/minigame-sdk/entry.ts");

let cached: Promise<string> | undefined;

/** The text of the SDK script; built once per process. */
export function buildSdkScript(): Promise<string> {
  cached ??= bundle().catch((error: unknown) => {
    cached = undefined;
    throw error;
  });
  return cached;
}

async function bundle(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    // Only the SDK's own files, whatever folder the build runs from.
    root: resolve(import.meta.dirname, "../../shared"),
    build: {
      write: false,
      minify: true,
      target: "es2019",
      lib: { entry: ENTRY, formats: ["iife"], name: "ZappalooSdkBundle", fileName: () => "sdk.js" },
    },
  });
  for (const item of Array.isArray(result) ? result : [result]) {
    if (!("output" in item)) continue;
    for (const output of item.output) {
      if (output.type === "chunk") return output.code;
    }
  }
  throw new Error("The SDK script was not built");
}
