// The avatar editor (AVA-01, AVA-02; UX mock onboard-avatar): the kind first, then a figure of that kind; "Zufällig"
// within the kind; a tab per person; "Fertig" waits until every person has a figure.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { WORLD_ATLAS_INDEX, type AvatarFigure } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import { anna, fakeBackend, renderAt, user } from "../test/backend.tsx";
import { drawFigure } from "./draw.ts";
import { resetFigureArt } from "./figure-art.ts";

beforeAll(async () => {
  await initI18n();
});
beforeEach(() => {
  resetFigureArt();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const signedIn = { status: 200, body: { user: anna, csrfToken: "csrf-1" } };

const figures: AvatarFigure[] = [
  { id: "wedding-guest", label: "Gast", type: "female" },
  { id: "male-guest", type: "male" },
  { id: "tante", label: "Tante", type: "female" },
  { id: "kid", label: "Kind", type: "child" },
];

/** The world the pictures come from: its atlas index names each figure's frames and where they lie (MAP-30). */
const world = {
  version: "w1",
  name: "Testwelt",
  startMap: "kirche",
  tileWidth: 64,
  tileHeight: 32,
  maps: ["kirche"],
  figures: figures.map((figure) => ({
    id: figure.id,
    type: figure.type,
    tier: "tier1",
    metadata: `${figure.id}/metadata.json`,
  })),
  actions: [],
};
const directions = ["south", "west", "east", "north"];
/** One atlas page with every frame of every figure: a row per figure, standing poses first, then the walk. */
const ATLAS_PAGE = "atlas/v2/figures-1.png";
const atlasIndex = (() => {
  const pictures: Record<
    string,
    { atlas: string; x: number; y: number; width: number; height: number }
  > = {};
  const lists: Record<string, unknown> = {};
  figures.forEach((figure, row) => {
    const folder = `avatar/${figure.id}`;
    const standing = Object.fromEntries(
      directions.map((d) => [d, `${folder}/Idle/rotations/${d}.png`]),
    );
    const walk = Object.fromEntries(
      directions.map((d) => [d, [`${folder}/walk/${d}/0.png`, `${folder}/walk/${d}/1.png`]]),
    );
    const paths = [...Object.values(standing), ...Object.values(walk).flat()];
    paths.forEach((path, column) => {
      pictures[path] = {
        atlas: ATLAS_PAGE,
        x: 1 + column * 18,
        y: 1 + row * 18,
        width: 16,
        height: 16,
      };
    });
    lists[figure.id] = { size: { width: 16, height: 16 }, standing, walk };
  });
  return {
    atlases: [{ file: ATLAS_PAGE, width: 12 * 18, height: figures.length * 18 }],
    pictures,
    figures: lists,
  };
})();

interface Person {
  id: string;
  name: string;
  figure: string | null;
  chosen: boolean;
  figures: AvatarFigure[];
}

const guest: Person = {
  id: "me",
  name: "Anna",
  figure: "wedding-guest",
  chosen: false,
  figures,
};

describe("the avatar editor (AVA-01, AVA-02)", () => {
  it("[AVA-01] the help text stands right under the title «Figur auswählen»", async () => {
    setup([guest]);
    renderAt("/avatar");
    const hint = await screen.findByText(
      "Wähle die Figur aus, die dich in der Erlebniswelt repräsentiert.",
    );
    const title = screen.getByRole("heading", { name: "Figur auswählen" });
    // The editor follows the title, and the hint is its first line (story 6.5e).
    expect(title.nextElementSibling?.firstElementChild).toBe(hint);
  });

  it("[AVA-01] offers only the kinds that have a figure the person may choose, and no figures before a kind is chosen", async () => {
    setup([guest]);
    renderAt("/avatar");
    const kinds = await screen.findByRole("group", { name: "Art der Figur" });
    expect(
      within(kinds)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Mann", "Frau", "Kind"]);
    // «Andere» has no figure in this world; nothing is chosen yet.
    expect(screen.queryByRole("group", { name: "Figur" })).toBeNull();
    expect(screen.getByText("Wähle zuerst die Art der Figur.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Fertig" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Zufällig" })).toBeDisabled();
  });

  it("[AVA-01][AVA-02] choosing a kind stores a figure of that kind at once, shows only the figures of the kind, and enables the next step", async () => {
    setup([guest]);
    renderAt("/avatar");
    user.click(await screen.findByRole("button", { name: "Kind" }));
    await waitFor(() => {
      expect(screen.getByRole("group", { name: "Figur" })).toBeVisible();
    });
    const put = lastPut();
    expect(put.body).toEqual({ figure: "kid" });
    expect(put.csrf).toBe("csrf-1");
    expect(screen.getByRole("button", { name: "Fertig" })).toBeEnabled();
    const grid = screen.getByRole("group", { name: "Figur" });
    expect(within(grid).getAllByRole("button")).toHaveLength(1);
  });

  it("[AVA-01] «Zufällig» draws again only within the kind, and is off when the kind has one figure", () => {
    expect(drawFigure(figures, "female", "wedding-guest", () => 0)).toBe("tante");
    expect(drawFigure(figures, "female", "tante", () => 0)).toBe("wedding-guest");
    expect(drawFigure(figures, "female", null, () => 0.99)).toBe("tante");
    // A kind with one figure draws that figure; a kind without figures draws none.
    expect(drawFigure(figures, "child", "kid", () => 0)).toBe("kid");
    expect(drawFigure(figures, "other", null, () => 0)).toBeUndefined();
  });

  it("[AVA-01][PRES-07] a tab per approved companion; the next step waits until every person has a figure", async () => {
    const mia: Person = {
      id: "7",
      name: "Mia",
      figure: "wedding-guest",
      chosen: false,
      figures,
    };
    setup([{ ...guest, chosen: true, figure: "male-guest" }, mia]);
    renderAt("/avatar");
    const tabs = await screen.findByRole("group", { name: "Personen" });
    expect(
      within(tabs)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Anna ✓", "Mia"]);
    // Anna has a figure, Mia has not: the next step waits.
    expect(screen.getByRole("button", { name: "Fertig" })).toBeDisabled();
    expect(screen.getByText(/Wähle für jede Person eine Figur/)).toBeVisible();
    user.click(within(tabs).getByRole("button", { name: "Mia" }));
    user.click(await screen.findByRole("button", { name: "Frau" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Fertig" })).toBeEnabled();
    });
    expect(lastPut().path).toBe("/api/avatar/7");
  });

  it("[AVA-02] a person who already chose shows the chosen figure's kind and grid at once", async () => {
    setup([{ ...guest, chosen: true, figure: "tante" }]);
    renderAt("/avatar");
    const grid = await screen.findByRole("group", { name: "Figur" });
    expect(
      within(grid)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Gast", "Tante"]);
    expect(within(grid).getByRole("button", { name: "Tante" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Zufällig" })).toBeEnabled();
  });

  it("[AVA-05] the grid shows the pictures without names; a figure's label is its tooltip and its accessible name", async () => {
    setup([{ ...guest, chosen: true, figure: "tante" }]);
    renderAt("/avatar");
    const grid = await screen.findByRole("group", { name: "Figur" });
    const buttons = within(grid).getAllByRole("button");
    // No text under the pictures: a button holds only its picture.
    for (const button of buttons) expect(button).toHaveTextContent(/^$/);
    const tante = within(grid).getByRole("button", { name: "Tante" });
    expect(tante).toHaveAttribute("title", "Tante");
    expect(within(grid).getByRole("button", { name: "Gast" })).toHaveAttribute("title", "Gast");
  });

  it("[AVA-05] the chosen figure's label stands under the preview, follows the choice, and is empty for a figure without one", async () => {
    setup([{ ...guest, chosen: true, figure: "tante" }]);
    renderAt("/avatar");
    const grid = await screen.findByRole("group", { name: "Figur" });
    const name = screen.getByTestId("figure-name");
    await waitFor(() => {
      expect(name).toHaveTextContent("Tante");
    });

    user.click(within(grid).getByRole("button", { name: "Gast" }));
    await waitFor(() => {
      expect(screen.getByTestId("figure-name")).toHaveTextContent("Gast");
    });

    // «Mann» has one figure, and it has no label: no name, no tooltip, and "ohne Name" for screen readers.
    user.click(screen.getByRole("button", { name: "Mann" }));
    await waitFor(() => {
      expect(lastPut().body).toEqual({ figure: "male-guest" });
    });
    await waitFor(() => {
      expect(screen.getByTestId("figure-name")).toHaveTextContent(/^$/);
    });
    const unnamed = within(screen.getByRole("group", { name: "Figur" })).getByRole("button");
    expect(unnamed).not.toHaveAttribute("title");
    expect(unnamed).toHaveAccessibleName("ohne Name");
  });

  it("[MAP-30] the grid shows each figure's standing frame as its rectangle of the atlas page, from one index", async () => {
    const calls = setup([{ ...guest, chosen: true, figure: "tante" }]);
    renderAt("/avatar");
    const grid = await screen.findByRole("group", { name: "Figur" });
    const sprite = within(grid)
      .getByRole("button", { name: "Tante" })
      .querySelector<HTMLElement>(".figure-sprite");
    // Tante is the third figure: row 2 of the page, her standing pose to the south in column 0; scale 3 (16 px → 48 px).
    expect(sprite?.style.backgroundImage).toBe(`url("/api/world/w1/${ATLAS_PAGE}")`);
    expect(sprite?.style.backgroundPosition).toBe("-3px -111px");
    expect(sprite?.style.backgroundSize).toBe(`${String(12 * 18 * 3)}px ${String(4 * 18 * 3)}px`);
    expect([sprite?.style.width, sprite?.style.height]).toEqual(["48px", "48px"]);
    // No metadata file and no single frame is fetched.
    expect(calls.filter((call) => call.path.includes("/avatar/"))).toEqual([]);
  });
});

// --- A backend that follows the PUT calls of the editor ---

interface Put {
  path: string;
  body: unknown;
  csrf: string | null;
}
let puts: Put[] = [];
const lastPut = (): Put => {
  const last = puts.at(-1);
  if (!last) throw new Error("no PUT was sent");
  return last;
};

/** The persons as the avatar API answers them; a PUT applies the choice and answers with the new state. */
function setup(persons: Person[]) {
  puts = [];
  const state = persons.map((person) => ({ ...person }));
  const handlers: Record<string, () => { status: number; body?: unknown }> = {
    "GET /api/session": () => signedIn,
    "GET /api/avatar": () => ({ status: 200, body: { persons: state } }),
    "GET /api/world": () => ({ status: 200, body: world }),
  };
  handlers[`GET /api/world/w1/${WORLD_ATLAS_INDEX}`] = () => ({ status: 200, body: atlasIndex });
  const calls = fakeBackend(handlers);
  // The fake backend matches exact paths: each person's PUT is registered.
  for (const person of state) {
    handlers[`PUT /api/avatar/${person.id}`] = () => {
      const call = calls.filter((item) => item.method === "PUT").at(-1);
      puts.push({ path: call?.path ?? "", body: call?.body, csrf: call?.csrf ?? null });
      person.figure = (call?.body as { figure: string } | undefined)?.figure ?? null;
      person.chosen = true;
      return { status: 200, body: { persons: state } };
    };
  }
  return calls;
}
