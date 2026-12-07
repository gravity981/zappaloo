// @vitest-environment jsdom
// A tap on a speech bubble (PRES-10, story 6.4h): the bubble has no cross any more; a click, Enter or Space is a tap.
import { describe, expect, it, vi } from "vitest";
import { BubbleLayer } from "./bubble-layer.ts";
import type { BubbleView } from "./bubble-layer.ts";

const view: BubbleView = {
  id: "g1",
  name: "Anna",
  compact: false,
  x: 10,
  y: 20,
  width: 120,
  height: 50,
  maxWidth: 200,
  tail: 20,
};

describe("a speech bubble", () => {
  it("[PRES-10] has no cross, and a click or Enter or Space on it is a tap", () => {
    const parent = document.createElement("div");
    document.body.append(parent);
    const onTap = vi.fn();
    const layer = new BubbleLayer(parent, { onTap });
    layer.update([view]);
    const bubble = parent.querySelector<HTMLElement>("[data-testid=guest-bubble]");
    expect(parent.querySelector("button")).toBeNull();
    bubble?.click();
    bubble?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    bubble?.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(3);
    expect(onTap).toHaveBeenCalledWith("g1");
    layer.destroy();
    parent.remove();
  });
});
