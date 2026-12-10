// The minigame package, format version 1 (sw-architecture.md 4.1, MG-14, MG-25): the manifest of a game
// as Zod schema, and the limits of the package. The validator (backend), the JSON Schema
// (`schemas/minigame-manifest.v1.schema.json`) and the format document `minigame-v1.md` are all derived
// from what is written here, so they cannot disagree.
import { z } from "zod";

export const MINIGAME_KIND = "zappaloo-minigame";

/** The format versions of the minigame package the platform reads (MG-14). */
export const MINIGAME_FORMAT_VERSION = 1;
export const MINIGAME_FORMAT_VERSIONS = [MINIGAME_FORMAT_VERSION] as const;

/** The major versions of the platform SDK the platform serves (4.3). */
export const MINIGAME_SDK_VERSION = 1;
export const MINIGAME_SDK_VERSIONS = [MINIGAME_SDK_VERSION] as const;

/** The address of the SDK script for a major version (4.3): the entrypoint loads it from here. */
export function minigameSdkPath(sdkVersion: number): string {
  return `/minigame-sdk/${String(sdkVersion)}/sdk.js`;
}

/** The limits of the package (4.1, "Files and limits"). */
export const MINIGAME_LIMITS = {
  archiveBytes: 20 * 1024 * 1024,
  unpackedBytes: 50 * 1024 * 1024,
  /** Files and folders together. */
  files: 1000,
  fileBytes: 10 * 1024 * 1024,
  /** The thumbnail's longest side, in pixels. */
  thumbnailSide: 512,
  /** The data a game sends with a result (4.3), in bytes of JSON. */
  resultDataBytes: 4 * 1024,
  /** The saved progress of a guest and game (4.5), in bytes of JSON. */
  progressBytes: 64 * 1024,
  variants: 20,
  credits: 2000,
} as const;

/** The file types of a package: extension, in lower case without the dot. */
export const MINIGAME_FILE_TYPES = [
  "html",
  "js",
  "mjs",
  "css",
  "json",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "svg",
  "mp3",
  "woff2",
  "txt",
  "md",
] as const;

/** A name in a path: letters, digits, `.`, `_` and `-`, not starting with `.` (4.1). */
export const MINIGAME_NAME_PATTERN = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** The path of a file in the package: relative, names as above, separated by `/`. */
export const MINIGAME_PATH_PATTERN =
  /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

/** The ids of a game and of its variants (4.1): lower-case letters, digits and `-`, starting with a letter. */
const ID_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;
const idSchema = z
  .string()
  .regex(ID_PATTERN, "1 to 40 lower-case letters, digits or -, starting with a letter");

const pathSchema = z
  .string()
  .max(200)
  .regex(MINIGAME_PATH_PATTERN, "a relative path of letters, digits, . _ and -");

/** The bounds the server checks for every result (4.4); each one is optional. */
export const minigamePlausibilitySchema = z
  .strictObject({
    minScore: z.number().optional(),
    maxScore: z.number().optional(),
    minDurationMs: z.number().int().min(0).optional(),
  })
  .refine(
    (bounds) =>
      bounds.minScore === undefined ||
      bounds.maxScore === undefined ||
      bounds.minScore <= bounds.maxScore,
    { error: "minScore is larger than maxScore" },
  );
export type MinigamePlausibility = z.infer<typeof minigamePlausibilitySchema>;

export const MINIGAME_SCORING_TYPES = [
  "points",
  "distance",
  "time",
  "moves",
  "completion",
] as const;
export type MinigameScoringType = (typeof MINIGAME_SCORING_TYPES)[number];
export const MINIGAME_RANKINGS = ["descending", "ascending", "none"] as const;

/** The ranking each scoring type allows (4.1, "Scoring"). */
export const MINIGAME_SCORING_RANKINGS: Record<MinigameScoringType, readonly string[]> = {
  points: ["descending", "ascending"],
  distance: ["descending", "ascending"],
  time: ["ascending", "descending"],
  moves: ["ascending", "descending"],
  completion: ["none"],
};

export const minigameScoringSchema = z
  .strictObject({
    type: z.enum(MINIGAME_SCORING_TYPES),
    ranking: z.enum(MINIGAME_RANKINGS),
    unit: z.string().min(1).max(10).optional(),
  })
  .superRefine((scoring, context) => {
    const allowed = MINIGAME_SCORING_RANKINGS[scoring.type];
    if (!allowed.includes(scoring.ranking)) {
      context.addIssue({
        code: "custom",
        path: ["ranking"],
        message:
          scoring.type === "completion"
            ? "a scoring of type completion has the ranking none"
            : `a scoring of type ${scoring.type} has the ranking ascending or descending`,
      });
    }
    if (scoring.unit !== undefined && scoring.type !== "points" && scoring.type !== "distance") {
      context.addIssue({
        code: "custom",
        path: ["unit"],
        message: "only the types points and distance have a unit",
      });
    }
  });
