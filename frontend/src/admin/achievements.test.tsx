// The admin page "Erfolge" (ACH-06; UX mock admin-achievements, variants "Liste", "Neuer Erfolg", "Erfolg bearbeiten").
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { anna, fakeBackend, hold, renderAt, user } from "../test/backend.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const admin = { ...anna, id: 9, username: "lea", displayName: "Lea", roles: ["admin"] };
const asAdmin = () => ({ status: 200, body: { user: admin, csrfToken: "csrf-9" } });

const rings = {
  id: "collectibles:ringe",
  title: "Eheringe",
  text: "Du hast alle gefunden.",
  hint: null,
  picture: "/api/achievements/collectibles%3Aringe/icon?v=1",
  trigger: { kind: "collectibles", target: "ringe" },
  triggerLabel: "Ringe",
  missing: false,
  unlocked: 12,
};
const stars = {
  id: "s",
  title: "Sternengucker",
  text: null,
  hint: null,
  picture: null,
  trigger: { kind: "collectibles", target: "sterne" },
  triggerLabel: "sterne",
  missing: true,
  unlocked: 0,
};
const triggers = [
  {
    kind: "collectibles",
    target: "ringe",
    label: "Ringe",
    takenBy: { id: rings.id, title: rings.title },
  },
  { kind: "collectibles", target: "muscheln", label: "Muscheln", takenBy: null },
  {
    kind: "collectibles",
    target: "perlen",
    label: "Perlen",
    takenBy: { id: "p", title: "Perlentaucher" },
  },
  { kind: "quest", target: "q-1", label: "Die Ringe", takenBy: null },
];
const list = (achievements: unknown[]) => () => ({ status: 200, body: { achievements, triggers } });

