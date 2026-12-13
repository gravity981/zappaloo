// The game world end to end (sw-architecture.md 3.1, 3.5, 14.4; GAME-01, GAME-03, GAME-07, GAME-09, GAME-10, GAME-11, GAME-15, GAME-16): an admin
// imports the test world, and the game route draws its start map with the player at the start point; the arrow keys
// and a tap move the player, and a portal leads on to the next map, which the device remembers.
// The world is imported once before the run (e2e/global-setup.ts); the tests run in the project "game", one worker,
// and do not depend on each other. A test that changes a shared setting is put back by the hook below, also on failure.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dialogueSlug } from "../backend/src/dialogue/id.ts";
import { buildTestMinigame } from "../backend/src/minigame/build.ts";
import { buildTestWorld, TEST_WORLD_NAME } from "../backend/src/world/build.ts";
import {
  chooseFirstFigure,
  clientAddress,
  holdButton,
  PASSWORD,
  PIXEL_PNG,
  signInAsAdmin,
} from "./support.ts";
import de from "../frontend/src/i18n/locales/de/common.json" with { type: "json" };

/**
 * After every test the settings that tests change are as the others expect them: guest access on, the sexton back at his
 * preset action and the indicators of the altar, the sexton, osterei and the portal zum-garten on, and the dialogues that tests made for him gone (MAP-19, MAP-21,
 * GAME-41). A test that fails halfway has not put them back itself. The API is used, not the pages: it is quick, and
 * works after a timeout. The admin is a fresh one, because the test's own session may be gone.
 */
test.afterEach(async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    extraHTTPHeaders: { "x-forwarded-for": clientAddress() },
  });
  try {
    const page = await context.newPage();
    await signInAsAdmin(page, context);
    const headers = await csrfHeaders(page);
    await page.request.put("/api/admin/world/guest-access", { headers, data: { enabled: true } });
    await assignAction(page, "kirche", "kuester", null);
    await assignAction(page, "kirche", "altar", null);
    for (const object of ["altar", "kuester", "osterei", "zum-garten"]) {
      await page.request.put(`/api/admin/world/objects/kirche/${object}/indicator`, {
        headers,
        data: { showIndicator: true },
      });
    }
    // A quest of a test goes first: a dialogue that a quest stage shows cannot be deleted (QST-01).
    const quests = (await (await page.request.get("/api/admin/world/quests")).json()) as {
      quests: { id: string }[];
    };
    for (const quest of quests.quests) {
      await page.request.delete(`/api/admin/world/quests/${quest.id}`, { headers });
    }
    // The achievements that tests linked to a quest go too; the rings' achievement of the setup stays (ACH-06).
    const achievements = (await (await page.request.get("/api/admin/achievements")).json()) as {
      achievements: { id: string; trigger: { kind: string } }[];
    };
    for (const item of achievements.achievements.filter((a) => a.trigger.kind === "quest")) {
      await page.request.delete(`/api/admin/achievements/${encodeURIComponent(item.id)}`, {
        headers,
      });
    }
    // A dialogue that no object shows any more can go; the pastor's stays, its preset in Tiled names it.
    for (const name of SEXTON_DIALOGUES) {
      await page.request.delete(`/api/admin/dialogues/${dialogueSlug(name)}`, { headers });
    }
  } finally {
    await context.close();
  }
});

/** The figure names of the dialogues that tests make for the sexton, which the hook above removes. */
const LONG_NAME = "Anreise, Parkplätze und Haltestellen rund um die Kirche";
const SEXTON_DIALOGUES = [
  "Küster Fritz",
  "Wirt",
  LONG_NAME,
  "Küster Verloren",
  "Küster Bringen",
  "Küster Danke",
  "Gärtner Verloren",
];

/** The CSRF header of the signed-in user, for the requests that change something. */
async function csrfHeaders(page: Page): Promise<Record<string, string>> {
  const session = (await (await page.request.get("/api/session")).json()) as { csrfToken: string };
  return { "x-csrf-token": session.csrfToken };
}

/** Turns the edge indicator of an object or NPC of the church map on or off (GAME-41, the setting showIndicator). */
async function setIndicator(page: Page, object: string, showIndicator: boolean): Promise<void> {
  const result = await page.request.put(`/api/admin/world/objects/kirche/${object}/indicator`, {
    headers: await csrfHeaders(page),
    data: { showIndicator },
  });
  if (!result.ok()) throw new Error(`setting the indicator failed: ${await result.text()}`);
}

/**
 * Makes a dialogue through the API, as a test needs it, and returns its id: the id the admin area makes from the
 * name (CNT-09). One that exists is changed to what the test wants.
 */
async function ensureDialogue(
  page: Page,
  name: string,
  greeting: string,
  lines = ["Willkommen!"],
): Promise<string> {
  const id = dialogueSlug(name);
  const headers = await csrfHeaders(page);
  const known = await page.request.get(`/api/admin/dialogues/${id}`);
  const data = { npcName: name, greeting, lines };
  const result = known.ok()
    ? await page.request.put(`/api/admin/dialogues/${id}`, { headers, data })
    : await page.request.post("/api/admin/dialogues", { headers, data });
  if (!result.ok()) throw new Error(`the dialogue ${name} was refused: ${await result.text()}`);
  return id;
}

/** Assigns an action to an object or NPC through the API; null returns to its preset. */
async function assignAction(
  page: Page,
  map: string,
  object: string,
  action:
    | { kind: "dialog"; dialogId: string }
    | { kind: "page"; page: string }
    | { kind: "minigame"; minigameId: string }
    | null,
): Promise<void> {
  const result = await page.request.put(`/api/admin/world/objects/${map}/${object}`, {
    headers: await csrfHeaders(page),
    data: { action },
  });
  if (!result.ok()) throw new Error(`assigning the action failed: ${await result.text()}`);
}

/** Opens the game as the signed-in user, who has chosen a figure (the first-entry avatar step is tested apart). */
async function enterGame(page: Page, query = ""): Promise<void> {
  await chooseFirstFigure(page);
  await page.goto(`/game${query}`);
}

type State = NonNullable<Awaited<ReturnType<typeof readState>>>;

async function readState(page: Page) {
  return page.evaluate(() => window.__zappaloo?.game?.state());
}

/** Waits until the game has started and returns its state. */
async function gameState(page: Page): Promise<State> {
  // The state is briefly undefined while the scene changes its map, between the wait and the read: read until it is there.
  const deadline = Date.now() + 15_000;
  for (;;) {
    const state = await readState(page);
    if (state !== undefined) return state;
    if (Date.now() > deadline) throw new Error("the game has no state");
    await page.waitForTimeout(50);
  }
}

/**
 * Plays `ms` of game time (frames of 1/60 s). The first call stops the game's own clock for the rest of the test: the
 * game then moves only by what is advanced here, so that a walk takes the same game time on a busy machine as on a
 * quiet one. Wall-clock waits are what made the game tests flaky (spec/test-strategy.md 8.8).
 */
async function advance(page: Page, ms: number): Promise<void> {
  await page.evaluate((time) => {
    window.__zappaloo?.game?.advance(time);
  }, ms);
}

/** Plays game time, `step` at a time, until the condition holds; fails when `limit` of game time has passed. */
async function advanceUntil(
  page: Page,
  done: () => Promise<boolean>,
  limit = 30_000,
  step = 100,
): Promise<void> {
  for (let played = 0; played <= limit; played += step) {
    if (await done()) return;
    await advance(page, step);
  }
  throw new Error(`the game did not get there in ${String(limit)} ms of game time`);
}

/**
 * Taps an object once the camera has settled: the view is read twice, a moment apart, and must be the same. The
 * canvas is sized after it is drawn, so a tap made earlier would aim at a view that is still moving.
 */
async function tapSettledObject(page: Page, object: { x: number; y: number }): Promise<void> {
  await expect
    .poll(
      async () => {
        const first = JSON.stringify((await gameState(page)).view);
        await page.waitForTimeout(250);
        return first === JSON.stringify((await gameState(page)).view);
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  // A tap can still miss the walk's start on a busy machine, so it is made again with a fresh target until the
  // page opens (bounded). One tap alone proved too little in the full run.
  await expect(async () => {
    const target = await pagePoint(page, object);
    await page.mouse.click(target.x, target.y);
    await expect(page.getByRole("dialog", { name: "Programm" })).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 40_000 });
}

/** The page position of a point of the map, from the camera view and the canvas box. */
async function pagePoint(
  page: Page,
  world: { x: number; y: number },
): Promise<{ x: number; y: number }> {
  const box = await page.getByTestId("game-canvas").boundingBox();
  const state = await gameState(page);
  if (box === null) throw new Error("no canvas");
  const scale = box.width / state.view.width;
  return {
    x: box.x + box.width / 2 + (world.x - state.view.x) * state.view.zoom * scale,
    y: box.y + box.height / 2 + (world.y - state.view.y) * state.view.zoom * scale,
  };
}

test(
  "[GAME-01][GAME-03] an admin imports the test world, and the game draws its start map with the player at the start point",
  { tag: "@smoke" },
  async ({ page, context }, testInfo) => {
    await signInAsAdmin(page, context);
    await page.goto("/admin/world");
    mkdirSync(testInfo.outputDir, { recursive: true });
    const archive = join(testInfo.outputDir, "world.tar.gz");
    writeFileSync(archive, buildTestWorld());
    await page.locator('input[type="file"]').setInputFiles(archive);
    await expect(page.getByText(de.admin.world.imported)).toBeVisible();
    await expect(page.getByText(`Aktiv: ${TEST_WORLD_NAME}`)).toBeVisible();

    await enterGame(page);
    // The first load of the game fetches the Phaser chunk, which takes longer on a busy machine.
    await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
    const state = await gameState(page);
    expect(state.mapId).toBe("kirche");
    expect(state.direction).toBe("south");
    await page.waitForTimeout(500);
    await page.screenshot({ path: testInfo.outputPath("game-start.png") });
  },
);

test(
  "[GAME-09] the arrow keys move the player in the screen's directions",
  { tag: "@smoke" },
  async ({ page, context }) => {
    await signInAsAdmin(page, context);
    await enterGame(page);
    const before = await gameState(page);
    await page.keyboard.down("ArrowRight");
    await advance(page, 1000);
    await page.keyboard.up("ArrowRight");
    const after = await gameState(page);
    expect(after.direction).toBe("east");
    // The right arrow walks to the right on the screen: the player moved, to the right (x grows) and the walk is
    // mostly horizontal. The game time is advanced by hand, so the machine's load does not matter. The directions and the equal speed of diagonal moves are tested in
    // movement.test.ts (GAME-09).
    expect(after.x - before.x).toBeGreaterThan(4);
    expect(Math.abs(after.y - before.y)).toBeLessThan(Math.abs(after.x - before.x));
  },
);

test("[MAP-34][GAME-28] the dog of the church, a quadruped, has a wider shadow than the player's humanoid figure", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const stack = await page.evaluate(() => window.__zappaloo?.game?.renderStack() ?? []);
  const sprites = stack.filter((object) => object.type === "Sprite");
  // The shadows of the figures lie a hair below a sprite's depth; the church has the player and the dog.
  const widths = stack
    .filter(
      (object) =>
        object.type === "Ellipse" &&
        sprites.some((sprite) => Math.abs(sprite.depth - object.depth - 0.001) < 1e-6),
    )
    .map((object) => object.width ?? 0);
  // The tile is 64 px wide: the humanoid's shadow is 0.26 of it, the dog's 0.32 facing south and 0.5 facing east or west.
  expect(widths.some((width) => Math.abs(width - 16.64) < 0.01)).toBe(true);
  expect(Math.max(...widths)).toBeGreaterThanOrEqual(20);
});

test("[GAME-24][GAME-28][GAME-29] a tap on the ground shows the marker while the avatar walks, and it is gone on arrival; the figure has a shadow and the clickable objects glow", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  const before = await gameState(page);
  // The clickable objects glow along their edges (GAME-29).
  expect(before.glows).toBeGreaterThan(0);
  expect(before.walk).toEqual({ marker: null, glow: null });
  // The shadow is an ellipse a hair below the figure's sprite (GAME-28).
  const stack = await page.evaluate(() => window.__zappaloo?.game?.renderStack() ?? []);
  const sprites = stack.filter((object) => object.type === "Sprite");
  const shadows = stack.filter((object) => object.type === "Ellipse");
  expect(
    shadows.some((shadow) =>
      sprites.some((sprite) => Math.abs(sprite.depth - shadow.depth - 0.001) < 1e-6),
    ),
  ).toBe(true);

  // A tap on the ground a few tiles away: the marker shows at its target while the avatar walks (GAME-24).
  const target = await pagePoint(page, { x: before.x + 70, y: before.y + 35 });
  await page.mouse.click(target.x, target.y);
  await expect
    .poll(async () => (await gameState(page)).walk.marker, { timeout: 5_000 })
    .not.toBeNull();
  // The tap was on the ground, not on an object: nothing glows because of it.
  expect((await gameState(page)).walk.glow).toBeNull();
  await expect
    .poll(async () => (await gameState(page)).walk.marker, { timeout: 20_000 })
    .toBeNull();
  const after = await gameState(page);
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(20);
});

test("[GAME-10][GAME-03][GAME-30] a tap walks the player into the portal, which leads to the next map, after a white-out, behind a loading veil and with a screen flash; the device remembers the map @flaky", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  const first = await gameState(page);
  expect(first.entries).toBe(1);
  // Notes whether the grey loading veil is put up while the next map is built (GAME-30).
  await page.evaluate(() => {
    const seen = window as unknown as { sawLoadingVeil?: boolean; sawWhiteout?: boolean };
    seen.sawLoadingVeil = false;
    seen.sawWhiteout = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="map-loading"]') !== null)
        seen.sawLoadingVeil = true;
      if (document.querySelector('[data-testid="map-whiteout"]') !== null) seen.sawWhiteout = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  // The portal "zum-garten" of the start map lies at the left corner of the map, around (32, 176) in map pixels.
  const target = await pagePoint(page, { x: 32, y: 176 });
  await page.mouse.click(target.x, target.y);
  await expect.poll(async () => (await readState(page))?.mapId, { timeout: 15_000 }).toBe("garten");
  // The veil was up, and it is gone once the map is ready; the map was entered with a flash, which counts an entry.
  expect(
    await page.evaluate(() => (window as unknown as { sawLoadingVeil?: boolean }).sawLoadingVeil),
  ).toBe(true);
  // The screen was white before the new map was loaded, and that white is gone once the map is ready (GAME-30).
  expect(
    await page.evaluate(() => (window as unknown as { sawWhiteout?: boolean }).sawWhiteout),
  ).toBe(true);
  await expect(page.getByTestId("map-loading")).toHaveCount(0);
  await expect(page.getByTestId("map-whiteout")).toHaveCount(0);
  await expect.poll(async () => (await readState(page))?.entries).toBe(2);

  await page.reload();
  expect((await gameState(page)).mapId).toBe("garten");
});

test("[GAME-30][GAME-11] a page that opens as the white-out is complete holds the map change until the game runs again, and the white screen does not stay", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  // The game moves only by the time advanced here, so that the pause below is applied at once: a restart that finds
  // the scene paused has to wait for the page to close (story 6.4e).
  await advance(page, 0);
  // The game is paused in the very task in which the white layer appears: inside the quarter of a second that the
  // restart waits for the veil to be painted, as a page that opens at that moment would pause it.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('[data-testid="map-whiteout"]') === null) return;
      observer.disconnect();
      window.__zappaloo?.game?.setPaused(true);
      // A step of the game applies the pause (Phaser queues it).
      window.__zappaloo?.game?.advance(16);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  const target = await pagePoint(page, { x: 32, y: 176 });
  await page.mouse.click(target.x, target.y);
  await advanceUntil(page, async () => (await page.getByTestId("map-whiteout").count()) > 0);
  // The restart comes due while the scene is paused. The wait is a fixed time on purpose: the restart is due after a
  // quarter of a second, and 600 ms covers it with margin. Nothing else can show that the map did not change, so no
  // poll replaces it; the map is checked right after it.
  await page.waitForTimeout(600);
  await expect(page.getByTestId("map-whiteout")).toBeVisible();
  expect((await readState(page))?.mapId).toBe("kirche");
  // The page closes: the new map is built and entered, and the white screen and the veil are gone.
  await page.evaluate(() => {
    window.__zappaloo?.game?.setPaused(false);
  });
  await advanceUntil(page, async () => (await readState(page))?.mapId === "garten", 30_000, 100);
  await advance(page, 3_000);
  await expect(page.getByTestId("map-whiteout")).toHaveCount(0);
  await expect(page.getByTestId("map-loading")).toHaveCount(0);
});