export type MinigameScoring = z.infer<typeof minigameScoringSchema>;

export const minigameVariantSchema = z.strictObject({
  id: idSchema,
  name: z.string().trim().min(1).max(40),
  plausibility: minigamePlausibilitySchema.optional(),
  requires: z.array(idSchema).max(MINIGAME_LIMITS.variants).optional(),
});
export type MinigameVariant = z.infer<typeof minigameVariantSchema>;

/**
 * The problems of the variants' `requires` (4.1, "Unlocking"): an id that is not a variant of the game,
 * a variant that requires itself, and a cycle. Returns one message per problem, with the variant's index.
 */
export function variantRequiresProblems(
  variants: readonly Pick<MinigameVariant, "id" | "requires">[],
): { index: number; message: string }[] {
  const problems: { index: number; message: string }[] = [];
  const ids = new Set(variants.map((variant) => variant.id));
  variants.forEach((variant, index) => {
    for (const required of variant.requires ?? []) {
      if (!ids.has(required)) {
        problems.push({
          index,
          message: `variant ${variant.id} requires ${required}, which is not a variant of the game`,
        });
      } else if (required === variant.id) {
        problems.push({ index, message: `variant ${variant.id} requires itself` });
      }
    }
  });
  // A cycle: depth-first search over the known edges; each variant on a cycle is reported once.
  const requires = new Map(variants.map((variant) => [variant.id, variant.requires ?? []]));
  const state = new Map<string, "visiting" | "done">();
  const onCycle = new Set<string>();
  const visit = (id: string, path: string[]): void => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") {
      for (const member of path.slice(path.indexOf(id))) onCycle.add(member);
      return;
    }
    state.set(id, "visiting");
    for (const next of requires.get(id) ?? []) {
      if (next !== id && ids.has(next)) visit(next, [...path, id]);
    }
    state.set(id, "done");
  };
  for (const variant of variants) visit(variant.id, []);
  variants.forEach((variant, index) => {
    if (onCycle.has(variant.id)) {
      problems.push({ index, message: `variant ${variant.id} is part of a cycle of requires` });
    }
  });
  return problems;
}

/** `$schema` only names the JSON Schema for editors (4.8); it is not a field of the format. */
export const minigameManifestSchema = z
  .strictObject({
    $schema: z.string().optional(),
    kind: z.literal(MINIGAME_KIND),
    formatVersion: z.literal(MINIGAME_FORMAT_VERSION),
    id: idSchema,
    name: z.string().trim().min(1).max(40),
    version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/, "MAJOR.MINOR.PATCH"),
    description: z.string().trim().min(1).max(200),
    author: z.string().trim().min(1).max(80),
    entrypoint: pathSchema,
    engine: z.strictObject({
      name: z.string().regex(/^[a-z0-9-]{1,40}$/, "1 to 40 lower-case letters, digits or -"),
      version: z.string().min(1).max(40),
      runtime: z.literal("bundled"),
    }),
    sdkVersion: z.literal(MINIGAME_SDK_VERSION),
    scoring: minigameScoringSchema,
    plausibility: minigamePlausibilitySchema.optional(),
    variantLabel: z.string().trim().min(1).max(20).optional(),
    variants: z.array(minigameVariantSchema).min(1).max(MINIGAME_LIMITS.variants).optional(),
    presentation: z
      .strictObject({
        thumbnail: pathSchema.optional(),
        orientation: z.enum(["landscape", "portrait", "any"]).default("any"),
      })
      .optional(),
    credits: z.string().max(MINIGAME_LIMITS.credits).optional(),
  })
  .superRefine((manifest, context) => {
    if (manifest.variants !== undefined && manifest.variantLabel === undefined) {
      context.addIssue({
        code: "custom",
        path: ["variantLabel"],
        message: "required when the game has variants",
      });
    }
    if (manifest.variants === undefined && manifest.variantLabel !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["variantLabel"],
        message: "refused without variants",
      });
    }
    const variants = manifest.variants ?? [];
    const seen = new Set<string>();
    variants.forEach((variant, index) => {
      if (seen.has(variant.id)) {
        context.addIssue({
          code: "custom",
          path: ["variants", index, "id"],
          message: `the id ${variant.id} is used twice`,
        });
      }
      seen.add(variant.id);
    });
    for (const problem of variantRequiresProblems(variants)) {
      context.addIssue({
        code: "custom",
        path: ["variants", problem.index, "requires"],
        message: problem.message,
      });
    }
  });
export type MinigameManifest = z.infer<typeof minigameManifestSchema>;
