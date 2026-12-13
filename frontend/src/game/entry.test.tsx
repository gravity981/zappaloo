// Entering the game (GAME-12 – GAME-14, GAME-17; UX mocks game, onboard-avatar, home). The Phaser canvas and the
// avatar editor are replaced by stand-ins: they are tested elsewhere (end-to-end, avatar.test.tsx).
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { hasVisitedWebsite } from "../app/gameEntry.ts";
import { fakeBackend, renderAt, signedIn, user } from "../test/backend.tsx";

/** The stand-in tells the page that the game is entered, unless a test holds it back (GAME-17). */
const canvas = { holdEntered: false };
vi.mock("./GameCanvas.tsx", () => ({
  default: ({
    onActivate,
    onEntered,
    onGuestTalk,
    onProgress,
    paused,
  }: {
    onActivate: (a: { mapId: string; object: string; action: unknown }, minigame?: unknown) => void;
    onEntered?: () => void;
    onGuestTalk?: (guest: unknown) => void;
    onProgress?: () => void;
    paused?: boolean;
  }) => (
    <div
      data-testid="game-canvas"
      // The scene waits while paused, a portal's map change too (GAME-30, GAME-57).
      data-paused={paused === true}
      ref={() => {
        if (!canvas.holdEntered) onEntered?.();
      }}
    >
      <button
        type="button"
        onClick={() => {
          onGuestTalk?.({
            id: "u7",
            name: "Ben",
            figure: "a",
            greeting: "Hoi!",
            badge: null,
            line: null,
            photo: null,
          });
        }}
      >
        talk to guest
      </button>
      <button
        type="button"
        onClick={() => {
          onActivate(
            { mapId: "kirche", object: "automat", action: { kind: "minigame", game: "memo" } },
            {
              game: {
                id: "memo",
                name: "Memo",
                version: "1.0.0",
                description: null,
                orientation: "any",
                thumbnail: null,
                entrypoint: "/minigames/memo/index.html",
              },
              place: { mapId: "kirche", x: 1, y: 1, direction: "down" },
            },
          );
        }}
      >
        start minigame
      </button>
      <button
        type="button"
        onClick={() => {
          onEntered?.();
        }}
      >
        flash over
      </button>
      <button
        type="button"
        onClick={() => {
          onActivate({
            mapId: "kirche",
            object: "altar",
            action: { kind: "page", page: "programme" },
          });
        }}
      >
        use object
      </button>
      <button
        type="button"
        onClick={() => {
          onActivate({
            mapId: "kirche",
            object: "pfarrer",
            action: { kind: "dialog", dialogId: "pfarrer" },
          });
        }}
      >
        talk to npc
      </button>
      {/* The server answered a find or a talk (GAME-59). */}
      <button
        type="button"
        onClick={() => {
          onProgress?.();
        }}
      >
        find answered
      </button>
    </div>
  ),
}));
vi.mock("../avatar/AvatarEditor.tsx", () => ({
  default: ({ continueLabel, onContinue }: { continueLabel: string; onContinue: () => void }) => (
    <button type="button" onClick={onContinue}>
      {continueLabel}
    </button>
  ),
}));

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  canvas.holdEntered = false;
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const world = {
  version: "w1",
  name: "Testwelt",
  startMap: "kirche",
  tileWidth: 64,
  tileHeight: 32,
  maps: ["kirche"],
  figures: [],
  actions: [],
};
const person = (chosen: boolean) => ({
  id: "me",
  name: "Anna",
  figure: "a",
  chosen,
  figures: [{ id: "a", type: "female" }],
});
const programme = { eventDay: false, eventDate: null, items: [] };
const rsvpState = (answered: boolean, later = false) => ({
  name: "Anna",
  deadline: null,
  closed: false,
  songEnabled: false,
  perItem: false,
  personType: "adult",
  companionApproval: false,
  contact: "",
  invitationTitle: "",
  later,
  programItems: [
    {
      id: 1,
      name: "Trauung",
      shortCode: null,
      hasMeal: false,
      activities: [
        {
          id: 1,
          name: "Trauung",
          startsAt: "2027-06-12T12:00:00.000Z",
          endsAt: null,
          placeId: null,
          place: null,
        },
      ],
    },
  ],
  menus: [],
  answer: answered
    ? {
        attendingItemIds: [1],
        declinedItemIds: [],
        menuId: null,
        song: null,
        persons: [],
      }
    : null,
  companions: [],
});

/** The profile of the signed-in guest and the relation list (PRES-09, PRES-15). */
const profiles = {
  persons: [
    {
      id: "me",
      key: "u1",
      name: "Anna",
      greeting: null,
      relation: null,
      relationLine: null,
      photo: null,
    },
  ],
  relations: [
    { id: 1, name: "Familie Braut" },
    { id: 2, name: "Freunde Braut" },
  ],
};

