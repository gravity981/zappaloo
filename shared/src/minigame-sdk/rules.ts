// The rules a result must follow (sw-architecture.md 4.1 "Scoring" and "Variants", 4.4): which variant an
// attempt may name, what a result may hold and the plausibility bounds. The game preview's mock host
// uses them now; the server of story 7d uses the same functions, so the mock answers as the platform will.
import { runtime } from "./runtime.ts";
import { MINIGAME_LIMITS } from "../minigame.ts";
import type { MinigameManifest, MinigamePlausibility } from "../minigame.ts";
import type { ZappalooResult } from "./types.ts";

/** The ids of a game's variants; a game without variants has one, with the id "". */
export function variantIds(manifest: Pick<MinigameManifest, "variants">): string[] {
  return manifest.variants === undefined ? [""] : manifest.variants.map((variant) => variant.id);
}

export interface RuleFailure {
  code: "invalid" | "implausible";
  message: string;
}

/** The variant an attempt names: required with variants, refused without, and one the game declares. */
export function checkVariant(
  manifest: Pick<MinigameManifest, "variants">,
  variant: string | undefined,
): RuleFailure | null {
  if (manifest.variants === undefined) {
    return variant === undefined || variant === ""
      ? null
      : { code: "invalid", message: "This game has no variants" };
  }
  if (variant === undefined || variant === "") {
    return { code: "invalid", message: "This game has variants: name one in start({ variant })" };
  }
  return variantIds(manifest).includes(variant)
    ? null
    : { code: "invalid", message: `Unknown variant ${variant}` };
}

/** The bounds of a variant: each bound of the variant replaces that of the game, bound by bound (4.1). */
export function plausibilityOf(
  manifest: Pick<MinigameManifest, "plausibility" | "variants">,
  variant: string,
): MinigamePlausibility {
  const own = manifest.variants?.find((candidate) => candidate.id === variant)?.plausibility;
  return { ...manifest.plausibility, ...own };
}

/** The size of a value as JSON, in bytes; null when it cannot be written as JSON. */
export function jsonBytes(value: unknown): number | null {
  try {
    // JSON.stringify answers undefined for a value that has no JSON form, such as undefined itself.
    const text = JSON.stringify(value) as string | undefined;
    return text === undefined ? 0 : new runtime.TextEncoder().encode(text).length;
  } catch {
    return null;
  }
}

/**
 * Checks a result against the manifest, the limits and the plausibility bounds of its variant. `durationMs`
 * is what the server measured from the start of the attempt to the result, never what the game says.
 */
export function checkResult(
  manifest: Pick<MinigameManifest, "scoring" | "plausibility" | "variants">,
  variant: string,
  result: ZappalooResult,
  durationMs: number,
): RuleFailure | null {
  const { type } = manifest.scoring;
  if (type === "completion") {
    // An unsolved attempt ends with `completed: false` (decided 2026-12-11, story 7e).
    if (result.score !== undefined) {
      return { code: "invalid", message: "A game of the scoring type completion has no score" };
    }
  } else {
    const { score } = result;
    if (score === undefined || !Number.isFinite(score) || score < 0) {
      return { code: "invalid", message: `A ${type} score is a number of 0 or more` };
    }
    if (type !== "distance" && !Number.isInteger(score)) {
      return { code: "invalid", message: `A ${type} score is a whole number` };
    }
  }
  const bytes = jsonBytes(result.data);
  if (bytes === null || bytes > MINIGAME_LIMITS.resultDataBytes) {
    return {
      code: "invalid",
      message: `The data is not JSON or is larger than ${String(MINIGAME_LIMITS.resultDataBytes)} bytes`,
    };
  }
  const bounds = plausibilityOf(manifest, variant);
  const { score } = result;
  if (
    score !== undefined &&
    ((bounds.minScore !== undefined && score < bounds.minScore) ||
      (bounds.maxScore !== undefined && score > bounds.maxScore))
  ) {
    return { code: "implausible", message: "The score is outside the plausible bounds" };
  }
  // Giving up on a riddle quickly is no cheat: the minimum duration guards a solution.
  const unsolved = type === "completion" && !result.completed;
  if (!unsolved && bounds.minDurationMs !== undefined && durationMs < bounds.minDurationMs) {
    return { code: "implausible", message: "The attempt was shorter than the game allows" };
  }
  return null;
}
