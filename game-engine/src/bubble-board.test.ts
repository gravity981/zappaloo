// @vitest-environment jsdom
// The speech bubbles of guests, NPCs and objects together (PRES-10, GAME-37): who has an open bubble, what a tap on it
// does, that only one bubble is open at a time, and what a greeting bubble shows.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BubbleBoard, type BubbleParticipant } from "./bubble-board.ts";
import { GREETING_BUBBLE_CLOSE_TILES, GREETING_BUBBLE_OPEN_TILES } from "./bubble.ts";

const TILE = 64;
let parent: HTMLElement;
let board: BubbleBoard;
// The clock of the frames: every plain `step` is a frame 4 s after the last, so that the minimum time of an open bubble
// (decision 10 of epic 7.2) never decides these tests; `frame` sets the time itself.
let clock = 0;
const step = (participants: readonly BubbleParticipant[], moving = false) => {
  clock += 4000;
  return board.update(participants, clock, moving);
};
const frame = (participants: readonly BubbleParticipant[], at: number, moving = false) => {
  clock = at;
  return board.update(participants, at, moving);
};

beforeEach(() => {
  clock = 0;
  parent = document.createElement("div");
  document.body.append(parent);
  board = new BubbleBoard(
    {
      parent,
      project: (point) => point,
      viewSize: () => ({ width: 800, height: 600 }),
    },
    TILE,
  );
});
afterEach(() => {
  board.destroy();
  parent.remove();
});

const guest = (id: string, distance: number, changes: Partial<BubbleParticipant> = {}) => ({
  id,
  distance,
  head: { x: 300, y: 300 },
  content: { name: `Gast ${id}` },
  ...changes,
});
const npc = (distance: number, changes: Partial<BubbleParticipant> = {}) => ({
  id: "npc:kuester",
  distance,
  head: { x: 300, y: 300 },
  content: { name: "Küster", greeting: "Psst!", compact: true },
  openTiles: GREETING_BUBBLE_OPEN_TILES,
  closeTiles: GREETING_BUBBLE_CLOSE_TILES,
  ...changes,
});
const altar = (distance: number, changes: Partial<BubbleParticipant> = {}) => ({
  id: "object:altar",
  distance,
  head: { x: 300, y: 300 },
  content: { name: "Programm", greeting: "Hier geht's zum Programm.", compact: true },
  openTiles: GREETING_BUBBLE_OPEN_TILES,
  closeTiles: GREETING_BUBBLE_CLOSE_TILES,
  ...changes,
});
const bubbles = () => [...parent.querySelectorAll("[data-testid=guest-bubble]")];