test("[GAME-56][MAP-38] with sound on, the world's loading sound plays once when a portal's white screen appears, and not on the first entry", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  // The tap on the speaker button turns the sound on and lets the page play; the loading sound is decoded with the map's.
  await page.getByRole("button", { name: "Ton einschalten" }).click();
  await expect
    .poll(async () => (await gameState(page)).sound, { timeout: 10_000 })
    .toMatchObject({ on: true, audible: true, loadingSounds: 0 });
  await expect
    .poll(async () => (await gameState(page)).sound.loaded, { timeout: 10_000 })
    .toContain("loading/sound.mp3");
  // The game moves only by the time advanced here, so the walk into the portal does not depend on the machine's speed.
  await advance(page, 0);
  const target = await pagePoint(page, { x: 32, y: 176 });
  await page.mouse.click(target.x, target.y);
  await advanceUntil(page, async () => (await readState(page))?.mapId === "garten", 30_000, 100);
  expect((await gameState(page)).sound.loadingSounds).toBe(1);
  // Once on the new map, nothing plays it again.
  await advance(page, 3_000);
  expect((await gameState(page)).sound.loadingSounds).toBe(1);
});

test("[GAME-16] a portal is taken only at its approach point: Enter beside its picture does nothing, and a tap on it from close by walks to the approach point first", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  // The game moves only by the time advanced here from now on.
  await advance(page, 0);
  const objects = await page.evaluate(() => window.__zappaloo?.game?.clickables() ?? []);
  const portal = objects.find((item) => item.name === "zum-garten");
  if (portal === undefined) throw new Error("the start map has no portal zum-garten");
  const approach = { x: portal.ax, y: portal.ay };
  const away = (state: { x: number; y: number }) =>
    Math.hypot(state.x - approach.x, state.y - approach.y);

  // The figure walks to the ground beside the portal's picture (0–64 × 160–192), within a tile width (64 px) of the
  // picture but farther from the approach point and from every other object. Before story 6.2g.1 the portal was in
  // reach there, by the rectangle of its picture.
  const beside = await pagePoint(page, { x: 100, y: 230 });
  await page.mouse.click(beside.x, beside.y);
  let last = "";
  await advanceUntil(page, async () => {
    const state = await gameState(page);
    const now = `${String(state.x)},${String(state.y)}`;
    const still = now === last;
    last = now;
    return still;
  });
  const standing = await gameState(page);
  expect(away(standing)).toBeGreaterThan(64);
  expect(Math.hypot(standing.x - 64, standing.y - 192)).toBeLessThan(64);

  // Enter there does not take the portal: it is found by its approach point only, and no object is in reach.
  const inReach = await page.evaluate(() =>
    (window.__zappaloo?.game?.clickables() ?? []).filter((item) => item.reachable),
  );
  expect(inReach).toEqual([]);
  await page.keyboard.press("Enter");
  await advance(page, 1_000);
  expect((await gameState(page)).mapId).toBe("kirche");

  // A tap on the portal walks to its approach point, and the portal is taken there: the last position on the start
  // map, while the screen turns white, is the approach point.
  const target = await pagePoint(page, { x: portal.x, y: portal.y });
  await page.mouse.click(target.x, target.y);
  let before = standing;
  await advanceUntil(
    page,
    async () => {
      const state = await gameState(page);

      if (state.mapId !== "kirche") return true;
      before = state;
      return false;
    },
    30_000,
    50,
  );
  expect(away(before)).toBeLessThanOrEqual(3);
  await expect.poll(async () => (await readState(page))?.mapId).toBe("garten");
});

test("[GAME-06][GAME-08][GAME-11][GAME-15][GAME-16] a tap on an object walks to it and opens its page above the paused game; closing returns to the same spot, and Enter opens it again", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  const objects = await page.evaluate(() => window.__zappaloo?.game?.clickables() ?? []);
  const altar = objects.find((item) => item.name === "altar");
  if (altar === undefined) throw new Error("the start map has no object altar");
  // The object osterei is hidden in the map: it does not sparkle (GAME-08).
  expect(objects.find((item) => item.name === "osterei")?.hidden).toBe(true);

  // Objects sparkle at random intervals (GAME-15).
  await expect
    .poll(async () => (await readState(page))?.sparkles ?? 0, { timeout: 20_000 })
    .toBeGreaterThan(0);

  // The tap walks to the object's approach point; there its page opens over the game (GAME-16, GAME-11).
  const overlay = page.getByRole("dialog", { name: "Programm" });
  await tapSettledObject(page, altar);
  await expect(overlay).toBeVisible({ timeout: 10_000 });

  // The game is paused: the avatar stays where it stopped.
  const stopped = await gameState(page);
  await page.waitForTimeout(600);
  const later = await gameState(page);
  expect([later.x, later.y]).toEqual([stopped.x, stopped.y]);

  // Closing returns to the same spot.
  await page.getByRole("button", { name: de.game.overlay.close }).click();
  await expect(overlay).toHaveCount(0);
  const back = await gameState(page);
  expect([back.x, back.y]).toEqual([stopped.x, stopped.y]);

  // On the desktop, Enter activates the object that the avatar's reach picks. Enter is pressed once the altar is that
  // object: the avatar walks to the altar's approach point and stops there; the test hook says which object is in reach.
  const altarInReach = async () => {
    const objects = await page.evaluate(() => window.__zappaloo?.game?.clickables() ?? []);
    return objects.find((item) => item.reachable)?.name === "altar";
  };
  await expect(async () => {
    if (!(await altarInReach())) {
      const target = await pagePoint(page, { x: altar.ax, y: altar.ay });
      await page.mouse.click(target.x, target.y);
      // The walk takes a few seconds: it is waited for, and the tap is repeated only when it did not get there.
      await expect.poll(altarInReach, { timeout: 5_000 }).toBe(true);
    }
  }).toPass({ timeout: 40_000 });
  await page.keyboard.press("Enter");
  await expect(overlay).toBeVisible();
  // The key may arrive before the overlay listens for it: press again until it closes.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(overlay).toHaveCount(0, { timeout: 1000 });
  }).toPass();
});

test("[GAME-26][GAME-06][GAME-16] an object outside the view has an indicator at the edge, an object whose indicator is off has none, and a tap on the indicator walks to the object and opens its page", async ({
  page,
  context,
}) => {
  // A phone-sized view shows only a small part of the map, so objects lie outside it. The sexton's indicator is off
  // here: where two indicators would overlap, the nearer one hides the other (GAME-41), which would hide the altar's.
  await page.setViewportSize({ width: 360, height: 420 });
  await signInAsAdmin(page, context);
  await setIndicator(page, "kuester", false);
  // Only the setting showIndicator decides for an object, whatever it is: the object osterei, turned off here, has none.
  await setIndicator(page, "osterei", false);
  await enterGame(page);
  const before = await gameState(page);
  const indicators = page.getByTestId("edge-indicator");
  await expect(indicators.first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-indicator="object:osterei"]')).toHaveCount(0);
  // At most six indicators (GAME-26).
  expect(await indicators.count()).toBeLessThanOrEqual(6);

  // Each indicator lies in the view, with a touch area of at least 44 x 44 pixels, 12 pixels from its edge.
  const canvas = await page.getByTestId("game-canvas").boundingBox();
  if (canvas === null) throw new Error("no canvas");
  for (const box of await indicators.evaluateAll((all) =>
    all.map((one) => {
      const rect = one.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  )) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(canvas.x + 11);
    expect(box.y).toBeGreaterThanOrEqual(canvas.y + 11);
    expect(box.x + box.width).toBeLessThanOrEqual(canvas.x + canvas.width - 11);
    expect(box.y + box.height).toBeLessThanOrEqual(canvas.y + canvas.height - 11);
  }

  // A tap on the indicator of the altar does what a tap on the altar does: the avatar walks there, and the page opens.
  const altar = page.locator('[data-indicator="object:altar"]');
  await expect(altar).toBeVisible();
  // The labels: the name of the object, or for a portal the name of the map it leads to, black on white (GAME-26).
  await expect(altar).toContainText("Programm");
  await expect(page.locator('[data-indicator="portal:zum-garten"]')).toContainText("Garten");
  const labelColors = await altar.locator("span").evaluate((span) => {
    const style = getComputedStyle(span);
    return { color: style.color, background: style.backgroundColor };
  });
  expect(labelColors).toEqual({ color: "rgb(0, 0, 0)", background: "rgb(255, 255, 255)" });
  // The sexton is near the start, and his speech bubble can lie over the altar's indicator: the click goes to the
  // indicator itself, which is what is tested here, whatever floats over it.
  await altar.dispatchEvent("click");
  const overlay = page.getByRole("dialog", { name: "Programm" });
  await advanceUntil(page, () => overlay.isVisible(), 40_000);
  const arrived = await gameState(page);
  expect(Math.hypot(arrived.x - before.x, arrived.y - before.y)).toBeGreaterThan(30);
  // The page is open above the paused game: no indicators over it (GAME-11).
  await expect(indicators.first()).toBeHidden();
});

test("[GAME-11] Enter on the close button of an object's page closes it, and the object does not open again", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  const objects = await page.evaluate(() => window.__zappaloo?.game?.clickables() ?? []);
  const altar = objects.find((item) => item.name === "altar");
  if (altar === undefined) throw new Error("the start map has no object altar");
  const overlay = page.getByRole("dialog", { name: "Programm" });
  await tapSettledObject(page, altar);
  await expect(overlay).toBeVisible({ timeout: 10_000 });

  // Enter on the focused close button closes the page; the game must not take the same press as a new activation.
  const close = page.getByRole("button", { name: de.game.overlay.close });
  await close.focus();
  await page.keyboard.press("Enter");
  await expect(overlay).toHaveCount(0);
  await advance(page, 800);
  await expect(overlay).toHaveCount(0);
});

test('[GAME-11][GAME-13][GAME-12][GAME-14][RSVP-24][RSVP-27] after "Später" the guest lands in the game, the first entry has no RSVP step, the title in the game opens the RSVP in the overlay, and typing into its field types there and the avatar stays where it is', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const suffix = Math.random().toString(36).slice(2, 8);
  const name = `E2E Spiel ${suffix}`;
  const username = `spiel${suffix}`;

  // An admin opens the RSVP and invites a guest, as in the RSVP test.
  await signInAsAdmin(page, context);
  await page.goto("/admin/settings");
  await page.getByLabel(de.admin.rsvpSettings.deadline).fill("31.12.2099");
  await page.getByRole("button", { name: de.admin.rsvpSettings.saveDeadline }).click();
  await expect(
    page.getByRole("status").filter({ hasText: de.admin.rsvpSettings.saved }),
  ).toBeVisible();
  await page.goto("/admin/invitations");
  await page.getByLabel(de.admin.invitations.names).fill(name);
  await page.getByRole("button", { name: /Einladung erstellen/ }).click();
  const codeCell = page.locator(".invitation-code");
  await expect(codeCell).toHaveText(/^[A-Z0-9]{6}$/);
  const code = (await codeCell.textContent()) ?? "";
  // The platform opens for guests now; it is closed again at the end, as the other tests expect it.
  await page.goto("/admin/settings");
  const opening = page.getByRole("region", { name: de.admin.waiting.openingTitle });
  await holdButton(page, opening.getByRole("button", { name: de.admin.waiting.openNow }));
  await expect(opening.getByText(de.admin.waiting.opened, { exact: true })).toBeVisible();

  // The guest redeems the invitation in a browser of their own and enters the game for the first time.
  const guestContext = await browser.newContext({
    ...(baseURL ? { baseURL } : {}),
    extraHTTPHeaders: { "x-forwarded-for": clientAddress() },
  });
  const guest = await guestContext.newPage();
  await guest.goto(`/invite/${code}`);
  await guest.getByLabel(de.invite.username).fill(username);
  await guest.getByLabel(de.setPassword.password, { exact: true }).fill(PASSWORD);
  await guest.getByRole("button", { name: de.invite.register }).click();
  // The guest is signed in and lands on the Anmeldung (RSVP-24).
  await expect(guest).toHaveURL(/\/rsvp$/);
  // "Später" is stored on the account and leads to the start, which leads into the game, not to the website (GAME-12).
  await guest.getByRole("button", { name: de.rsvp.later }).click();
  await expect(guest).toHaveURL(/\/game$/);
  await guest.getByRole("group", { name: de.avatar.kind }).getByRole("button").first().click();
  await guest.getByRole("button", { name: de.game.first.continue }).click();
  // The second step of the first entry is the profile ("Sag hallo"); "Los geht's" leads on.
  await guest.getByRole("button", { name: de.game.first.hello.go }).click();

  // The first entry has no RSVP step: the game opens without it, and the title in the bar opens it (RSVP-27).
  await expect(guest.getByTestId("game-boot")).toHaveCount(0);
  const title = guest.getByRole("button", { name: de.rsvp.reminder });
  await expect(title).toBeVisible();
  await expect(guest.getByRole("dialog", { name: de.nav.rsvp })).toHaveCount(0);
  await title.click();
  // The RSVP opens above the game; the answer leads to the text field of the allergies.
  const rsvp = guest.getByRole("dialog", { name: de.nav.rsvp });
  await expect(rsvp).toBeVisible();
  await guest.getByRole("button", { name: de.rsvp.yes, exact: true }).click();
  await guest.getByRole("button", { name: de.rsvp.next }).click();
  await guest.getByRole("button", { name: "Vegetarisch" }).click();
  const field = guest.getByLabel(de.rsvp.allergies);
  await field.click();
  const before = await gameState(guest);
  await guest.keyboard.type("wasd");
  await advance(guest, 600);
  await expect(field).toHaveValue("wasd");
  const after = await gameState(guest);
  expect([after.x, after.y]).toEqual([before.x, before.y]);
  await guestContext.close();
  await page.goto("/admin/settings");
  const closing = page.getByRole("region", { name: de.admin.waiting.openingTitle });
  await holdButton(page, closing.getByRole("button", { name: de.admin.waiting.closeAgain }));
  // The test must not end before the platform is closed: this installation is shared with the tests that follow,
  // which expect it closed, and a request that the end of the test cuts off leaves it open.
  await expect(closing.getByText(de.admin.waiting.closed)).toBeVisible();
});

test("[AVA-01][AVA-02] the avatar editor offers an admin the tier3 figures only, by kind; choosing a kind stores a figure and enables the next step", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await page.goto("/avatar");
  // The test world's only tier3 figure is the pastor, a man: the admin's editor offers that one kind.
  const kinds = page.getByRole("group", { name: de.avatar.kind });
  await expect(kinds.getByRole("button")).toHaveText([de.avatar.kinds.male]);
  await expect(page.getByRole("button", { name: de.avatar.finish })).toBeDisabled();
  await kinds.getByRole("button", { name: de.avatar.kinds.male }).click();
  await expect(page.getByRole("button", { name: de.avatar.finish })).toBeEnabled();
  await expect(
    page.getByRole("group", { name: de.avatar.figure, exact: true }).getByRole("button"),
  ).toHaveCount(1);
  // The choice is stored: a new visit shows it.
  await page.reload();
  await expect(page.getByRole("group", { name: de.avatar.figure, exact: true })).toBeVisible();
  // The game starts with the chosen figure.
  await enterGame(page);
  await gameState(page);
});

