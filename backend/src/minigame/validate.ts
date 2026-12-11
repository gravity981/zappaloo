// The validator of the minigame package (sw-architecture.md 4.1, MG-14, MG-15, MG-25). It checks the whole
// package and returns every finding with its file and reason; nothing of the package is executed. A
// package with an error is refused. The only warning is a missing SDK script (`sdk_script_missing`).
import {
  MINIGAME_FILE_TYPES,
  MINIGAME_FORMAT_VERSIONS,
  MINIGAME_LIMITS,
  MINIGAME_NAME_PATTERN,
  MINIGAME_SDK_VERSIONS,
  minigameManifestSchema,
  minigameSdkPath,
} from "@zappaloo/shared";
import type { MinigameFindingCode, MinigameManifest } from "@zappaloo/shared";
import { readPackageArchive, TarError } from "../packages/archive.ts";
import { imageInfo, looksLikeMp3 } from "../packages/image.ts";
import { zodDetail } from "../world/findings.ts";

export type { MinigameFindingCode };

export interface MinigameFinding {
  /** The file of the package the finding is about, or `(archive)`. */
  file: string;
  code: MinigameFindingCode;
  severity: "error" | "warning";
  /** The reason in words, for the admin and the maker. */
  detail: string;
}

export interface MinigamePackage {
  manifest: MinigameManifest;
  /** Every file of the package by its path. */
  files: Map<string, Buffer>;
  /** The warnings of the package (it was accepted). */
  warnings: MinigameFinding[];
}

export type MinigameCheck =
  | { ok: true; package: MinigamePackage; findings: MinigameFinding[] }
  | { ok: false; findings: MinigameFinding[] };

const error = (file: string, code: MinigameFindingCode, detail: string): MinigameFinding => ({
  file,
  code,
  severity: "error",
  detail,
});

const extensionOf = (path: string): string => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1);
};

const IMAGE_FORMATS: Record<string, string> = {
  png: "png",
  jpg: "jpeg",
  jpeg: "jpeg",
  webp: "webp",
};

/** Checks one file by its content: pictures, sounds and JSON. */
function checkContent(path: string, bytes: Buffer): MinigameFinding[] {
  const extension = extensionOf(path);
  const format = IMAGE_FORMATS[extension];
  if (format !== undefined) {
    const info = imageInfo(bytes);
    if (info?.format !== format) {
      return [
        error(
          path,
          "file_content",
          `not a ${format.toUpperCase()} picture, whatever its name says`,
        ),
      ];
    }
  } else if (extension === "mp3") {
    if (!looksLikeMp3(bytes)) return [error(path, "file_content", "not an MP3 sound")];
  } else if (extension === "json") {
    try {
      JSON.parse(bytes.toString("utf8"));
    } catch {
      return [error(path, "json_invalid", "not valid JSON")];
    }
  }
  return [];
}

/** Whether the HTML loads the SDK script: a `<script>` whose `src` is exactly the SDK address. */
export function loadsSdkScript(html: string, sdkVersion: number): boolean {
  const address = minigameSdkPath(sdkVersion).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  return new RegExp(`<script\\b[^>]*\\bsrc\\s*=\\s*["']${address}["']`, "i").test(html);
}

