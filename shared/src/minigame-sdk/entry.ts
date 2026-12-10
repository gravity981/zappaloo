// The entry of the SDK script (`/minigame-sdk/1/sdk.js`): the only file that touches the frame's
// `window`. scripts/minigame-sdk builds it, with client.ts and protocol.ts, into one plain script.
import { createZappalooSdk } from "./client.ts";
import type { SdkMessageEvent } from "./client.ts";

interface FrameWindow {
  parent: { postMessage(message: unknown, targetOrigin: string): void };
  zappaloo?: unknown;
  addEventListener(type: "message", handler: (event: SdkMessageEvent) => void): void;
}

const frame = globalThis as unknown as FrameWindow;
frame.zappaloo = createZappalooSdk({
  parent: frame.parent,
  listen: (handler) => {
    frame.addEventListener("message", handler);
  },
});
