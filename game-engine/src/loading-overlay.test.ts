// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  afterPaint,
  chooseLoadingArt,
  hideLoadingOverlay,
  loadingOverlayWait,
  MIN_SHOWN_MS,
  showLoadingOverlay,
} from "./loading-overlay.ts";

const ART = {
  frames: [
    { url: "/world/loading/frames/a.png", duration: 100 },
    { url: "/world/loading/frames/b.png", duration: 300 },
  ],
  still: "/world/loading/still.png",
};
const animationOf = (parent: HTMLElement) =>
  parent.querySelector<HTMLElement>('[data-testid="map-loading-animation"]');
const framesOf = (parent: HTMLElement) => [
  ...parent.querySelectorAll<HTMLImageElement>('[data-testid="map-loading-frame"]'),
];

/** Makes the device ask for reduced motion, or not. */
function reduceMotion(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
  }));
}

function fakeGame(): { game: never; parent: HTMLElement } {
  const parent = document.createElement("div");
  document.body.append(parent);
  const canvas = document.createElement("canvas");
  parent.append(canvas);
  return { game: { canvas } as never, parent };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the loading overlay (GAME-30)", () => {
  it("[GAME-30] covers the game with the host's word for loading, and goes when the map is ready", () => {
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …");
    const overlay = parent.querySelector('[data-testid="map-loading"]');
    expect(overlay).not.toBeNull();
    expect(overlay?.textContent).toBe("Lädt …");
    hideLoadingOverlay(game);
    expect(parent.querySelector('[data-testid="map-loading"]')).toBeNull();
  });

  it("[GAME-30] without a word from the host, it is the grey veil alone, and it is put up only once", () => {
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, undefined);
    showLoadingOverlay(game, undefined);
    expect(parent.querySelectorAll('[data-testid="map-loading"]')).toHaveLength(1);
    expect(parent.querySelector('[data-testid="map-loading"]')?.textContent).toBe("");
    hideLoadingOverlay(game);
    // Hiding an overlay that is not up does nothing.
    hideLoadingOverlay(game);
  });

  it("[GAME-30] an overlay that is never taken down, because the load failed, goes by itself", () => {
    vi.useFakeTimers();
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …");
    vi.advanceTimersByTime(19_000);
    expect(parent.querySelector('[data-testid="map-loading"]')).not.toBeNull();
    vi.advanceTimersByTime(2_000);
    expect(parent.querySelector('[data-testid="map-loading"]')).toBeNull();
  });
});