describe("admin › Erfolge", () => {
  it("[ACH-06] lists the achievements in order with their trigger and unlocks, and marks one whose trigger is missing", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([rings, stars]),
    });
    renderAt("/admin/achievements");
    expect(await screen.findByRole("button", { name: "Eheringe bearbeiten" })).toBeVisible();
    expect(screen.getByText(/Sammelobjekte vollständig: Ringe/)).toBeVisible();
    expect(screen.getByText(/von 12 Gästen freigeschaltet/)).toBeVisible();
    expect(screen.getByText("Auslöser fehlt")).toBeVisible();
    expect(screen.getByRole("link", { name: "Erfolge" })).toBeVisible();
  });

  it("[ACH-06] says so when there is no achievement yet", async () => {
    fakeBackend({ "GET /api/session": asAdmin, "GET /api/admin/achievements": list([]) });
    renderAt("/admin/achievements");
    expect(await screen.findByText(/Noch kein Erfolg/)).toBeVisible();
  });

  it("[ACH-06] the arrows send the new order", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([rings, stars]),
      "PUT /api/admin/achievements/order": list([stars, rings]),
    });
    renderAt("/admin/achievements");
    user.click(await screen.findByRole("button", { name: "Eheringe nach unten" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ ids: ["s", rings.id] });
    });
    expect(calls.find((call) => call.method === "PUT")?.csrf).toBe("csrf-9");
  });

  it("[ACH-06] a new achievement needs an icon and a trigger; a set of another achievement is not offered; the picture goes as Base64", async () => {
    const made = { ...rings, id: "neu", title: "Muschelsammler" };
    const created = { achievements: [made], triggers, id: "neu" };
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([]),
      "POST /api/admin/achievements": () => ({ status: 200, body: created }),
    });
    renderAt("/admin/achievements");
    user.click(await screen.findByRole("button", { name: "Erfolg hinzufügen" }));
    expect(await screen.findByRole("heading", { name: "Neuer Erfolg" })).toBeVisible();
    const trigger = screen.getByRole("combobox", { name: /Auslöser/ });
    expect(within(trigger).getByRole("option", { name: /Muscheln/ })).toBeEnabled();
    expect(
      within(trigger).getByRole("option", { name: /Ringe.*schon bei «Eheringe»/ }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Titel/), { target: { value: "Muschelsammler" } });
    // A quest is offered next to the sets, with its own wording (story 6.4d.3).
    expect(
      within(trigger).getByRole("option", { name: "Quest abgeschlossen: Die Ringe" }),
    ).toBeEnabled();
    fireEvent.change(trigger, { target: { value: "collectibles:muscheln" } });
    // Without a picture nothing is sent.
    user.click(screen.getByRole("button", { name: "Erfolg anlegen" }));
    expect(await screen.findByText("Ein Erfolg braucht ein Icon.")).toBeVisible();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "icon.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText("Icon (PNG)"), { target: { files: [png] } });
    await waitFor(() => {
      expect(
        screen
          .getByRole("button", { name: "Erfolg anlegen" })
          .closest("form")
          ?.querySelector("img"),
      ).not.toBeNull();
    });
    user.click(screen.getByRole("button", { name: "Erfolg anlegen" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "POST")?.body).toEqual({
        title: "Muschelsammler",
        text: null,
        hint: null,
        trigger: { kind: "collectibles", target: "muscheln" },
        icon: "iVBORw==",
      });
    });
    // After saving, the editor of the new achievement stays open.
    expect(await screen.findByRole("heading", { name: "Muschelsammler" })).toBeVisible();
  });

  it("[ACH-06] editing keeps the picture unless a new one is chosen, and shows the server's refusal in words", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([rings]),
      "PUT /api/admin/achievements/collectibles%3Aringe": () => ({
        status: 409,
        body: { error: { code: "achievement_trigger_taken", message: "taken" } },
      }),
    });
    renderAt("/admin/achievements");
    user.click(await screen.findByRole("button", { name: "Eheringe bearbeiten" }));
    fireEvent.change(await screen.findByLabelText(/^Hinweis/), { target: { value: "Im Garten" } });
    user.click(screen.getByRole("button", { name: "Speichern" }));
    expect(
      await screen.findByText("Dieser Auslöser schaltet schon einen anderen Erfolg frei."),
    ).toBeVisible();
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({
      title: "Eheringe",
      text: "Du hast alle gefunden.",
      hint: "Im Garten",
      trigger: { kind: "collectibles", target: "ringe" },
    });
  });

  it("[ACH-06] an achievement whose set is gone is explained, and its own trigger stays selected", async () => {
    fakeBackend({ "GET /api/session": asAdmin, "GET /api/admin/achievements": list([stars]) });
    renderAt("/admin/achievements");
    user.click(await screen.findByRole("button", { name: "Sternengucker bearbeiten" }));
    expect(await screen.findByText("Der Auslöser fehlt.")).toBeVisible();
    expect(screen.getByRole("combobox", { name: /Auslöser/ })).toHaveValue("collectibles:sterne");
  });

  it("[ACH-06] an achievement without a trigger is marked in the list and in the editor, and saves with trigger null (story 6.5f)", async () => {
    const bare = { ...rings, id: "b", title: "Ohne Auslöser", trigger: null, triggerLabel: null };
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([bare]),
      "PUT /api/admin/achievements/b": () => ({
        status: 200,
        body: { achievements: [bare], triggers },
      }),
    });
    renderAt("/admin/achievements");
    const row = await screen.findByRole("button", { name: "Ohne Auslöser bearbeiten" });
    expect(within(row).getByText("Kein Auslöser")).toBeVisible();
    user.click(row);
    const trigger = await screen.findByRole("combobox", { name: /Auslöser/ });
    expect(trigger).toHaveValue("");
    expect(within(trigger).getByRole("option", { name: "– kein Auslöser –" })).toBeVisible();
    expect(screen.getByText("Kein Auslöser")).toBeVisible();
    expect(screen.getByText(/nie freigeschaltet und Gäste sehen ihn nicht/)).toBeVisible();
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({ trigger: null });
    });
    // Picking a trigger removes the warning.
    fireEvent.change(trigger, { target: { value: "collectibles:muscheln" } });
    expect(screen.queryByText("Kein Auslöser")).toBeNull();
  });

  it("[ACH-06] holding «Erfolg löschen» deletes the achievement and returns to the list", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([rings]),
      "DELETE /api/admin/achievements/collectibles%3Aringe": list([]),
    });
    renderAt("/admin/achievements");
    user.click(await screen.findByRole("button", { name: "Eheringe bearbeiten" }));
    user.click(await screen.findByRole("button", { name: "Erfolg löschen" }));
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    hold(screen.getByRole("button", { name: "Erfolg löschen" }));
    expect(await screen.findByText(/Noch kein Erfolg/)).toBeVisible();
  });
});