describe("who has an open bubble", () => {
  it("[PRES-10] a guest's bubble opens within 0.8 tile widths and closes beyond 1.1", () => {
    expect(step([guest("a", 0.9 * TILE)])).toEqual(new Set());
    expect(step([guest("a", 0.8 * TILE)])).toEqual(new Set(["a"]));
    expect(step([guest("a", 1.05 * TILE)])).toEqual(new Set(["a"]));
    expect(step([guest("a", 1.2 * TILE)])).toEqual(new Set());
    expect(bubbles()).toHaveLength(0);
  });

  it("[GAME-37] the bubble of an NPC or an object with a greeting opens within 2 tile widths and closes beyond 2.25", () => {
    expect(step([npc(2.1 * TILE)])).toEqual(new Set());
    expect(step([npc(2 * TILE)])).toEqual(new Set(["npc:kuester"]));
    expect(board.isOpen("npc:kuester")).toBe(true);
    expect(step([npc(2.2 * TILE)])).toEqual(new Set(["npc:kuester"]));
    expect(step([npc(2.4 * TILE)])).toEqual(new Set());
    expect(board.isOpen("npc:kuester")).toBe(false);
    expect(bubbles()).toHaveLength(0);
    expect(step([altar(2 * TILE)])).toEqual(new Set(["object:altar"]));
  });

  it("[GAME-37] a greeting bubble holds the greeting only: no portrait, no initials, no name, as small as the text allows", () => {
    step([npc(0.5 * TILE)]);
    const [bubble] = bubbles() as HTMLElement[];
    expect(bubble?.textContent).toBe("Psst!");
    expect(bubble?.querySelector("img")).toBeNull();
    expect(bubble?.children.length).toBe(1);
    // A screen reader still hears who speaks; the box hugs its text up to the width of a bubble.
    expect(bubble?.getAttribute("aria-label")).toBe("Küster");
    expect(bubble?.dataset.compact).toBe("true");
    expect(bubble?.style.width).toBe("max-content");
    expect(Number.parseInt(bubble?.style.maxWidth ?? "0")).toBeLessThanOrEqual(240);
    expect(bubble?.style.display).toBe("block");
  });

  it("[PRES-10] the bubble of a guest keeps its picture, name, badge and lines", () => {
    step([
      guest("a", 0.5 * TILE, {
        content: { name: "Erika", badge: "Freunde Braut", greeting: "Hallo!", line: "WG Bern" },
      }),
    ]);
    const [bubble] = bubbles() as HTMLElement[];
    expect(bubble?.dataset.compact).toBe("false");
    expect(bubble?.textContent).toContain("Erika");
    expect(bubble?.textContent).toContain("Freunde Braut");
    expect(bubble?.textContent).toContain("WG Bern");
    expect(bubble?.style.display).toBe("flex");
  });

  it("[GAME-37] a greeting bubble stands on its figure's head, the label being hidden while it is open", () => {
    // The head at 300: the tail ends 8 px above it, where the bubble's gap is, whatever the figure's label is.
    const bubble = board.place(altar(0), 400, { width: 800, height: 600 });
    expect(bubble.y + bubble.height).toBe(300 - 8);
  });

  it("[GAME-37][GAME-14] a bubble stays below the bar over the top of the view, which the app reports each time", () => {
    let bar = 56;
    const covered = new BubbleBoard(
      {
        parent,
        project: (point) => point,
        viewSize: () => ({ width: 800, height: 600 }),
        topInset: () => bar,
      },
      TILE,
    );
    const high = { ...altar(0), head: { x: 300, y: 20 } };
    expect(covered.place(high, 400, { width: 800, height: 600 }).y).toBeGreaterThanOrEqual(bar);
    // A bar that is taller now (the date appeared) moves the bubble down with it.
    const before = covered.place(high, 400, { width: 800, height: 600 }).y;
    bar = 80;
    expect(covered.place(high, 400, { width: 800, height: 600 }).y).toBeGreaterThan(before);
    covered.destroy();
  });

  it("[GAME-37][PRES-10] only one bubble is open at a time: of a guest, an NPC and an object whose range the player is in, the nearest", () => {
    const all = (npcDistance: number, guestDistance: number, objectDistance: number) =>
      step(
        [
          npc(npcDistance),
          guest("a", guestDistance, { head: { x: 600, y: 400 } }),
          altar(objectDistance, { head: { x: 100, y: 200 } }),
        ],
        true,
      );
    expect(all(0.9 * TILE, 0.5 * TILE, 0.95 * TILE)).toEqual(new Set(["a"]));
    expect(bubbles()).toHaveLength(1);
    // The guest is out of its small range (beyond 1.1): the nearer greeting shows, the other gives way.
    expect(all(0.6 * TILE, 1.2 * TILE, 1 * TILE)).toEqual(new Set(["npc:kuester"]));
    // The player walks: the object is nearer than the NPC by more than half a tile, so it takes the bubble.
    expect(all(0.9 * TILE, 0.95 * TILE, 0.3 * TILE)).toEqual(new Set(["object:altar"]));
    expect(bubbles()).toHaveLength(1);
    expect(board.isOpen("npc:kuester")).toBe(false);
  });
});