describe("the loading animation of the world on the veil (GAME-50)", () => {
  it("[GAME-50] it is on the veil from the start, however quickly the map may be ready", () => {
    reduceMotion(false);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    expect(framesOf(parent).map((frame) => frame.getAttribute("src"))).toEqual(
      ART.frames.map((frame) => frame.url),
    );
    // It is decoration: the text is the status.
    expect(framesOf(parent).every((frame) => frame.getAttribute("alt") === "")).toBe(true);
    expect(parent.querySelector('[data-testid="map-loading"]')?.textContent).toBe("Lädt …");
  });

  it("[GAME-50] the frames are shown by an opacity animation of the compositor, each for its own time, in an endless cycle", () => {
    reduceMotion(false);
    const calls: { keyframes: Keyframe[]; options: KeyframeAnimationOptions }[] = [];
    // jsdom has no Web Animations: the test puts its own `animate` on the elements.
    const animate = vi.fn((keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      calls.push({ keyframes, options });
    });
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true });
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    expect(animate).toHaveBeenCalledTimes(2);
    // Both frames run through the whole cycle of 400 ms, forever.
    expect(calls.map((call) => call.options)).toEqual([
      { duration: 400, iterations: Infinity },
      { duration: 400, iterations: Infinity },
    ]);
    // The first is on for the first quarter, the second for the rest. A step is two keyframes at one offset and no
    // easing: a `steps()` easing keeps Safari on the iPhone from running the animation on the compositor.
    expect(calls[0]?.keyframes.map((k) => [k.offset, k.opacity])).toEqual([
      [0, 1],
      [0.25, 1],
      [0.25, 0],
      [1, 0],
    ]);
    expect(calls[1]?.keyframes.map((k) => [k.offset, k.opacity])).toEqual([
      [0, 0],
      [0.25, 0],
      [0.25, 1],
      [1, 1],
    ]);
    expect(calls.every((call) => call.keyframes.every((k) => k.easing === undefined))).toBe(true);
    expect(framesOf(parent)).toHaveLength(2);
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("[GAME-50] the veil with the animation stays for at least two seconds, then the map may be shown", () => {
    vi.useFakeTimers();
    reduceMotion(false);
    const { game } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    expect(loadingOverlayWait(game)).toBe(MIN_SHOWN_MS);
    vi.advanceTimersByTime(600);
    expect(loadingOverlayWait(game)).toBe(MIN_SHOWN_MS - 600);
    vi.advanceTimersByTime(MIN_SHOWN_MS);
    expect(loadingOverlayWait(game)).toBe(0);
    expect(MIN_SHOWN_MS).toBe(2000);
  });

  it("[GAME-50] with prefers-reduced-motion the still image takes its place, and without one the veil keeps the text alone", () => {
    reduceMotion(true);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    expect(animationOf(parent)?.getAttribute("src")).toBe(ART.still);
    expect(framesOf(parent)).toHaveLength(0);
    expect(loadingOverlayWait(game)).toBeGreaterThan(0);
    hideLoadingOverlay(game);

    showLoadingOverlay(game, "Lädt …", { frames: ART.frames });
    expect(animationOf(parent)).toBeNull();
    // A veil without a picture goes as soon as the map is ready.
    expect(loadingOverlayWait(game)).toBe(0);
  });

  it("[GAME-50] a world without the animation shows the text alone and waits for nothing, even with a still image", () => {
    reduceMotion(false);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", { frames: [] });
    expect(animationOf(parent)).toBeNull();
    expect(loadingOverlayWait(game)).toBe(0);
    hideLoadingOverlay(game);
    showLoadingOverlay(game, "Lädt …", { frames: [], still: ART.still });
    expect(animationOf(parent)).toBeNull();
    expect(loadingOverlayWait(game)).toBe(0);
    expect(loadingOverlayWait({ canvas: document.createElement("canvas") } as never)).toBe(0);
    expect(chooseLoadingArt(undefined, false)).toBeUndefined();
    expect(chooseLoadingArt({ frames: [], still: ART.still }, true)).toBeUndefined();
    expect(chooseLoadingArt(ART, false)).toEqual({ kind: "animation", frames: ART.frames });
    expect(chooseLoadingArt(ART, true)).toEqual({ kind: "still", url: ART.still });
    expect(chooseLoadingArt({ frames: ART.frames }, true)).toBeUndefined();
  });
});

describe("painting the veil before a slow map build (GAME-30, GAME-50)", () => {
  it("[GAME-30] the veil is at full strength at once, with nothing left to fade in", () => {
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    const veil = parent.querySelector<HTMLElement>('[data-testid="map-loading"]');
    expect(veil?.style.opacity).toBe("");
    expect(veil?.style.transition).toBe("");
  });

  it("[GAME-30] the veil has no colour of its own: the white screen shows through, with the pill and the picture on it", () => {
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    const veil = parent.querySelector<HTMLElement>('[data-testid="map-loading"]');
    expect(veil?.style.background).toBe("");
    expect(veil?.style.backgroundColor).toBe("");
    expect(veil?.style.backdropFilter).toBe("");
    expect(veil?.textContent).toBe("Lädt …");
  });

  it("[GAME-50] the picture is never scaled: it keeps its own size, one image pixel per CSS pixel", () => {
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    const picture = framesOf(parent)[0];
    expect(picture?.style.maxWidth).toBe("none");
    expect(picture?.style.width).toBe("");
    expect(picture?.style.height).toBe("");
    expect(picture?.style.imageRendering).toBe("pixelated");
  });

  it("[GAME-30] the callback runs once, after two frames", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", (frame: () => void) => setTimeout(frame, 16));
    const callback = vi.fn();
    afterPaint(callback);
    vi.advanceTimersByTime(20);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(callback).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1_000);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("[GAME-30] a page that gets no frames (a hidden tab) goes on after a quarter of a second", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const callback = vi.fn();
    afterPaint(callback);
    vi.advanceTimersByTime(249);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