describe("admin › Erfolge › minigames (ACH-07)", () => {
  const puzzle = { game: "Hochzeitspuzzle", variantLabel: "Schwierigkeit" };
  const minigameTriggers = [
    {
      kind: "minigame",
      target: "puzzle:variant:leicht",
      label: "Hochzeitspuzzle",
      takenBy: null,
      minigame: { ...puzzle, goal: "variant", variant: "Leicht" },
    },
    {
      kind: "minigame",
      target: "puzzle:any",
      label: "Hochzeitspuzzle",
      takenBy: { id: "p", title: "Einsteiger" },
      minigame: { ...puzzle, goal: "any", variant: null },
    },
    {
      kind: "minigame",
      target: "puzzle:all",
      label: "Hochzeitspuzzle",
      takenBy: null,
      minigame: { ...puzzle, goal: "all", variant: null },
    },
    {
      kind: "minigame",
      target: "raetsel:variant:",
      label: "Brauträtsel",
      takenBy: null,
      minigame: { game: "Brauträtsel", goal: "completed", variant: null, variantLabel: null },
    },
  ];
  const pro = {
    ...rings,
    id: "pro",
    title: "Puzzleprofi",
    trigger: { kind: "minigame", target: "puzzle:variant:schwer" },
    triggerLabel: "Hochzeitspuzzle",
    triggerMinigame: { ...puzzle, goal: "variant", variant: "Schwer" },
    unlocked: 3,
  };
  const gone = {
    ...pro,
    id: "gone",
    title: "Alter Profi",
    trigger: { kind: "minigame", target: "alt:any" },
    triggerLabel: "alt:any",
    triggerMinigame: null,
    missing: true,
  };
  const minigameList = (achievements: unknown[]) => () => ({
    status: 200,
    body: { achievements, triggers: minigameTriggers },
  });

  it("[ACH-07][ACH-06] the list names the game and the variant; the select offers each variant, any and all, and a game without variants once", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": minigameList([pro]),
    });
    renderAt("/admin/achievements");
    expect(
      await screen.findByText(/Minispiel geschafft: Hochzeitspuzzle \(Schwierigkeit: Schwer\)/),
    ).toBeVisible();
    user.click(screen.getByRole("button", { name: "Erfolg hinzufügen" }));
    const trigger = await screen.findByRole("combobox", { name: /Auslöser/ });
    const options = within(trigger)
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(options).toEqual([
      "– kein Auslöser –",
      "Minispiel geschafft: Hochzeitspuzzle (Schwierigkeit: Leicht)",
      "Minispiel geschafft: Hochzeitspuzzle (Schwierigkeit: beliebig) (schon bei «Einsteiger»)",
      "Minispiel geschafft: Hochzeitspuzzle (Schwierigkeit: alle)",
      "Minispiel geschafft: Brauträtsel",
      // A number of guests met is always on offer (ACH-08).
      "Gäste kennengelernt",
    ]);
    expect(within(trigger).getByRole("option", { name: /beliebig/ })).toBeDisabled();
  });

  it("[ACH-07][ACH-06] an achievement whose game or variant is gone is explained, and its own trigger stays selected", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": minigameList([gone]),
    });
    renderAt("/admin/achievements");
    expect(await screen.findByText("Auslöser fehlt")).toBeVisible();
    user.click(screen.getByRole("button", { name: "Alter Profi bearbeiten" }));
    expect(await screen.findByText(/nicht mehr importiert/)).toBeVisible();
    const trigger = screen.getByRole("combobox", { name: /Auslöser/ });
    expect(trigger).toHaveValue("minigame:alt:any");
    expect(
      within(trigger).getByRole("option", { name: "Minispiel geschafft: alt:any (fehlt)" }),
    ).toBeVisible();
  });
});

