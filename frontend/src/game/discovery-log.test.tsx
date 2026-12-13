// The discovery log of the game (GAME-59, story 7.3c): the panel over the paused game.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Discoveries, Discovery } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import DiscoveryLog from "./DiscoveryLog.tsx";
import { isNewEntry, latest } from "./discoveries.ts";

beforeAll(async () => {
  await initI18n();
});

const AT = "2026-12-13T10:00:00.000Z";
const quest = (changes: Partial<Extract<Discovery, { kind: "quest" }>> = {}): Discovery => ({
  kind: "quest",
  id: "q1",
  title: "Die verlorenen Ringe",
  hint: "Sprich mit dem Küster",
  tasksDone: 1,
  tasks: 3,
  progress: true,
  complete: false,
  icon: null,
  changedAt: AT,
  ...changes,
});
const set = (changes: Partial<Extract<Discovery, { kind: "set" }>> = {}): Discovery => ({
  kind: "set",
  id: "ringe",
  label: "Ringe",
  hint: null,
  found: 1,
  total: 2,
  progress: true,
  complete: false,
  icon: null,
  changedAt: AT,
  ...changes,
});
const log = (entries: Discovery[]): Discoveries => ({ entries, readAt: null });
const show = (discoveries: Discoveries | undefined, onClose = vi.fn()) => {
  render(<DiscoveryLog discoveries={discoveries} onClose={onClose} />);
  return onClose;
};

const row = (index: number): HTMLElement => {
  const found = screen.getAllByTestId("discovery-row")[index];
  if (found === undefined) throw new Error("no such row");
  return found;
};

