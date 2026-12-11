import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testMinigameManifest } from "../../../backend/src/minigame/build.ts";
import MinigamePreview from "./MinigamePreview.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TOKEN = "11111111-1111-4111-8111-111111111111";
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("the minigame preview page (MG-20)", () => {
  it("[MG-20][MG-04] runs an uploaded game in a frame that is sandboxed without an origin", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          json(
            {
              token: TOKEN,
              manifest: testMinigameManifest(),
              findings: [
                {
                  file: "game/index.html",
                  code: "sdk_script_missing",
                  severity: "warning",
                  detail: "no SDK",
                },
              ],
            },
            201,
          ),
        ),
      ),
    );
    render(<MinigamePreview />);
    expect(screen.getByText("Load a minigame package to run it here.")).toBeInTheDocument();

    const file = new File([new Uint8Array([1])], "game.tar.gz", { type: "application/gzip" });
    fireEvent.change(screen.getByLabelText("Minigame package"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Load package" }));

    const frame = await screen.findByTitle("Testspiel");
    // Only scripts: no allow-same-origin, no forms, no pop-ups, no top navigation.
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("src")).toBe(
      `/__game-preview/api/minigame-files/${TOKEN}/game/index.html`,
    );
    expect(screen.getByText(/sdk_script_missing/)).toBeInTheDocument();
    expect(screen.getByText("Testspiel 1.0.0 · SDK 1")).toBeInTheDocument();
    expect(screen.getByText("No call yet.")).toBeInTheDocument();
  });

  it("[MG-20][MG-15] shows every finding of a refused package and no frame", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          json(
            {
              findings: [
                {
                  file: "manifest.json",
                  code: "manifest_invalid",
                  severity: "error",
                  detail: "id: bad",
                },
                {
                  file: "game/index.html",
                  code: "entrypoint_missing",
                  severity: "error",
                  detail: "gone",
                },
              ],
            },
            422,
          ),
        ),
      ),
    );
    render(<MinigamePreview />);
    const file = new File([new Uint8Array([1])], "game.tar.gz");
    fireEvent.change(screen.getByLabelText("Minigame package"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Load package" }));
    await waitFor(() => {
      expect(screen.getByText(/manifest_invalid/)).toBeInTheDocument();
    });
    expect(screen.getByText(/entrypoint_missing/)).toBeInTheDocument();
    expect(screen.queryByTitle("Testspiel")).toBeNull();
  });
});
