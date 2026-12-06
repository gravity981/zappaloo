// The flyers of the world package, format version 4 (sw-architecture.md 14.4, MAP-20, GAME-32): everything that flies
// through the world lives in `ambient/flyers/`, one subfolder per flyer. A flyer is animated (`metadata.json`, a PixelLab
// metadata file like a figure's with the animation `flying`) or still (`east.png` and/or `west.png`, no metadata).
// Without a flyer nothing flies through the world. The validator checks every flyer and that every file of `ambient/` belongs to one.
import { posix } from "node:path";
import {
  pixelLabFlyerSchema,
  WORLD_DIRECTIONS,
  WORLD_FILE_SEGMENT,
  worldFlyerSchema,
  WORLD_FLYER_FILE,
  WORLD_FLYER_FOLDER,
  WORLD_FLYER_FRAME_PATTERN,
  WORLD_FLYER_METADATA,
  WORLD_FLYER_SOUND,
  WORLD_FLYER_STILL_FOLDERS,
  WORLD_FLYER_STILLS,
  WORLD_LIMITS,
} from "@zappaloo/shared";
import { megabytes } from "../packages/archive.ts";
import type { PngSize } from "../packages/png.ts";
import { isMp3 } from "./audio.ts";
import { errorFinding, zodDetail } from "./findings.ts";
import type { WorldFinding } from "./findings.ts";

/** The flyers of a package: the names of the subfolders of `ambient/flyers/` and the files of each. */
export function flyerFolders(paths: Iterable<string>): Map<string, string[]> {
  const folders = new Map<string, string[]>();
  for (const path of paths) {
    if (!path.startsWith(WORLD_FLYER_FOLDER)) continue;
    const rest = path.slice(WORLD_FLYER_FOLDER.length);
    const slash = rest.indexOf("/");
    if (slash < 0) continue;
    const name = rest.slice(0, slash);
    folders.set(name, [...(folders.get(name) ?? []), path]);
  }
  return folders;
}

/** Checks the flyers of a package of format version 4 and the files of `ambient/`. */
export function checkFlyers(
  files: Map<string, Buffer>,
  images: Map<string, PngSize>,
): { findings: WorldFinding[] } {
  const findings: WorldFinding[] = [];
  const named = new Set<string>();
  for (const [name, paths] of flyerFolders(files.keys())) {
    const folder = `${WORLD_FLYER_FOLDER}${name}/`;
    const label = `flyer ${name}`;
    if (!WORLD_FILE_SEGMENT.test(name)) {
      findings.push(
        errorFinding(
          folder,
          "flyer_frame",
          "the name of a flyer's folder may only have letters, digits, ., _ and -",
          label,
        ),
      );
    }
    const metadata = `${folder}${WORLD_FLYER_METADATA}`;
    const flyer = files.has(metadata)
      ? checkAnimated(files, images, folder, metadata, label)
      : checkStill(images, folder, paths, label);
    findings.push(...flyer.findings);
    for (const path of flyer.named) named.add(path);
    const sound = `${folder}${WORLD_FLYER_SOUND}`;
    const soundBytes = files.get(sound);
    if (soundBytes !== undefined) {
      named.add(sound);
      findings.push(...checkSound(soundBytes, sound, label));
    }
    const flight = `${folder}${WORLD_FLYER_FILE}`;
    if (files.has(flight)) {
      named.add(flight);
      findings.push(...checkFlight(files.get(flight) ?? Buffer.alloc(0), flight, label));
    }
  }
  // Every file of `ambient/` belongs to a flyer: a file beside the folders (the old metadata of the bird of format version
  // 3 among them), or one a flyer does not name, is a mistake.
  for (const path of files.keys()) {
    if (path.startsWith("ambient/") && !named.has(path)) {
      findings.push(errorFinding(path, "file_unreferenced", "no flyer names the file"));
    }
  }
  return { findings };
}

interface FlyerResult {
  findings: WorldFinding[];
  named: Set<string>;
}

