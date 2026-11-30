// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANIMATION_DELAY_MS,
  chooseLoadingArt,
  hideLoadingOverlay,
  showLoadingOverlay,
} from "./loading-overlay.ts";

const ART = { animation: "/world/loading/loading.gif", still: "/world/loading/still.png" };
const animationOf = (parent: HTMLElement) =>
  parent.querySelector<HTMLImageElement>('[data-testid="map-loading-animation"]');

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
  it("[GAME-50] it appears only when the loading has lasted longer than one second, so a quick load shows no flicker", () => {
    vi.useFakeTimers();
    reduceMotion(false);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    // The veil and its text are there at once; the animation is not.
    expect(parent.querySelector('[data-testid="map-loading"]')?.textContent).toBe("Lädt …");
    expect(animationOf(parent)).toBeNull();
    vi.advanceTimersByTime(ANIMATION_DELAY_MS - 1);
    expect(animationOf(parent)).toBeNull();
    vi.advanceTimersByTime(1);
    const picture = animationOf(parent);
    expect(picture?.getAttribute("src")).toBe(ART.animation);
    // It is decoration: the text is the status.
    expect(picture?.getAttribute("alt")).toBe("");
  });

  it("[GAME-50] a map that is ready within the second never shows it", () => {
    vi.useFakeTimers();
    reduceMotion(false);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    vi.advanceTimersByTime(600);
    hideLoadingOverlay(game);
    vi.advanceTimersByTime(5_000);
    expect(animationOf(parent)).toBeNull();
    expect(parent.querySelector('[data-testid="map-loading"]')).toBeNull();
  });

  it("[GAME-50] with prefers-reduced-motion the still image takes its place, and without one the veil keeps the text alone", () => {
    vi.useFakeTimers();
    reduceMotion(true);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", ART);
    vi.advanceTimersByTime(ANIMATION_DELAY_MS);
    expect(animationOf(parent)?.getAttribute("src")).toBe(ART.still);
    hideLoadingOverlay(game);

    showLoadingOverlay(game, "Lädt …", { animation: ART.animation });
    vi.advanceTimersByTime(ANIMATION_DELAY_MS);
    expect(animationOf(parent)).toBeNull();
  });

  it("[GAME-50] a world without the animation shows the text alone, even when it has a still image", () => {
    vi.useFakeTimers();
    reduceMotion(false);
    const { game, parent } = fakeGame();
    showLoadingOverlay(game, "Lädt …", {});
    showLoadingOverlay(game, "Lädt …", { still: ART.still });
    vi.advanceTimersByTime(ANIMATION_DELAY_MS * 2);
    expect(animationOf(parent)).toBeNull();
    expect(chooseLoadingArt(undefined, false)).toBeUndefined();
    expect(chooseLoadingArt({ still: ART.still }, true)).toBeUndefined();
    expect(chooseLoadingArt(ART, false)).toBe(ART.animation);
    expect(chooseLoadingArt(ART, true)).toBe(ART.still);
  });
});
