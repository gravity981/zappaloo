// The development diagnostics overlay (GAME-27): device pixel ratio, canvas buffer and CSS size, raw frame times and
// the camera's step per frame. Only the game preview and the dev server (`?debug=frames`) switch it on, so it does
// not reach a production build (MAP-18).

import { FrameStats, type PhaseTimes } from "./frame-stats.ts";

export interface DiagnosticsSource {
  pixelRatio: () => number;
  /**
   * The CPU time of the game step and of the render call, how many game objects there are, and how many tiles of the
   * tile layers the last frame drew of how many they have.
   */
  timing?: () =>
    | {
        step: PhaseTimes;
        render: PhaseTimes;
        objects: number;
        /** The game objects the main camera does not leave out (6.2f.1f). */
        drawn: number;
        tiles: { drawn: number; total: number };
      }
    | undefined;
  /** The camera: its centre in world pixels, its zoom in device pixels per world pixel, the canvas buffer's size. */
  camera: () => { x: number; y: number; zoom: number; width: number; height: number } | undefined;
  /**
   * How many frames the game has drawn so far, and its frame limit (0: none). Given, the frame rate counts the
   * game's frames, not the browser's: with a limit (GAME-51) the browser calls every frame and the game skips some.
   */
  frames?: () => { drawn: number; limit: number };
}

/** Frames per second for a frame time in milliseconds. */
function fps(milliseconds: number): string {
  return milliseconds > 0 ? (1000 / milliseconds).toFixed(0) : "–";
}

/** Shows the overlay in `parent` and returns the function that removes it. */
export function showDiagnostics(parent: HTMLElement, source: DiagnosticsSource): () => void {
  const element = document.createElement("pre");
  element.setAttribute("data-testid", "game-diagnostics");
  element.style.cssText =
    "position:absolute;left:4px;bottom:4px;z-index:5;margin:0;padding:4px 6px;font:11px/1.3 monospace;" +
    "color:#fff;background:rgba(0,0,0,.65);pointer-events:none;white-space:pre";
  parent.append(element);
  const stats = new FrameStats();
  let handle = 0;
  let lastShown = 0;
  let lastDrawn = -1;
  const tick = (time: number): void => {
    const camera = source.camera();
    const frames = source.frames?.();
    // Without the game's count, every browser frame counts.
    const drawnNow = frames?.drawn !== lastDrawn;
    if (frames !== undefined) lastDrawn = frames.drawn;
    if (camera !== undefined && drawnNow) stats.add(time, camera.x, camera.y);
    if (camera !== undefined && time - lastShown >= 250) {
      lastShown = time;
      const ratio = source.pixelRatio();
      const summary = stats.summary(camera.zoom);
      const timing = source.timing?.();
      const step = timing?.step.summary();
      const render = timing?.render.summary();
      element.textContent = [
        ...(timing === undefined || step === undefined || render === undefined
          ? []
          : [
              `cpu step ${step.averageMs.toFixed(1)} (max ${step.maxMs.toFixed(0)}) ms · render ${render.averageMs.toFixed(1)} (max ${render.maxMs.toFixed(0)}) ms · ${String(timing.objects)} objects (${String(timing.drawn)} drawn)`,
              `tiles drawn ${String(timing.tiles.drawn)} of ${String(timing.tiles.total)}`,
            ]),
        `dpr ${window.devicePixelRatio} · ratio ${ratio}`,
        `canvas ${camera.width}×${camera.height} px · css ${Math.round(camera.width / ratio)}×${Math.round(camera.height / ratio)}`,
        `fps min ${fps(summary.maxMs)} · avg ${fps(summary.averageMs)} · max ${fps(summary.minMs)}` +
          (frames === undefined
            ? ""
            : ` · limit ${frames.limit > 0 ? String(frames.limit) : "none"}`),
        `camera step px min ${summary.minStepPx.toFixed(1)} · max ${summary.maxStepPx.toFixed(1)}`,
      ].join("\n");
    }
    handle = requestAnimationFrame(tick);
  };
  handle = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(handle);
    element.remove();
  };
}