test("[AVA-05] the figures are a grid without names; the chosen figure's label stands under the preview, on a wide screen and on a phone", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 780 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/avatar");
    const kinds = page.getByRole("group", { name: de.avatar.kind });
    await kinds.getByRole("button", { name: de.avatar.kinds.male }).click();
    const grid = page.getByRole("group", { name: de.avatar.figure, exact: true });
    // The admin's only figure is the pastor: a picture without text, its label as tooltip and accessible name.
    const pastor = grid.getByRole("button", { name: "Pfarrer" });
    await expect(pastor).toHaveAttribute("title", "Pfarrer");
    await expect(pastor).toHaveText("");
    // The label under the walking preview, also where there is no hover.
    await expect(page.getByTestId("figure-name")).toHaveText("Pfarrer");
    await expect(page.getByTestId("figure-name")).toBeVisible();
    // The grid wraps into rows and has no scrolling of its own.
    const layout = await grid.evaluate((element) => ({
      wrap: getComputedStyle(element).flexWrap,
      overflowX: getComputedStyle(element).overflowX,
      sideways: element.scrollWidth > element.clientWidth,
    }));
    expect(layout).toEqual({ wrap: "wrap", overflowX: "visible", sideways: false });
  }
});

test("[GAME-12][GAME-13][GAME-14][GAME-17] first entry: the avatar comes first, then the game with its bar and no hint; the own avatar opens nothing; the sign-in lands in the game and Website leaves it", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  // Nothing chosen yet: the avatar editor, no game, "Weiter" waits for a figure.
  await page.goto("/game");
  await expect(page.getByRole("heading", { name: de.avatar.title })).toBeVisible();
  await expect(page.getByTestId("game-canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: de.game.first.continue })).toBeDisabled();
  await page.getByRole("group", { name: de.avatar.kind }).getByRole("button").first().click();
  await page.getByRole("button", { name: de.game.first.continue }).click();

  // The game: the bar at the top.
  await expect(page.getByTestId("game-canvas")).toBeVisible();
  // The bar has only the title, the buttons Entdeckungen (GAME-58) and speaker (GAME-48) and "Website" (GAME-14).
  const bar = page.getByRole("banner");
  await expect(bar.getByRole("link", { name: de.nav.site })).toBeVisible();
  await expect(bar.getByRole("button")).toHaveCount(2);
  await expect(bar.getByRole("button", { name: de.game.soundOn })).toBeVisible();
  await expect(bar.getByRole("button", { name: de.game.discoveries.title })).toBeVisible();
  // The hint of earlier versions is gone (GAME-17: without a welcome dialogue nothing is shown).
  await expect(page.getByText(/die funkeln/)).toHaveCount(0);

  // A tap on the own avatar opens nothing: the profile is reached through the website (GAME-18 withdrawn).
  const state = await gameState(page);
  // The sprite stands on its feet point (offset by the anchor); its body is about 16 pixels high.
  const own = await pagePoint(page, { x: state.x - 3, y: state.y + 2 });
  await page.mouse.click(own.x, own.y);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // "Website" leaves the game; the start page offers the way back.
  await page.getByRole("link", { name: de.nav.site }).click();
  await expect(page.getByRole("link", { name: de.website.enterWorld })).toBeVisible();

  // The next sign-in start (`/` in a new session) lands in the game.
  await page.evaluate(() => {
    sessionStorage.clear();
  });
  await page.goto("/");
  await expect(page.getByTestId("game-canvas")).toBeVisible();
});

test("[GAME-21][GAME-07] the game fills a phone's screen and is a window of at most 1280 x 800 on a wide screen", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await chooseFirstFigure(page);
  const window = page.locator(".game-window");

  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible();
  expect(await window.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 780 });

  await page.setViewportSize({ width: 1900, height: 1200 });
  await expect(window).toHaveCSS("width", "1280px");
  await expect(window).toHaveCSS("height", "800px");

  await page.setViewportSize({ width: 1000, height: 700 });
  expect(await window.boundingBox()).toMatchObject({ width: 1000, height: 700 });
});

test("[MAP-19] an admin switches guest access off and on again in Welt & Import; the active world stays", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await page.goto("/admin/world");
  const toggle = page.getByRole("switch", { name: de.admin.world.guestAccess });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText(`Aktiv: ${TEST_WORLD_NAME}`)).toBeVisible();
  // The setting is stored, and an admin still reaches the game.
  await page.reload();
  await expect(page.getByRole("switch", { name: de.admin.world.guestAccess })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await chooseFirstFigure(page);
  await page.goto("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible();
  // Back on, so that the other tests find the installation as they left it.
  await page.goto("/admin/world");
  await page.getByRole("switch", { name: de.admin.world.guestAccess }).click();
  await expect(page.getByRole("switch", { name: de.admin.world.guestAccess })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("[PRES-01][PRES-02][PRES-04][PRES-08][AVA-04] the figures of the attending guests wander the wander areas of one map each, with their name tags, and the player keeps their own avatar", async ({
  page,
  context,
}, testInfo) => {
  // The other guests come from the server (covered by its tests); here twelve of them are given to the browser.
  const guests = Array.from({ length: 12 }, (_, index) => ({
    id: `u${String(100 + index)}`,
    name: `Gast ${String(index + 1)}`,
    figure: "wedding-guest",
    greeting: null,
    badge: null,
    line: null,
    photo: null,
  }));
  await page.route("**/api/world/guests", (route) => route.fulfill({ json: { guests } }));
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  expect((await gameState(page)).guests).toEqual([]);

  // The test world has wander areas on two maps (garten, saal), none on the start map: every guest is on one of them.
  const names: string[] = [];
  for (const mapId of ["garten", "saal"]) {
    await page.evaluate((id) => window.__zappaloo?.game?.selectSpawn(id, "start"), mapId);
    await page.waitForFunction((id) => window.__zappaloo?.game?.state()?.mapId === id, mapId);
    const state = await gameState(page);
    names.push(...state.guests.map((guest) => guest.name));
  }
  expect(names.sort()).toEqual(guests.map((guest) => guest.name).sort());
  // The figures walk: after a while one of them has moved (they wait 0 to 8 s first, and 3 to 8 s between walks).
  const before = (await gameState(page)).guests;
  expect(before.length).toBeGreaterThan(0);
  await expect
    .poll(
      async () => {
        const now = (await gameState(page)).guests;
        return now.some((guest) => {
          const was = before.find((item) => item.id === guest.id);
          return was !== undefined && (was.x !== guest.x || was.y !== guest.y);
        });
      },
      { timeout: 25_000 },
    )
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath("game-guests.png") });
});

test("[PRES-10][ACH-08] a guest figure stands still and opens its speech bubble when the player comes close; a tap on it opens the guest dialogue, which a tap anywhere closes, and the guest counts as met", async ({
  page,
  context,
}, testInfo) => {
  // One guest with a complete profile (no photo: the initials), so that the map it walks on can be found by its name.
  const guests = Array.from({ length: 4 }, (_, index) => ({
    id: `u${String(200 + index)}`,
    name: `Erika Huber ${String(index + 1)}`,
    figure: "wedding-guest",
    // Every second guest wrote no greeting: the bubble then says the default one.
    greeting: index % 2 === 0 ? "Hi, schön dich kennenzulernen!" : null,
    badge: "Freunde Braut",
    line: "WG-Gspänli aus Bern",
    photo: null,
  }));
  await page.route("**/api/world/guests", (route) => route.fulfill({ json: { guests } }));
  // The guests are made up, so the server would refuse them: the report of a meeting is caught here (ACH-08).
  const met: string[] = [];
  await page.route("**/api/world/guests/*/meet", (route) => {
    met.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: { unlocked: [] } });
  });
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The guests are on the maps with wander areas; the first map that has one is the stage.
  for (const mapId of ["garten", "saal"]) {
    await page.evaluate((id) => window.__zappaloo?.game?.selectSpawn(id, "start"), mapId);
    await page.waitForFunction((id) => window.__zappaloo?.game?.state()?.mapId === id, mapId);
    if ((await gameState(page)).guests.length > 0) break;
  }
  const first = (await gameState(page)).guests[0];
  if (first === undefined) throw new Error("no guest on the map");
  const bubble = page.locator(`[data-testid="guest-bubble"][data-guest="${first.id}"]`);
  await expect(bubble).toHaveCount(0);

  // The player walks to the guest; within 2 tile widths its bubble opens with all that the profile says.
  await advanceUntil(
    page,
    async () => {
      // A click on the open bubble or on the figure under it opens the dialogue, so the guest is clicked only while the bubble is closed.
      if (await bubble.isVisible()) return true;
      const state = await gameState(page);
      // A walk that is still going is left to arrive: a second click next to the guest would open the dialogue.
      if (state.walk.marker !== null) return false;
      const now = state.guests.find((guest) => guest.id === first.id);
      if (now === undefined) throw new Error("guest gone");
      const target = await pagePoint(page, { x: now.x, y: now.y });
      await page.mouse.click(target.x, target.y);
      return false;
    },
    60_000,
  );
  await expect(bubble).toContainText(first.name);
  await expect(bubble).toContainText(
    guests.find((guest) => guest.id === first.id)?.greeting ?? de.game.defaultGreeting,
  );
  await expect(bubble).toContainText("Freunde Braut");
  await expect(bubble).toContainText("WG-Gspänli aus Bern");
  // The figure stands still while its bubble is open.
  const standing = (await gameState(page)).guests.find((guest) => guest.id === first.id);
  expect(standing).toMatchObject({ bubble: true, talking: false });
  await advance(page, 1_200);
  const later = (await gameState(page)).guests.find((guest) => guest.id === first.id);
  expect({ x: later?.x, y: later?.y, moving: later?.moving }).toEqual({
    x: standing?.x,
    y: standing?.y,
    moving: false,
  });
  await page.screenshot({ path: testInfo.outputPath("game-bubble.png") });

  // A tap on the bubble opens the guest dialogue in the box of an NPC dialogue: the bubble is gone, the figure keeps
  // standing and the game is not paused (PRES-10, story 6.4h).
  expect(met).toEqual([]);
  await bubble.click();
  const dialogue = page.getByTestId("guest-dialogue");
  await expect(dialogue).toBeVisible();
  await expect(dialogue).toHaveAccessibleName(first.name);
  // Opening the dialogue reports the guest as met (ACH-08).
  await expect.poll(() => met).toEqual([`/api/world/guests/${first.id}/meet`]);
  await expect(dialogue).toContainText("Freunde Braut");
  await expect(dialogue).toContainText("WG-Gspänli aus Bern");
  await advance(page, 100);
  await expect(bubble).toHaveCount(0);
  await expect(page.getByTestId("guest-dialogue")).toHaveAttribute("data-settled", "true");
  await page.screenshot({ path: testInfo.outputPath("game-guest-dialogue.png") });
  const talking = (await gameState(page)).guests.find((guest) => guest.id === first.id);
  expect(talking).toMatchObject({ bubble: false, talking: true });
  // The player waits: an arrow key moves nothing; the figure stands; the game is not paused (the frames go on).
  const before = await gameState(page);
  await page.keyboard.down("ArrowLeft");
  await advance(page, 600);
  await page.keyboard.up("ArrowLeft");
  const during = await gameState(page);
  expect({ x: during.x, y: during.y }).toEqual({ x: before.x, y: before.y });
  const still = during.guests.find((guest) => guest.id === first.id);
  expect({ x: still?.x, y: still?.y, moving: still?.moving }).toEqual({
    x: talking?.x,
    y: talking?.y,
    moving: false,
  });
  // A tap anywhere closes it; the bubble is there again.
  await dialogue.click();
  await expect(dialogue).toHaveCount(0);
  await advance(page, 100);
  await expect(bubble).toBeVisible();
  expect((await gameState(page)).guests.find((guest) => guest.id === first.id)).toMatchObject({
    bubble: true,
    talking: false,
  });
});

test("[PRES-05][PRES-06] the admin makes a table with its places in the seating plan, and the guest's table finder tells that no plan is visible yet", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await page.goto("/admin/seating");
  await expect(page.getByRole("heading", { name: de.admin.seating.title })).toBeVisible();
  // A table is a name and the number of places; the plan lives in Zappaloo, not in the game world.
  const form = page.getByRole("region", { name: de.admin.seating.newTable }).locator("form");
  await form.getByLabel(de.admin.seating.tableName).fill("Edelweiss");
  await form.getByLabel(de.admin.seating.tablePlaces).fill("8");
  await form.getByRole("button", { name: de.admin.seating.addTable }).click();
  await expect(page.getByTestId("table-Edelweiss")).toContainText("0 / 8");
  // Without a date the plan is hidden from guests; the table finder says so (the admin sees it like a guest).
  await page.goto("/seating");
  await expect(page.getByTestId("seating-hidden")).toBeVisible();
  await expect(page.getByText(de.seating.secretTitle)).toBeVisible();
});

test("[CNT-02][CNT-03][CNT-10][GAME-06] the admin writes the dialogue of an NPC in Erlebniswelt, and the player's tap on the NPC opens the dialogue box, which types its lines, shows an arrow when a page is complete, goes on line by line and closes", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  // The test world's object "pastor" opens the dialogue "pfarrer-keller" (a Tiled preset), which does not exist yet.
  const lines = ["Grüss Gott! Schön, dass du da bist.", "Die Trauung beginnt um **14:00**."];
  const known = await page.request.get("/api/admin/dialogues/pfarrer-keller");
  if (known.ok()) {
    // A retry: the dialogue of the first attempt is still there (the pastor object uses it, so it cannot be
    // deleted). Its content is put back, and the rest of the test runs as usual.
    const session = (await (await page.request.get("/api/session")).json()) as {
      csrfToken: string;
    };
    const put = await page.request.put("/api/admin/dialogues/pfarrer-keller", {
      headers: { "x-csrf-token": session.csrfToken },
      data: { npcName: "Pfarrer Keller", greeting: "", lines },
    });
    expect(put.ok()).toBe(true);
  } else {
    await page.goto("/admin/world");
    await page.getByRole("button", { name: de.admin.world.tabDialogues }).click();
    await page.getByRole("button", { name: de.admin.dialogues.add }).click();
    await page.getByLabel(de.admin.dialogues.npcName).fill("Pfarrer Keller");
    await page.getByLabel("Zeile 1", { exact: true }).fill(lines[0] ?? "");
    await page.getByRole("button", { name: de.admin.dialogues.addLine }).click();
    await page.getByLabel("Zeile 2", { exact: true }).fill(lines[1] ?? "");
    await page.getByRole("button", { name: de.admin.dialogues.save }).click();
    await expect(page.getByText(de.admin.dialogues.saved)).toBeVisible();
    // The id was made from the name (CNT-09) and is shown, read-only; the preset in Tiled names it.
    await expect(page.getByLabel(de.admin.dialogues.id)).toHaveValue("pfarrer-keller");
    // It is used by the object, which the editor says.
    await expect(page.getByText("kirche › pastor", { exact: false })).toBeVisible();
  }

  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await gameState(page);
  const pastor = (await page.evaluate(() => window.__zappaloo?.game?.clickables()))?.find(
    (item) => item.name === "pastor",
  );
  if (pastor === undefined) throw new Error("the test world has no pastor");
  const box = page.getByTestId("dialogue-box");
  await advanceUntil(
    page,
    async () => {
      // A tap on the open box goes on to the next line, so the pastor is tapped only while the box is closed and
      // the player is not on the way to him.
      if (await box.isVisible()) return true;
      if ((await gameState(page)).walk.marker !== null) return false;
      const target = await pagePoint(page, { x: pastor.x, y: pastor.y });
      await page.mouse.click(target.x, target.y);
      return false;
    },
    60_000,
  );
  await expect(box).toContainText("Pfarrer Keller");
  await expect(box).toContainText("Grüss Gott! Schön, dass du da bist.");
  await expect(box).toContainText("1 / 2");
  // The game waits behind the box: the player stands still while it is open.
  const standing = await gameState(page);
  await advance(page, 600);
  const still = await gameState(page);
  expect({ x: still.x, y: still.y }).toEqual({ x: standing.x, y: standing.y });
  await page.screenshot({ path: testInfo.outputPath("game-dialogue.png") });
  // A tap goes on; the box shows the second line as Markdown; the last tap closes it. The box ignores a tap right
  // after it opened (it belongs to what opened it) and says when it takes them: the test waits for that state, not
  // for the clock (a tap that came too soon was lost in CI, where the advanced game time takes no real time).
  await expect(box).toHaveAttribute("data-settled", "true");
  // The line types itself out (CNT-10); once the whole page is there, the arrow bounces and a tap goes on. (A tap
  // while it types would only complete the page, so the test waits for the end of the typing.)
  const layer = page.getByTestId("dialogue-layer");
  await expect(layer).toHaveAttribute("data-typing", "false");
  await expect(box.locator(".dialogue-next")).toHaveAttribute("data-visible", "true");
  await layer.click({ position: { x: 20, y: 20 } });
  await expect(box).toContainText("2 / 2");
  await expect(box.locator("strong")).toHaveText("14:00");
  await page.getByTestId("dialogue-layer").click({ position: { x: 20, y: 20 } });
  await expect(box).toHaveCount(0);
});

