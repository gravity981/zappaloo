// The switch "Meine Figur in der Welt zeigen" in the profile (PRES-16).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Role, User } from "@zappaloo/shared";
import { SessionContext } from "../app/session.ts";
import type { SessionState } from "../app/session.ts";
import { initI18n } from "../i18n/i18n.ts";
import { anna, fakeBackend } from "../test/backend.tsx";
import FigureVisibility from "./FigureVisibility.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function show(roles: Role[]) {
  const session: SessionState = {
    ready: true,
    user: { ...anna, roles } as User,
    csrfToken: "csrf-1",
    login: () => Promise.resolve(undefined),
    logout: () => Promise.resolve(),
    setUser: () => undefined,
    clear: () => undefined,
  };
  render(
    <SessionContext.Provider value={session}>
      <FigureVisibility />
    </SessionContext.Provider>,
  );
}

describe("the switch for the own figure", () => {
  it("[PRES-16] is shown on, and saves when switched, to an account with admin and vip", async () => {
    let visible = true;
    const calls = fakeBackend({
      "GET /api/profile/figure-visibility": () => ({ status: 200, body: { visible } }),
      "PUT /api/profile/figure-visibility": () => {
        visible = false;
        return { status: 200, body: { visible } };
      },
    });
    show(["admin", "vip"]);
    const toggle = await screen.findByRole("switch", { name: "Meine Figur in der Welt zeigen" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(toggle).toHaveAttribute("aria-checked", "false");
    });
    const put = calls.find((call) => call.method === "PUT");
    expect(put?.body).toEqual({ visible: false });
    expect(put?.csrf).toBe("csrf-1");
  });

  it("[PRES-16] is shown to an account with admin or staff, with or without vip", async () => {
    for (const roles of [["admin"], ["staff"], ["staff", "vip"]] as Role[][]) {
      fakeBackend({
        "GET /api/profile/figure-visibility": () => ({ status: 200, body: { visible: true } }),
      });
      const { unmount } = renderOnce(roles);
      expect(
        await screen.findByRole("switch", { name: "Meine Figur in der Welt zeigen" }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("[PRES-16] is not shown to an account without admin and staff, which does not even ask", async () => {
    for (const roles of [["vip"], []] as Role[][]) {
      const calls = fakeBackend({});
      const { container } = renderOnce(roles);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(container).toBeEmptyDOMElement();
      expect(calls).toHaveLength(0);
    }
  });

  it("[PRES-16] says so when the setting could not be saved, and the switch stays", async () => {
    fakeBackend({
      "GET /api/profile/figure-visibility": () => ({ status: 200, body: { visible: true } }),
      "PUT /api/profile/figure-visibility": () => ({
        status: 500,
        body: { error: { code: "x", message: "x" } },
      }),
    });
    show(["admin", "vip"]);
    const toggle = await screen.findByRole("switch");
    fireEvent.click(toggle);
    expect(await screen.findByRole("alert")).toHaveTextContent("nicht gespeichert");
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  it("[PRES-16] the switch names its explanation and waits while it saves, so a second tap sends nothing", async () => {
    let answer: (response: Response) => void = () => undefined;
    const puts: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((path: string, init?: RequestInit) => {
        if (init?.method === "PUT") {
          puts.push(JSON.parse(init.body as string));
          return new Promise<Response>((resolve) => {
            answer = resolve;
          });
        }
        if (path === "/api/profile/figure-visibility")
          return Promise.resolve(Response.json({ visible: true }));
        return Promise.resolve(new Response(null, { status: 404 }));
      }),
    );
    show(["admin"]);
    const toggle = await screen.findByRole("switch", { name: "Meine Figur in der Welt zeigen" });
    expect(toggle).toHaveAccessibleDescription(/Andere Gäste sehen deine Figur nicht/);
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(toggle).toBeDisabled();
    });
    expect(toggle).toHaveAttribute("aria-busy", "true");
    fireEvent.click(toggle);
    expect(puts).toEqual([{ visible: false }]);
    answer(Response.json({ visible: false }));
    await waitFor(() => {
      expect(toggle).toHaveAttribute("aria-checked", "false");
    });
    expect(toggle).toBeEnabled();
  });

  it("[PRES-16] says so when the setting could not be read, instead of showing nothing", async () => {
    fakeBackend({
      "GET /api/profile/figure-visibility": () => ({
        status: 500,
        body: { error: { code: "x", message: "x" } },
      }),
    });
    show(["staff"]);
    expect(await screen.findByRole("alert")).toHaveTextContent("nicht geladen");
    expect(screen.queryByRole("switch")).toBeNull();
  });
});

function renderOnce(roles: Role[]) {
  const session = {
    ready: true,
    user: { ...anna, roles } as User,
    csrfToken: "csrf-1",
  } as SessionState;
  return render(
    <SessionContext.Provider value={session}>
      <FigureVisibility />
    </SessionContext.Provider>,
  );
}
