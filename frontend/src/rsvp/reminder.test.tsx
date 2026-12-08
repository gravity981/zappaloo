// The quiet reminder for an unanswered RSVP (RSVP-27): "Später" is stored, the badge in the website's top bar, the start
// page's card, and the badge's wiggle that stands still with reduced motion. The badge in the game's bar is tested with the game
// (game/entry.test.tsx).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { fakeBackend, renderAt, signedIn, user } from "../test/backend.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const programItem = {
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
};
const answer = {
  attendingItemIds: [1],
  declinedItemIds: [],
  menuId: null,
  allergies: null,
  remarks: null,
  songWish: null,
  answeredAt: "2027-01-01T10:00:00.000Z",
};
const state = (options: {
  answered?: boolean;
  later?: boolean;
  closed?: boolean;
  deadline?: string | null;
}) => ({
  name: "Anna",
  deadline: options.deadline ?? null,
  closed: options.closed ?? false,
  songEnabled: false,
  perItem: false,
  personType: "adult",
  companionApproval: false,
  contact: "",
  later: options.later ?? false,
  programItems: [programItem],
  menus: [],
  answer: options.answered ? answer : null,
  companions: [],
});

function setup(rsvp: ReturnType<typeof state>) {
  return fakeBackend({
    "GET /api/session": () => signedIn,
    "GET /api/world": () => ({ status: 200, body: null }),
    "GET /api/rsvp": () => ({ status: 200, body: rsvp }),
    "GET /api/programme": () => ({
      status: 200,
      body: { eventDay: false, eventDate: null, items: [] },
    }),
    "PUT /api/rsvp/later": () => ({ status: 204 }),
  });
}

const badge = () => screen.queryByRole("link", { name: "Anmeldung offen" });

describe("the badge in the website's top bar (RSVP-27)", () => {
  it('[RSVP-27] shows after "Später" while the RSVP is open and unanswered, on every page, and a tap opens the RSVP', async () => {
    setup(state({ later: true }));
    for (const path of ["/", "/programme"]) {
      renderAt(path);
      const link = await screen.findByRole("link", { name: "Anmeldung offen" });
      expect(link).toHaveAttribute("href", "/rsvp");
      expect(link).toHaveTextContent("1");
      expect(link.closest("header")).toHaveClass("guest-site-head");
      cleanup();
    }
  });

  it('[RSVP-27] is not there without "Später", after the answer, or after the deadline', async () => {
    for (const rsvp of [
      state({}),
      state({ answered: true }),
      state({ answered: true, later: true }),
      state({ later: true, closed: true, deadline: "2020-01-01" }),
    ]) {
      setup(rsvp);
      renderAt("/programme");
      await screen.findByRole("heading", { name: "Programm" });
      // The state is read after the page: wait until the profile link of the bar is there, then check.
      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Profil" })).toBeVisible();
      });
      expect(badge()).toBeNull();
      cleanup();
    }
  });

  it('[RSVP-27] "Später" in the wizard is stored through the API and leads to the start', async () => {
    const calls = setup(state({}));
    renderAt("/rsvp");
    user.click(await screen.findByRole("button", { name: "Später" }));
    await waitFor(() => {
      expect(calls).toContainEqual(
        expect.objectContaining({ method: "PUT", path: "/api/rsvp/later", csrf: "csrf-1" }),
      );
    });
    expect(await screen.findByText("Willkommen!")).toBeVisible();
  });

  it("[RSVP-27] the wiggle runs every 30 seconds and stands still with reduced motion", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/styles.css"), "utf8");
    expect(css).toMatch(/\.rsvp-reminder \{[^}]*animation: rsvp-shake 30s infinite;/);
    const reduced =
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.rsvp-reminder \{\s*animation: none;/;
    expect(css).toMatch(reduced);
  });
});

describe("the start page's card «Deine Anmeldung» (RSVP-27)", () => {
  it('[RSVP-27] asks for the answer with the tag «Offen» and the deadline, for every unanswered guest, whether or not they chose "Später"', async () => {
    for (const later of [false, true]) {
      setup(state({ later, deadline: "2027-05-01" }));
      renderAt("/");
      const card = await screen.findByTestId("rsvp-reminder-card");
      expect(within(card).getByText("Offen")).toBeVisible();
      expect(card).toHaveTextContent("Wir freuen uns auf deine Antwort bis 1. Mai 2027.");
      expect(within(card).getByRole("link", { name: "Jetzt anmelden" })).toHaveAttribute(
        "href",
        "/rsvp",
      );
      cleanup();
    }
  });

  it("[RSVP-27] has no deadline line without a deadline, and is gone after the answer or the deadline", async () => {
    setup(state({}));
    renderAt("/");
    expect(await screen.findByTestId("rsvp-reminder-card")).toHaveTextContent(
      "Du hast noch nicht geantwortet. Wir freuen uns auf deine Antwort.",
    );
    cleanup();
    for (const rsvp of [
      state({ answered: true }),
      state({ closed: true, deadline: "2020-01-01" }),
    ]) {
      setup(rsvp);
      renderAt("/");
      await screen.findByText("Deine Anmeldung");
      expect(screen.queryByTestId("rsvp-reminder-card")).toBeNull();
      expect(screen.queryByRole("link", { name: "Jetzt anmelden" })).toBeNull();
      cleanup();
    }
  });
});