describe("an open bubble stays with its figure (GAME-37, PRES-10, decision 10 of epic 7.2)", () => {
  const crowd = (distances: Record<string, number>) =>
    Object.entries(distances).map(([id, distance]) => guest(id, distance));

  it("[GAME-37][PRES-10] several figures walking towards a standing player do not take the bubble from the figure that has it", () => {
    let at = 0;
    const tick = (distances: Record<string, number>) => frame(crowd(distances), (at += 1000));
    expect(tick({ a: 0.7 * TILE, b: 3 * TILE, c: 4 * TILE })).toEqual(new Set(["a"]));
    // b and c walk past a, nearer and nearer; the player stands, a keeps the bubble well beyond the 3 seconds.
    expect(tick({ a: 0.75 * TILE, b: 0.6 * TILE, c: 0.7 * TILE })).toEqual(new Set(["a"]));
    expect(tick({ a: 0.8 * TILE, b: 0.3 * TILE, c: 0.5 * TILE })).toEqual(new Set(["a"]));
    expect(tick({ a: 0.9 * TILE, b: 0.2 * TILE, c: 0.4 * TILE })).toEqual(new Set(["a"]));
    expect(tick({ a: 1.0 * TILE, b: 0.1 * TILE, c: 0.3 * TILE })).toEqual(new Set(["a"]));
    expect(tick({ a: 1.05 * TILE, b: 0.1 * TILE, c: 0.3 * TILE })).toEqual(new Set(["a"]));
    expect(bubbles()).toHaveLength(1);
    expect(board.isOpen("a")).toBe(true);
    expect(board.isOpen("b")).toBe(false);
    // a is beyond its close range of 1.1 tiles: the nearest figure's bubble opens.
    expect(tick({ a: 1.2 * TILE, b: 0.1 * TILE, c: 0.3 * TILE })).toEqual(new Set(["b"]));
  });

  it("[GAME-37] while the player walks, the bubble moves only to a figure nearer by at least half a tile", () => {
    frame(crowd({ a: 0.7 * TILE, b: 3 * TILE }), 0);
    // After the minimum time, and walking: b is nearer by 0.4 tile only, a keeps it.
    expect(frame(crowd({ a: 0.7 * TILE, b: 0.3 * TILE }), 4000, true)).toEqual(new Set(["a"]));
    // Nearer by more than half a tile: it moves.
    expect(frame(crowd({ a: 0.7 * TILE, b: 0.15 * TILE }), 4100, true)).toEqual(new Set(["b"]));
    // The new bubble keeps its own time: a, nearer by far, does not take it back within 3 seconds.
    expect(frame(crowd({ a: 0.1 * TILE, b: 0.7 * TILE }), 5000, true)).toEqual(new Set(["b"]));
    expect(frame(crowd({ a: 0.1 * TILE, b: 0.7 * TILE }), 7099, true)).toEqual(new Set(["b"]));
    expect(frame(crowd({ a: 0.1 * TILE, b: 0.7 * TILE }), 7100, true)).toEqual(new Set(["a"]));
  });

  it("[GAME-37] a bubble stays open at least 3 seconds, also when the player walks on and a nearer figure passes", () => {
    frame(crowd({ a: 0.7 * TILE, b: 3 * TILE }), 1000);
    expect(frame(crowd({ a: 0.7 * TILE, b: 0.1 * TILE }), 2000, true)).toEqual(new Set(["a"]));
    expect(frame(crowd({ a: 0.7 * TILE, b: 0.1 * TILE }), 3999, true)).toEqual(new Set(["a"]));
    expect(frame(crowd({ a: 0.7 * TILE, b: 0.1 * TILE }), 4000, true)).toEqual(new Set(["b"]));
  });

  it("[GAME-37][PRES-10] the player walks away: the bubble stays until 3 seconds are over, then it closes beyond 1.1 tiles", () => {
    frame(crowd({ a: 0.5 * TILE }), 0);
    expect(frame(crowd({ a: 5 * TILE }), 2000, true)).toEqual(new Set(["a"]));
    expect(bubbles()).toHaveLength(1);
    expect(frame(crowd({ a: 5 * TILE }), 2999, true)).toEqual(new Set(["a"]));
    expect(frame(crowd({ a: 5 * TILE }), 3000, true)).toEqual(new Set());
    expect(bubbles()).toHaveLength(0);
    expect(board.isOpen("a")).toBe(false);
  });

  it("[GAME-37] it holds for a greeting bubble too: an NPC keeps the bubble until it is beyond 2.25 tiles", () => {
    frame([npc(1.9 * TILE), altar(2.1 * TILE)], 0);
    expect(frame([npc(2.2 * TILE), altar(1.5 * TILE)], 4000)).toEqual(new Set(["npc:kuester"]));
    expect(frame([npc(2.3 * TILE), altar(1.5 * TILE)], 4100)).toEqual(new Set(["object:altar"]));
  });

  it("[GAME-37] a figure that is gone (another map) frees the bubble at once, and the next one opens", () => {
    frame(crowd({ a: 0.5 * TILE, b: 0.7 * TILE }), 0);
    expect(frame(crowd({ b: 0.7 * TILE }), 500)).toEqual(new Set(["b"]));
  });
});

