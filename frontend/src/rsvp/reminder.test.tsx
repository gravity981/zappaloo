// The quiet reminder for an unanswered RSVP (RSVP-27): "Später" is stored, the red «!» on the title in the website's header,
// the start page's card, and the title's shake that stands still with reduced motion. The title in the game's bar is
// tested with the game (game/entry.test.tsx).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { anna, event, fakeBackend, renderAt, signedIn, user } from "../test/backend.tsx";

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
  invitationTitle: "",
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

const title = () => screen.queryByRole("link", { name: "Anmeldung offen" });

describe("the title in the website's header (RSVP-27)", () => {
  it('[RSVP-27] shows a red «!» and leads to the RSVP while it is open and unanswered, on every page, whether or not the guest chose "Später"', async () => {
    for (const later of [false, true]) {
      setup(state({ later }));
      for (const path of ["/", "/programme"]) {
        renderAt(path);
        const link = await screen.findByRole("link", { name: "Anmeldung offen" });
        expect(link).toHaveAttribute("href", "/rsvp");
        expect(link).toHaveTextContent("!");
        expect(link).toHaveClass("site-brand");
        expect(link.closest("header")).toHaveClass("guest-site-head");
        cleanup();
      }
    }
  });

  it("[RSVP-27] is plain text without a link after the answer, after the deadline, with the feature off and for a guest who does not answer", async () => {
    const plain = async () => {
      renderAt("/programme");
      await screen.findByRole("heading", { name: "Programm" });
      // The state is read after the page: wait until the profile link of the bar is there, then check.
      await waitFor(() => {
        expect(screen.getByRole("link", { name: "Profil" })).toBeVisible();
      });
      expect(title()).toBeNull();
      expect(document.querySelector(".guest-site-head div.site-brand")).not.toBeNull();
      expect(document.querySelector(".rsvp-reminder-dot")).toBeNull();
      cleanup();
    };
    for (const rsvp of [
      state({ answered: true }),
      state({ answered: true, later: true }),
      state({ closed: true, deadline: "2020-01-01" }),
    ]) {
      setup(rsvp);
      await plain();
    }
    // The feature off, and a guest without the role "vip" are not asked at all.
    const base = {
      "GET /api/world": () => ({ status: 200, body: null }),
      "GET /api/rsvp": () => ({ status: 200, body: state({}) }),
      "GET /api/programme": () => ({
        status: 200,
        body: { eventDay: false, eventDate: null, items: [] },
      }),
    };
    fakeBackend({
      ...base,
      "GET /api/session": () => signedIn,
      "GET /api/event": () => ({
        status: 200,
        body: { ...event, features: { ...event.features, rsvp: false } },
      }),
    });
    await plain();
    fakeBackend({
      ...base,
      "GET /api/session": () => ({
        status: 200,
        body: { user: { ...anna, roles: ["staff"] }, csrfToken: "csrf-1" },
      }),
    });
    await plain();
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

  it("[RSVP-27] the title shakes every 15 seconds and stands still with reduced motion; the outline is slight", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/styles.css"), "utf8");
    expect(css).toMatch(/\.rsvp-reminder \{[^}]*animation: rsvp-shake 15s infinite;/);
    const reduced =
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.rsvp-reminder \{\s*animation: none;/;
    expect(css).toMatch(reduced);
    expect(css).toMatch(/\.site-brand\.rsvp-reminder \{[^}]*box-shadow: 0 0 0 1px/);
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
