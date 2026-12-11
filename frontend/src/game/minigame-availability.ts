// Which minigame objects the guest can use (sw-architecture.md 4.2, GAME-26, GAME-40): an object or NPC whose game is
// missing or inactive has no action, no indicator and no label; a tap does nothing. The world comes with the actions
// as the admin set them; the list of active games is read next to it, so the world is adjusted here once it is loaded.
import type { LoadedWorld } from "@zappaloo/game-engine";
import type { MinigamePlayItem, WorldObjectAction } from "@zappaloo/shared";

/** The active games by their ids. */
export function gamesById(games: readonly MinigamePlayItem[]): Map<string, MinigamePlayItem> {
  return new Map(games.map((game) => [game.id, game]));
}

/**
 * Takes the action and the indicator away from every object and NPC whose minigame is not in `active`. The effective
 * action is the admin's assignment, else the preset of the Tiled file, as everywhere in the game.
 */
export function hideUnavailableMinigames(
  world: LoadedWorld,
  active: ReadonlyMap<string, unknown>,
): void {
  for (const map of world.maps.values()) {
    const objects: { name: string; preset?: WorldObjectAction | undefined }[] = [
      ...map.clickables,
      ...map.npcs,
    ];
    for (const { name, preset } of objects) {
      const key = `${map.id}/${name}`;
      const action = world.actions.get(key) ?? preset;
      if (action?.kind !== "minigame" || active.has(action.minigameId)) continue;
      world.actions.set(key, { kind: "none" });
      world.showIndicator.set(key, false);
    }
  }
}
