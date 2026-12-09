// The guest dialogue of the game (PRES-10, story 6.4h): a guest's profile in the box of an NPC dialogue.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { GuestFigure } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import GuestDialogue from "./GuestDialogue.tsx";

beforeAll(async () => {
  await initI18n();
});

const guest = (changes: Partial<GuestFigure> = {}): GuestFigure => ({
  id: "u7",
  name: "Erika Huber",
  figure: "f1",
  greeting: "Hi, schön dich kennenzulernen!",
  badge: "Freunde Braut",
  line: "WG-Gspänli aus Bern",
  photo: 3,
  ...changes,
});

const settled = () =>
  waitFor(() => {
    expect(screen.getByTestId("guest-dialogue")).toHaveAttribute("data-settled", "true");
  });

describe("the guest dialogue", () => {
  it("[PRES-10] shows the large photo, the name, the badge, the greeting and the line, as a dialog named after the guest", () => {
    render(<GuestDialogue guest={guest()} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: "Erika Huber" });
    expect(dialog).toHaveTextContent("Freunde Braut");
    expect(dialog).toHaveTextContent("Hi, schön dich kennenzulernen!");
    expect(dialog).toHaveTextContent("WG-Gspänli aus Bern");
    expect(dialog.querySelector("img")).toHaveAttribute("src", "/api/world/guests/u7/photo?v=3");
  });

  it("[PRES-10] its layer carries the class that turns off the tap highlight and the text selection", () => {
    render(<GuestDialogue guest={guest()} onClose={vi.fn()} />);
    expect(screen.getByTestId("guest-dialogue-layer")).toHaveClass("game-tap-layer");
  });

  it("[PRES-10] shows the initials without a photo, and «Hallo 🙂» without a greeting", () => {
    render(
      <GuestDialogue
        guest={guest({ photo: null, greeting: null, badge: null, line: null })}
        onClose={vi.fn()}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Erika Huber" });
    expect(dialog.querySelector("img")).toBeNull();
    expect(dialog).toHaveTextContent("EH");
    expect(dialog).toHaveTextContent("Hallo 🙂");
  });

  it("[PRES-10] a tap anywhere closes it, but not the tap that opened it", async () => {
    const onClose = vi.fn();
    render(<GuestDialogue guest={guest()} onClose={onClose} />);
    fireEvent.click(screen.getByTestId("guest-dialogue-layer"));
    expect(onClose).not.toHaveBeenCalled();
    await settled();
    fireEvent.click(screen.getByTestId("guest-dialogue-layer"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it.each(["Enter", " ", "Escape"])("[PRES-10] the key %j closes it", async (key) => {
    const onClose = vi.fn();
    render(<GuestDialogue guest={guest()} onClose={onClose} />);
    await settled();
    fireEvent.keyDown(window, { key });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("the tap layers over the game", () => {
  it("[PRES-10] the guest dialogue's layer carries the class that turns off the tap highlight and the text selection", () => {
    render(<GuestDialogue guest={guest()} onClose={vi.fn()} />);
    expect(screen.getByTestId("guest-dialogue-layer")).toHaveClass("game-tap-layer");
  });
});
