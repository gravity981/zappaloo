// The card "Erfolg freigeschaltet" over the running game (ACH-04).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import AchievementCard from "./AchievementCard.tsx";

beforeAll(async () => {
  await initI18n();
});

const ringe = { id: "collectibles:ringe", title: "Ringe", picture: "/api/world/w1/ringe.png" };

function show() {
  const onClose = vi.fn();
  const onOpenAchievements = vi.fn();
  render(
    <AchievementCard
      achievement={ringe}
      onClose={onClose}
      onOpenAchievements={onOpenAchievements}
    />,
  );
  return { onClose, onOpenAchievements };
}

/** The card ignores a tap or key right after it appeared; the tests wait for `data-settled`. */
const settled = () =>
  waitFor(() => {
    expect(screen.getByTestId("achievement-layer")).toHaveAttribute("data-settled", "true");
  });

describe("the card of an unlocked achievement", () => {
  it("[ACH-04] shows the achievement's title and picture, and a tap anywhere closes it once it has settled", async () => {
    const { onClose } = show();
    const card = screen.getByRole("dialog", { name: "Ringe" });
    expect(card).toHaveTextContent("Erfolg freigeschaltet");
    expect(card.querySelector("img")).toHaveAttribute("src", ringe.picture);
    fireEvent.click(screen.getByTestId("achievement-layer"));
    expect(onClose).not.toHaveBeenCalled();
    await settled();
    fireEvent.click(screen.getByTestId("achievement-layer"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("[ACH-04] its layer carries the class that turns off the tap highlight and the text selection", () => {
    show();
    expect(screen.getByTestId("achievement-layer")).toHaveClass("game-tap-layer");
  });

  it("[ACH-04] Escape, Enter and Space close it", async () => {
    const { onClose } = show();
    await settled();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "Enter" });
    fireEvent.keyDown(window, { key: " " });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("[ACH-04] its link opens the achievements without closing it through the layer", async () => {
    const { onClose, onOpenAchievements } = show();
    await settled();
    fireEvent.click(screen.getByRole("button", { name: "Zu deinen Erfolgen" }));
    expect(onOpenAchievements).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
