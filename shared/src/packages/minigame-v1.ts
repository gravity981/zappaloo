// The minigame package, format version 1 (sw-architecture.md 4.1, MG-14, MG-15, MG-25). Declarative: the
// layout, the limits and the rules of the format. The validator checks packages against it, and the
// document `minigame-v1.md` is generated from it by `npm run schemas`.
import {
  MINIGAME_FILE_TYPES,
  MINIGAME_FORMAT_VERSION,
  MINIGAME_KIND,
  MINIGAME_LIMITS,
  MINIGAME_SDK_VERSION,
  minigameSdkPath,
} from "../minigame.ts";
import type { MinigameFindingCode } from "./codes.ts";
import type { PackageDefinition } from "./definition.ts";

const MB = 1024 * 1024;
const megabytes = (bytes: number): string => `${String(bytes / MB)} MB`;
const types = MINIGAME_FILE_TYPES.map((type) => `\`.${type}\``).join(", ");

export const minigameV1: PackageDefinition<MinigameFindingCode> = {
  kind: MINIGAME_KIND,
  formatVersion: MINIGAME_FORMAT_VERSION,
  title: "Minigame package",
  summary:
    "One game as one `tar.gz` archive: a manifest and the files of the game with its engine bundled. The platform opens the game in a sandboxed frame and talks to it through the platform SDK (`minigame-sdk-v1.md`). The manifest also declares how a score is read and ranked (`scoring`) and the game's difficulty levels, levels or stages (`variants`); the platform never needs to understand a game's mechanics.",
  limits: [
    {
      label: "Archive (compressed)",
      value: `at most ${megabytes(MINIGAME_LIMITS.archiveBytes)}`,
      requirement: "MG-15",
    },
    {
      label: "Unpacked",
      value: `at most ${megabytes(MINIGAME_LIMITS.unpackedBytes)}`,
      requirement: "MG-15",
    },
    {
      label: "Files and folders",
      value: `at most ${String(MINIGAME_LIMITS.files)}`,
      requirement: "MG-15",
    },
    {
      label: "One file",
      value: `at most ${megabytes(MINIGAME_LIMITS.fileBytes)}`,
      requirement: "MG-15",
    },
    {
      label: "Thumbnail",
      value: `PNG, JPEG or WebP, at most ${String(MINIGAME_LIMITS.thumbnailSide)} × ${String(MINIGAME_LIMITS.thumbnailSide)} pixels (optional)`,
      requirement: "MG-14",
    },
    {
      label: "Variants",
      value: `1 to ${String(MINIGAME_LIMITS.variants)} (optional)`,
      requirement: "MG-25",
    },
    {
      label: "Data sent with a result",
      value: `at most ${String(MINIGAME_LIMITS.resultDataBytes / 1024)} KB of JSON (checked by the platform when a result arrives)`,
      requirement: "MG-05",
    },
    {
      label: "Saved progress",
      value: `at most ${String(MINIGAME_LIMITS.progressBytes / 1024)} KB of JSON per guest and game (epic 7.1)`,
      requirement: "MG-19",
    },
  ],
  layout: [
    {
      path: "manifest.json",
      match: /^manifest\.json$/,
      kind: "json",
      required: true,
      many: false,
      purpose:
        "Kind, format version, the game's identity, entrypoint, engine, SDK version, scoring, plausibility bounds, variants and presentation.",
      schemaFile: "minigame-manifest.v1.schema.json",
    },
    {
      path: "{entrypoint}",
      match: /^[^/]+(\/[^/]+)*\.html$/,
      kind: "html",
      required: true,
      many: false,
      purpose: `The HTML file that starts the game, at the path \`entrypoint\` names (e.g. \`game/index.html\`). It loads the SDK with \`<script src="${minigameSdkPath(MINIGAME_SDK_VERSION)}"></script>\`.`,
    },
    {
      path: "{thumbnail}",
      match: /^[^/]+(\/[^/]+)*\.(png|jpe?g|webp)$/,
      kind: "image",
      required: false,
      many: false,
      purpose:
        "The picture of the game, at the path `presentation.thumbnail` names (e.g. `preview/thumbnail.png`).",
      sizeNote: `at most ${String(MINIGAME_LIMITS.thumbnailSide)} × ${String(MINIGAME_LIMITS.thumbnailSide)} pixels`,
    },
    {
      path: "{folder}/{name}",
      match: /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+$/,
      kind: "file",
      required: false,
      many: true,
      purpose: `Every other file of the game (the code with its engine, pictures, sounds, fonts, data, credits and licences), in folders the maker chooses. File types: ${types}. Sound is MP3 only, because OGG does not play reliably in Safari on iOS.`,
    },
  ],
  rules: [
    {
      id: "archive.size",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: `The package file is at most ${megabytes(MINIGAME_LIMITS.archiveBytes)}.`,
      codes: ["archive_too_large"],
    },
    {
      id: "archive.unpacked",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: `Unpacked, the package is at most ${megabytes(MINIGAME_LIMITS.unpackedBytes)}.`,
      codes: ["unpacked_too_large"],
    },
    {
      id: "archive.format",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: "The package is a gzip-compressed tar archive.",
      codes: ["not_gzip", "not_tar"],
    },
    {
      id: "archive.entries",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: "The archive holds only regular files and folders (no links), with relative paths that contain no `..` and no duplicates.",
      codes: ["entry_type", "entry_path", "entry_duplicate"],
    },
    {
      id: "archive.count",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: `The archive holds at most ${String(MINIGAME_LIMITS.files)} files and folders.`,
      codes: ["too_many_files"],
    },
    {
      id: "file.name",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: "Names of files and folders consist of letters, digits, `.`, `_` and `-` and do not start with `.`; they are case-sensitive.",
      codes: ["file_name"],
    },
    {
      id: "file.type",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: `Every file has one of the types ${types}.`,
      codes: ["file_type"],
    },
    {
      id: "file.size",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: `No file is larger than ${megabytes(MINIGAME_LIMITS.fileBytes)}.`,
      codes: ["file_too_large"],
    },
    {
      id: "file.content",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: "A `.png`, `.jpg`, `.jpeg`, `.webp` or `.mp3` file is a picture or sound of that format by its content, not only by its name.",
      codes: ["file_content"],
    },
    {
      id: "json.syntax",
      scope: "validator",
      severity: "error",
      requirements: ["MG-15"],
      text: "Every `.json` file is valid JSON.",
      codes: ["json_invalid"],
    },
    {
      id: "manifest.present",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14", "MG-15"],
      text: "`manifest.json` is at the root of the archive.",
      codes: ["file_missing"],
    },
    {
      id: "manifest.version",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14"],
      text: "The `formatVersion` in `manifest.json` is one the platform reads (`1`); the finding names the version read.",
      codes: ["format_version"],
    },
    {
      id: "manifest.sdk",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14"],
      text: "The `sdkVersion` in `manifest.json` is a major version of the SDK the platform serves (`1`).",
      codes: ["sdk_version"],
    },
    {
      id: "manifest.fields",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14", "MG-25"],
      text: "`manifest.json` has exactly the fields of the format version; an unknown field is refused. `$schema` is allowed and names the schema for editors. `scoring` has a ranking its type allows (`completion` has `none`, the other types `ascending` or `descending`), and a `unit` only for `points` and `distance`. `plausibility` bounds are consistent (`minScore` is at most `maxScore`). `variants` and `variantLabel` come together; variant ids are unique; `requires` names only other variants of the game and has no cycle.",
      codes: ["json_field"],
    },
    {
      id: "entrypoint.exists",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14", "MG-15"],
      text: "The file that `entrypoint` names exists in the package and is an `.html` file.",
      codes: ["entrypoint_missing"],
    },
    {
      id: "thumbnail.exists",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14", "MG-15"],
      text: "The file that `presentation.thumbnail` names exists in the package and is a PNG, JPEG or WebP picture.",
      codes: ["thumbnail_missing"],
    },
    {
      id: "thumbnail.size",
      scope: "validator",
      severity: "error",
      requirements: ["MG-14", "MG-15"],
      text: `The thumbnail is at most ${String(MINIGAME_LIMITS.thumbnailSide)} × ${String(MINIGAME_LIMITS.thumbnailSide)} pixels.`,
      codes: ["thumbnail_size"],
    },
    {
      id: "entrypoint.sdk",
      scope: "validator",
      severity: "warning",
      requirements: ["MG-15"],
      text: `The entrypoint loads the SDK script \`${minigameSdkPath(MINIGAME_SDK_VERSION)}\` (a \`<script src>\` with exactly this address). A game that does not cannot report attempts or results; the package is still accepted.`,
      codes: ["sdk_script_missing"],
    },
  ],
  changes: [
    {
      date: "2026-12-10",
      text: "First version of the format (epic 7, story 7a): the manifest with scoring, plausibility bounds and variants with `requires`, bundled engines (`engine.runtime` `bundled`), SDK version 1.",
    },
  ],
};
