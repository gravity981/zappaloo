// The toast of a pickup (GAME-60): its three variants, the three seconds, the tap, and the replacement by a new find.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CollectSet } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import PickupToast from "./PickupToast.tsx";
import { PickupToasts, TOAST_MIN_MS, type PickupToastState } from "./pickup-toast.ts";

const muscheln: CollectSet = {
  id: "muscheln",
  label: "Muscheln",
  found: 3,
  total: 5,
  icon: "/api/icons/muscheln.png",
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
const quest = {
  id: "ringe-quest",
  title: "Die verlorenen Ringe",
  icon: "/api/icons/quest.png",
  tasksDone: 1,
  tasks: 2,
  complete: false,
};
const hidden: CollectSet = { ...ringe, shown: false, quest };
const hiddenPlain: CollectSet = {
  ...ringe,
  label: "Kerzen",
  icon: "/api/icons/kerzen.png",
  shown: false,
};

function setup() {
  const states: (PickupToastState | null)[] = [];
  const closed: string[] = [];
  const toasts = new PickupToasts(
    (state) => states.push(state),
    (key) => closed.push(key),
  );
  return { toasts, closed, last: () => states[states.length - 1] };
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

describe("the look of the pickup toast (GAME-60)", () => {
  it("[GAME-60] a shown set: its icon, its title, the muted text and the badge with the finds", () => {
    render(<PickupToast toast={{ set: muscheln }} />);
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("MuschelnSammelobjekt gefunden3 von 5 gefunden");
    const toast = live.querySelector(".pickup-toast");
    expect(toast?.querySelector("b")?.textContent).toBe("Muscheln");
    expect(toast?.querySelector("img")?.getAttribute("src")).toBe("/api/icons/muscheln.png");
  });

  it("[GAME-60] a shown set without an icon has no icon box", () => {
    render(<PickupToast toast={{ set: ringe }} />);
    expect(document.querySelector(".pickup-toast-icon")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(
      "RingeSammelobjekt gefunden1 von 2 gefunden",
    );
  });

  it("[GAME-60] a set left out with a quest: the quest's icon and title and the tasks done, no 'Sammelobjekt gefunden'", () => {
    render(<PickupToast toast={{ set: hidden }} />);
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("Die verlorenen Ringe1 von 2 erledigt");
    expect(live.querySelector("img")?.getAttribute("src")).toBe("/api/icons/quest.png");
  });

  it("[GAME-60] a quest the find completed shows 'Abgeschlossen'; a finished stage shows y von y", () => {
    const { rerender } = render(
      <PickupToast
        toast={{ set: { ...hidden, quest: { ...quest, tasksDone: 2, complete: true } } }}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe("Die verlorenen RingeAbgeschlossen");
    rerender(<PickupToast toast={{ set: { ...hidden, quest: { ...quest, tasksDone: 2 } } }} />);
    expect(screen.getByRole("status").textContent).toBe("Die verlorenen Ringe2 von 2 erledigt");
  });

  it("[GAME-60] a set left out without a quest: its title and icon, the muted text, no badge", () => {
    render(<PickupToast toast={{ set: hiddenPlain }} />);
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("KerzenSammelobjekt gefunden");
    expect(live.querySelector(".pickup-toast-badge")).toBeNull();
    expect(live.querySelector("img")?.getAttribute("src")).toBe("/api/icons/kerzen.png");
  });

  it("[GAME-60] without a toast the live region stays, empty", () => {
    render(<PickupToast toast={null} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("[GAME-60] a click on the box goes to onTap only; the live region takes no taps, so a tap beside the box goes to the game", () => {
    const onTap = vi.fn();
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <PickupToast toast={{ set: ringe }} onTap={onTap} />
      </div>,
    );
    fireEvent.click(within(screen.getByRole("status")).getByText("Ringe"));
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    const css = readFileSync(join(import.meta.dirname, "../app/ui.css"), "utf8");
    expect(css).toMatch(/\.pickup-toast-live \{[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.pickup-toast \{[^}]*pointer-events: auto;/);
  });

  it("[GAME-60] the look of a speech bubble: white, black text, dark border, 380 px, bottom 16 %, no animation", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/ui.css"), "utf8");
    const rule = /\.pickup-toast \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("background: #fff;");
    expect(rule).toContain("color: #000;");
    expect(rule).toContain("border: 2px solid #222;");
    expect(rule).toContain("width: min(calc(100% - 24px), 380px);");
    expect(rule).toContain("bottom: 16%;");
    expect(css).not.toContain("pickup-toast-fade");
  });
});

describe("when the pickup toast shows and closes (GAME-60)", () => {
  it("[GAME-60] shows with the answer, and stays: no auto-close, not at the end of the animation either", () => {
    const { toasts, last, closed } = setup();
    toasts.started("garten/a");
    expect(last()).toBeUndefined();
    expect(toasts.answered("garten/a", muscheln)).toBe(true);
    expect(last()).toEqual({ set: muscheln });
    toasts.ended("garten/a");
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(last()).toEqual({ set: muscheln });
    expect(closed).toEqual([]);
  });

  it("[GAME-60] a tap in the first 3 seconds does nothing; after them it closes the toast", () => {
    const { toasts, last, closed } = setup();
    toasts.started("garten/a");
    toasts.answered("garten/a", muscheln);
    vi.advanceTimersByTime(TOAST_MIN_MS - 1);
    toasts.tap();
    expect(last()).toEqual({ set: muscheln });
    vi.advanceTimersByTime(1);
    toasts.tap();
    expect(last()).toBeNull();
    expect(closed).toEqual(["garten/a"]);
  });

  it("[GAME-60] the 3 seconds count from when the toast shows, not from the pickup", () => {
    const { toasts, last } = setup();
    toasts.started("garten/a");
    vi.advanceTimersByTime(2000);
    toasts.answered("garten/a", muscheln);
    vi.advanceTimersByTime(2000);
    toasts.tap();
    expect(last()).toEqual({ set: muscheln });
    vi.advanceTimersByTime(1000);
    toasts.tap();
    expect(last()).toBeNull();
  });

  it("[GAME-60] a new find replaces an open toast at once, and the old find's answer or end do not touch the new one", () => {
    const { toasts, last, closed } = setup();
    toasts.started("garten/a");
    toasts.answered("garten/a", muscheln);
    vi.advanceTimersByTime(500);
    toasts.started("garten/b");
    expect(last()).toBeNull();
    expect(closed).toEqual(["garten/a"]);
    expect(toasts.answered("garten/a", muscheln)).toBe(false);
    expect(toasts.answered("garten/b", ringe)).toBe(true);
    toasts.ended("garten/a");
    expect(last()).toEqual({ set: ringe });
    // The old toast's three seconds do not make the new one closable.
    vi.advanceTimersByTime(2600);
    toasts.tap();
    expect(last()).toEqual({ set: ringe });
  });

  it("[GAME-60] an answer after the end of the animation, or none (offline), shows no toast", () => {
    const { toasts, last, closed } = setup();
    toasts.started("garten/a");
    toasts.ended("garten/a");
    expect(toasts.answered("garten/a", muscheln)).toBe(false);
    expect(last()).toBeUndefined();
    toasts.tap();
    expect(closed).toEqual([]);
  });

  it("[GAME-60] stopping the game removes the toast without telling that it closed", () => {
    const { toasts, last, closed } = setup();
    toasts.started("garten/a");
    toasts.answered("garten/a", muscheln);
    toasts.stop();
    expect(last()).toBeNull();
    expect(closed).toEqual([]);
  });
});
