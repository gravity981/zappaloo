// The profile's section "Erfolge" (ACH-01).
import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { fakeBackend } from "../test/backend.tsx";
import Achievements from "./Achievements.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const achievement = (changes: Record<string, unknown>) => ({
  id: "collectibles:ringe",
  title: "Ringe",
  text: null,
  hint: null,
  picture: "/api/world/w1/ringe.png",
  unlockedAt: null,
  ...changes,
});

function showWith(status: number, achievements: unknown[]) {
  fakeBackend({ "GET /api/achievements": () => ({ status, body: { achievements } }) });
  return render(
    <MemoryRouter>
      <Achievements />
    </MemoryRouter>,
  );
}

/** Lets the request and its answer finish, so an empty section is empty for good, not still loading. */
async function settle() {
  await vi.waitFor(() => {
    expect(vi.mocked(fetch)).toHaveBeenCalled();
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

describe("the profile's achievements", () => {
  it("[ACH-01] lists the unlocked ones with text and date, and the locked ones greyed with their hint, if any", async () => {
    showWith(200, [
      achievement({ text: "Alle gefunden", unlockedAt: "2027-06-18T12:00:00.000Z" }),
      achievement({ id: "collectibles:muscheln", title: "Muscheln", hint: "Am Seeufer" }),
      achievement({ id: "collectibles:sterne", title: "Sterne", picture: null }),
    ]);
    const section = await screen.findByRole("region", { name: "Erfolge" });
    expect(section).toHaveTextContent("1 von 3");
    const [ringe, muscheln, sterne] = within(section).getAllByTestId("achievement");
    expect(ringe).toHaveAttribute("data-locked", "false");
    expect(ringe).toHaveTextContent("Alle gefunden");
    expect(ringe).toHaveTextContent("freigeschaltet am 18.6.2027");
    expect(muscheln).toHaveAttribute("data-locked", "true");
    expect(muscheln).toHaveTextContent("Am Seeufer");
    expect(muscheln).toHaveTextContent("gesperrt");
    expect(sterne).toHaveTextContent(/^Sternegesperrt$/);
  });

  it("[ACH-01] is missing without achievements and while the world is closed to the guest", async () => {
    const { container, unmount } = showWith(200, []);
    await settle();
    expect(container).toBeEmptyDOMElement();
    unmount();
    const closed = showWith(403, []);
    await settle();
    expect(closed.container).toBeEmptyDOMElement();
  });
});