describe("a tap on a bubble", () => {
  it("[PRES-10] on the bubble of a guest calls its tap, which opens the guest dialogue", () => {
    const onTap = vi.fn();
    step([guest("a", 0.5 * TILE, { onTap })]);
    (bubbles()[0] as HTMLElement).click();
    expect(onTap).toHaveBeenCalledOnce();
  });

  it("[PRES-10][GAME-37] while a guest dialogue is open its bubble is gone, its figure stands, and no other bubble opens", () => {
    step([guest("a", 0.5 * TILE)]);
    expect(bubbles()).toHaveLength(1);
    board.setDialogue("a");
    // The player may be anywhere; a nearer NPC and object do not open a bubble meanwhile.
    expect(step([guest("a", 5 * TILE), npc(0.5 * TILE), altar(0.2 * TILE)])).toEqual(
      new Set(["a"]),
    );
    expect(bubbles()).toHaveLength(0);
    expect(board.isTalking("a")).toBe(true);
    expect(board.isOpen("a")).toBe(false);
    // Closed: the bubble behaves as usual, the nearest opens.
    board.setDialogue(undefined);
    expect(step([guest("a", 0.5 * TILE), npc(0.9 * TILE)])).toEqual(new Set(["a"]));
    expect(bubbles()).toHaveLength(1);
  });

  it("[PRES-10] a guest dialogue of a figure that is gone (another map) ends by itself", () => {
    board.setDialogue("a");
    step([npc(0.5 * TILE)]);
    expect(board.isTalking("a")).toBe(false);
  });

  it("[GAME-37] on the bubble of an NPC with an action does what a tap on the NPC does", () => {
    const onTap = vi.fn();
    step([npc(0.5 * TILE, { onTap })]);
    (bubbles()[0] as HTMLElement).click();
    expect(onTap).toHaveBeenCalledOnce();
  });

  it("[GAME-37] on the bubble of an NPC without an action does nothing, and the bubble stays as it is", () => {
    step([npc(0.5 * TILE)]);
    (bubbles()[0] as HTMLElement).click();
    expect(step([npc(5 * TILE)])).toEqual(new Set());
  });
});

describe("hiding the bubbles while a page is open (GAME-11)", () => {
  it("[GAME-11] the bubble is not displayed while hidden, and is again when shown", () => {
    step([npc(0.5 * TILE)]);
    expect((bubbles()[0] as HTMLElement).style.display).toBe("block");
    board.setHidden(true);
    expect((bubbles()[0] as HTMLElement).style.display).toBe("none");
    // A bubble made while hidden is hidden too, whatever its kind.
    step([guest("a", 0.5 * TILE)]);
    expect(bubbles().map((bubble) => (bubble as HTMLElement).style.display)).toEqual(["none"]);
    board.setHidden(false);
    expect(bubbles().map((bubble) => (bubble as HTMLElement).style.display)).toEqual(["flex"]);
    step([altar(2 * TILE)]);
    expect(bubbles().map((bubble) => (bubble as HTMLElement).style.display)).toEqual(["block"]);
  });
});
