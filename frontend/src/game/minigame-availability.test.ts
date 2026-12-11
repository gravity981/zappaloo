import { describe, expect, it } from "vitest";
import type { LoadedWorld } from "@zappaloo/game-engine";
import type { WorldObjectAction } from "@zappaloo/shared";
import { gamesById, hideUnavailableMinigames } from "./minigame-availability.ts";

const puzzle: WorldObjectAction = { kind: "minigame", minigameId: "puzzle" };
const quiz: WorldObjectAction = { kind: "minigame", minigameId: "quiz" };

/** A world with a map of a clickable object and an NPC, as far as the function reads it. */
function world(
  actions: [string, WorldObjectAction][],
  preset?: WorldObjectAction,
): Pick<LoadedWorld, "maps" | "actions" | "showIndicator"> {
  return {
    maps: new Map([
      [
        "hof",
        {
          id: "hof",
          clickables: [{ name: "schild", ...(preset === undefined ? {} : { preset }) }],
          npcs: [{ name: "wirt" }],
        },
      ],
    ]) as unknown as LoadedWorld["maps"],
    actions: new Map(actions),
    showIndicator: new Map(),
  };
}

const active = gamesById([
  {
    id: "puzzle",
    name: "Das Puzzle",
    version: "1.0.0",
    description: "",
    orientation: "any",
    thumbnail: null,
    entrypoint: "/x",
  },
]);

describe("objects whose minigame cannot be played (MG-11, GAME-26)", () => {
  it("[GAME-26] an object and an NPC of an inactive or missing game lose their action and their indicator", () => {
    const loaded = world([
      ["hof/schild", quiz],
      ["hof/wirt", quiz],
    ]);
    hideUnavailableMinigames(loaded as LoadedWorld, active);
    expect(loaded.actions.get("hof/schild")).toEqual({ kind: "none" });
    expect(loaded.actions.get("hof/wirt")).toEqual({ kind: "none" });
    expect(loaded.showIndicator.get("hof/schild")).toBe(false);
    expect(loaded.showIndicator.get("hof/wirt")).toBe(false);
  });

  it("[GAME-26] an active game is left alone", () => {
    const loaded = world([["hof/schild", puzzle]]);
    hideUnavailableMinigames(loaded as LoadedWorld, active);
    expect(loaded.actions.get("hof/schild")).toEqual(puzzle);
    expect(loaded.showIndicator.has("hof/schild")).toBe(false);
  });

  it("[GAME-26][MAP-15] the preset of the Tiled file counts when the admin assigned nothing; an assignment replaces it", () => {
    const preset = world([], quiz);
    hideUnavailableMinigames(preset as LoadedWorld, active);
    expect(preset.actions.get("hof/schild")).toEqual({ kind: "none" });

    const assigned = world([["hof/schild", { kind: "page", page: "programme" }]], quiz);
    hideUnavailableMinigames(assigned as LoadedWorld, active);
    expect(assigned.actions.get("hof/schild")).toEqual({ kind: "page", page: "programme" });
  });
});
