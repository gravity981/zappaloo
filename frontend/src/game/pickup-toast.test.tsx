// The toast of a pickup (GAME-60): when it shows, fades and goes, with and without reduced motion.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CollectSet } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import PickupToast from "./PickupToast.tsx";
import { PickupToasts, TOAST_REDUCED_MS, type PickupToastState } from "./pickup-toast.ts";

const muscheln: CollectSet = {
  id: "muscheln",
  label: "Muscheln",
  found: 3,
  total: 5,
  icon: null,
  shown: true,
  quest: null,
};
const ringe: CollectSet = {
  id: "ringe",
  label: "Ringe",
  found: 1,
  total: 2,
  icon: null,
  shown: true,
  quest: null,
};

function setup(reduced = false) {
  const states: (PickupToastState | null)[] = [];
  const toasts = new PickupToasts(
    (state) => states.push(state),
    () => reduced,
  );
  return { toasts, last: () => states[states.length - 1] };
}

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the pickup toast (GAME-60)", () => {
  it("[GAME-60] shows the set's label, the muted text and the badge with the answer's numbers", () => {
    render(<PickupToast toast={{ set: muscheln, fading: false }} />);
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("MuschelnSammelobjekt gefunden3 von 5 gefunden");
    const toast = live.querySelector(".pickup-toast");
    expect(toast?.querySelector("b")?.textContent).toBe("Muscheln");
    expect(toast?.className).not.toContain("fading");
  });

  it("[GAME-60] shows with the answer, fades at the burst and is gone at the end of the animation", () => {
    const { toasts, last } = setup();
    toasts.started("garten/a");
    expect(last()).toBeNull();
    toasts.answered("garten/a", muscheln);
    expect(last()).toEqual({ set: muscheln, fading: false });
    vi.advanceTimersByTime(1600);
    expect(last()).toEqual({ set: muscheln, fading: false });
    toasts.burst("garten/a");
    expect(last()).toEqual({ set: muscheln, fading: true });
    toasts.ended("garten/a");
    expect(last()).toBeNull();
  });

  it("[GAME-60] an answer after the burst shows a toast that already fades; one after the end shows none", () => {
    const { toasts, last } = setup();
    toasts.started("garten/a");
    toasts.burst("garten/a");
    expect(last()).toBeNull();
    toasts.answered("garten/a", muscheln);
    expect(last()).toEqual({ set: muscheln, fading: true });
    toasts.ended("garten/a");
    toasts.answered("garten/a", muscheln);
    expect(last()).toBeNull();
  });

  it("[GAME-60] a find the server has not answered (offline) shows no toast", () => {
    const { toasts, last } = setup();
    toasts.started("garten/a");
    toasts.burst("garten/a");
    toasts.ended("garten/a");
    expect(last()).toBeNull();
  });

  it("[GAME-60] with reduced motion it shows with the answer and goes after 2.6 s without a fade", () => {
    const { toasts, last } = setup(true);
    toasts.started("garten/a");
    toasts.answered("garten/a", muscheln);
    expect(last()).toEqual({ set: muscheln, fading: false });
    // The end of the short fade of the item does not remove it.
    toasts.ended("garten/a");
    vi.advanceTimersByTime(TOAST_REDUCED_MS - 1);
    expect(last()).toEqual({ set: muscheln, fading: false });
    vi.advanceTimersByTime(1);
    expect(last()).toBeNull();
  });

  it("[GAME-60] a new find replaces an open toast and the old find's moments do not touch it", () => {
    const { toasts, last } = setup();
    toasts.started("garten/a");
    toasts.answered("garten/a", muscheln);
    toasts.started("garten/b");
    expect(last()).toBeNull();
    toasts.answered("garten/b", ringe);
    toasts.burst("garten/a");
    toasts.ended("garten/a");
    expect(last()).toEqual({ set: ringe, fading: false });
    toasts.ended("garten/b");
    expect(last()).toBeNull();
  });

  it("[GAME-60] a replaced toast's reduced-motion timer does not close the new one", () => {
    const { toasts, last } = setup(true);
    toasts.started("garten/a");
    toasts.answered("garten/a", muscheln);
    vi.advanceTimersByTime(2000);
    toasts.started("garten/b");
    toasts.answered("garten/b", ringe);
    vi.advanceTimersByTime(1000);
    expect(last()).toEqual({ set: ringe, fading: false });
  });

  it("[GAME-60] is a status without a control, so it takes no tap and the game goes on", () => {
    render(<PickupToast toast={{ set: ringe, fading: true }} />);
    const live = screen.getByRole("status");
    expect(live.querySelector(".pickup-toast")?.className).toBe("pickup-toast fading");
    expect(live.querySelector("button, a, input")).toBeNull();
  });

  it("[GAME-60] without a toast the live region stays, empty", () => {
    render(<PickupToast toast={null} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("[GAME-60] the fade is an animation of 1 s, so a toast that shows already fading is seen and fades; none with reduced motion", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/ui.css"), "utf8");
    expect(css).toMatch(
      /\.pickup-toast\.fading \{\s*animation: pickup-toast-fade 1s linear forwards;\s*\}/,
    );
    expect(css).toMatch(
      /@keyframes pickup-toast-fade \{\s*from \{\s*opacity: 1;\s*\}\s*to \{\s*opacity: 0;\s*\}\s*\}/,
    );
    // No transition: it would not run for a toast that is mounted already fading.
    expect(css).not.toMatch(/\.pickup-toast\.fading \{[^}]*transition/);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.pickup-toast\.fading \{\s*animation: none;/,
    );
    // The live region takes no taps.
    expect(css).toMatch(/\.pickup-toast-live \{[^}]*pointer-events: none;/);
  });
});