describe("the discovery log panel", () => {
  it("[GAME-59] says that nothing has been discovered yet", () => {
    show(log([]));
    const panel = screen.getByRole("dialog", { name: "Entdeckungen" });
    expect(panel).toHaveTextContent("Noch nichts entdeckt – sieh dich in der Welt um!");
    expect(screen.queryByTestId("discovery-row")).toBeNull();
  });

  it("[GAME-59] lists a quest with its hint and the tasks of its current stage, and a set with its finds, in the given order", () => {
    show(log([quest(), set()]));
    const [first, second] = screen.getAllByTestId("discovery-row");
    expect(first).toHaveAttribute("data-kind", "quest");
    expect(first).toHaveTextContent("Die verlorenen Ringe");
    expect(first).toHaveTextContent("Sprich mit dem Küster");
    expect(first).toHaveTextContent("1 von 3 erledigt");
    expect(within(row(0)).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(second).toHaveTextContent("Ringe");
    expect(second).toHaveTextContent("1 von 2 gefunden");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("[GAME-59] shows no hint line without a hint, and an icon only when there is one", () => {
    show(log([quest({ hint: null }), set({ icon: "/api/x/icon" })]));
    const [first, second] = screen.getAllByTestId("discovery-row");
    expect(first?.querySelector(".hint")).toBeNull();
    expect(first?.querySelector("img")).toBeNull();
    expect(second?.querySelector("img")).toHaveAttribute("src", "/api/x/icon");
  });

  it("[GAME-59] a completed quest shows a check mark and «Abgeschlossen» instead of the hint; a complete set a check mark", () => {
    show(
      log([quest({ complete: true, tasksDone: 3, hint: null }), set({ complete: true, found: 2 })]),
    );
    const [first, second] = screen.getAllByTestId("discovery-row");
    expect(first).toHaveClass("done");
    expect(first).toHaveTextContent("Abgeschlossen");
    expect(within(row(0)).getByRole("img", { name: "Abgeschlossen" })).toBeVisible();
    expect(second).toHaveClass("done");
    expect(second).toHaveTextContent("2 von 2 gefunden");
    expect(within(row(1)).getByRole("img")).toBeVisible();
  });

  it("[GAME-59] a quest with a start that is not started shows its start hint and no bar; there is no line about hidden entries", () => {
    show(
      log([
        quest({
          progress: false,
          tasks: null,
          tasksDone: 0,
          hint: "Sprich mit dem Küster",
          changedAt: null,
        }),
        set({ progress: false, found: 0, changedAt: null }),
      ]),
    );
    const [first, second] = screen.getAllByTestId("discovery-row");
    expect(first).toHaveTextContent("Sprich mit dem Küster");
    expect(within(row(0)).queryByRole("progressbar")).toBeNull();
    expect(first).toHaveAttribute("data-new", "false");
    expect(second).toHaveTextContent("0 von 2 gefunden");
    expect(screen.queryByText(/versteckte/)).toBeNull();
  });

  it("[GAME-59] closes with ×, Escape and a tap beside the panel, not with a tap on it or with Enter and Space", () => {
    const onClose = show(log([set()]));
    fireEvent.click(screen.getByTestId("discovery-log"));
    fireEvent.keyDown(window, { key: "Enter" });
    fireEvent.keyDown(window, { key: " " });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Schliessen" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId("discovery-layer"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("[GAME-59] says it is loading before the first answer, and that it failed when it did", () => {
    const { unmount } = render(<DiscoveryLog discoveries={undefined} onClose={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Die Entdeckungen werden geladen");
    unmount();
    render(<DiscoveryLog discoveries={undefined} failed onClose={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("konnten nicht geladen werden");
  });
});

describe("the golden diamonds of the log (GAME-58)", () => {
  it("[GAME-58] a row changed after the time the log was last closed has a diamond before its title that a screen reader hears as «Neu»; the others have none", () => {
    render(
      <DiscoveryLog
        discoveries={log([
          quest({ changedAt: "2026-12-13T11:00:00.000Z" }),
          set({ changedAt: "2026-12-13T09:00:00.000Z" }),
        ])}
        readAt="2026-12-13T10:00:00.000Z"
        onClose={vi.fn()}
      />,
    );
    expect(within(row(0)).getByRole("img", { name: "Neu" })).toBeVisible();
    expect(within(row(0)).getByText("Die verlorenen Ringe").firstElementChild).toHaveClass(
      "game-diamond",
    );
    expect(within(row(1)).queryByRole("img", { name: "Neu" })).toBeNull();
  });

  it("[GAME-58] every row is new when the log was never closed", () => {
    render(<DiscoveryLog discoveries={log([quest(), set()])} readAt={null} onClose={vi.fn()} />);
    expect(screen.getAllByRole("img", { name: "Neu" })).toHaveLength(2);
  });
});

describe("the icons and the diamond of the log (GAME-59)", () => {
  it("[GAME-59] a quest and a set show their uploaded icon, pixelated in a fixed box; an entry without one has no image and no placeholder", () => {
    show(log([quest({ icon: "/api/world/discovery-icons/quest/q1?v=1" }), set()]));
    const [first, second] = screen.getAllByTestId("discovery-row");
    const img = first?.querySelector("img");
    expect(img).toHaveAttribute("src", "/api/world/discovery-icons/quest/q1?v=1");
    expect(img).toHaveClass("discovery-icon");
    expect(second?.querySelector("img")).toBeNull();
    expect(second?.firstElementChild).toHaveClass("discovery-text");
    const css = readFileSync(join(import.meta.dirname, "../app/ui.css"), "utf8");
    expect(css).toMatch(/\.discovery-icon \{[^}]*width: 40px;[^}]*height: 40px;/);
    expect(css).toMatch(/\.discovery-icon \{[^}]*image-rendering: pixelated;/);
  });

  it("[GAME-59] the panel is as tall as its content, at the bottom like an NPC dialogue, and at most up to the bar, where the list scrolls", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/ui.css"), "utf8");
    const layer = /\.dialogue-layer\.discovery-layer \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(layer).toMatch(/padding-top: calc\(108px/);
    // No stretch: an empty log is a short box (mock state «Entdeckungen: noch nichts»).
    expect(layer).not.toMatch(/align-items/);
    expect(css).toMatch(/\.dialogue-layer \{[^}]*align-items: flex-end;/);
    expect(css).toMatch(/\.dialogue-box\.discovery-log \{[^}]*max-height: 100%;/);
    expect(css).toMatch(/\.discovery-list \{[^}]*overflow: auto;[^}]*min-height: 0;/);
  });

  it("[GAME-59] the golden diamond before a title keeps room on the left for its turned corner, so the list does not cut it off", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/styles.css"), "utf8");
    const rule = /\.discovery-text b \.game-diamond \{([^}]*)\}/.exec(css)?.[1] ?? "";
    // A 10 px square with a 1.5 px border, turned by 45°, reaches about 2.7 px beyond its box; the list clips there.
    const left = /margin-left:\s*(\d+(?:\.\d+)?)px/.exec(rule)?.[1];
    expect(Number(left)).toBeGreaterThanOrEqual(3);
    // The button's diamond sits 3 px beyond the button, inside the bar's padding, which clips nothing.
    expect(css).toMatch(
      /\.game-bar \.game-bar-log \.game-diamond \{[^}]*top: -3px;[^}]*right: -3px;/,
    );
    expect(css).not.toMatch(/\.game-bar \{[^}]*overflow:/);
  });
});

describe("entries without progress, hints and titles (GAME-59, GAME-58, QST-10, MAP-40, MAP-41)", () => {
  it("[GAME-59][QST-10] a quest with a start that is not started shows its start hint and no bar", () => {
    show(log([quest({ progress: false, tasks: null, tasksDone: 0, changedAt: null })]));
    expect(row(0)).toHaveTextContent("Sprich mit dem Küster");
    expect(within(row(0)).queryByRole("progressbar")).toBeNull();
    expect(row(0)).not.toHaveTextContent("erledigt");
  });

  it("[GAME-59] a quest without a start and without progress shows its hint and a bar at 0", () => {
    show(log([quest({ progress: false, tasksDone: 0, tasks: 3, changedAt: null })]));
    expect(row(0)).toHaveTextContent("0 von 3 erledigt");
    expect(within(row(0)).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("[MAP-40][MAP-41] a set shows its title and its hint while it is not complete, and a bar at 0", () => {
    show(
      log([
        set({
          progress: false,
          found: 0,
          hint: "Am Seeufer liegt mehr als Sand.",
          changedAt: null,
        }),
      ]),
    );
    expect(row(0)).toHaveTextContent("Ringe");
    expect(row(0)).toHaveTextContent("Am Seeufer liegt mehr als Sand.");
    expect(row(0)).toHaveTextContent("0 von 2 gefunden");
  });

  it("[MAP-41] a completed set shows no hint", () => {
    show(log([set({ complete: true, found: 2, hint: "Am Seeufer liegt mehr als Sand." })]));
    expect(row(0)).not.toHaveTextContent("Am Seeufer");
    expect(row(0).querySelector(".hint")).toBeNull();
  });

  it("[GAME-59] a completed quest has a full bar and no caption, only «Abgeschlossen»", () => {
    show(log([quest({ complete: true, tasksDone: 3, hint: null })]));
    expect(within(row(0)).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "3");
    expect(row(0).querySelector(".discovery-caption")).toBeNull();
    expect(row(0).querySelector(".hint")).toHaveTextContent("Abgeschlossen");
  });

  it("[GAME-59] a completed quest whose stages have no task left in the package still has a full bar", () => {
    show(log([quest({ complete: true, tasksDone: 0, tasks: 0, hint: null })]));
    const bar = within(row(0)).getByRole("progressbar");
    expect(bar.querySelector("i")).toHaveStyle({ width: "100%" });
  });

  it("[GAME-58] an entry without progress carries no diamond, even when the log was never closed", () => {
    render(
      <DiscoveryLog
        discoveries={log([
          quest({ progress: false, tasks: null, tasksDone: 0, changedAt: null }),
          set({ progress: false, found: 0, changedAt: null }),
        ])}
        readAt={null}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("img", { name: "Neu" })).toBeNull();
  });

  it("[GAME-58] isNewEntry ignores a null changedAt and the newest change skips it", () => {
    expect(isNewEntry(quest({ changedAt: null }), null)).toBe(false);
    expect(isNewEntry(quest({ changedAt: AT }), null)).toBe(true);
    expect(latest(null, null)).toBeNull();
    expect(latest(null, AT)).toBe(AT);
    expect(latest(AT, null)).toBe(AT);
  });
});
