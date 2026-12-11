// Where the player stood when a minigame took the screen (MG-01, sw-architecture.md 4.2): the game world is torn
// down for the game and loaded again on the same map, at the same position, facing the same way. The place is kept
// in the tab's `sessionStorage`, so a reload of the page during a minigame returns there too.

export const MINIGAME_RETURN_KEY = "zappaloo.game.minigameReturn";

/** The tab's storage, if the browser allows it. */
export function tabStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

export interface ReturnPlace {
  mapId: string;
  x: number;
  y: number;
  direction: string;
}

function isPlace(value: unknown): value is ReturnPlace {
  if (typeof value !== "object" || value === null) return false;
  const place = value as Record<string, unknown>;
  return (
    typeof place.mapId === "string" &&
    typeof place.x === "number" &&
    typeof place.y === "number" &&
    typeof place.direction === "string"
  );
}

/** Remembers the place; a storage that fails leaves the next entry at the spawn point. */
export function rememberReturn(
  place: ReturnPlace,
  storage: Pick<Storage, "setItem"> | undefined,
): void {
  try {
    storage?.setItem(MINIGAME_RETURN_KEY, JSON.stringify(place));
  } catch {
    // Without storage, the world is entered at its spawn point.
  }
}

/** The remembered place, if there is one. It is read, not taken: React may run the entry twice in development. */
export function readReturn(storage: Pick<Storage, "getItem"> | undefined): ReturnPlace | undefined {
  try {
    const text = storage?.getItem(MINIGAME_RETURN_KEY) ?? null;
    if (text === null) return undefined;
    const parsed: unknown = JSON.parse(text);
    return isPlace(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** Forgets the place once the world is entered again, so a later entry starts at the spawn point. */
export function clearReturn(storage: Pick<Storage, "removeItem"> | undefined): void {
  try {
    storage?.removeItem(MINIGAME_RETURN_KEY);
  } catch {
    // Nothing to forget without storage.
  }
}