/** Checks a whole minigame package. */
export function checkMinigamePackage(archive: Buffer): MinigameCheck {
  if (archive.length > MINIGAME_LIMITS.archiveBytes) {
    return { ok: false, findings: [error("(archive)", "archive_too_large", "larger than 20 MB")] };
  }
  let entries;
  try {
    entries = readPackageArchive(archive, {
      unpackedBytes: MINIGAME_LIMITS.unpackedBytes,
      maxEntries: MINIGAME_LIMITS.files,
    });
  } catch (caught) {
    if (caught instanceof TarError) {
      return { ok: false, findings: [error(caught.file, caught.code, caught.message)] };
    }
    throw caught;
  }

  const findings: MinigameFinding[] = [];
  const files = new Map<string, Buffer>();
  for (const entry of entries) {
    const badName = entry.path.split("/").find((part) => !MINIGAME_NAME_PATTERN.test(part));
    if (badName !== undefined) {
      findings.push(
        error(
          entry.path,
          "file_name",
          `the name «${badName}» has other characters than letters, digits, . _ - or starts with .`,
        ),
      );
      continue;
    }
    if (entry.kind === "directory") continue;
    if (!(MINIGAME_FILE_TYPES as readonly string[]).includes(extensionOf(entry.path))) {
      findings.push(
        error(
          entry.path,
          "file_type",
          `the type «${extensionOf(entry.path) || "(none)"}» is not allowed`,
        ),
      );
      continue;
    }
    if (entry.data.length > MINIGAME_LIMITS.fileBytes) {
      findings.push(error(entry.path, "file_too_large", "larger than 10 MB"));
      continue;
    }
    files.set(entry.path, entry.data);
    findings.push(...checkContent(entry.path, entry.data));
  }

  // manifest.json: the format version and the SDK version first, so an unknown one gets its own finding.
  let manifest: MinigameManifest | undefined;
  const rawManifest = files.get("manifest.json");
  if (rawManifest === undefined) {
    if (!entries.some((entry) => entry.path === "manifest.json")) {
      findings.push(error("manifest.json", "file_missing", "the file is missing"));
    }
  } else if (!findings.some((finding) => finding.file === "manifest.json")) {
    let raw: unknown;
    try {
      raw = JSON.parse(rawManifest.toString("utf8"));
    } catch {
      raw = undefined; // already reported as json_invalid
    }
    const field = (name: string): unknown =>
      typeof raw === "object" && raw !== null && name in raw
        ? (raw as Record<string, unknown>)[name]
        : undefined;
    const formatVersion = field("formatVersion");
    const sdkVersion = field("sdkVersion");
    if (raw === undefined) {
      // json_invalid is in the findings already
    } else if (
      formatVersion !== undefined &&
      !(MINIGAME_FORMAT_VERSIONS as readonly unknown[]).includes(formatVersion)
    ) {
      findings.push(
        error(
          "manifest.json",
          "format_version",
          `format version ${JSON.stringify(formatVersion)} is not read by the platform; it reads ${MINIGAME_FORMAT_VERSIONS.join(", ")}`,
        ),
      );
    } else if (
      sdkVersion !== undefined &&
      !(MINIGAME_SDK_VERSIONS as readonly unknown[]).includes(sdkVersion)
    ) {
      findings.push(
        error(
          "manifest.json",
          "sdk_version",
          `SDK version ${JSON.stringify(sdkVersion)} is not served by the platform; it serves ${MINIGAME_SDK_VERSIONS.join(", ")}`,
        ),
      );
    } else {
      const parsed = minigameManifestSchema.safeParse(raw);
      if (parsed.success) manifest = parsed.data;
      else findings.push(error("manifest.json", "json_field", zodDetail(parsed.error)));
    }
  }

  // The entrypoint and the thumbnail the manifest names.
  if (manifest !== undefined) {
    const entrypoint = files.get(manifest.entrypoint);
    if (entrypoint === undefined || extensionOf(manifest.entrypoint) !== "html") {
      findings.push(
        error(
          manifest.entrypoint,
          "entrypoint_missing",
          entrypoint === undefined
            ? "the entrypoint is not in the package"
            : "the entrypoint is not an .html file",
        ),
      );
    } else if (!loadsSdkScript(entrypoint.toString("utf8"), manifest.sdkVersion)) {
      findings.push({
        file: manifest.entrypoint,
        code: "sdk_script_missing",
        severity: "warning",
        detail: `the entrypoint does not load ${minigameSdkPath(manifest.sdkVersion)}; the game cannot report attempts or results`,
      });
    }
    const thumbnail = manifest.presentation?.thumbnail;
    if (thumbnail !== undefined) {
      const bytes = files.get(thumbnail);
      const info = bytes === undefined ? undefined : imageInfo(bytes);
      // The file is served by its extension (MG-18), so the extension must name the picture's own format.
      const extension = /\.([a-z]+)$/i.exec(thumbnail)?.[1]?.toLowerCase();
      const named = extension === "jpg" ? "jpeg" : extension;
      if (bytes === undefined || info === undefined) {
        // A file that exists but is no picture was reported as file_content, or has another type.
        findings.push(
          error(
            thumbnail,
            "thumbnail_missing",
            bytes === undefined
              ? "the thumbnail is not in the package"
              : "the thumbnail is not a PNG, JPEG or WebP picture",
          ),
        );
      } else if (named !== info.format) {
        findings.push(
          error(
            thumbnail,
            "thumbnail_missing",
            `the thumbnail is a ${info.format.toUpperCase()} picture, but its name does not end in .${info.format === "jpeg" ? "jpg" : info.format}`,
          ),
        );
      } else if (
        info.width > MINIGAME_LIMITS.thumbnailSide ||
        info.height > MINIGAME_LIMITS.thumbnailSide
      ) {
        findings.push(
          error(
            thumbnail,
            "thumbnail_size",
            `${String(info.width)} × ${String(info.height)} instead of at most 512 × 512`,
          ),
        );
      }
    }
  }

  if (findings.some((finding) => finding.severity === "error") || manifest === undefined) {
    return { ok: false, findings };
  }
  return {
    ok: true,
    package: {
      manifest,
      files,
      warnings: findings.filter((finding) => finding.severity === "warning"),
    },
    findings,
  };
}