/** The `sound.mp3` of a flyer (story 6.4s): an MP3 of at most the size of a file in `audio/`. */
function checkSound(bytes: Buffer, path: string, label: string): WorldFinding[] {
  if (!isMp3(bytes)) return [errorFinding(path, "flyer_sound", "not an MP3 file", label)];
  if (bytes.length > WORLD_LIMITS.audio.fileBytes) {
    return [
      errorFinding(
        path,
        "flyer_sound",
        `larger than ${megabytes(WORLD_LIMITS.audio.fileBytes)} MB`,
        label,
      ),
    ];
  }
  return [];
}

/** The `flyer.json` of a flyer (story 6.4o): exactly the field `path`, `level` or `grid`. */
function checkFlight(bytes: Buffer, path: string, label: string): WorldFinding[] {
  let raw: unknown;
  try {
    raw = JSON.parse(bytes.toString("utf8")) as unknown;
  } catch {
    return [errorFinding(path, "flyer_path", "not valid JSON", label)];
  }
  const parsed = worldFlyerSchema.safeParse(raw);
  return parsed.success ? [] : [errorFinding(path, "flyer_path", zodDetail(parsed.error), label)];
}

/**
 * A still flyer: for each direction either a picture (`east.png`, `west.png`) or a folder of frames (`east/0.png`, …,
 * numbered from 0 without a gap, 1 to 16), never both; at most 256 × 256 pixels, all of one size.
 */
function checkStill(
  images: Map<string, PngSize>,
  folder: string,
  paths: string[],
  label: string,
): FlyerResult {
  const findings: WorldFinding[] = [];
  const named = new Set<string>();
  const fail = (path: string, detail: string): void => {
    findings.push(errorFinding(path, "flyer_still", detail, label));
  };
  const pictures: string[] = [];
  let flies = false;
  for (const direction of ["east", "west"] as const) {
    const picture = `${folder}${WORLD_FLYER_STILLS[direction]}`;
    const frameFolder = `${folder}${WORLD_FLYER_STILL_FOLDERS[direction]}`;
    const hasPicture = paths.includes(picture);
    const numbered = paths
      .filter(
        (path) => path.startsWith(frameFolder) && !path.slice(frameFolder.length).includes("/"),
      )
      .map((path) => ({ path, name: path.slice(frameFolder.length) }))
      .filter((frame) => WORLD_FLYER_FRAME_PATTERN.test(frame.name))
      .map((frame) => ({ path: frame.path, number: Number.parseInt(frame.name, 10) }))
      .sort((a, b) => a.number - b.number);
    if (hasPicture && numbered.length > 0) {
      fail(
        picture,
        `${direction} has a picture and a folder of frames (${WORLD_FLYER_STILL_FOLDERS[direction]}); a direction has one or the other`,
      );
    }
    if (hasPicture) {
      flies = true;
      named.add(picture);
      pictures.push(picture);
    }
    if (numbered.length === 0) continue;
    flies = true;
    const limit = WORLD_LIMITS.stillFlyerFrames;
    if (numbered.some((frame, index) => frame.number !== index)) {
      fail(
        frameFolder,
        `the frames of ${direction} must be numbered 0.png, 1.png, … one after the other, without a gap`,
      );
    }
    if (numbered.length > limit.max) {
      fail(
        frameFolder,
        `${String(numbered.length)} frames in ${direction}; at most ${String(limit.max)}`,
      );
    }
    for (const frame of numbered) {
      named.add(frame.path);
      pictures.push(frame.path);
    }
  }
  if (!flies) {
    fail(
      folder,
      `a still flyer needs a picture or a folder of frames for ${Object.values(WORLD_FLYER_STILLS).join(" or ")} (an animated one needs ${WORLD_FLYER_METADATA})`,
    );
  }
  const max = WORLD_LIMITS.stillFlyer;
  let first: PngSize | undefined;
  for (const path of pictures) {
    const size = images.get(path);
    if (size === undefined) continue;
    if (size.width > max.width || size.height > max.height) {
      fail(
        path,
        `the picture is ${String(size.width)} × ${String(size.height)}; at most ${String(max.width)} × ${String(max.height)} pixels`,
      );
    } else if (
      first !== undefined &&
      (first.width !== size.width || first.height !== size.height)
    ) {
      fail(
        path,
        `the picture is ${String(size.width)} × ${String(size.height)}; the other is ${String(first.width)} × ${String(first.height)}, and all pictures of a flyer are the same size`,
      );
    }
    first ??= size;
  }
  return { findings, named };
}