function setup(
  options: {
    chosen?: boolean;
    answered?: boolean;
    later?: boolean;
    world?: boolean;
    eventDate?: string;
    /** The answer of `GET /api/world/discoveries`; without it the log cannot be read. */
    discoveries?: unknown;
    /** The answer of `PUT /api/world/discoveries/read` (204 without it). */
    readStatus?: number;
  } = {},
) {
  return fakeBackend({
    ...(options.discoveries === undefined
      ? {}
      : {
          "GET /api/world/discoveries": () => ({ status: 200, body: options.discoveries }),
          "PUT /api/world/discoveries/read": () => ({ status: options.readStatus ?? 204 }),
        }),
    ...(options.eventDate === undefined
      ? {}
      : {
          "GET /api/website": () => ({
            status: 200,
            body: {
              countdown: null,
              eventDay: false,
              eventDate: options.eventDate,
              now: null,
              next: null,
            },
          }),
        }),
    "GET /api/session": () => signedIn,
    "GET /api/world": () => ({ status: 200, body: options.world === false ? null : world }),
    "GET /api/avatar": () => ({ status: 200, body: { persons: [person(options.chosen ?? true)] } }),
    "GET /api/profile/people": () => ({ status: 200, body: profiles }),
    "GET /api/rsvp": () => ({
      status: 200,
      body: rsvpState(options.answered ?? true, options.later ?? false),
    }),
    "GET /api/programme": () => ({ status: 200, body: programme }),
  });
}

