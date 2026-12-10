// The few globals the SDK code uses, typed here because `shared` is compiled without the DOM or Node.js
// types (it runs in the browser, in the game's frame, and in Node.js). They are read from `globalThis` at
// the moment of the call, so a test with fake timers replaces them as usual.
interface Runtime {
  setTimeout(handler: () => void, milliseconds: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(handler: () => void, milliseconds: number): unknown;
  clearInterval(handle: unknown): void;
  MessageChannel: new () => { port1: unknown; port2: unknown };
  TextEncoder: new () => { encode(text: string): { length: number } };
  console: { error(...data: unknown[]): void };
}

export const runtime = globalThis as unknown as Runtime;