test("[GAME-31][GAME-34][GAME-55][MAP-20] the church has cloud shadows and the indoor hall has none (map properties), the background is mist everywhere, and with reduced motion the shadows go", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The shadows drift over the start map, and the background beyond its edge is the mist colour (GAME-55).
  const church = await gameState(page);
  expect(church.mapId).toBe("kirche");
  expect(church.background).toBe(0xdfe6e9);
  expect(church.atmosphere.clouds).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(500);
  await page.screenshot({ path: testInfo.outputPath("game-atmosphere.png") });
  // The hall switches clouds and flyers off (it is indoors); its background is mist too.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("saal", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "saal");
  expect((await gameState(page)).background).toBe(0xdfe6e9);
  expect((await gameState(page)).atmosphere).toEqual({
    banks: 0,
    clouds: 0,
    flyers: 0,
  });
  // The garden has no switch: everything is on.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  expect((await gameState(page)).atmosphere.clouds).toBeGreaterThanOrEqual(2);

  // A device that asks for reduced motion: no shadows and no flyers.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId !== undefined);
  const reduced = await gameState(page);
  expect(reduced.atmosphere.clouds).toBe(0);
  expect(reduced.atmosphere.flyers).toBe(0);
  expect(reduced.background).toBe(0xdfe6e9);
});

test("[GAME-54][MAP-35] the garden's cliffs have cloud banks, the other maps have none, and reduced motion changes nothing", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The church has no marked layer.
  expect((await gameState(page)).atmosphere.banks).toBe(0);
  // The garden has a front cliff (foot) and a rear cliff (top): puffs along both outlines.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  const banks = (await gameState(page)).atmosphere.banks;
  expect(banks).toBeGreaterThanOrEqual(6);
  await page.screenshot({ path: testInfo.outputPath("game-cloud-banks.png") });
  // The banks are static: a device that asks for reduced motion shows the same.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  const reduced = (await gameState(page)).atmosphere;
  expect(reduced.clouds).toBe(0);
  expect(reduced.banks).toBe(banks);
});

test("[GAME-32][MAP-20] now and then one of the world's flyers crosses the view, and the airplane flies along the grid", async ({
  page,
  context,
}, testInfo) => {
  // The first flight comes 20 to 60 seconds after the map is entered; with the lowest random number it is 20 seconds.
  // The game time is advanced by hand, so the 20 seconds do not take 20 seconds.
  await signInAsAdmin(page, context);
  await enterGame(page, "?random=0.01");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  expect((await gameState(page)).atmosphere.flyers).toBe(0);
  await advanceUntil(page, async () => (await gameState(page)).atmosphere.flyers >= 1, 40_000, 500);
  await page.screenshot({ path: testInfo.outputPath("game-flyers.png") });
  // With the lowest random number the flight is the test world's airplane to the east. Its `flyer.json` says `grid`, so it
  // moves along the map's grid axis: right and down at the slope tileHeight / tileWidth (6.4o).
  const first = (await gameState(page)).atmosphere.flight;
  expect(first?.path).toBe("grid");
  await advance(page, 1000);
  const later = (await gameState(page)).atmosphere.flight;
  expect(later?.path).toBe("grid");
  const run = (later?.x ?? 0) - (first?.x ?? 0);
  expect(run).toBeGreaterThan(30);
  expect(((later?.y ?? 0) - (first?.y ?? 0)) / run).toBeCloseTo(32 / 64, 2);
  // The airplane has a sound, so it is gone once it has passed the player and is out of earshot again: 30 % beyond the
  // radius of 12 tiles of its sound, on the ground (6.5k); then there are none until the next flight.
  await advanceUntil(
    page,
    async () => (await gameState(page)).atmosphere.flyers === 0,
    90_000,
    500,
  );
});

test("[GAME-35][GAME-45][MAP-20][MAP-23] the fountain of the garden plays its animation, and with reduced motion it stands on its first frame", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The church has no animated object; the garden has the fountain, which cycles through its three pictures.
  expect((await gameState(page)).tileAnimation.objects).toBe(0);
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  expect((await gameState(page)).tileAnimation.objects).toBe(1);
  // The ground of the garden has an animated sheet tile, which Phaser plays in the tile layer (MAP-23, GAME-45).
  expect((await gameState(page)).tileAnimation.sheetTiles).toBe(1);
  const seen = new Set<number>();
  await expect
    .poll(
      async () => {
        for (const frame of (await gameState(page)).tileAnimation.frames) seen.add(frame);
        return seen.size;
      },
      { timeout: 10_000, intervals: [50] },
    )
    .toBe(3);
  await page.screenshot({ path: testInfo.outputPath("game-fountain.png") });

  // A device that asks for reduced motion: the fountain is not animated and stands on its first picture.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  expect((await gameState(page)).tileAnimation).toEqual({
    objects: 0,
    frames: [],
    sheetTiles: 0,
  });
});

test("[GAME-46][MAP-24] the cloud object of the garden bobs a little, the ring hovers, bobs and sparkles; with reduced motion they stand still", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The church has neither; the garden has one cloud object and two rings: a decoration and a collectible item (MAP-25).
  expect((await gameState(page)).special).toMatchObject({ rings: 0, clouds: 0 });
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  expect((await gameState(page)).special).toMatchObject({ rings: 2, clouds: 1 });
  // The ring hovers above its place and bobs by a few pixels; the cloud object stays within 2 pixels of its place and
  // moves smoothly, and the ring sparkles much more than a clickable object (several sparkles within seconds).
  const ring = new Set<number>();
  const cloud = new Set<number>();
  await expect
    .poll(
      async () => {
        const { offsets, sparkles } = (await gameState(page)).special;
        ring.add(Math.round(offsets[1] ?? 0));
        cloud.add(Math.round(offsets[0] ?? 0));
        return { bobs: ring.size > 3 && cloud.size >= 3, many: sparkles >= 8 };
      },
      { timeout: 15_000, intervals: [100] },
    )
    .toEqual({ bobs: true, many: true });
  expect(Math.min(...ring)).toBeGreaterThanOrEqual(-10);
  expect(Math.max(...ring)).toBeLessThanOrEqual(-6);
  expect(Math.max(...[...cloud].map(Math.abs))).toBeLessThanOrEqual(2);
  await page.screenshot({ path: testInfo.outputPath("game-ring.png") });

  // A device that asks for reduced motion: the cloud object stands in its place, the ring at its hover, no sparkles.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  await expect
    .poll(async () => (await gameState(page)).special, { timeout: 10_000 })
    .toEqual({ rings: 2, clouds: 1, offsets: [0, -6, -6], sparkles: 0 });
});

test("[GAME-48][MAP-27] sound is off until the speaker button turns it on; the music plays on into the garden, its fountain is heard by distance, and the choice is remembered", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const button = page.getByRole("button", { name: "Ton einschalten" });
  await expect(button).toBeVisible();
  // Off: nothing is loaded, nothing is heard.
  expect((await gameState(page)).sound).toMatchObject({ on: false, audible: false, loaded: [] });

  await button.click();
  await expect(page.getByRole("button", { name: "Ton ausschalten" })).toBeVisible();
  // The church's music and the flyers' sounds (6.5a: served by the platform since then) are loaded and decoded, and the tap started the sound.
  await expect
    .poll(async () => (await gameState(page)).sound, { timeout: 10_000 })
    .toMatchObject({
      on: true,
      audible: true,
      music: "musik.mp3",
      // The loading sound of a portal (MAP-38) is decoded with them, so that it is ready at the first portal.
      loaded: ["ambient/flyers/airplane/sound.mp3", "loading/sound.mp3", "musik.mp3"],
      // The first entry plays no loading sound (GAME-56).
      loadingSounds: 0,
    });

  // The garden plays the same music on; its fountain is heard at the start, the bell far away is not.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  await expect
    .poll(async () => (await gameState(page)).sound, { timeout: 10_000 })
    .toMatchObject({
      music: "musik.mp3",
      loaded: [
        "ambient/flyers/airplane/sound.mp3",
        "brunnen.mp3",
        "fund.mp3",
        "glocke.mp3",
        "loading/sound.mp3",
        "musik.mp3",
      ],
      sounds: [
        { name: "brunnen", playing: true },
        { name: "glocke", gain: 0, playing: false },
      ],
      // A map change without a portal (here the test's own jump) has no white screen and no loading sound (GAME-56).
      loadingSounds: 0,
    });
  // Near the fountain (volume 0.8), but not on its point: softer than its volume, louder than silence.
  const fountain = (await gameState(page)).sound.sounds[0]?.gain ?? 0;
  expect(fountain).toBeGreaterThan(0.3);
  expect(fountain).toBeLessThan(0.8);

  // The choice is kept on the device: after a reload the sound is on and starts with the first tap.
  expect(await page.evaluate(() => localStorage.getItem("zappaloo.game.sound"))).toBe("on");
  await page.reload();
  await expect(page.getByRole("button", { name: "Ton ausschalten" })).toBeVisible({
    timeout: 20_000,
  });
  await expect.poll(async () => (await gameState(page)).sound.on).toBe(true);
  await page.getByTestId("game-canvas").click();
  await expect.poll(async () => (await gameState(page)).sound.audible).toBe(true);

  // Off again: everything stops and the files are let go.
  await page.getByRole("button", { name: "Ton ausschalten" }).click();
  await expect
    .poll(async () => (await gameState(page)).sound)
    .toMatchObject({ on: false, audible: false, loaded: [] });
  expect(await page.evaluate(() => localStorage.getItem("zappaloo.game.sound"))).toBe("off");
});

test("[GAME-48][PWA-07] a game left while a page is open over it falls silent: back in the game, one music track plays", async ({
  page,
  context,
}) => {
  // Counts the music sources that play: the test world's music is a looping file of two seconds.
  await context.addInitScript(() => {
    const seen = window as unknown as { music: { stopped: boolean }[] };
    seen.music = [];
    // Called with `apply` on the source, so the methods are taken off the prototype on purpose.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalStart = AudioBufferSourceNode.prototype.start;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalStop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (
      this: AudioBufferSourceNode & { track?: { stopped: boolean } },
      ...args: [number?, number?, number?]
    ) {
      if (this.loop && this.buffer !== null && Math.abs(this.buffer.duration - 2) < 0.3) {
        this.track = { stopped: false };
        seen.music.push(this.track);
      }
      originalStart.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (
      this: AudioBufferSourceNode & { track?: { stopped: boolean } },
      ...args: [number?]
    ) {
      if (this.track !== undefined) this.track.stopped = true;
      originalStop.apply(this, args);
    };
  });
  const playing = () =>
    page.evaluate(
      () =>
        (window as unknown as { music: { stopped: boolean }[] }).music.filter((m) => !m.stopped)
          .length,
    );
  /** Leaves the game for the website and comes back, inside the page (the router, no reload). */
  const navigate = (path: string) =>
    page.evaluate((to) => {
      history.pushState({}, "", to);
      dispatchEvent(new PopStateEvent("popstate"));
    }, path);

  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  await page.getByRole("button", { name: "Ton einschalten" }).click();
  await expect.poll(playing, { timeout: 10_000 }).toBe(1);

  // A page over the game: the game stands still and its loop sleeps (GAME-44).
  const altar = (await page.evaluate(() => window.__zappaloo?.game?.clickables() ?? [])).find(
    (item) => item.name === "altar",
  );
  if (altar === undefined) throw new Error("the start map has no object altar");
  await tapSettledObject(page, altar);
  await expect(page.getByRole("dialog", { name: "Programm" })).toBeVisible({ timeout: 10_000 });

  // Left for the website from there, the game is destroyed and its music stops at once.
  await navigate("/programme");
  await expect(page.getByTestId("game-canvas")).toHaveCount(0);
  await expect.poll(playing).toBe(0);

  // Back in the game, the sound is still on (remembered), and one music track plays, not two.
  await navigate("/game");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await expect.poll(playing, { timeout: 10_000 }).toBe(1);
  await page.waitForTimeout(1000);
  expect(await playing()).toBe(1);
});

test("[GAME-49][MAP-28] the wall with visible: true shows its marker when the player comes near, even without touching it, and the marker fades as they leave", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The church has one marked low wall to the right of the start point (and the house, far away).
  const strongest = async (): Promise<number> => Math.max(0, ...(await gameState(page)).walls);
  // At the start the wall is some way off: its marker shows, but only partly.
  const atStart = await strongest();
  expect(atStart).toBeGreaterThan(0.05);
  expect(atStart).toBeLessThan(0.7);
  // Walking towards the wall the marker gets stronger, before the avatar touches the wall.
  await page.keyboard.down("ArrowRight");
  await advance(page, 400);
  const closer = await strongest();
  expect(closer).toBeGreaterThan(atStart);
  await advance(page, 2000);
  expect(await strongest()).toBeGreaterThan(0.9);
  await page.screenshot({ path: testInfo.outputPath("game-wall-marker.png") });
  // Which of the church's marked polygons this is (the order is that of the map): the one that is strongest now.
  const walls = (await gameState(page)).walls;
  const wall = walls.indexOf(Math.max(...walls));
  await page.keyboard.up("ArrowRight");
  // Walking away: the marker fades out (the church's border, further left, has a marker of its own).
  await page.keyboard.down("ArrowLeft");
  await advance(page, 1500);
  await page.keyboard.up("ArrowLeft");
  expect((await gameState(page)).walls[wall]).toBeLessThan(0.2);
});

test("[MAP-36][GAME-49] the church's border has visible: true and shows its marker when the player walks to the edge, the garden's border does not", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const before = await gameState(page);
  expect(before.mapId).toBe("kirche");
  // Walking left, away from the low wall, the player comes to the edge of the church's map and stops at its border.
  await page.keyboard.down("ArrowLeft");
  await advanceUntil(page, async () => Math.max(0, ...(await gameState(page)).walls) > 0.9, 10_000);
  await page.screenshot({ path: testInfo.outputPath("game-border-marker.png") });
  await page.keyboard.up("ArrowLeft");
  // The player is still inside the polygon: the border blocks them.
  expect((await gameState(page)).x).toBeLessThan(before.x);

  // The garden's border has no marker: the walls of the map (there are none besides it) stay at 0 at its edge.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await advanceUntil(page, async () => (await gameState(page)).mapId === "garten", 10_000);
  expect((await gameState(page)).walls).toEqual([]);
});

