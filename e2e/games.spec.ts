// "Minispiele" (sw-architecture.md 4.6; WEB-05, MG-09, MG-10, MG-13; story 7.1b): the page is reached from
// "Mehr", "Jetzt spielen" opens the minigame full screen without the game world, the result lands on the leaderboard
// and closing the game returns to the page, which reads the rankings again. Each run imports a game of its own (the
// projects run side by side on one installation) and removes it at the end. The test world of e2e/global-setup.ts
// is active, so the page is open. An achievement linked to the game's first variant shows its card over the page when
// the game closes (ACH-07, story 7.1c).
import type { Page } from "@playwright/test";
import { buildMinigameArchive, withManifest } from "../backend/src/minigame/build.ts";
import de from "../frontend/src/i18n/locales/de/common.json" with { type: "json" };
import { expect, PIXEL_PNG, signInAsAdmin, test } from "./support.ts";

async function csrfHeaders(page: Page): Promise<Record<string, string>> {
  const session = (await (await page.request.get("/api/session")).json()) as { csrfToken: string };
  return { "x-csrf-token": session.csrfToken };
}

test(
  "[WEB-05][MG-13][MG-09][MG-10][ACH-07] Minispiele: from Mehr, Jetzt spielen opens the game without the world, the result is ranked, closing returns to the page and shows the achievement it unlocked",
  { tag: "@smoke" },
  async ({ page, context }) => {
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
    let achievement: string | undefined;
    try {
      const active = await page.request.put(`/api/admin/minigames/${id}/active`, {
        headers,
        data: { active: true },
      });
      if (!active.ok()) throw new Error(`activating the minigame failed: ${await active.text()}`);
      const title = `Schnell ${suffix}`;
      const linked = await page.request.post("/api/admin/achievements", {
        headers,
        data: {
          title,
          text: null,
          hint: null,
          trigger: { kind: "minigame", target: `${id}:variant:leicht` },
          icon: PIXEL_PNG,
        },
      });
      if (!linked.ok()) throw new Error(`the achievement was refused: ${await linked.text()}`);
      achievement = ((await linked.json()) as { id: string }).id;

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

      // The completion unlocked the achievement: its card is over the page, and its link opens the profile there.
      const card = page.getByRole("dialog", { name: title });
      await expect(card).toBeVisible();
      await expect(card).toContainText(de.achievements.card.title);
      await expect(page.getByTestId("achievement-layer")).toHaveAttribute("data-settled", "true");
      await card.getByRole("button", { name: de.achievements.card.link }).click();
      await expect(card).toHaveCount(0);
      await expect(page).toHaveURL(/\/profile#erfolge$/);
    } finally {
      if (achievement !== undefined) {
        await page.request.delete(`/api/admin/achievements/${encodeURIComponent(achievement)}`, {
          headers,
        });
      }
      await page.request.delete(`/api/admin/minigames/${id}`, { headers });
    }
  },
);

test("[GAME-61][WEB-05] Minispiele: the entry Erlebniswelt comes first, with the guest's own score and the way into the game", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await page.goto("/games");
  await expect(page.getByRole("heading", { name: de.games.title })).toBeVisible();
  // The test world has a collectible set, so the entry is there, above everything else on the page.
  const entry = page.getByTestId("games-world");
  await expect(entry).toBeVisible();
  await expect(entry).toContainText(de.games.world.title);
  await expect(entry).toContainText(de.games.world.text);
  await expect(page.getByTestId("games-world-own")).toContainText(
    /Deine abgeschlossenen Entdeckungen: \d+/,
  );
  await expect(entry.getByRole("link", { name: de.games.world.enter })).toHaveAttribute(
    "href",
    "/game",
  );
});