describe("admin › Erfolge › Gäste kennengelernt (ACH-08, ACH-09)", () => {
  const social = {
    id: "g",
    title: "Gesellig",
    text: null,
    hint: "Sprich mit anderen Gästen.",
    picture: "/api/achievements/g/icon?v=1",
    trigger: { kind: "guests", target: "10" },
    triggerLabel: "10",
    missing: false,
    unlocked: 2,
  };
  const people = [
    { id: 4, name: "Erika Huber", username: "erika", count: 14 },
    { id: 5, name: "Lea Graf", username: "lea", count: 3 },
  ];

  it("[ACH-08][ACH-06] the trigger «Gäste kennengelernt» takes a number, 10 by default, and is named with it in the list", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([social]),
      "GET /api/admin/achievements/guests-met": () => ({ status: 200, body: { people: [] } }),
      "PUT /api/admin/achievements/g": () => ({
        status: 200,
        body: {
          achievements: [
            { ...social, trigger: { kind: "guests", target: "25" }, triggerLabel: "25" },
          ],
          triggers,
        },
      }),
    });
    renderAt("/admin/achievements");
    expect(await screen.findByText(/Gäste kennengelernt: 10/)).toBeVisible();
    user.click(screen.getByRole("button", { name: "Gesellig bearbeiten" }));
    const trigger = await screen.findByRole("combobox", { name: /Auslöser/ });
    expect(trigger).toHaveValue("guests");
    const count = screen.getByRole("spinbutton", { name: /^Anzahl Gäste/ });
    expect(count).toHaveValue(10);
    // A number outside 1 to 100 is not sent: the field itself refuses it, as the browser shows.
    fireEvent.change(count, { target: { value: "0" } });
    expect(count).toBeInvalid();
    user.click(screen.getByRole("button", { name: "Speichern" }));
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    // Leading zeros, which the field accepts, are read as the number (sent as "25", not refused).
    fireEvent.change(count, { target: { value: "025" } });
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({
        trigger: { kind: "guests", target: "25" },
      });
    });
    // Another trigger hides the number.
    fireEvent.change(trigger, { target: { value: "" } });
    expect(screen.queryByRole("spinbutton", { name: /^Anzahl Gäste/ })).toBeNull();
  });

  it("[ACH-08] a new achievement shows the number at 10 once «Gäste kennengelernt» is chosen", async () => {
    fakeBackend({ "GET /api/session": asAdmin, "GET /api/admin/achievements": list([]) });
    renderAt("/admin/achievements");
    user.click(await screen.findByRole("button", { name: "Erfolg hinzufügen" }));
    const trigger = await screen.findByRole("combobox", { name: /Auslöser/ });
    expect(screen.queryByRole("spinbutton", { name: /^Anzahl Gäste/ })).toBeNull();
    fireEvent.change(trigger, { target: { value: "guests" } });
    expect(screen.getByRole("spinbutton", { name: /^Anzahl Gäste/ })).toHaveValue(10);
  });

  it("[ACH-09] the admin picks a person with their number of guests and holds Zurücksetzen", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([social]),
      "GET /api/admin/achievements/guests-met": () => ({ status: 200, body: { people } }),
      "DELETE /api/admin/achievements/guests-met/4": () => ({
        status: 200,
        body: { people: people.slice(1) },
      }),
    });
    renderAt("/admin/achievements");
    const card = await screen.findByRole("region", { name: "Gäste kennengelernt zurücksetzen" });
    const choose = within(card).getByRole("combobox", { name: "Person wählen" });
    expect(
      within(choose)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Person wählen", "Erika Huber (14 Gäste)", "Lea Graf (3 Gäste)"]);
    const reset = within(card).getByRole("button", { name: "Zurücksetzen" });
    expect(reset).toBeDisabled();
    fireEvent.change(choose, { target: { value: "4" } });
    hold(reset);
    expect(
      await within(card).findByText(
        "Die kennengelernten Gäste von Erika Huber wurden zurückgesetzt.",
      ),
    ).toBeVisible();
    expect(calls.find((call) => call.method === "DELETE")?.csrf).toBe("csrf-9");
    expect(
      within(choose)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Person wählen", "Lea Graf (3 Gäste)"]);
  });

  it("[ACH-09] there is no reset without an achievement «Gäste kennengelernt»", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/achievements": list([rings]),
    });
    renderAt("/admin/achievements");
    expect(await screen.findByRole("button", { name: "Eheringe bearbeiten" })).toBeVisible();
    expect(screen.queryByText("Gäste kennengelernt zurücksetzen")).toBeNull();
    expect(calls.some((call) => call.path.includes("guests-met"))).toBe(false);
  });
});