test("[GAME-36][MAP-20] the gardener walks his path to the end, waits there and walks back; the sexton stands and waves now and then", async ({
  page,
  context,
}, testInfo) => {
  // With the lowest random number the first wave comes after 8 seconds, and the NPCs set off at once. The game time is
  // advanced by hand, so the waits of the figures do not depend on the machine.
  await signInAsAdmin(page, context);
  await enterGame(page, "?random=0.01");
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const npcs = async () => (await gameState(page)).npcs;
  const named = async (name: string) => (await npcs()).find((npc) => npc.name === name);

  // The church: the sexton stands where his point is, facing the player, and waves.
  expect(await gameState(page)).toMatchObject({ mapId: "kirche" });
  const sexton = await named("kuester");
  expect(sexton).toMatchObject({ figure: "herold", moving: false, tappable: true });
  expect(Math.abs((sexton?.x ?? 0) - 256)).toBeLessThanOrEqual(1);
  expect(Math.abs((sexton?.y ?? 0) - 176)).toBeLessThanOrEqual(1);
  await advanceUntil(page, async () => (await named("kuester"))?.waving === true, 20_000);
  await page.screenshot({ path: testInfo.outputPath("game-npc-wave.png") });
  // He stays where he is; the church has only the dog besides him, which stands and has no action (MAP-34).
  expect((await named("kuester"))?.moving).toBe(false);
  expect((await npcs()).map((npc) => npc.name).sort()).toEqual(["hund", "kuester"]);

  // The garden: the gardener has no action, so a tap on him is a tap on the ground; he walks his path of 120 pixels.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  // The new map's files load in real time; the scene starts with the frames played meanwhile.
  await advanceUntil(page, async () => (await gameState(page)).mapId === "garten", 120_000, 50);
  const start = await named("gaertner");
  expect(start).toMatchObject({ figure: "male-guest", tappable: false });
  // He starts at the first point of his path (he has already set off).
  expect(Math.abs((start?.x ?? 99) - 0)).toBeLessThanOrEqual(30);
  const xs: number[] = [];
  await advanceUntil(
    page,
    async () => {
      const gardener = await named("gaertner");
      if (gardener === undefined) throw new Error("the gardener is gone");
      xs.push(gardener.x);
      return !gardener.moving && gardener.x >= 115;
    },
    30_000,
  );
  // He walked there in small steps, not by jumping, and now waits at the end.
  expect(xs.some((x) => x > 5 && x < 115)).toBe(true);
  await advanceUntil(page, async () => (await named("gaertner"))?.moving === true, 15_000);
  await advanceUntil(page, async () => ((await named("gaertner"))?.x ?? 999) < 110, 15_000);
  await page.screenshot({ path: testInfo.outputPath("game-npc-walk.png") });
});

test("[GAME-38][GAME-36] a tap on the sexton walks the player to him, he waits and glows meanwhile, and the programme opens; he has no sparkles", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const sexton = (await gameState(page)).npcs.find((npc) => npc.name === "kuester");
  if (sexton === undefined) throw new Error("the church has no sexton");
  // An NPC is no clickable object of the map: no sparkles, no shine, and no indicator while it is in view.
  const objects = (await page.evaluate(() => window.__zappaloo?.game?.clickables())) ?? [];
  expect(objects.some((object) => object.name === "kuester")).toBe(false);
  await expect(page.locator('[data-indicator="npc:kuester"]')).toHaveCount(0);
  expect((await gameState(page)).walk.glow).toBeNull();

  // A tap on his body: the walk starts, and he glows and waits (he does not walk on while the player is on the way).
  const body = async () => {
    const now = (await gameState(page)).npcs.find((npc) => npc.name === "kuester");
    if (now === undefined) throw new Error("the sexton is gone");
    return { now, target: await pagePoint(page, { x: now.x, y: now.y - 8 }) };
  };
  const first = await body();
  await page.mouse.click(first.target.x, first.target.y);
  const walking = await gameState(page);
  expect(walking.walk.glow).not.toBeNull();
  expect(walking.npcs.find((npc) => npc.name === "kuester")).toMatchObject({
    x: first.now.x,
    y: first.now.y,
  });
  // The page of the action opens above the game, named by the NPC's label (GAME-06).
  const dialog = page.getByRole("dialog", { name: "Küster" });
  await expect(async () => {
    if (await dialog.isVisible()) return;
    const again = await body();
    await page.mouse.click(again.target.x, again.target.y);
    await expect(dialog).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 40_000 });
  // The page is open above the game, and the glow is gone with the walk.
  expect((await gameState(page)).walk.glow).toBeNull();
  await page.screenshot({ path: testInfo.outputPath("game-npc-tap.png") });
});

/** Opens the tab Objekte, NPCs & Portale of Erlebniswelt on the map of the church. */
async function openObjects(page: Page): Promise<void> {
  await page.goto("/admin/world");
  await page.getByRole("button", { name: de.admin.world.tabObjects }).click();
  await page.getByRole("button", { name: "Kirche" }).click();
}

test("[MAP-21][CNT-09][GAME-37] the admin makes a dialogue with a greeting for the sexton and assigns it; in the game his speech bubble opens with the figure name and the greeting, he stops and turns to the player, and a tap on the bubble opens the dialogue", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  await signInAsAdmin(page, context);
  // The dialogue, in the admin area: the figure's name, the greeting and a line. The id is made from the name.
  await page.goto("/admin/world");
  await page.getByRole("button", { name: de.admin.world.tabDialogues }).click();
  await page.getByRole("button", { name: de.admin.dialogues.add }).click();
  await page.getByLabel(de.admin.dialogues.npcName).fill("Küster Fritz");
  await page.getByLabel(/^Begrüssung/).fill("Psst, hier entlang zum Programm!");
  await page.getByLabel("Zeile 1", { exact: true }).fill("Willkommen in der Kirche!");
  await page.getByRole("button", { name: de.admin.dialogues.save }).click();
  await expect(page.getByText(de.admin.dialogues.saved)).toBeVisible();
  await expect(page.getByLabel(de.admin.dialogues.id)).toHaveValue("kuester-fritz");
  // The sexton is an NPC, configured like an object: the action of his row is the dialogue.
  await openObjects(page);
  await page
    .getByRole("combobox", { name: "Aktion von Küster" })
    .selectOption("dialog:kuester-fritz");
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();

  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  expect((await gameState(page)).mapId).toBe("kirche");
  // The player starts near him: his bubble opens with the dialogue's figure name and its greeting, and he stands still.
  // The game time is advanced by hand: the walks and waits of the figures do not depend on the speed of the machine.
  const bubble = page.locator('[data-testid="guest-bubble"][data-guest="npc:kuester"]');
  await advanceUntil(page, () => bubble.isVisible(), 10_000);
  // A greeting bubble holds the greeting only (no portrait, no name). While it is open it takes the place of the
  // label of its figure, which comes back when it closes (GAME-37, story 6.1d).
  await expect(bubble).toHaveText("Psst, hier entlang zum Programm!");
  await expect(bubble).toHaveAttribute("aria-label", "Küster Fritz");
  await expect(bubble.locator("img")).toHaveCount(0);
  await expect(page.locator('[data-testid="object-label"][data-label="npc:kuester"]')).toHaveCount(
    0,
  );
  const sexton = async () => (await gameState(page)).npcs.find((npc) => npc.name === "kuester");
  expect(await sexton()).toMatchObject({ bubble: true, moving: false, tappable: true });
  await page.screenshot({ path: testInfo.outputPath("game-npc-bubble.png") });
  // The gardener has no dialogue, so he has no bubble.
  await expect(page.locator('[data-testid="guest-bubble"][data-guest="npc:gaertner"]')).toHaveCount(
    0,
  );

  // A tap on the bubble does what a tap on the NPC does: his action runs, here the dialogue box.
  const box = page.getByTestId("dialogue-box");
  await advanceUntil(
    page,
    async () => {
      if (await box.isVisible()) return true;
      // A second tap while the player is on the way would only start the walk again.
      if ((await gameState(page)).walk.marker !== null) return false;
      // Once his action has run, the game is paused and his bubble is hidden while the box loads its lines: there is
      // nothing to tap then (a click would wait for a bubble that does not come back until the box is closed).
      if (!(await bubble.isVisible())) return false;
      await bubble.click({ timeout: 5_000 });
      return false;
    },
    40_000,
  );
  await expect(box).toContainText("Küster Fritz");
  await expect(box).toContainText("Willkommen in der Kirche!");
  // The bubbles are hidden while the dialogue is open above the game (GAME-11).
  await expect(bubble).toBeHidden();

  // Back to the preset of Tiled, which is a page: no dialogue, no bubble.
  await openObjects(page);
  await page.getByRole("combobox", { name: "Aktion von Küster" }).selectOption("page:programme");
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => (await gameState(page)).npcs.length).toBeGreaterThan(0);
  await expect(bubble).toHaveCount(0);
});

test("[GAME-39][GAME-37][GAME-40] an NPC outside the view has an indicator named by the figure name of its dialogue; a tap on it walks to him and opens the dialogue; without a greeting he has no bubble", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  await signInAsAdmin(page, context);
  const id = await ensureDialogue(page, "Küster Fritz", "");
  await assignAction(page, "kirche", "kuester", { kind: "dialog", dialogId: id });
  // A phone-sized view shows only a small part of the map, so the sexton lies outside it.
  await page.setViewportSize({ width: 320, height: 520 });
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const indicator = page.locator('[data-indicator="npc:kuester"]');
  await expect(indicator).toBeVisible({ timeout: 10_000 });
  await expect(indicator).toContainText("Küster Fritz");
  // His dialogue has no greeting, so no bubble opens even if the player is near him.
  await expect(page.locator('[data-testid="guest-bubble"][data-guest="npc:kuester"]')).toHaveCount(
    0,
  );
  // The gardener stands in the garden, not on this map.
  await expect(page.locator('[data-indicator="npc:gaertner"]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("game-npc-indicator.png") });
  await indicator.click();
  const box = page.getByTestId("dialogue-box");
  // The walk to him takes game time, which is advanced by hand.
  await advanceUntil(page, () => box.isVisible(), 40_000);
  await expect(box).toContainText("Küster Fritz");
  // The dialogue is open above the paused game: no indicator over it (GAME-11).
  await expect(indicator).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });
});

test("[GAME-37][CNT-09] an object and an NPC with a greeting show it in a speech bubble; only the nearest one's bubble is open, and a greeting bubble holds the greeting only, above the label", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await signInAsAdmin(page, context);
  const wirt = await ensureDialogue(page, "Wirt", "Prost!");
  const fritz = await ensureDialogue(page, "Küster Fritz", "Psst, hier entlang!");
  await assignAction(page, "kirche", "altar", { kind: "dialog", dialogId: wirt });
  await assignAction(page, "kirche", "kuester", { kind: "dialog", dialogId: fritz });
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const bubbles = page.getByTestId("guest-bubble");
  const sextonBubble = page.locator('[data-testid="guest-bubble"][data-guest="npc:kuester"]');
  const altarBubble = page.locator('[data-testid="guest-bubble"][data-guest="object:altar"]');

  // Where both are in range, the nearer one's bubble is the only one open; the sexton is the nearer one here.
  await advanceUntil(page, () => sextonBubble.isVisible(), 10_000);
  await expect(bubbles).toHaveCount(1);
  await expect(sextonBubble).toHaveText("Psst, hier entlang!");
  await expect(sextonBubble).toHaveAttribute("data-compact", "true");
  await expect(sextonBubble.locator("img")).toHaveCount(0);
  // It is as small as its text: narrower than the bubble of a guest (214 pixels).
  const box = await sextonBubble.boundingBox();
  expect(box?.width).toBeLessThan(180);
  // While his greeting bubble is open, his label is hidden: the bubble takes its place (GAME-41).
  const label = page.locator('[data-testid="object-label"][data-label="npc:kuester"]');
  await expect(label).toHaveCount(0);

  // Walking to the altar makes it the nearest: its bubble takes over, and again there is one only.
  const target = await pagePoint(page, { x: 128, y: 112 });
  await page.mouse.click(target.x, target.y);
  await advanceUntil(page, () => altarBubble.isVisible(), 30_000);
  await expect(bubbles).toHaveCount(1);
  await expect(altarBubble).toHaveText("Prost!");
  await expect(sextonBubble).toHaveCount(0);

  // A tap on the greeting of an object does what a tap on the object does: its dialogue opens.
  const dialogue = page.getByTestId("dialogue-box");
  await advanceUntil(
    page,
    async () => {
      if (await dialogue.isVisible()) return true;
      if (!(await altarBubble.isVisible())) return false;
      await altarBubble.click({ timeout: 5_000 });
      return false;
    },
    30_000,
  );
  await expect(dialogue).toContainText("Wirt");
});

test("[GAME-26][GAME-41] the admin turns the indicator of a portal off in its own card; in the game the portal has no arrow at the edge, while the object's indicator stays", async ({
  page,
  context,
}) => {
  // The same phone-sized view as above, where the portal zum-garten has its arrow when its setting is on.
  await page.setViewportSize({ width: 360, height: 420 });
  await signInAsAdmin(page, context);
  await setIndicator(page, "kuester", false);
  await openObjects(page);
  const portals = page.getByRole("region", { name: "Portale (1)" });
  const checkbox = portals.getByRole("checkbox", {
    name: "Randhinweis und Label von zum-garten zeigen",
  });
  await expect(checkbox).toBeChecked();
  await checkbox.click();
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();
  await expect(checkbox).not.toBeChecked();

  await enterGame(page);
  await expect(page.locator('[data-indicator="object:altar"]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-indicator="portal:zum-garten"]')).toHaveCount(0);
});

test("[GAME-26][GAME-41] a long name is not cut off: the label of an object in sight stays on one line when the view allows, the label of an edge indicator wraps", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await signInAsAdmin(page, context);
  // The sexton's indicator is off, so that it cannot hide the altar's on the phone-sized view (GAME-41).
  await setIndicator(page, "kuester", false);
  const id = await ensureDialogue(page, LONG_NAME, "");
  await assignAction(page, "kirche", "altar", { kind: "dialog", dialogId: id });
  /** Whether the text of an element shows whole: nothing is cut off by the box, its lines are all visible. */
  const showsWhole = (locator: Locator) =>
    locator.evaluate((element) => ({
      whole:
        element.scrollHeight <= element.clientHeight + 1 &&
        element.scrollWidth <= element.clientWidth + 1,
      height: element.clientHeight,
      width: element.clientWidth,
    }));

  // In sight, on a desktop view: the name fits on one line, a pill wider than 160 pixels (GAME-41, story 6.1f).
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const label = page.locator('[data-testid="object-label"][data-label="object:altar"]');
  await expect(label).toHaveText(LONG_NAME, { timeout: 10_000 });
  const inSight = await showsWhole(label);
  expect(inSight.whole).toBe(true);
  expect(inSight.height).toBeLessThan(30);
  expect(inSight.width).toBeGreaterThan(160);

  // Out of sight, on a phone-sized view: the label of its edge indicator, whole as well.
  await page.setViewportSize({ width: 360, height: 420 });
  const indicator = page.locator('[data-indicator="object:altar"]');
  await expect(indicator).toBeVisible({ timeout: 10_000 });
  await expect(indicator).toContainText(LONG_NAME);
  const onEdge = await showsWhole(indicator.locator("span").last());
  expect(onEdge.whole).toBe(true);
  expect(onEdge.height > 22 || onEdge.width > 160).toBe(true);
});

