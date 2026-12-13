// The opener of the discovery log for the end-to-end tests (GAME-59), apart from test-hook.ts so that GamePage does
// not load the game engine (and Phaser) for it: component tests that mock GameCanvas must not import Phaser.
// Only active when VITE_TEST_HOOKS=true; test-hook.ts keeps it when it publishes the game.

/** Exposes the opener of the discovery log (or removes it when `null`). */
export function exposeDiscoveries(open: (() => void) | null): void {
  if (import.meta.env.VITE_TEST_HOOKS !== "true") return;
  window.__zappaloo = { ...window.__zappaloo, openDiscoveries: open ?? undefined };
}
