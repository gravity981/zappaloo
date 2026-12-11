// "Spiele & Ranglisten" (sw-architecture.md 4.6; WEB-05, MG-09, MG-10, MG-13; story 7.1b): the page is reached from
// "Mehr", "Jetzt spielen" opens the minigame full screen without the game world, the result lands on the leaderboard
// and closing the game returns to the page, which reads the rankings again. Each run imports a game of its own (the
// projects run side by side on one installation) and removes it at the end. The test world of e2e/global-setup.ts
// is active, so the page is open.
import type { Page } from "@playwright/test";
import { buildMinigameArchive, withManifest } from "../backend/src/minigame/build.ts";
import de from "../frontend/src/i18n/locales/de/common.json" with { type: "json" };
import { expect, signInAsAdmin, test } from "./support.ts";

async function csrfHeaders(page: Page): Promise<Record<string, string>> {
  const session = (await (await page.request.get("/api/session")).json()) as { csrfToken: string };
  return { "x-csrf-token": session.csrfToken };
}

test("[WEB-05][MG-13][MG-09][MG-10] Spiele & Ranglisten: from Mehr, Jetzt spielen opens the game without the world, the result is ranked, and closing returns to the page", async ({
  page,
  context,
}) => {
  const username = await signInAsAdmin(page, context);
  const headers = await csrfHeaders(page);
  const suffix = Math.random().toString(36).slice(2, 8);
  const id = `rank-${suffix}`;
  const name = `Rangliste ${suffix}`;
  const imported = await page.request.post("/api/admin/minigames", {
    headers: { ...headers, "content-type": "application/vnd.zappaloo.minigame" },
    data: buildMinigameArchive(withManifest((manifest) => ({ ...manifest, id, name }))),
  });
  if (!imported.ok()) throw new Error(`importing the minigame failed: ${await imported.text()}`);
  try {
    const active = await page.request.put(`/api/admin/minigames/${id}/active`, {
      headers,
      data: { active: true },
    });
    if (!active.ok()) throw new Error(`activating the minigame failed: ${await active.text()}`);

    await page.goto("/mehr");
    await page.getByRole("link", { name: de.games.title }).click();
    await expect(page).toHaveURL(/\/games$/);
    await expect(page.getByRole("heading", { name: de.games.title })).toBeVisible();
    // Other runs may have a game on the page too: then chips choose ours (once the rankings are read).
    await expect(page.getByTestId("games-own")).toBeVisible();
    const chip = page.getByRole("button", { name, exact: true });
    if ((await chip.count()) > 0) await chip.click();
    await expect(page.locator(`#games-${id}`)).toHaveText(name);
    await expect(page.getByText(de.games.empty)).toBeVisible();
    await expect(page.getByTestId("games-own")).toContainText(de.games.noResult);

    // "Leicht" is open, "Schwer" needs it first: a greyed chip that can still be chosen.
    await page.getByRole("button", { name: "Schwer (gesperrt)" }).click();
    await expect(page.getByTestId("games-locked")).toContainText(
      "Freigeschaltet, wenn du Leicht geschafft hast.",
    );
    await page.getByRole("button", { name: "Leicht", exact: true }).click();

    // No confirmation: the button says what it does; the world is not there.
    await page.getByTestId("games-own").getByRole("button", { name: de.games.play }).click();
    const overlay = page.getByTestId("minigame-overlay");
    await expect(overlay.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
    await expect(page.getByTestId("game-canvas")).toHaveCount(0);
    const frame = page.frameLocator('[data-testid="minigame-overlay"] iframe');
    await expect(frame.locator("#dot.ready")).toBeVisible({ timeout: 15_000 });
    await frame.locator("#dot").click();
    await expect(frame.locator("#status")).toContainText("ms", { timeout: 10_000 });
    await frame.locator("#close").click();

    // Back on the page, read again: the result is on the leaderboard, highlighted, with the guest's own card.
    await expect(overlay).toHaveCount(0);
    await expect(page).toHaveURL(/\/games$/);
    const own = page.locator('[data-testid="games-leaderboard"] tr.me');
    await expect(own).toContainText(username);
    await expect(own).toContainText(/\d:\d\d\.\d\d/);
    await expect(page.getByTestId("games-own")).toContainText("Rang 1");
    await expect(page.getByTestId("games-own")).toContainText("1 Versuch in «Leicht»");
  } finally {
    await page.request.delete(`/api/admin/minigames/${id}`, { headers });
  }
});