test("[GAME-41][GAME-40] an object, portal or NPC in sight carries its label, named by the title of what it opens, whatever else it is, unless the admin turned showIndicator off", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(120_000);
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  const label = (id: string) => page.locator(`[data-testid="object-label"][data-label="${id}"]`);
  // The altar and the sexton are in sight: their labels stand on top of them, their indicators are gone.
  await expect(label("object:altar")).toBeVisible({ timeout: 10_000 });
  await expect(label("object:altar")).toHaveText("Programm");
  // The sexton opens the programme, so he is named by the page's title, not by his label in Tiled (GAME-40).
  await expect(label("npc:kuester")).toHaveText("Programm");
  await expect(page.locator('[data-indicator="object:altar"]')).toHaveCount(0);
  // The labels are white pills with black text, and taps go through them.
  const style = await label("object:altar").evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      color: computed.color,
      background: computed.backgroundColor,
      events: computed.pointerEvents,
    };
  });
  expect(style).toEqual({
    color: "rgb(0, 0, 0)",
    background: "rgb(255, 255, 255)",
    events: "none",
  });
  await page.screenshot({ path: testInfo.outputPath("game-labels.png") });

  // The label names what the object opens: the programme's label is the page's title, not the Tiled label.
  await openObjects(page);
  await page.getByRole("combobox", { name: "Aktion von Programm" }).selectOption("page:profile");
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();
  await enterGame(page);
  await expect(label("object:altar")).toHaveText(de.nav.profile, { timeout: 10_000 });
  await openObjects(page);
  await page.getByRole("combobox", { name: "Aktion von Programm" }).selectOption("page:programme");
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();
  // An object that shows a dialogue is named by the dialogue's figure name (GAME-40, CNT-09).
  const wirt = await ensureDialogue(page, "Wirt", "Prost!");
  await assignAction(page, "kirche", "altar", { kind: "dialog", dialogId: wirt });
  await enterGame(page);
  // The altar has a greeting now, and the player stands near it: its speech bubble opens with the figure name and takes
  // the place of the label while it is open (GAME-37, GAME-41). The label comes back when the bubble closes.
  await expect(
    page.locator('[data-testid="guest-bubble"][data-guest="object:altar"]'),
  ).toHaveAttribute("aria-label", "Wirt", { timeout: 10_000 });
  await expect(label("object:altar")).toHaveCount(0);
  await assignAction(page, "kirche", "altar", null);

  // The admin turns the indicator and label of the altar and of the sexton off, for surprises and side notes.
  await openObjects(page);
  await page.getByRole("checkbox", { name: "Randhinweis und Label von Programm zeigen" }).click();
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();
  await page.getByRole("checkbox", { name: "Randhinweis und Label von Küster zeigen" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Randhinweis und Label von Programm zeigen" }),
  ).not.toBeChecked();
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => (await gameState(page)).npcs.length).toBeGreaterThan(0);
  await expect(label("object:altar")).toHaveCount(0);
  await expect(label("npc:kuester")).toHaveCount(0);
  // Out of sight they have no indicator either.
  await page.setViewportSize({ width: 320, height: 520 });
  await expect(page.locator('[data-indicator="npc:kuester"]')).toHaveCount(0);
  await expect(page.locator('[data-indicator="object:altar"]')).toHaveCount(0);

  // Back on, as the other tests expect.
  await page.setViewportSize({ width: 1280, height: 720 });
  await openObjects(page);
  await page.getByRole("checkbox", { name: "Randhinweis und Label von Programm zeigen" }).click();
  await expect(page.getByText(de.admin.world.objects.saved)).toBeVisible();
  await page.getByRole("checkbox", { name: "Randhinweis und Label von Küster zeigen" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Randhinweis und Label von Küster zeigen" }),
  ).toBeChecked();

  // The gardener has no action, yet only showIndicator decides: his label follows him in the garden.
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  await expect(label("npc:gaertner")).toHaveText("gaertner", { timeout: 10_000 });
});

test("[ACH-04][GAME-47] the card of an unlocked achievement still comes when the map starts again during the pickup animation", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const found = await page.request.post("/api/world/collectibles/garten/ring-1", {
    headers: await csrfHeaders(page),
  });
  expect(found.ok()).toBe(true);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  const ring = (await page.evaluate(() => window.__zappaloo?.game?.collectibles() ?? [])).find(
    (item) => item.name === "ring-2",
  );
  if (ring === undefined) throw new Error("the garden has no ring-2");
  const card = page.getByRole("dialog", { name: "Ringe" });
  await expect(async () => {
    const target = await pagePoint(page, ring);
    await page.mouse.click(target.x, target.y);
    await page.waitForFunction(
      () =>
        window.__zappaloo?.game?.collectibles().find((item) => item.name === "ring-2")?.collected,
      undefined,
      { timeout: 8_000 },
    );
  }).toPass({ timeout: 40_000 });
  // The map starts again while the item's picture is still flying: its timers are gone with the scene.
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("kirche", "start"));
  // A toast that showed before the restart stays and fades out by itself after its six seconds (GAME-60); then, or at
  // once when the answer came too late for a toast, the card comes.
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card).toContainText("Erfolg freigeschaltet");
});

test("[ACH-04][ACH-01][GAME-47][GAME-60] the find of a set's last item shows the pickup toast, then the card after the pickup animation while the player waits, and the card leads to the profile's achievements", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  // The first ring of the set was found before: only the second is left in the garden.
  const found = await page.request.post("/api/world/collectibles/garten/ring-1", {
    headers: await csrfHeaders(page),
  });
  expect(found.ok()).toBe(true);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  const items = await page.evaluate(() => window.__zappaloo?.game?.collectibles() ?? []);
  expect(items.find((item) => item.name === "ring-1")?.collected).toBe(true);
  const ring = items.find((item) => item.name === "ring-2");
  if (ring === undefined) throw new Error("the garden has no ring-2");

  // A tap on the ring walks the player there and picks it up; the card waits for the end of the animation.
  const card = page.getByRole("dialog", { name: "Ringe" });
  await expect(async () => {
    const target = await pagePoint(page, ring);
    await page.mouse.click(target.x, target.y);
    await page.waitForFunction(
      () =>
        window.__zappaloo?.game?.collectibles().find((item) => item.name === "ring-2")?.collected,
      undefined,
      { timeout: 8_000 },
    );
  }).toPass({ timeout: 40_000 });
  const pickedAt = Date.now();
  // The toast of the pickup (GAME-60) stands below the item, white like a speech bubble, for five seconds: the card
  // waits for it.
  const toast = page.getByRole("status").filter({ hasText: "Sammelobjekt gefunden" });
  await expect(toast).toBeVisible({ timeout: 5_000 });
  await expect(toast).toContainText("Ringe");
  await expect(toast).toContainText("2 von 2 gefunden");
  // The animation is over after about three seconds, but the card does not come while the toast stays.
  await page.waitForTimeout(3_200);
  await expect(toast).toBeVisible();
  await expect(card).toBeHidden();
  // The toast fades out by itself after five seconds and one second of fading; then the card comes.
  await expect(toast).toBeHidden({ timeout: 10_000 });
  await expect(card).toBeVisible({ timeout: 10_000 });
  expect(Date.now() - pickedAt).toBeGreaterThanOrEqual(5_000);
  await expect(card).toContainText("Erfolg freigeschaltet");
  // The set's icon from the package is loaded, not a broken picture.
  await expect
    .poll(() =>
      card.locator("img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath("achievement-card.png") });

  // The game goes on behind the card, but the player's figure waits: the arrow keys do not move it.
  const before = await gameState(page);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(600);
  await page.keyboard.up("ArrowRight");
  const after = await gameState(page);
  expect({ x: after.x, y: after.y }).toEqual({ x: before.x, y: before.y });

  // The link opens the profile over the game at its section "Erfolge", with the set unlocked.
  await expect(page.getByTestId("achievement-layer")).toHaveAttribute("data-settled", "true");
  await page.getByRole("button", { name: "Zu deinen Erfolgen" }).click();
  await expect(card).toBeHidden();
  const overlay = page.getByRole("dialog", { name: "Profil" });
  const section = overlay.getByRole("region", { name: "Erfolge" });
  await expect(section).toBeVisible({ timeout: 10_000 });
  await expect(section).toContainText("1 von 1");
  await expect(section.getByTestId("achievement")).toHaveAttribute("data-locked", "false");
  await expect(section).toContainText("freigeschaltet am");
});

test("[ACH-06][ACH-03][ACH-04][ACH-01] the admin makes an achievement for the set on the page Erfolge, and a guest who completes the set sees its card and its entry in the profile", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const headers = await csrfHeaders(page);
  try {
    // The rings' achievement of the setup goes; a new one is made for the same set (the set is free again).
    await page.goto("/admin/achievements");
    await page.getByRole("button", { name: "Ringe bearbeiten" }).click();
    await holdButton(page, page.getByRole("button", { name: de.admin.achievements.delete }));
    await expect(page.getByText(de.admin.achievements.none)).toBeVisible();
    await page.getByRole("button", { name: de.admin.achievements.add }).click();
    await page.getByLabel(/^Titel/).fill("Eheringe");
    await page.getByLabel(/^Text/).fill("Du hast beide Ringe gefunden.");
    await page.getByLabel(/^Hinweis/).fill("Schau im Garten.");
    await page.getByLabel(de.admin.achievements.iconInput).setInputFiles({
      name: "icon.png",
      mimeType: "image/png",
      buffer: Buffer.from(PIXEL_PNG, "base64"),
    });
    await page.getByRole("combobox", { name: /^Auslöser/ }).selectOption("collectibles:ringe");
    await page.getByRole("button", { name: de.admin.achievements.create }).click();
    await expect(page.getByRole("heading", { name: "Eheringe" })).toBeVisible();

    // The first ring was found before; the second completes the set in the game.
    expect(
      (await page.request.post("/api/world/collectibles/garten/ring-1", { headers })).ok(),
    ).toBe(true);
    await enterGame(page);
    await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
    await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
    const ring = (await page.evaluate(() => window.__zappaloo?.game?.collectibles() ?? [])).find(
      (item) => item.name === "ring-2",
    );
    if (ring === undefined) throw new Error("the garden has no ring-2");
    await expect(async () => {
      const target = await pagePoint(page, ring);
      await page.mouse.click(target.x, target.y);
      await page.waitForFunction(
        () =>
          window.__zappaloo?.game?.collectibles().find((item) => item.name === "ring-2")?.collected,
        undefined,
        { timeout: 8_000 },
      );
    }).toPass({ timeout: 40_000 });
    const card = page.getByRole("dialog", { name: "Eheringe" });
    await closePickupToast(page);
    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(card).toContainText("Erfolg freigeschaltet");
    await expect(page.getByTestId("achievement-layer")).toHaveAttribute("data-settled", "true");
    await page.getByRole("button", { name: "Zu deinen Erfolgen" }).click();
    const section = page
      .getByRole("dialog", { name: "Profil" })
      .getByRole("region", { name: "Erfolge" });
    await expect(section).toContainText("Eheringe", { timeout: 10_000 });
    await expect(section).toContainText("Du hast beide Ringe gefunden.");
    await expect(section.getByTestId("achievement")).toHaveAttribute("data-locked", "false");
  } finally {
    // The other tests of the run expect the achievement "Ringe": put the title back.
    const list = (await (await page.request.get("/api/admin/achievements")).json()) as {
      achievements: { id: string; title: string }[];
    };
    for (const item of list.achievements) {
      await page.request.put(`/api/admin/achievements/${encodeURIComponent(item.id)}`, {
        headers,
        data: {
          title: "Ringe",
          text: null,
          hint: null,
          trigger: { kind: "collectibles", target: "ringe" },
        },
      });
    }
  }
});

test("[GAME-42] the player shows as a silhouette while an object in front covers them, and not in the open", async ({
  page,
  context,
}, testInfo) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // At the start point, in front of everything: no silhouette.
  expect((await gameState(page)).silhouettes).toEqual({ player: false, figures: 0, marker: false });

  // The walk to the top of the church leads past the altar, whose picture covers the figure behind it.
  const target = await pagePoint(page, { x: 160, y: 30 });
  await page.mouse.click(target.x, target.y);
  await expect
    .poll(async () => (await gameState(page)).silhouettes.player, {
      timeout: 20_000,
      intervals: [50],
    })
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath("game-silhouette.png") });

  // Back in the open, in front of the objects, it is gone again.
  const back = await pagePoint(page, { x: 160, y: 200 });
  await page.mouse.click(back.x, back.y);
  await expect
    .poll(async () => (await gameState(page)).silhouettes.player, {
      timeout: 30_000,
      intervals: [100],
    })
    .toBe(false);
});

test("[QST-01][QST-07] the admin makes a quest in Erlebniswelt › Quests, sees the guest who completed it, resets it for that guest and deletes it", async ({
  page,
  context,
}) => {
  const username = await signInAsAdmin(page, context);
  await page.goto("/admin/world");
  await page.getByRole("button", { name: de.admin.world.tabQuests }).click();
  await expect(page.getByText(de.admin.world.quests.none)).toBeVisible();
  await page.getByRole("button", { name: de.admin.world.quests.add }).click();
  await page.getByLabel(de.admin.world.quests.titleLabel).fill("Den Küster grüssen");
  await page.getByRole("button", { name: de.admin.world.quests.addStage }).click();
  await page.getByLabel("Art von Aufgabe 1 der Stufe 1").selectOption("talk");
  await page.getByLabel("Objekt von Aufgabe 1 der Stufe 1").selectOption("kirche/kuester");
  // The sexton keeps his normal action once the quest is complete.
  await page.getByLabel(de.admin.world.quests.addColumn).selectOption("kirche/kuester");
  await page.getByLabel(/^Eintrag von .*kuester bei «abgeschlossen»$/).selectOption("@normal");
  await page.getByRole("button", { name: de.admin.world.quests.create }).click();
  await expect(page.getByText(de.admin.world.quests.saved)).toBeVisible();

  // The admin talks to the sexton, as the game reports when his dialogue opens (QST-03): the quest is complete.
  const talked = await page.request.post("/api/world/npcs/kirche/kuester/talk", {
    headers: await csrfHeaders(page),
  });
  expect(talked.ok()).toBe(true);
  await page.getByRole("button", { name: de.admin.world.quests.back }).click();
  await expect(page.getByText(/von 1 Gast abgeschlossen/)).toBeVisible();

  await page.getByRole("button", { name: "Quest Den Küster grüssen bearbeiten" }).click();
  // Guests of other tests may have talked to the sexton too (one shared installation), so the list is read by this
  // admin's row, not by its count.
  await expect(page.getByText(/^Gäste \(\d+\)$/)).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: username });
  await expect(row.getByText(de.admin.world.quests.complete)).toBeVisible();
  await holdButton(page, row.getByRole("button", { name: de.admin.world.quests.reset }));
  await expect(page.getByText(de.admin.world.quests.resetDone)).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: username })).toHaveCount(0);
  await expect(page.getByText("von 0 Gästen abgeschlossen")).toBeVisible();

  await holdButton(page, page.getByRole("button", { name: de.admin.world.quests.deleteQuest }));
  await expect(page.getByText(de.admin.world.quests.none)).toBeVisible();
});

/** Makes a quest through the API (QST-01); the hook above deletes it after the test. */
async function createQuest(page: Page, quest: object): Promise<void> {
  const result = await page.request.post("/api/admin/world/quests", {
    headers: await csrfHeaders(page),
    data: quest,
  });
  if (!result.ok()) throw new Error(`the quest was refused: ${await result.text()}`);
}

/** Taps an NPC's body until his dialogue box is open; the player walks to him, game time is advanced by hand. */
async function openNpcDialogue(page: Page, name: string): Promise<void> {
  const box = page.getByTestId("dialogue-box");
  await advanceUntil(
    page,
    async () => {
      if (await box.isVisible()) return true;
      // A second tap while the player is on the way would only start the walk again.
      if ((await gameState(page)).walk.marker !== null) return false;
      const npc = (await gameState(page)).npcs.find((candidate) => candidate.name === name);
      if (npc === undefined) throw new Error(`there is no NPC ${name} on this map`);
      const target = await pagePoint(page, { x: npc.x, y: npc.y - 8 });
      await page.mouse.click(target.x, target.y);
      return false;
    },
    60_000,
  );
}