describe("entering the game", () => {
  it("[GAME-12] with an active world, the start leads into the game; the Webseite button shows the start page, which offers to enter the world", async () => {
    setup();
    renderAt("/");
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
    user.click(screen.getByRole("link", { name: "Webseite" }));
    expect(await screen.findByText("Willkommen!")).toBeVisible();
    expect(screen.getByRole("link", { name: "Erlebniswelt betreten" })).toHaveAttribute(
      "href",
      "/game",
    );
  });

  it("[GAME-14] the bar over the game shows the event's name with its date, as the website's header does, and Webseite", async () => {
    setup({ eventDate: "2027-06-12" });
    renderAt("/game");
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
    const bar = screen.getByRole("banner");
    expect(bar).toHaveClass("game-bar");
    expect(await within(bar).findByText(/12\. Juni 2027/)).toBeVisible();
    expect(within(bar).getByRole("link", { name: "Webseite" })).toHaveAttribute("href", "/");
  });

  it("[GAME-14] while the game is open the page behind it has the game's colour, and the website's again once it is left", async () => {
    setup();
    renderAt("/game");
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
    expect(document.documentElement.style.background).toBe("rgb(17, 17, 17)");
    user.click(screen.getByRole("link", { name: "Webseite" }));
    expect(await screen.findByText("Willkommen!")).toBeVisible();
    expect(document.documentElement.style.background).toBe("");
  });

  it("[GAME-14] without a date of the event the bar shows the name alone", async () => {
    setup();
    renderAt("/game");
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("link", { name: "Webseite" })).toBeVisible();
    expect(bar.querySelector("small")).toBeNull();
  });

  it("[GAME-12][RSVP-24] logging out forgets that the website was chosen, so the next account in this tab lands in the game", async () => {
    let current: { status: number; body: unknown } = signedIn;
    const calls = fakeBackend({
      "GET /api/session": () => current,
      "DELETE /api/session": () => {
        current = { status: 200, body: { user: null, csrfToken: null } };
        return { status: 204 };
      },
      "GET /api/world": () => ({ status: 200, body: world }),
    });
    renderAt("/profile");
    const logout = await screen.findByRole("button", { name: "Ausloggen" });
    // The website page marks the choice in an effect that can run after the page is shown: wait for it, or it would
    // mark the choice again after the logout forgot it.
    await waitFor(() => {
      expect(hasVisitedWebsite()).toBe(true);
    });
    user.click(logout);
    await waitFor(() => {
      expect(calls.some((call) => call.method === "DELETE")).toBe(true);
    });
    await waitFor(() => {
      expect(hasVisitedWebsite()).toBe(false);
    });
  });

  it("[GAME-12] a direct link opens its target, and without a world the start page stays", async () => {
    setup();
    renderAt("/programme");
    expect(await screen.findByRole("heading", { name: "Programm" })).toBeVisible();
    expect(screen.queryByTestId("game-canvas")).toBeNull();
  });

  it("[MAP-19] with guest access off, the world answers 403: the start page shows no entry, and /game and /avatar lead to the start page", async () => {
    fakeBackend({
      "GET /api/session": () => signedIn,
      "GET /api/world": () => ({
        status: 403,
        body: { error: { code: "world_access_disabled", message: "off" } },
      }),
    });
    renderAt("/");
    expect(await screen.findByText("Willkommen!")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Erlebniswelt betreten" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Erlebniswelt" })).toBeNull();
    cleanup();
    for (const path of ["/game", "/avatar"]) {
      renderAt(path);
      expect(await screen.findByText("Willkommen!"), path).toBeVisible();
      cleanup();
    }
  });

  it("[GAME-12] without an active world, the start page shows no entry", async () => {
    setup({ world: false });
    renderAt("/");
    expect(await screen.findByText("Willkommen!")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Erlebniswelt betreten" })).toBeNull();
  });

  it('[GAME-13][RSVP-27] the first entry is the avatar and "Sag hallo", and it never opens the RSVP, whatever the guest did', async () => {
    for (const later of [false, true]) {
      setup({ chosen: false, answered: false, later });
      renderAt("/game");
      expect(await screen.findByRole("heading", { name: "Figur auswählen" })).toBeVisible();
      expect(screen.queryByTestId("game-canvas")).toBeNull();
      user.click(await screen.findByRole("button", { name: "Weiter" }));
      // Then the guest says hello (profile photo, greeting, relation); "Los geht's" is the only way on (no skip, epic 7.2b).
      expect(await screen.findByRole("heading", { name: "Sag hallo" })).toBeVisible();
      expect(screen.queryByTestId("game-canvas")).toBeNull();
      user.click(screen.getByRole("button", { name: "Los geht's" }));
      expect(await screen.findByTestId("game-canvas")).toBeVisible();
      expect(screen.queryByRole("dialog")).toBeNull();
      cleanup();
    }
  });

  it("[GAME-13][PRES-09][PRES-13][PRES-15] the step «Sag hallo» stores the greeting and the chosen relation and shows the bubble preview", async () => {
    const saved: unknown[] = [];
    fakeBackend({
      "GET /api/session": () => signedIn,
      "GET /api/world": () => ({ status: 200, body: world }),
      "GET /api/avatar": () => ({ status: 200, body: { persons: [person(false)] } }),
      "GET /api/profile/people": () => ({ status: 200, body: profiles }),
      "PUT /api/profile/people/me": () => {
        saved.push("saved");
        return {
          status: 200,
          body: {
            ...profiles,
            persons: [
              {
                ...profiles.persons[0],
                greeting: "Hallo zusammen",
                relation: 2,
                relationLine: "WG aus Bern",
              },
            ],
          },
        };
      },
      "GET /api/rsvp": () => ({ status: 200, body: rsvpState(true) }),
      "GET /api/programme": () => ({ status: 200, body: programme }),
    });
    renderAt("/game");
    await screen.findByRole("heading", { name: "Figur auswählen" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Weiter" })).toBeEnabled();
    });
    user.click(screen.getByRole("button", { name: "Weiter" }));
    await screen.findByRole("heading", { name: "Sag hallo" });
    user.type(screen.getByLabelText("Gruss (eine Zeile)"), "Hallo zusammen");
    // The preview follows the typing, before anything is stored.
    expect(within(screen.getByTestId("bubble-preview")).getByText("Hallo zusammen")).toBeVisible();
    user.click(screen.getByRole("button", { name: "Freunde Braut" }));
    await waitFor(() => {
      expect(saved.length).toBeGreaterThan(0);
    });
    expect(
      await screen.findByRole("button", { name: "Freunde Braut", pressed: true }),
    ).toBeVisible();
    expect(within(screen.getByTestId("bubble-preview")).getByText("Freunde Braut")).toBeVisible();
    user.click(screen.getByRole("button", { name: "Los geht's" }));
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
  });

  it("[GAME-13] with a figure for everybody and an answered RSVP, the game opens at once", async () => {
    setup({ chosen: true, answered: true });
    renderAt("/game");
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[GAME-14] the bar has only the title, the buttons Entdeckungen (GAME-58) and speaker (GAME-48) and the Webseite button; with the RSVP answered the title is plain", async () => {
    setup({ chosen: true, answered: true });
    renderAt("/game");
    const bar = await screen.findByRole("banner");
    expect(bar).toBeVisible();
    expect(within(bar).getByRole("link", { name: "Webseite" })).toBeVisible();
    // No Programm or Anmeldung button, no badge, no navigation: they are reached through the objects.
    expect(
      within(bar)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Entdeckungen", "Ton einschalten"]);
    expect(within(bar).queryByRole("navigation")).toBeNull();
    expect(within(bar).queryByRole("status")).toBeNull();
  });

  it('[GAME-14][RSVP-27] while the RSVP is open the title has a red «!» and opens it in the overlay, whether or not the guest chose "Später"; the speaker button stays below Webseite', async () => {
    for (const later of [false, true]) {
      setup({ chosen: true, answered: false, later });
      renderAt("/game");
      const bar = await screen.findByRole("banner");
      const title = await within(bar).findByRole("button", { name: "Anmeldung offen" });
      expect(title).toHaveClass("game-bar-name");
      expect(title).toHaveTextContent("!");
      // Webseite is in the end column with the row below it: Entdeckungen, speaker; no Info without a welcome dialogue.
      expect(
        within(bar)
          .getAllByRole("button")
          .map((button) => button.getAttribute("aria-label")),
      ).toEqual(["Anmeldung offen", "Entdeckungen", "Ton einschalten"]);
      const sound = within(bar).getByRole("button", { name: "Ton einschalten" });
      expect(sound.parentElement).toBe(
        within(bar).getByRole("link", { name: "Webseite" }).nextElementSibling,
      );
      user.click(title);
      const rsvp = await screen.findByRole("dialog", { name: "Anmeldung" });
      expect(rsvp).toBeVisible();
      // The overlay is the short text of the game (Q88).
      expect(await within(rsvp).findByText(/Feierst du mit uns/)).toBeVisible();
      cleanup();
    }
  });

  it("[RSVP-27] no reminder on the title in the game for a guest who has answered, or after the deadline", async () => {
    const cases: { answered: boolean; closed?: boolean }[] = [
      { answered: true },
      { answered: false, closed: true },
    ];
    for (const { answered, closed } of cases) {
      fakeBackend({
        "GET /api/session": () => signedIn,
        "GET /api/world": () => ({ status: 200, body: world }),
        "GET /api/avatar": () => ({ status: 200, body: { persons: [person(true)] } }),
        "GET /api/rsvp": () => ({
          status: 200,
          body: { ...rsvpState(answered), closed: closed === true },
        }),
        "GET /api/programme": () => ({ status: 200, body: programme }),
      });
      renderAt("/game");
      const bar = await screen.findByRole("banner");
      await screen.findByTestId("game-canvas");
      // The state is read after the bar shows: give it its turn.
      await waitFor(() => {
        expect(within(bar).getByRole("button", { name: "Ton einschalten" })).toBeVisible();
      });
      expect(within(bar).queryByRole("button", { name: "Anmeldung offen" })).toBeNull();
      cleanup();
    }
  });

  /** The backend of a first entry with the welcome dialogue picked (or not): the guest has no figure yet. */
  function welcomeSetup(options: { welcome: string | null; answered?: boolean }) {
    return fakeBackend({
      "GET /api/session": () => signedIn,
      "GET /api/world": () => ({
        status: 200,
        body: { ...world, welcomeDialogue: options.welcome },
      }),
      "GET /api/avatar": () => ({ status: 200, body: { persons: [person(false)] } }),
      "GET /api/profile/people": () => ({ status: 200, body: profiles }),
      "GET /api/rsvp": () => ({ status: 200, body: rsvpState(options.answered ?? true) }),
      "GET /api/programme": () => ({ status: 200, body: programme }),
      "GET /api/dialogues/willkommen": () => ({
        status: 200,
        body: {
          id: "willkommen",
          npcName: "Brautpaar",
          lines: ["Schön, dass ihr da seid!"],
          portrait: null,
        },
      }),
    });
  }
  const throughFirstEntry = async () => {
    await screen.findByRole("heading", { name: "Figur auswählen" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Weiter" })).toBeEnabled();
    });
    user.click(screen.getByRole("button", { name: "Weiter" }));
    await screen.findByRole("heading", { name: "Sag hallo" });
    user.click(screen.getByRole("button", { name: "Los geht's" }));
    await screen.findByTestId("game-canvas");
  };

  it("[GAME-17] the picked welcome dialogue opens once at the end of the first entry, and nothing else (no hint) shows", async () => {
    welcomeSetup({ welcome: "willkommen" });
    renderAt("/game");
    await throughFirstEntry();
    const welcome = await screen.findByRole("dialog", { name: "Brautpaar" });
    // The line types itself out (CNT-10).
    await waitFor(() => {
      expect(welcome).toHaveTextContent("Schön, dass ihr da seid!");
    });
    expect(screen.queryByText(/die funkeln/)).toBeNull();
  });

  it("[GAME-17][GAME-30] the welcome waits for the flash of the entry: it is not on the loading screen, and opens once the game is entered", async () => {
    canvas.holdEntered = true;
    welcomeSetup({ welcome: "willkommen" });
    renderAt("/game");
    await throughFirstEntry();
    // The game is still loading: nothing pauses it behind the white screen.
    expect(screen.queryByRole("dialog")).toBeNull();
    user.click(screen.getByRole("button", { name: "flash over" }));
    expect(await screen.findByRole("dialog", { name: "Brautpaar" })).toBeVisible();
  });

  it("[GAME-17] without a welcome dialogue nothing opens after the first entry", async () => {
    welcomeSetup({ welcome: null });
    renderAt("/game");
    await throughFirstEntry();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/die funkeln/)).toBeNull();
  });

  it("[GAME-13][GAME-17] an open RSVP does not hold the welcome back: it opens at once", async () => {
    welcomeSetup({ welcome: "willkommen", answered: false });
    renderAt("/game");
    await throughFirstEntry();
    expect(await screen.findByRole("dialog", { name: "Brautpaar" })).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Anmeldung" })).toBeNull();
  });

  it("[GAME-57] with a welcome dialogue the bar has an Info button that opens it again, as often as wanted; without one there is none", async () => {
    const backend = (welcomeDialogue: string | null) =>
      fakeBackend({
        "GET /api/session": () => signedIn,
        "GET /api/world": () => ({ status: 200, body: { ...world, welcomeDialogue } }),
        "GET /api/avatar": () => ({ status: 200, body: { persons: [person(true)] } }),
        "GET /api/rsvp": () => ({ status: 200, body: rsvpState(true) }),
        "GET /api/programme": () => ({ status: 200, body: programme }),
        "GET /api/dialogues/willkommen": () => ({
          status: 200,
          body: { id: "willkommen", npcName: "Brautpaar", lines: ["Hallo!"], portrait: null },
        }),
      });
    backend("willkommen");
    renderAt("/game");
    const bar = await screen.findByRole("banner");
    await screen.findByTestId("game-canvas");
    expect(screen.queryByRole("dialog")).toBeNull();
    const info = within(bar).getByRole("button", { name: "Info" });
    // Below Webseite, one row: Info, Entdeckungen, speaker (GAME-57, GAME-58).
    const row = within(bar).getByRole("link", { name: "Webseite" }).nextElementSibling;
    expect(row?.className).toBe("game-bar-row");
    expect([...(row?.children ?? [])].map((button) => button.getAttribute("aria-label"))).toEqual([
      "Info",
      "Entdeckungen",
      "Ton einschalten",
    ]);
    for (let time = 0; time < 2; time++) {
      user.click(info);
      const dialogue = await screen.findByRole("dialog", { name: "Brautpaar" });
      expect(dialogue).toBeVisible();
      fireEvent.keyDown(window, { key: "Escape" });
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
    }
    cleanup();
    backend(null);
    renderAt("/game");
    await screen.findByTestId("game-canvas");
    expect(
      within(await screen.findByRole("banner")).queryByRole("button", { name: "Info" }),
    ).toBeNull();
    // The row is Entdeckungen and the speaker button alone.
    expect(
      [...(screen.getByRole("link", { name: "Webseite" }).nextElementSibling?.children ?? [])].map(
        (button) => button.getAttribute("aria-label"),
      ),
    ).toEqual(["Entdeckungen", "Ton einschalten"]);
  });

  it("[GAME-57] Info takes the place of an open guest dialogue and holds the game; over the minigame confirmation it does nothing", async () => {
    fakeBackend({
      "GET /api/session": () => signedIn,
      "GET /api/world": () => ({
        status: 200,
        body: { ...world, welcomeDialogue: "willkommen" },
      }),
      "GET /api/avatar": () => ({ status: 200, body: { persons: [person(true)] } }),
      "GET /api/rsvp": () => ({ status: 200, body: rsvpState(true) }),
      "GET /api/programme": () => ({ status: 200, body: programme }),
      "GET /api/minigames": () => ({ status: 200, body: { games: [] } }),
      "GET /api/dialogues/willkommen": () => ({
        status: 200,
        body: { id: "willkommen", npcName: "Brautpaar", lines: ["Hallo!"], portrait: null },
      }),
    });
    renderAt("/game");
    const bar = await screen.findByRole("banner");
    const stage = await screen.findByTestId("game-canvas");
    const info = within(bar).getByRole("button", { name: "Info" });

    // A guest dialogue is open; Info replaces it, and it does not come back once the welcome is closed.
    user.click(within(stage).getByRole("button", { name: "talk to guest" }));
    expect(await screen.findByRole("dialog", { name: "Ben" })).toBeVisible();
    user.click(info);
    expect(await screen.findByRole("dialog", { name: "Brautpaar" })).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Ben" })).toBeNull();
    // While the welcome is open the game waits: a portal's map change too.
    expect(screen.getByTestId("game-canvas").dataset.paused).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(screen.getByTestId("game-canvas").dataset.paused).toBe("false");

    // The confirmation before a minigame stays in front: Info does nothing (GAME-57).
    user.click(
      within(screen.getByTestId("game-canvas")).getByRole("button", { name: "start minigame" }),
    );
    expect(await screen.findByRole("dialog", { name: "Memo" })).toBeVisible();
    user.click(info);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("dialog", { name: "Brautpaar" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Memo" })).toBeVisible();
  });

  it("[GAME-17] a guest who already has a figure enters without the welcome", async () => {
    fakeBackend({
      "GET /api/session": () => signedIn,
      "GET /api/world": () => ({
        status: 200,
        body: { ...world, welcomeDialogue: "willkommen" },
      }),
      "GET /api/avatar": () => ({ status: 200, body: { persons: [person(true)] } }),
      "GET /api/rsvp": () => ({ status: 200, body: rsvpState(true) }),
      "GET /api/programme": () => ({ status: 200, body: programme }),
    });
    renderAt("/game");
    expect(await screen.findByTestId("game-canvas")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the button Entdeckungen and the golden diamonds (GAME-58)", () => {
  const entry = (id: string, changedAt: string) => ({
    kind: "set",
    id,
    label: id === "a" ? "Ringe" : "Muscheln",
    hint: null,
    found: 1,
    total: 2,
    progress: true,
    complete: false,
    icon: null,
    changedAt,
  });
  const OLD = "2026-12-13T09:00:00.000Z";
  const NEWER = "2026-12-13T11:00:00.000Z";
  const READ = "2026-12-13T10:00:00.000Z";
  const log = (readAt: string | null, entries = [entry("a", NEWER), entry("b", OLD)]) => ({
    entries,
    readAt,
  });
  const button = async (name: "Entdeckungen" | "Entdeckungen, neu") =>
    within(await screen.findByRole("banner")).findByRole("button", { name });

  it("[GAME-58] the button carries the diamond while an entry changed after the log was last closed, or the log was never closed", async () => {
    for (const readAt of [READ, null]) {
      setup({ discoveries: log(readAt) });
      renderAt("/game");
      const withDiamond = await button("Entdeckungen, neu");
      expect(withDiamond.querySelector(".game-diamond")).not.toBeNull();
      expect(withDiamond).toHaveAttribute("title", "Entdeckungen");
      // The diamond is a still picture: no animation of its own.
      expect(withDiamond.querySelector(".game-diamond")?.getAttribute("style")).toBeNull();
      cleanup();
    }
  });

  it("[GAME-58] no diamond when every entry is older than the time the log was closed, or there is no entry", async () => {
    for (const answer of [log(READ, [entry("b", OLD)]), log(null, [])]) {
      const calls = setup({ discoveries: answer });
      renderAt("/game");
      const plain = await button("Entdeckungen");
      await waitFor(() => {
        expect(calls.some((call) => call.path === "/api/world/discoveries")).toBe(true);
      });
      expect(plain.querySelector(".game-diamond")).toBeNull();
      expect(
        within(await screen.findByRole("banner")).queryByRole("button", {
          name: "Entdeckungen, neu",
        }),
      ).toBeNull();
      cleanup();
    }
  });

  it("[GAME-58] opening the log takes the diamond off the button and shows it on the new rows; closing stores the time, and the next opening has none", async () => {
    const calls = setup({ discoveries: log(READ) });
    renderAt("/game");
    user.click(await button("Entdeckungen, neu"));
    const panel = await screen.findByRole("dialog", { name: "Entdeckungen" });
    const rows = await within(panel).findAllByTestId("discovery-row");
    const [first, second] = rows;
    if (first === undefined || second === undefined) throw new Error("two rows expected");
    expect(rows.map((row) => row.getAttribute("data-new"))).toEqual(["true", "false"]);
    expect(within(first).getByRole("img", { name: "Neu" })).toBeVisible();
    expect(within(second).queryByRole("img", { name: "Neu" })).toBeNull();
    // The button has no diamond while the log is open.
    expect(document.querySelector(".game-bar-log .game-diamond")).toBeNull();
    expect(calls.some((call) => call.method === "PUT")).toBe(false);

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    const puts = calls.filter((call) => call.method === "PUT");
    expect(puts.map((call) => [call.path, call.csrf])).toEqual([
      ["/api/world/discoveries/read", "csrf-1"],
    ]);
    expect(await button("Entdeckungen")).toBeVisible();
    expect(document.querySelector(".game-diamond")).toBeNull();

    // The server still answers the old time (it is a fake): the local mark holds, so no row has a diamond.
    user.click(await button("Entdeckungen"));
    const again = await screen.findByRole("dialog", { name: "Entdeckungen" });
    expect(
      (await within(again).findAllByTestId("discovery-row")).map((row) =>
        row.getAttribute("data-new"),
      ),
    ).toEqual(["false", "false"]);
    expect(within(again).queryByRole("img", { name: "Neu" })).toBeNull();
  });

  it("[GAME-58] a failed read call keeps the entries read here, and the next closing sends it again", async () => {
    const calls = setup({ discoveries: log(null), readStatus: 500 });
    renderAt("/game");
    user.click(await button("Entdeckungen, neu"));
    await screen.findByRole("dialog", { name: "Entdeckungen" });
    user.click(screen.getByRole("button", { name: "Schliessen" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT")).toHaveLength(1);
    });
    expect(await button("Entdeckungen")).toBeVisible();
    user.click(await button("Entdeckungen"));
    await screen.findByRole("dialog", { name: "Entdeckungen" });
    user.click(screen.getByRole("button", { name: "Schliessen" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT")).toHaveLength(2);
    });
  });
});

describe("the discovery log in the game page (GAME-59)", () => {
  const ringe = (changedAt: string) => ({
    kind: "set",
    id: "ringe",
    label: "Ringe",
    hint: null,
    found: 1,
    total: 2,
    progress: true,
    complete: false,
    icon: null,
    changedAt,
  });
  const OLD = "2026-12-13T09:00:00.000Z";
  const NEWER = "2026-12-13T11:00:00.000Z";
  const READ = "2026-12-13T10:00:00.000Z";
  const muscheln = { ...ringe(OLD), id: "muscheln", label: "Muscheln" };
  const answer = { entries: [ringe(NEWER), muscheln], readAt: READ };

  /** A guest with a figure, the log above and, if wanted, a welcome dialogue and an open RSVP. */
  function logBackend(options: { welcome?: boolean; answered?: boolean; chosen?: boolean } = {}) {
    const dialogue = (id: string, npcName: string) => () => ({
      status: 200,
      body: { id, npcName, lines: ["Hallo!"], portrait: null },
    });
    return fakeBackend({
      "GET /api/session": () => signedIn,
      "GET /api/world": () => ({
        status: 200,
        body: { ...world, welcomeDialogue: options.welcome === true ? "willkommen" : null },
      }),
      "GET /api/avatar": () => ({
        status: 200,
        body: { persons: [person(options.chosen ?? true)] },
      }),
      "GET /api/profile/people": () => ({ status: 200, body: profiles }),
      "GET /api/rsvp": () => ({ status: 200, body: rsvpState(options.answered ?? true) }),
      "GET /api/programme": () => ({ status: 200, body: programme }),
      "GET /api/minigames": () => ({ status: 200, body: { games: [] } }),
      "GET /api/dialogues/willkommen": dialogue("willkommen", "Brautpaar"),
      "GET /api/dialogues/pfarrer": dialogue("pfarrer", "Pfarrer"),
      "GET /api/world/discoveries": () => ({ status: 200, body: answer }),
      "PUT /api/world/discoveries/read": () => ({ status: 204 }),
    });
  }
  const logButton = async () =>
    within(await screen.findByRole("banner")).findByRole("button", { name: /^Entdeckungen/ });
  const theLog = () => screen.queryByRole("dialog", { name: "Entdeckungen" });
  const reads = (calls: { method: string; path: string }[]) =>
    calls.filter((call) => call.method === "GET" && call.path === "/api/world/discoveries");

  it("[GAME-59] the game is paused while the log is open, and goes on once it is closed", async () => {
    logBackend();
    renderAt("/game");
    await screen.findByTestId("game-canvas");
    expect(screen.getByTestId("game-canvas").dataset.paused).toBe("false");
    user.click(await logButton());
    expect(await screen.findByRole("dialog", { name: "Entdeckungen" })).toBeVisible();
    expect(screen.getByTestId("game-canvas").dataset.paused).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(theLog()).toBeNull();
    });
    expect(screen.getByTestId("game-canvas").dataset.paused).toBe("false");
  });

  it("[GAME-59] a page opened over the log hides it, and the log is back when the page closes", async () => {
    logBackend({ answered: false });
    renderAt("/game");
    const bar = await screen.findByRole("banner");
    user.click(await logButton());
    await screen.findByRole("dialog", { name: "Entdeckungen" });
    // The RSVP reminder on the title opens a page over the game.
    user.click(await within(bar).findByRole("button", { name: "Anmeldung offen" }));
    expect(await screen.findByRole("dialog", { name: "Anmeldung" })).toBeVisible();
    expect(theLog()).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(await screen.findByRole("dialog", { name: "Entdeckungen" })).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Anmeldung" })).toBeNull();
  });

  it("[GAME-59] the log takes the place of an open guest or NPC dialogue, which does not come back", async () => {
    logBackend();
    renderAt("/game");
    const stage = await screen.findByTestId("game-canvas");
    const button = await logButton();
    for (const [talk, name] of [
      ["talk to guest", "Ben"],
      ["talk to npc", "Pfarrer"],
    ] as const) {
      user.click(within(stage).getByRole("button", { name: talk }));
      expect(await screen.findByRole("dialog", { name })).toBeVisible();
      user.click(button);
      expect(await screen.findByRole("dialog", { name: "Entdeckungen" })).toBeVisible();
      expect(screen.queryByRole("dialog", { name })).toBeNull();
      fireEvent.keyDown(window, { key: "Escape" });
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
    }
  });

  it("[GAME-59] the log does not open over a page or the confirmation before a minigame", async () => {
    logBackend({ answered: false });
    renderAt("/game");
    const bar = await screen.findByRole("banner");
    const stage = await screen.findByTestId("game-canvas");
    const button = await logButton();
    user.click(within(stage).getByRole("button", { name: "start minigame" }));
    expect(await screen.findByRole("dialog", { name: "Memo" })).toBeVisible();
    user.click(button);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(theLog()).toBeNull();
    user.click(screen.getByRole("button", { name: "Abbrechen" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Memo" })).toBeNull();
    });
    user.click(await within(bar).findByRole("button", { name: "Anmeldung offen" }));
    await screen.findByRole("dialog", { name: "Anmeldung" });
    user.click(button);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(theLog()).toBeNull();
    // Closing the page shows no log either: it was never opened.
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Anmeldung" })).toBeNull();
    });
    expect(theLog()).toBeNull();
  });

  it("[GAME-59] the log is read once the game is shown, again after an answer to a find or a talk, and when it opens", async () => {
    const calls = logBackend({ chosen: false });
    renderAt("/game");
    // Not during the guided first entry.
    await screen.findByRole("heading", { name: "Figur auswählen" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Weiter" })).toBeEnabled();
    });
    expect(reads(calls)).toHaveLength(0);
    user.click(screen.getByRole("button", { name: "Weiter" }));
    user.click(await screen.findByRole("button", { name: "Los geht's" }));
    const stage = await screen.findByTestId("game-canvas");
    await waitFor(() => {
      expect(reads(calls)).toHaveLength(1);
    });
    user.click(within(stage).getByRole("button", { name: "find answered" }));
    await waitFor(() => {
      expect(reads(calls)).toHaveLength(2);
    });
    user.click(await logButton());
    await waitFor(() => {
      expect(reads(calls)).toHaveLength(3);
    });
  });

  it("[GAME-58] a log opened before the first answer shows the diamonds of that answer, not one on every row", async () => {
    const calls = logBackend();
    // The answers of the log wait until the test lets them through.
    const inner = globalThis.fetch;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      path === "/api/world/discoveries" ? gate.then(() => inner(path, init)) : inner(path, init),
    );
    renderAt("/game");
    await screen.findByTestId("game-canvas");
    user.click(await logButton());
    const panel = await screen.findByRole("dialog", { name: "Entdeckungen" });
    release();
    const rows = await within(panel).findAllByTestId("discovery-row");
    expect(rows.map((row) => row.getAttribute("data-new"))).toEqual(["true", "false"]);
    expect(within(panel).getAllByRole("img", { name: "Neu" })).toHaveLength(1);
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
  });

  it("[GAME-57][GAME-59] Info takes the place of an open log, which counts as closed: it is read and does not come back", async () => {
    const calls = logBackend({ welcome: true });
    renderAt("/game");
    const bar = await screen.findByRole("banner");
    await screen.findByTestId("game-canvas");
    user.click(await within(bar).findByRole("button", { name: "Entdeckungen, neu" }));
    const panel = await screen.findByRole("dialog", { name: "Entdeckungen" });
    await within(panel).findAllByTestId("discovery-row");
    user.click(within(bar).getByRole("button", { name: "Info" }));
    expect(await screen.findByRole("dialog", { name: "Brautpaar" })).toBeVisible();
    expect(theLog()).toBeNull();
    // Closed like with ×: the newest change of the log is read.
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT")).toHaveLength(1);
    });
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ upTo: NEWER });
    expect(within(bar).getByRole("button", { name: "Entdeckungen" })).toBeVisible();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(screen.getByTestId("game-canvas").dataset.paused).toBe("false");
  });

  it("[GAME-17][GAME-59] a log opened while the game is still loading keeps the welcome waiting: it opens once the log is closed", async () => {
    canvas.holdEntered = true;
    logBackend({ welcome: true, chosen: false });
    renderAt("/game");
    await screen.findByRole("heading", { name: "Figur auswählen" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Weiter" })).toBeEnabled();
    });
    user.click(screen.getByRole("button", { name: "Weiter" }));
    user.click(await screen.findByRole("button", { name: "Los geht's" }));
    const stage = await screen.findByTestId("game-canvas");
    // The game is still loading: the guest opens the log.
    user.click(await logButton());
    await screen.findByRole("dialog", { name: "Entdeckungen" });
    user.click(within(stage).getByRole("button", { name: "flash over" }));
    // The welcome waits while the log is open.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("dialog", { name: "Brautpaar" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(await screen.findByRole("dialog", { name: "Brautpaar" })).toBeVisible();
    expect(theLog()).toBeNull();
  });

  it("[GAME-17][GAME-59] the log opened over the welcome replaces it, and the welcome does not come back", async () => {
    logBackend({ welcome: true, chosen: false });
    renderAt("/game");
    await screen.findByRole("heading", { name: "Figur auswählen" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Weiter" })).toBeEnabled();
    });
    user.click(screen.getByRole("button", { name: "Weiter" }));
    user.click(await screen.findByRole("button", { name: "Los geht's" }));
    expect(await screen.findByRole("dialog", { name: "Brautpaar" })).toBeVisible();
    user.click(await logButton());
    await screen.findByRole("dialog", { name: "Entdeckungen" });
    expect(screen.queryByRole("dialog", { name: "Brautpaar" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(theLog()).toBeNull();
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
