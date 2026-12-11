// What the page "Spiele & Ranglisten" shows of a score and of a locked variant (sw-architecture.md 4.1 "Scoring", 4.6;
// UX mock `highscores`). Pure functions, so they are tested without the page.
import type { MinigameRankingGame } from "@zappaloo/shared";

/**
 * A score as the game's scoring declares it: a time (whole milliseconds) as m:ss.cc, a number with the
 * language's grouping and the unit of the manifest after it.
 */
export function formatScore(
  score: number,
  scoring: MinigameRankingGame["scoring"],
  language: string,
): string {
  if (scoring.type === "time") {
    const hundredths = Math.round(score / 10);
    const minutes = Math.floor(hundredths / 6000);
    const seconds = Math.floor(hundredths / 100) % 60;
    return `${String(minutes)}:${String(seconds).padStart(2, "0")}.${String(hundredths % 100).padStart(2, "0")}`;
  }
  const number = new Intl.NumberFormat(language, {
    maximumFractionDigits: scoring.type === "distance" ? 2 : 0,
  }).format(score);
  return scoring.unit === undefined ? number : `${number} ${scoring.unit}`;
}

/** The names of the variants a locked variant requires, as a list in the language ("Level 1 und Level 2"). */
export function requiredNames(
  game: Pick<MinigameRankingGame, "variants">,
  variant: MinigameRankingGame["variants"][number],
  language: string,
): string {
  const names = variant.requires.map(
    (id) => game.variants.find((entry) => entry.id === id)?.name ?? id,
  );
  return new Intl.ListFormat(language, { type: "conjunction" }).format(names);
}