/** Reads a one-line dialogue and closes it with a tap. */
async function readAndCloseDialogue(page: Page, title: string): Promise<void> {
  const box = page.getByTestId("dialogue-box");
  await expect(box).toContainText(title);
  await expect(box).toHaveAttribute("data-settled", "true");
  const layer = page.getByTestId("dialogue-layer");
  await expect(layer).toHaveAttribute("data-typing", "false");
  await layer.click({ position: { x: 20, y: 20 } });
  await expect(box).toHaveCount(0);
}

/** Plays until the new map is running (its files load in real time). */
async function arriveAt(page: Page, map: string, spawn: string): Promise<void> {
  await page.evaluate(
    ([mapId, spawnName]) => window.__zappaloo?.game?.selectSpawn(mapId ?? "", spawnName ?? ""),
    [map, spawn],
  );
  // The scene has no state while it is built again, so the map is read without waiting for one.
  await advanceUntil(
    page,
    async () => (await page.evaluate(() => window.__zappaloo?.game?.state()?.mapId)) === map,
    120_000,
    50,
  );
  await gameState(page);
}

const collectiblesOf = async (page: Page) =>
  (await page.evaluate(() => window.__zappaloo?.game?.collectibles())) ?? [];

/** Taps a collectible until it is picked up. */
async function pickUp(page: Page, name: string): Promise<void> {
  await advanceUntil(
    page,
    async () => {
      const item = (await collectiblesOf(page)).find((candidate) => candidate.name === name);
      if (item === undefined) throw new Error(`there is no collectible ${name}`);
      if (item.collected) return true;
      if ((await gameState(page)).walk.marker !== null) return false;
      const target = await pagePoint(page, item);
      await page.mouse.click(target.x, target.y);
      return false;
    },
    60_000,
  );
}

test("[QST-04][QST-06][QST-02] the sexton says something else as the guest gets further in the quest: the rings are hidden until he started it, his dialogue changes with the stages and stays after the quest is complete", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await signInAsAdmin(page, context);
  const lost = await ensureDialogue(page, "Küster Verloren", "", ["Ich habe die Ringe verloren!"]);
  const bring = await ensureDialogue(page, "Küster Bringen", "", ["Hast du meine Ringe?"]);
  const thanks = await ensureDialogue(page, "Küster Danke", "", ["Danke für die Ringe!"]);
  const kuester = { map: "kirche", object: "kuester" };
  await createQuest(page, {
    title: "Die Ringe",
    start: kuester,
    stages: [
      {
        name: "Ringe suchen",
        tasks: ["ring-1", "ring-2"].map((object) => ({ kind: "collect", map: "garten", object })),
      },
      { name: "Ringe zurückbringen", tasks: [{ kind: "talk", ...kuester }] },
    ],
    dialogues: [
      { stage: 0, ...kuester, dialogue: lost },
      { stage: 2, ...kuester, dialogue: bring },
      { stage: 3, ...kuester, dialogue: thanks },
    ],
  });
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await gameState(page);

  // Not started: the rings in the garden are not there (the server left them out of the world), ...
  await arriveAt(page, "garten", "start");
  const before = (await collectiblesOf(page)).filter((item) => item.name.startsWith("ring-"));
  expect(before.map((item) => [item.name, item.hidden])).toEqual([
    ["ring-1", true],
    ["ring-2", true],
  ]);
  await arriveAt(page, "kirche", "start");
  // ... and the sexton's dialogue is "lost".
  const started = page.waitForResponse((response) =>
    response.url().endsWith("/npcs/kirche/kuester/talk"),
  );
  await openNpcDialogue(page, "kuester");
  await readAndCloseDialogue(page, "Küster Verloren");
  expect((await started).ok()).toBe(true);
  // The start talk showed them: the answer of the talk lists them, and the map built next has them.
  await arriveAt(page, "garten", "start");
  const rings = (await collectiblesOf(page)).filter((item) => item.name.startsWith("ring-"));
  expect(rings.map((item) => [item.name, item.hidden, item.collected])).toEqual([
    ["ring-1", false, false],
    ["ring-2", false, false],
  ]);

  // Stage 1 has no entry: the dialogue stays. The second ring completes it, and the answer changes the dialogue.
  await pickUp(page, "ring-1");
  const second = page.waitForResponse((response) =>
    response.url().endsWith("/collectibles/garten/ring-2"),
  );
  await pickUp(page, "ring-2");
  expect((await second).ok()).toBe(true);
  await arriveAt(page, "kirche", "start");

  // Stage 2: "bring the rings"; this talk is the stage's task. No reload happened in between.
  const brought = page.waitForResponse((response) =>
    response.url().endsWith("/npcs/kirche/kuester/talk"),
  );
  await openNpcDialogue(page, "kuester");
  await readAndCloseDialogue(page, "Küster Bringen");
  expect((await brought).ok()).toBe(true);
  await advance(page, 300);

  // Complete: the last entry stays for good.
  await openNpcDialogue(page, "kuester");
  await readAndCloseDialogue(page, "Küster Danke");
});

test("[QST-06] the rings appear without an effect on the map the guest is on when the start talk is stored, and can be picked up", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await signInAsAdmin(page, context);
  const lost = await ensureDialogue(page, "Gärtner Verloren", "", ["Meine Ringe sind weg!"]);
  const gaertner = { map: "garten", object: "gaertner" };
  await createQuest(page, {
    title: "Die Ringe des Gärtners",
    start: gaertner,
    stages: [
      {
        name: "",
        tasks: ["ring-1", "ring-2"].map((object) => ({ kind: "collect", map: "garten", object })),
      },
    ],
    dialogues: [{ stage: 0, ...gaertner, dialogue: lost }],
  });
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await gameState(page);
  await arriveAt(page, "garten", "start");
  const hidden = () =>
    collectiblesOf(page).then((items) =>
      items.filter((item) => item.name.startsWith("ring-")).map((item) => item.hidden),
    );
  expect(await hidden()).toEqual([true, true]);

  // The gardener walks his path: tap his body until his dialogue opens.
  const answered = page.waitForResponse((response) =>
    response.url().endsWith("/npcs/garten/gaertner/talk"),
  );
  await openNpcDialogue(page, "gaertner");
  await readAndCloseDialogue(page, "Gärtner Verloren");
  expect((await answered).ok()).toBe(true);
  // No reload of the map: the rings are there now, picked up like any other.
  await expect.poll(async () => hidden()).toEqual([false, false]);
  await pickUp(page, "ring-1");
  expect((await collectiblesOf(page)).find((item) => item.name === "ring-1")?.collected).toBe(true);
});

/** Makes an achievement unlocked by a quest through the API (ACH-06); the hook above deletes it after the test. */
async function createQuestAchievement(page: Page, title: string, quest: string): Promise<void> {
  const result = await page.request.post("/api/admin/achievements", {
    headers: await csrfHeaders(page),
    data: {
      title,
      text: null,
      hint: null,
      trigger: { kind: "quest", target: quest },
      icon: PIXEL_PNG,
    },
  });
  if (!result.ok()) throw new Error(`the achievement was refused: ${await result.text()}`);
}

/** The id of the quest with the title, as the editor lists it. */
async function questIdOf(page: Page, title: string): Promise<string> {
  const list = (await (await page.request.get("/api/admin/world/quests")).json()) as {
    quests: { id: string; title: string }[];
  };
  const quest = list.quests.find((item) => item.title === title);
  if (quest === undefined) throw new Error(`there is no quest ${title}`);
  return quest.id;
}

/** Closes the pickup toast with a tap, which closes it at once (GAME-60); it may have faded out by itself first. */
async function closePickupToast(page: Page): Promise<void> {
  const toast = page.locator(".pickup-toast");
  await expect(toast).toBeVisible({ timeout: 10_000 });
  await toast.click({ timeout: 2_000 }).catch(() => undefined);
  await expect(toast).toBeHidden({ timeout: 2_000 });
}

/** Closes the card "Erfolg freigeschaltet" of the achievement with a tap, once it has settled. */
async function closeAchievementCard(page: Page, title: string): Promise<void> {
  await expect(page.getByRole("dialog", { name: title })).toBeVisible({ timeout: 10_000 });
  const layer = page.getByTestId("achievement-layer");
  await expect(layer).toHaveAttribute("data-settled", "true");
  await layer.click({ position: { x: 20, y: 20 } });
  await expect(page.getByRole("dialog", { name: title })).toBeHidden();
}

test("[QST-05][ACH-04] a quest of talks only, without start and stage dialogues, unlocks its achievement: the sexton keeps his dialogue and the card appears when it is closed", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await signInAsAdmin(page, context);
  const normal = await ensureDialogue(page, "Küster Fritz", "");
  await assignAction(page, "kirche", "kuester", { kind: "dialog", dialogId: normal });
  await createQuest(page, {
    title: "Den Küster grüssen",
    start: null,
    stages: [{ name: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] }],
    dialogues: [],
  });
  await createQuestAchievement(page, "Höflich", await questIdOf(page, "Den Küster grüssen"));
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await gameState(page);
  await arriveAt(page, "kirche", "start");

  await openNpcDialogue(page, "kuester");
  // The dialogue is the sexton's own; no card cuts into it.
  const box = page.getByTestId("dialogue-box");
  await expect(box).toContainText("Küster Fritz");
  await expect(page.getByRole("dialog", { name: "Höflich" })).toHaveCount(0);
  await readAndCloseDialogue(page, "Küster Fritz");
  const card = page.getByRole("dialog", { name: "Höflich" });
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText("Erfolg freigeschaltet");
});

test("[QST-05][ACH-04] the achievement of the rings' quest unlocks when the rings are brought back to the groom", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await signInAsAdmin(page, context);
  const normal = await ensureDialogue(page, "Küster Fritz", "");
  await assignAction(page, "kirche", "kuester", { kind: "dialog", dialogId: normal });
  const kuester = { map: "kirche", object: "kuester" };
  await createQuest(page, {
    title: "Die Ringe zurückbringen",
    start: kuester,
    stages: [
      {
        name: "Ringe suchen",
        tasks: ["ring-1", "ring-2"].map((object) => ({ kind: "collect", map: "garten", object })),
      },
      { name: "Ringe zurückbringen", tasks: [{ kind: "talk", ...kuester }] },
    ],
    dialogues: [],
  });
  await createQuestAchievement(page, "Trauzeuge", await questIdOf(page, "Die Ringe zurückbringen"));
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  await gameState(page);

  await arriveAt(page, "kirche", "start");
  await openNpcDialogue(page, "kuester");
  await readAndCloseDialogue(page, "Küster Fritz");
  await arriveAt(page, "garten", "start");
  await pickUp(page, "ring-1");
  const second = page.waitForResponse((response) =>
    response.url().endsWith("/collectibles/garten/ring-2"),
  );
  await pickUp(page, "ring-2");
  expect((await second).ok()).toBe(true);
  // The pickup animation runs on game time, which the test plays by hand.
  await closePickupToast(page);
  await advanceUntil(page, () => page.getByRole("dialog", { name: "Ringe" }).isVisible(), 10_000);
  // The find completes the set "Ringe" (its card) but not the quest: only the groom's talk does.
  await closeAchievementCard(page, "Ringe");
  await expect(page.getByRole("dialog", { name: "Trauzeuge" })).toHaveCount(0);
  await arriveAt(page, "kirche", "start");
  await openNpcDialogue(page, "kuester");
  await expect(page.getByRole("dialog", { name: "Trauzeuge" })).toHaveCount(0);
  await readAndCloseDialogue(page, "Küster Fritz");
  await expect(page.getByRole("dialog", { name: "Trauzeuge" })).toBeVisible({ timeout: 10_000 });
});

test("[MAP-37][GAME-42] in the garden a face covers a player who stands behind the cliff and not one in front of it; the layers lie in the order of the file", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);

  // Behind the cliff: the face is drawn over the player, whose silhouette shows. The garden's faces are the two cells of
  // the rear cliff; the front cliff has no role = face (W2: a foot bank is not allowed on a face layer).
  await arriveAt(page, "garten", "hinter-fels");
  await expect
    .poll(async () => (await gameState(page)).silhouettes.player, {
      timeout: 20_000,
      intervals: [100],
    })
    .toBe(true);
  const behind = (await gameState(page)).drawOrder;
  expect(behind.faces).toHaveLength(2);
  // At least one face is drawn over the player (a greater depth).
  expect(behind.faces.some((depth) => depth > behind.player)).toBe(true);

  // In front of it: no face covers the player.
  // A spawn of the same map does not move the player: leave the map and come back at the other spawn.
  await arriveAt(page, "kirche", "start");
  await arriveAt(page, "garten", "vor-fels");
  await expect
    .poll(async () => (await gameState(page)).silhouettes.player, {
      timeout: 20_000,
      intervals: [100],
    })
    .toBe(false);
  const front = (await gameState(page)).drawOrder;
  // Every face of the garden (the rear cliff's, the front cliff has none, W2) lies under the player in front of the cliff.
  expect(front.faces.length).toBeGreaterThan(0);
  expect(front.faces.every((depth) => depth <= front.player)).toBe(true);

  // The layers are drawn in the order of the file: the object in the gorge (an object layer before the walking layer)
  // lies under the ground, the object on the high ground (an object layer after the high ground) over it.
  const { objects, layers } = front;
  const depthOf = (id: number) => objects.find((object) => object.id === id)?.depth ?? Number.NaN;
  expect(depthOf(50)).toBeLessThan(Math.min(...layers));
  expect(depthOf(51)).toBeGreaterThan(Math.max(...layers));
  // The figures' pass lies over the ground and under the high ground.
  expect(front.player).toBeGreaterThan(Math.min(...layers));
  expect(front.player).toBeLessThan(Math.max(...layers));
});

test("[MAP-32] the cliff of tall tiles in the garden is drawn bottom-aligned on its grid cells", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  await gameState(page);
  await page.evaluate(() => window.__zappaloo?.game?.selectSpawn("garten", "start"));
  await page.waitForFunction(() => window.__zappaloo?.game?.state()?.mapId === "garten");
  const tiles = await page.evaluate(() => window.__zappaloo?.game?.tallTiles() ?? []);
  // Three cells of the front cliff and two of the rear cliff (build.ts): each picture is 96 px high on a 32 px cell and
  // ends where its cell ends.
  expect(tiles).toHaveLength(5);
  for (const tile of tiles) {
    expect(tile.bottom - tile.top).toBe(96);
    expect(tile.bottom).toBe(tile.cellBottom);
  }
});

