// Development switches to find out what makes a device slow or hot (6.2f.1f). They work only with the diagnostics
// overlay (`?debug=frames`, never in a production build, MAP-18) and are read from the address:
//   `&off=clouds,flyers,banks,guests,npcs,glow,tiles,ground,foreground,objects,culling,shadows` leaves those out, `&ratio=3` sets the most device pixels per CSS pixel of the canvas (default 1).

export interface DebugSwitches {
  /** The parts switched off: clouds, flyers, banks (the cloud banks at the cliffs, 6.4r), guests, npcs (their walk), glow, tiles (the tile animations), ground, foreground (the tile layers), objects (the object pictures), culling (of the pictures: all are drawn), shadows (of the figures, 6.2k.2a). */
  off: ReadonlySet<string>;
  /** The most device pixels per CSS pixel of the canvas, when given (in place of the default of 1). */
  ratio?: number;
}

export const NO_DEBUG_SWITCHES: DebugSwitches = { off: new Set() };

/** The switches in a query string. */
export function parseDebugSwitches(search: string): DebugSwitches {
  const params = new URLSearchParams(search);
  const off = new Set(
    (params.get("off") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part !== ""),
  );
  const ratio = Number(params.get("ratio"));
  return Number.isFinite(ratio) && ratio >= 1 ? { off, ratio } : { off };
}
