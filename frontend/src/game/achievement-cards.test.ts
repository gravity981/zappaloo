// When the card "Erfolg freigeschaltet" appears (ACH-04): after the pickup animation and the server's answer.
import { describe, expect, it, vi } from "vitest";
import { AchievementCards } from "./achievement-cards.ts";

const ringe = { id: "collectibles:ringe", title: "Ringe", picture: null };

describe("the card of an unlocked achievement", () => {
  it("[ACH-04] waits for the end of the pickup animation when the answer comes first", () => {
    const show = vi.fn();
    const cards = new AchievementCards(show);
    cards.answered("garten/ring-2", [ringe]);
    expect(show).not.toHaveBeenCalled();
    cards.animationEnded("garten/ring-2");
    expect(show).toHaveBeenCalledExactlyOnceWith([ringe]);
  });

  it("[ACH-04] shows at once when the answer comes after the animation (a find sent again)", () => {
    const show = vi.fn();
    const cards = new AchievementCards(show);
    cards.animationEnded("garten/ring-2");
    expect(show).not.toHaveBeenCalled();
    cards.answered("garten/ring-2", [ringe]);
    expect(show).toHaveBeenCalledExactlyOnceWith([ringe]);
  });

  it("[ACH-04] shows nothing for a find that unlocked nothing, and keeps finds apart", () => {
    const show = vi.fn();
    const cards = new AchievementCards(show);
    cards.answered("garten/ring-1", []);
    cards.animationEnded("garten/ring-1");
    cards.animationEnded("garten/ring-2");
    expect(show).not.toHaveBeenCalled();
    cards.answered("garten/ring-2", [ringe]);
    expect(show).toHaveBeenCalledTimes(1);
  });
});