test("[GAME-52][GAME-16] a mouse button held down away from the figure walks it toward the pointer, without a target marker, until the button is released; a quick click still walks to the point", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await enterGame(page);
  const before = await gameState(page);
  const target = await pagePoint(page, { x: before.x + 70, y: before.y + 35 });
  // Held longer than 250 ms: it steers. The game time is played by hand, so the hold time is the game's.
  await page.mouse.move(target.x, target.y);
  await page.mouse.down();
  await advance(page, 700);
  const steered = await gameState(page);
  expect(Math.hypot(steered.x - before.x, steered.y - before.y)).toBeGreaterThan(15);
  expect(steered.x).toBeGreaterThan(before.x);
  expect(steered.walk.marker).toBeNull();
  // Released: the figure stands, and the release was not a click, so no walk to the point starts.
  await page.mouse.up();
  const released = await gameState(page);
  await advance(page, 700);
  const later = await gameState(page);
  expect([later.x, later.y]).toEqual([released.x, released.y]);
  expect(later.walk.marker).toBeNull();

  // A quick click is a click as before (GAME-24): the marker shows while the avatar walks.
  const point = await pagePoint(page, { x: later.x - 60, y: later.y + 30 });
  await page.mouse.click(point.x, point.y);
  await advance(page, 100);
  expect((await gameState(page)).walk.marker).not.toBeNull();
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  /** Real touch events of Chromium; one CDP session holds one finger from its start to its end. */
  async function finger(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    return async (
      type: "touchStart" | "touchMove" | "touchEnd",
      point?: { x: number; y: number },
    ): Promise<void> => {
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: point === undefined ? [] : [point],
      });
    };
  }

  test("[GAME-53][GAME-10] a long tap or a drag shows the joystick where the finger went down and walks the figure in the knob's direction; lifting the finger hides it and stops the figure; a short tap stays tap-to-move", async ({
    page,
    context,
  }) => {
    await signInAsAdmin(page, context);
    await enterGame(page);
    const before = await gameState(page);
    const touch = await finger(page);
    const joystick = page.getByTestId("joystick");
    await expect(joystick).toHaveCount(1);
    const down = await pagePoint(page, { x: before.x + 60, y: before.y + 30 });

    // A drag of more than 10 px: the joystick shows, centred where the finger went down.
    await touch("touchStart", down);
    await touch("touchMove", { x: down.x + 40, y: down.y });
    await advance(page, 600);
    await expect(joystick).toHaveAttribute("data-shown", "true");
    const ring = await joystick.boundingBox();
    if (ring === null) throw new Error("no joystick");
    expect(Math.abs(ring.x + ring.width / 2 - down.x)).toBeLessThan(2);
    expect(Math.abs(ring.y + ring.height / 2 - down.y)).toBeLessThan(2);
    const steered = await gameState(page);
    expect(steered.x).toBeGreaterThan(before.x + 10);
    expect(steered.walk.marker).toBeNull();

    // Lifted: hidden, and the figure stands.
    await touch("touchEnd");
    await advance(page, 100);
    await expect(joystick).not.toHaveAttribute("data-shown", "true");
    const lifted = await gameState(page);
    await advance(page, 600);
    const later = await gameState(page);
    expect([later.x, later.y]).toEqual([lifted.x, lifted.y]);

    // A long tap of 300 ms shows the joystick without a drag.
    const spot = await pagePoint(page, { x: later.x, y: later.y + 40 });
    await touch("touchStart", spot);
    await advance(page, 350);
    await expect(joystick).toHaveAttribute("data-shown", "true");
    await touch("touchEnd");
    await advance(page, 100);
    await expect(joystick).not.toHaveAttribute("data-shown", "true");

    // A short tap stays tap-to-move: a marker, and no joystick.
    const tap = await pagePoint(page, { x: later.x - 50, y: later.y + 25 });
    await touch("touchStart", tap);
    await touch("touchEnd");
    await advance(page, 100);
    expect((await gameState(page)).walk.marker).not.toBeNull();
    await expect(joystick).not.toHaveAttribute("data-shown", "true");
  });
});

test("[MG-01][MG-24][MG-03][GAME-16][GAME-40][ACH-07] an object with a minigame is named after the game, walks the figure up, asks for confirmation, and the game then runs over the torn-down world; a reload returns to the same spot, and an achievement the game unlocks shows in the world after it closes", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const headers = await csrfHeaders(page);
  const imported = await page.request.post("/api/admin/minigames", {
    headers: { ...headers, "content-type": "application/vnd.zappaloo.minigame" },
    data: buildTestMinigame(),
  });
  if (!imported.ok()) throw new Error(`importing the minigame failed: ${await imported.text()}`);
  let achievement: string | undefined;
  try {
    const active = await page.request.put("/api/admin/minigames/test-game/active", {
      headers,
      data: { active: true },
    });
    if (!active.ok()) throw new Error(`activating the minigame failed: ${await active.text()}`);
    await assignAction(page, "kirche", "altar", { kind: "minigame", minigameId: "test-game" });

    await enterGame(page);
    await gameState(page);
    const objects = await page.evaluate(() => window.__zappaloo?.game?.clickables() ?? []);
    const altar = objects.find((item) => item.name === "altar");
    if (altar === undefined) throw new Error("the start map has no object altar");

    // A tap walks to the object first; only there the confirmation opens, over the running world (GAME-16, MG-24).
    const confirm = page.getByRole("dialog", { name: "Testspiel" });
    await expect(async () => {
      const target = await pagePoint(page, altar);
      await page.mouse.click(target.x, target.y);
      await expect(confirm).toBeVisible({ timeout: 4_000 });
    }).toPass({ timeout: 40_000 });
    const arrived = await gameState(page);
    expect(Math.hypot(arrived.x - altar.ax, arrived.y - altar.ay)).toBeLessThanOrEqual(4);
    await expect(confirm.getByText("Tippe, sobald der Kreis grün wird.")).toBeVisible();

    // "Abbrechen" leaves the world as it is, and nothing is remembered for a reload.
    await confirm.getByRole("button", { name: de.game.minigame.confirm.cancel }).click();
    await expect(confirm).toHaveCount(0);
    await expect(page.getByTestId("minigame-overlay")).toHaveCount(0);
    // Enter next to the altar opens the confirmation again; "Spielen" starts the game in a frame without an origin.
    // Walk away and back: the confirmation opens again, "Spielen" starts the game in a frame without an origin.
    await page.keyboard.press("Enter");
    await expect(confirm).toBeVisible({ timeout: 40_000 });
    // A tap in the first moments after the box opens is ignored (it could be the tap that opened it), so it is repeated.
    const overlay = page.getByTestId("minigame-overlay");
    await expect(async () => {
      await confirm.getByRole("button", { name: de.game.minigame.confirm.play }).click();
      await expect(overlay).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 10_000 });
    await expect(overlay.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
    await expect(page.getByTestId("game-canvas")).toHaveCount(0);
    // The platform has no close button; the game talks to the server through the SDK (MG-03).
    await expect(overlay.getByRole("button", { name: /schliessen/i })).toHaveCount(0);
    const frame = page.frameLocator('[data-testid="minigame-overlay"] iframe');
    await expect(frame.locator("#dot.ready")).toBeVisible({ timeout: 15_000 });
    await frame.locator("#dot").click();
    await expect(frame.locator("#status")).toContainText("ms", { timeout: 10_000 });
    const stats = (await (await page.request.get("/api/admin/minigames")).json()) as {
      games: { id: string; stats: { attempts: number; players: number } }[];
    };
    expect(stats.games.find((game) => game.id === "test-game")?.stats).toMatchObject({
      attempts: 1,
      players: 1,
    });

    // A reload is the way out of a game that has no exit: the world comes back at the same spot.
    await page.reload();
    await expect(page.getByTestId("minigame-overlay")).toHaveCount(0);
    const back = await gameState(page);
    expect(Math.hypot(back.x - altar.ax, back.y - altar.ay)).toBeLessThanOrEqual(4);

    // An achievement for any variant, linked now: the next completion unlocks it, and its card shows in the world
    // once the game is closed and the world has loaded again (ACH-07).
    const linked = await page.request.post("/api/admin/achievements", {
      headers,
      data: {
        title: "Reaktionsprofi",
        text: null,
        hint: null,
        trigger: { kind: "minigame", target: "test-game:any" },
        icon: PIXEL_PNG,
      },
    });
    if (!linked.ok()) throw new Error(`the achievement was refused: ${await linked.text()}`);
    achievement = ((await linked.json()) as { id: string }).id;
    await page.keyboard.press("Enter");
    await expect(confirm).toBeVisible({ timeout: 40_000 });
    await expect(async () => {
      await confirm.getByRole("button", { name: de.game.minigame.confirm.play }).click();
      await expect(overlay).toBeVisible({ timeout: 1_500 });
    }).toPass({ timeout: 10_000 });
    await expect(frame.locator("#dot.ready")).toBeVisible({ timeout: 15_000 });
    await frame.locator("#dot").click();
    await expect(frame.locator("#status")).toContainText("ms", { timeout: 10_000 });
    await frame.locator("#close").click();
    await expect(overlay).toHaveCount(0);
    const card = page.getByRole("dialog", { name: "Reaktionsprofi" });
    await expect(card).toBeVisible({ timeout: 20_000 });
    await expect(card).toContainText(de.achievements.card.title);
    await expect(page.getByTestId("game-canvas")).toBeVisible();
  } finally {
    if (achievement !== undefined) {
      await page.request.delete(`/api/admin/achievements/${encodeURIComponent(achievement)}`, {
        headers,
      });
    }
    await page.request.delete("/api/admin/minigames/test-game", { headers });
  }
});

test("[GAME-59] the discovery log opens over the paused game, lists the set after a find and closes with Escape", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const found = await page.request.post("/api/world/collectibles/garten/ring-1", {
    headers: await csrfHeaders(page),
  });
  expect(found.ok()).toBe(true);
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
  // The bar button opens the log; with something new its name is «Entdeckungen, neu» (GAME-58).
  await page
    .getByRole("banner")
    .getByRole("button", { name: /^Entdeckungen/ })
    .click();
  const log = page.getByRole("dialog", { name: "Entdeckungen" });
  await expect(log).toBeVisible();
  // The set the guest found an item of is listed with its finds out of all its items.
  const row = log.getByTestId("discovery-row").filter({ hasText: "Ringe" });
  await expect(row).toBeVisible();
  await expect(row).toContainText(/\d von 2 gefunden/);

  await page.keyboard.press("Escape");
  await expect(log).toBeHidden();
});

test("[GAME-58][GAME-14][GAME-57] after a find the button Entdeckungen carries the golden diamond; opening the log moves it to the new row, closing reads it, and the next opening has none", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const headers = await csrfHeaders(page);
  // Start from a set without finds, so that the find below is a change after any earlier closing of the log.
  const session = (await (await page.request.get("/api/session")).json()) as {
    user: { id: number };
  };
  const reset = await page.request.delete(
    `/api/admin/world/collectibles/${String(session.user.id)}/ringe`,
    { headers },
  );
  expect(reset.ok()).toBe(true);
  expect((await page.request.post("/api/world/collectibles/garten/ring-1", { headers })).ok()).toBe(
    true,
  );
  await enterGame(page);
  await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });

  const bar = page.getByRole("banner");
  const button = bar.getByRole("button", { name: "Entdeckungen, neu" });
  await expect(button).toBeVisible();
  await expect(button.locator(".game-diamond")).toBeVisible();
  // The row below Webseite: the speaker button is the last, Entdeckungen stands before it (Info only with a welcome dialogue).
  const row = bar.locator(".game-bar-row");
  await expect(row.locator("button").last()).toHaveClass(/game-bar-sound/);
  await expect(row.locator("button").nth(-2)).toHaveClass(/game-bar-log/);

  await button.click();
  const log = page.getByRole("dialog", { name: "Entdeckungen" });
  const set = log.getByTestId("discovery-row").filter({ hasText: "Ringe" });
  await expect(set).toBeVisible();
  await expect(set.getByRole("img", { name: "Neu" })).toBeVisible();
  await expect(bar.locator(".game-bar-log .game-diamond")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(log).toBeHidden();
  await expect(bar.getByRole("button", { name: "Entdeckungen", exact: true })).toBeVisible();
  await expect(bar.locator(".game-diamond")).toHaveCount(0);

  await bar.getByRole("button", { name: "Entdeckungen", exact: true }).click();
  await expect(log).toBeVisible();
  await expect(set).toBeVisible();
  await expect(log.getByRole("img", { name: "Neu" })).toHaveCount(0);
  await page.keyboard.press("Escape");
});

test("[MAP-39][QST-09][GAME-59] the admin uploads an icon for the set Ringe under Sammelobjekte and the guest's discovery log shows it", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const headers = await csrfHeaders(page);
  expect((await page.request.post("/api/world/collectibles/garten/ring-1", { headers })).ok()).toBe(
    true,
  );
  try {
    await page.goto("/admin/world");
    await page.getByRole("button", { name: de.admin.world.tabCollectibles }).click();
    const card = page.getByRole("region", { name: "Ringe", exact: true });
    await expect(card.getByText("kein Bild")).toBeVisible();
    await card.getByLabel("Icon von Ringe (PNG)").setInputFiles({
      name: "ringe.png",
      mimeType: "image/png",
      buffer: Buffer.from(PIXEL_PNG, "base64"),
    });
    await expect(card.locator("img")).toBeVisible();
    await expect(card.getByRole("button", { name: "Entfernen" })).toBeVisible();

    await enterGame(page);
    await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
    await page
      .getByRole("banner")
      .getByRole("button", { name: /^Entdeckungen/ })
      .click();
    const log = page.getByRole("dialog", { name: "Entdeckungen" });
    const row = log.getByTestId("discovery-row").filter({ hasText: "Ringe" });
    await expect(row.locator("img.discovery-icon")).toHaveAttribute(
      "src",
      /\/api\/world\/discovery-icons\/set\/ringe\?v=\d+$/,
    );
    // The browser loads the picture.
    await expect
      .poll(() =>
        row.locator("img.discovery-icon").evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(log).toBeHidden();
  } finally {
    await page.request.delete("/api/admin/world/collectible-sets/ringe/icon", { headers });
  }
});

/** Sets the title, the hint and the switch of the set Ringe (MAP-40 – MAP-42). */
async function setRingeSettings(
  page: Page,
  settings: { title: string; hint: string; shown: boolean },
): Promise<void> {
  const result = await page.request.put("/api/admin/world/collectible-sets/ringe", {
    headers: await csrfHeaders(page),
    data: settings,
  });
  if (!result.ok()) throw new Error(`the set was refused: ${await result.text()}`);
}

test("[GAME-59][QST-10][MAP-40][MAP-41] before any progress the log shows a quest with its start hint and the set with the admin's title and hint, both without a diamond", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  const headers = await csrfHeaders(page);
  const session = (await (await page.request.get("/api/session")).json()) as {
    user: { id: number };
  };
  expect(
    (
      await page.request.delete(`/api/admin/world/collectibles/${String(session.user.id)}/ringe`, {
        headers,
      })
    ).ok(),
  ).toBe(true);
  const normal = await ensureDialogue(page, "Küster Fritz", "");
  await assignAction(page, "kirche", "kuester", { kind: "dialog", dialogId: normal });
  await createQuest(page, {
    title: "Den Küster suchen",
    start: { map: "kirche", object: "kuester" },
    startHint: "Frag in der Kirche nach.",
    stages: [{ name: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] }],
    dialogues: [],
  });
  try {
    await setRingeSettings(page, {
      title: "Eheringe suchen",
      hint: "Sie liegen im Garten.",
      shown: true,
    });
    await enterGame(page);
    await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
    await page
      .getByRole("banner")
      .getByRole("button", { name: /^Entdeckungen/ })
      .click();
    const log = page.getByRole("dialog", { name: "Entdeckungen" });
    const quest = log.getByTestId("discovery-row").filter({ hasText: "Den Küster suchen" });
    await expect(quest).toContainText("Frag in der Kirche nach.");
    await expect(quest.getByRole("img", { name: "Neu" })).toHaveCount(0);
    const set = log.getByTestId("discovery-row").filter({ hasText: "Eheringe suchen" });
    await expect(set).toContainText("Sie liegen im Garten.");
    await expect(set.getByRole("img", { name: "Neu" })).toHaveCount(0);
    await expect(log).not.toContainText("versteckte");
  } finally {
    await setRingeSettings(page, { title: "", hint: "", shown: true });
  }
});

test("[MAP-42][GAME-59] a set the admin leaves out is not in the log", async ({
  page,
  context,
}) => {
  await signInAsAdmin(page, context);
  await setRingeSettings(page, { title: "", hint: "", shown: false });
  try {
    await enterGame(page);
    await expect(page.getByTestId("game-canvas")).toBeVisible({ timeout: 20_000 });
    await page
      .getByRole("banner")
      .getByRole("button", { name: /^Entdeckungen/ })
      .click();
    const log = page.getByRole("dialog", { name: "Entdeckungen" });
    await expect(log).toBeVisible();
    await expect(log.getByTestId("discovery-row").filter({ hasText: "Ringe" })).toHaveCount(0);
  } finally {
    await setRingeSettings(page, { title: "", hint: "", shown: true });
  }
});
