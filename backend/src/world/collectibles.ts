// The collectibles of the world package, format version 3 (sw-architecture.md 14.4, MAP-25): the optional
// `collectibles/collectibles.json` with the sets, and the PNG icons in the folders of the sets below `collectibles/`. The objects of type `collectible` are
// checked with the maps (`maps.ts`); this file checks the sets and, once the maps are read, what uses them.
import { WORLD_COLLECTIBLES_FILE, WORLD_LIMITS, worldCollectiblesSchema } from "@zappaloo/shared";
import type { WorldCollectibleSet } from "@zappaloo/shared";
import type { PngSize } from "../packages/png.ts";
import { errorFinding, warningFinding, zodDetail } from "./findings.ts";
import type { WorldFinding } from "./findings.ts";

const SIDE = WORLD_LIMITS.collectibleIconSide;

export interface CollectiblesResult {
  /** The sets of the file; undefined when there is no file or it is refused. */
  sets?: WorldCollectibleSet[];
  findings: WorldFinding[];
}

/** The PNGs below `collectibles/`: the icons, in a folder for each set. */
function iconFiles(files: Map<string, Buffer>): string[] {
  return [...files.keys()].filter(
    (path) => path.startsWith("collectibles/") && path.endsWith(".png"),
  );
}

/** Checks `collectibles.json` and the icons. A package without either gets no findings. */
export function checkCollectibles(
  files: Map<string, Buffer>,
  images: Map<string, PngSize>,
): CollectiblesResult {
  const findings: WorldFinding[] = [];
  const bytes = files.get(WORLD_COLLECTIBLES_FILE);
  if (bytes === undefined) {
    for (const path of iconFiles(files)) {
      findings.push(
        warningFinding(
          path,
          "collectible_unused",
          "there is no collectibles/collectibles.json; no set names it",
        ),
      );
    }
    return { findings };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(bytes.toString("utf8")) as unknown;
  } catch {
    findings.push(errorFinding(WORLD_COLLECTIBLES_FILE, "json_invalid", "not valid JSON"));
    return { findings };
  }
  const parsed = worldCollectiblesSchema.safeParse(raw);
  if (!parsed.success) {
    // A set of the kind `stamps` (or any other kind) is refused: only `items` is read.
    const code = parsed.error.issues.some((issue) => issue.code === "unrecognized_keys")
      ? "json_field"
      : "collectibles_list";
    findings.push(errorFinding(WORLD_COLLECTIBLES_FILE, code, zodDetail(parsed.error)));
    return { findings };
  }

  const ids = new Set<string>();
  const named = new Set<string>();
  for (const set of parsed.data.sets) {
    if (ids.has(set.id)) {
      findings.push(
        errorFinding(
          WORLD_COLLECTIBLES_FILE,
          "collectibles_list",
          `set ${set.id} is listed twice`,
          set.id,
        ),
      );
    }
    ids.add(set.id);
    const path = set.icon;
    named.add(path);
    const size = images.get(path);
    if (!files.has(path) || size === undefined) {
      findings.push(
        errorFinding(
          WORLD_COLLECTIBLES_FILE,
          "collectible_icon",
          `the icon ${path} of set ${set.id} is missing`,
          set.id,
        ),
      );
    } else if (size.width > SIDE || size.height > SIDE) {
      findings.push(
        errorFinding(
          path,
          "collectible_icon",
          `${String(size.width)} × ${String(size.height)} pixels; at most ${String(SIDE)} × ${String(SIDE)}`,
          set.id,
        ),
      );
    }
  }
  for (const path of iconFiles(files)) {
    if (!named.has(path)) {
      findings.push(warningFinding(path, "collectible_unused", "no set names this icon"));
    }
  }
  return { sets: parsed.data.sets, findings };
}

/** Sets that no collectible of any map names: a warning (the package is still accepted). */
export function checkSetsUsed(
  sets: readonly WorldCollectibleSet[],
  used: ReadonlySet<string>,
): WorldFinding[] {
  return sets
    .filter((set) => !used.has(set.id))
    .map((set) =>
      warningFinding(
        WORLD_COLLECTIBLES_FILE,
        "collectible_unused",
        `no collectible of any map names set ${set.id}`,
        set.id,
      ),
    );
}