/** An animated flyer: its PixelLab metadata, every frame and that the frames are of the canvas size. */
function checkAnimated(
  files: Map<string, Buffer>,
  images: Map<string, PngSize>,
  folder: string,
  metadata: string,
  label: string,
): FlyerResult {
  const findings: WorldFinding[] = [];
  const named = new Set<string>([metadata]);
  let raw: unknown;
  try {
    raw = JSON.parse((files.get(metadata) ?? Buffer.alloc(0)).toString("utf8")) as unknown;
  } catch {
    findings.push(errorFinding(metadata, "json_invalid", "not valid JSON", label));
    return { findings, named };
  }
  const parsed = pixelLabFlyerSchema.safeParse(raw);
  if (!parsed.success) {
    findings.push(errorFinding(metadata, "flyer_metadata", zodDetail(parsed.error), label));
    return { findings, named };
  }
  const state = parsed.data.states[0];
  if (state === undefined) return { findings, named };
  const { width, height } = state.character.size;
  const side = WORLD_LIMITS.figureFrameSide;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < side.min ||
    height < side.min ||
    width > side.max ||
    height > side.max
  ) {
    findings.push(
      errorFinding(
        metadata,
        "flyer_frame",
        `the canvas is ${String(width)} × ${String(height)}; a side is ${String(side.min)} to ${String(side.max)} pixels`,
        label,
      ),
    );
    return { findings, named };
  }

  const check = (frame: string): void => {
    const path = posix.normalize(posix.join(folder, frame));
    named.add(path);
    if (path.startsWith("../") || !path.startsWith(folder)) {
      findings.push(
        errorFinding(
          metadata,
          "flyer_frame",
          `the frame ${frame} is outside the flyer's folder`,
          label,
        ),
      );
      return;
    }
    if (
      !frame.endsWith(".png") ||
      !frame.split("/").every((part) => WORLD_FILE_SEGMENT.test(part))
    ) {
      findings.push(
        errorFinding(
          path,
          "flyer_frame",
          `the frame ${frame} of the flyer must be a PNG; its name may only have letters, digits, ., _ and -`,
          label,
        ),
      );
      return;
    }
    if (!files.has(path)) {
      findings.push(
        errorFinding(path, "file_missing", `the frame ${frame} of the flyer is missing`, label),
      );
      return;
    }
    const size = images.get(path);
    if (size !== undefined && (size.width !== width || size.height !== height)) {
      findings.push(
        errorFinding(
          path,
          "flyer_frame",
          `the frame is ${String(size.width)} × ${String(size.height)}; the canvas is ${String(width)} × ${String(height)}`,
          label,
        ),
      );
    }
  };

  for (const direction of WORLD_DIRECTIONS) check(state.frames.rotations[direction]);
  // `east` and `west` are needed; `south` and `north` are checked when they are there.
  const flying = state.frames.animations.flying;
  const lists = (["east", "west", "south", "north"] as const).flatMap((direction) => {
    const list = flying[direction];
    return list === undefined ? [] : [list];
  });
  const counts = lists.map((list) => list.length);
  const frames = WORLD_LIMITS.flyFrames;
  const count = counts[0] ?? 0;
  if (counts.some((value) => value !== count) || count < frames.min || count > frames.max) {
    findings.push(
      errorFinding(
        metadata,
        "flyer_frame",
        `the flight has ${counts.join(", ")} frames; each direction needs the same number, ${String(frames.min)} to ${String(frames.max)}`,
        label,
      ),
    );
  }
  for (const list of lists) for (const frame of list) check(frame);
  return { findings, named };
}
