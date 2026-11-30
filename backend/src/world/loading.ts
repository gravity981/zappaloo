// The loading animation of the world package, format version 3 (sw-architecture.md 14.4, MAP-29, GAME-50): the optional
// `loading/animation.json` with the PNG frames in `loading/frames/`, and the optional `loading/still.png` for
// `prefers-reduced-motion`. Every other file in `loading/` is outside the layout and is refused before this check.
import {
  WORLD_LIMITS,
  WORLD_LOADING_ANIMATION,
  WORLD_LOADING_FRAMES_DIR,
  WORLD_LOADING_STILL,
  worldLoadingAnimationSchema,
} from "@zappaloo/shared";
import type { PngSize } from "../packages/png.ts";
import { errorFinding, warningFinding, zodDetail } from "./findings.ts";
import type { WorldFinding } from "./findings.ts";

const SIDE = WORLD_LIMITS.loading.side;
const kilobytes = (bytes: number): string => `${String(Math.round(bytes / 1024))} KB`;
const size = (png: PngSize): string => `${String(png.width)} × ${String(png.height)} pixels`;

/** Checks `loading/`; a package without it gets no findings. */
export function checkLoading(
  files: Map<string, Buffer>,
  images: Map<string, PngSize>,
): { findings: WorldFinding[] } {
  const findings: WorldFinding[] = [];
  const framePaths = [...files.keys()].filter((path) => path.startsWith(WORLD_LOADING_FRAMES_DIR));
  const bytes = files.get(WORLD_LOADING_ANIMATION);

  if (bytes === undefined) {
    for (const path of framePaths) {
      findings.push(
        warningFinding(
          path,
          "loading_unused",
          "there is no loading/animation.json; no frame names it",
        ),
      );
    }
  } else {
    findings.push(...checkAnimation(bytes, files, images));
  }

  const still = files.get(WORLD_LOADING_STILL);
  if (still !== undefined) {
    const stillSize = images.get(WORLD_LOADING_STILL);
    if (stillSize !== undefined && (stillSize.width > SIDE || stillSize.height > SIDE)) {
      findings.push(
        errorFinding(
          WORLD_LOADING_STILL,
          "loading_animation",
          `${size(stillSize)}; at most ${String(SIDE)} × ${String(SIDE)}`,
        ),
      );
    }
    if (still.length > WORLD_LIMITS.loading.bytes) {
      findings.push(
        errorFinding(
          WORLD_LOADING_STILL,
          "loading_animation",
          `larger than ${kilobytes(WORLD_LIMITS.loading.bytes)}`,
        ),
      );
    }
    if (bytes === undefined) {
      findings.push(
        warningFinding(
          WORLD_LOADING_STILL,
          "loading_unused",
          "without loading/animation.json the game never shows the still image",
        ),
      );
    }
  }
  return { findings };
}

/** `animation.json`: its schema, then the frames it names. */
function checkAnimation(
  bytes: Buffer,
  files: Map<string, Buffer>,
  images: Map<string, PngSize>,
): WorldFinding[] {
  const findings: WorldFinding[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(bytes.toString("utf8")) as unknown;
  } catch {
    return [errorFinding(WORLD_LOADING_ANIMATION, "json_invalid", "not valid JSON")];
  }
  const parsed = worldLoadingAnimationSchema.safeParse(raw);
  if (!parsed.success) {
    const code = parsed.error.issues.some((issue) => issue.code === "unrecognized_keys")
      ? "json_field"
      : "loading_animation";
    return [errorFinding(WORLD_LOADING_ANIMATION, code, zodDetail(parsed.error))];
  }

  const named = new Set<string>();
  let first: { path: string; png: PngSize } | undefined;
  for (const frame of parsed.data.frames) {
    const path = `${WORLD_LOADING_FRAMES_DIR}${frame.file}`;
    if (named.has(path)) continue;
    named.add(path);
    const png = images.get(path);
    if (!files.has(path)) {
      findings.push(
        errorFinding(
          WORLD_LOADING_ANIMATION,
          "loading_animation",
          `the frame ${path} does not exist`,
        ),
      );
      continue;
    }
    if (png === undefined) continue; // not a PNG: reported with the other images
    if (png.width > SIDE || png.height > SIDE) {
      findings.push(
        errorFinding(
          path,
          "loading_animation",
          `${size(png)}; at most ${String(SIDE)} × ${String(SIDE)}`,
        ),
      );
    }
    if (first === undefined) first = { path, png };
    else if (png.width !== first.png.width || png.height !== first.png.height) {
      findings.push(
        errorFinding(
          path,
          "loading_animation",
          `${size(png)}; the frames have one size, ${first.path} has ${size(first.png)}`,
        ),
      );
    }
  }

  for (const path of files.keys()) {
    if (path.startsWith(WORLD_LOADING_FRAMES_DIR) && !named.has(path)) {
      findings.push(
        warningFinding(path, "loading_unused", "loading/animation.json does not name this frame"),
      );
    }
  }

  const total = [...named].reduce((sum, path) => sum + (files.get(path)?.length ?? 0), 0);
  if (total > WORLD_LIMITS.loading.framesBytes) {
    findings.push(
      errorFinding(
        WORLD_LOADING_ANIMATION,
        "loading_animation",
        `the frames are ${kilobytes(total)} together; at most ${kilobytes(WORLD_LIMITS.loading.framesBytes)}`,
      ),
    );
  } else if (total > WORLD_LIMITS.loading.warnBytes) {
    findings.push(
      warningFinding(
        WORLD_LOADING_ANIMATION,
        "loading_animation",
        `the frames are ${kilobytes(total)} together; the game loads them before the first portal, so keep them under ${kilobytes(WORLD_LIMITS.loading.warnBytes)}`,
      ),
    );
  }
  return findings;
}
