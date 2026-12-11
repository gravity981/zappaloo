// The edge indicators as buttons over the game canvas (GAME-26). The layout and the rules are in indicators.ts; this
// only puts the buttons in place. They are HTML rather than part of the canvas, because their touch area is a size in
// CSS pixels (at least 44 × 44) whatever the pixel ratio of the canvas, and a button can be named for screen readers.
import {
  INDICATOR_TOUCH_SIZE,
  LABEL_GAP,
  type IndicatorSymbol,
  type LabelSide,
} from "./indicators.ts";
import {
  DIALOG_ICON,
  INFO_ICON,
  MINIGAME_ICON,
  PORTAL_ICON,
  UNASSIGNED_ICON,
  type IconNode,
} from "./edge-indicator-icons.ts";

export interface IndicatorView {
  /** A key that stays the same for the same object. */
  id: string;
  kind: "object" | "portal";
  /** The symbol of an object or NPC by its action (a portal has its arrow). */
  symbol: IndicatorSymbol;
  /** The text beside the indicator: the name of the object, or the host's word for a portal. */
  label: string;
  /** The side of the circle the label is on, and the most width it may take (0: no room for a label). */
  side: LabelSide;
  labelWidth: number;
  /** The centre of the indicator in the game view, in CSS pixels. */
  x: number;
  y: number;
  /** The direction to the object in radians, 0 being to the right and positive turning down. */
  angle: number;
}

const SVG = "http://www.w3.org/2000/svg";

function svg(name: string, attributes: Record<string, string>): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

/** The picture of an indicator: a dark round button with a white outline, its symbol and a pointer towards the object. */
function picture(view: IndicatorView): SVGElement {
  const root = svg("svg", {
    width: "44",
    height: "44",
    viewBox: "-22 -22 44 44",
    "aria-hidden": "true",
  });
  root.style.display = "block";
  root.style.overflow = "visible";
  root.append(
    svg("circle", { r: "18", fill: "rgba(34,34,34,0.88)", stroke: "#fff", "stroke-width": "2" }),
  );
  const turning = svg("g", { transform: `rotate(${String((view.angle * 180) / Math.PI)})` });
  // The pointer: a small white triangle outside the circle, towards the object.
  turning.append(svg("path", { d: "M27 0 L19 -6 L19 6 Z", fill: "#fff" }));
  root.append(turning);
  // The symbol stays upright whatever the direction of the pointer.
  root.append(symbol(view.symbol));
  return root;
}

const ICONS: Record<IndicatorSymbol, readonly IconNode[]> = {
  unassigned: UNASSIGNED_ICON,
  info: INFO_ICON,
  dialog: DIALOG_ICON,
  minigame: MINIGAME_ICON,
  portal: PORTAL_ICON,
};

/** A Lucide icon drawn as strokes: its 24-point grid is scaled to fit the circle and centred on it. */
function icon(nodes: readonly IconNode[], color: string, scale: number): SVGElement {
  const group = svg("g", {
    transform: `scale(${String(scale)}) translate(-12 -12)`,
    fill: "none",
    stroke: color,
    "stroke-width": "2.2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  });
  for (const [element, attributes] of nodes) group.append(svg(element, { ...attributes }));
  return group;
}

/** The symbol of an indicator, white on the dark button. */
function symbol(kind: IndicatorSymbol): SVGElement {
  return icon(ICONS[kind], "#fff", 0.82);
}

/**
 * The label beside an indicator: black text on white, as wide as its text needs up to what the layout reserved for it.
 * A longer text wraps onto up to three lines; only what is beyond them is cut off.
 */
function label(view: IndicatorView): HTMLSpanElement {
  const text = document.createElement("span");
  text.textContent = view.label;
  text.style.cssText =
    `box-sizing:border-box;width:max-content;max-width:${String(view.labelWidth)}px;overflow:hidden;` +
    "display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow-wrap:normal;" +
    "padding:2px 8px;border-radius:6px;background:#fff;color:#000;" +
    "font:600 12px/1.3 system-ui,sans-serif;box-shadow:0 0 0 1px rgba(0,0,0,.3),1px 1px 0 1px rgba(0,0,0,.2)";
  return text;
}

/** The buttons of the edge indicators over a game canvas. */
export class EdgeIndicatorLayer {
  readonly #parent: HTMLElement;
  readonly #onTap: (id: string) => void;
  readonly #buttons = new Map<string, { button: HTMLButtonElement; key: string }>();
  #hidden = false;

  constructor(parent: HTMLElement, onTap: (id: string) => void) {
    this.#parent = parent;
    this.#onTap = onTap;
    if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
  }

  /** Hides all indicators, as while a page is open above the game (GAME-11), or shows those of the last update again. */
  setHidden(hidden: boolean): void {
    this.#hidden = hidden;
    for (const { button } of this.#buttons.values()) this.#show(button);
  }

  /**
   * Shows or hides a button. The `hidden` attribute alone does not do it: the button's own `display: flex` wins over
   * the attribute's, so the display is set too.
   */
  #show(button: HTMLButtonElement): void {
    button.hidden = this.#hidden;
    button.style.display = this.#hidden ? "none" : "flex";
  }

  /** Shows exactly these indicators, creating, moving and removing buttons as needed. */
  update(views: readonly IndicatorView[]): void {
    const keep = new Set(views.map((view) => view.id));
    for (const [id, entry] of this.#buttons) {
      if (keep.has(id)) continue;
      entry.button.remove();
      this.#buttons.delete(id);
    }
    for (const view of views) {
      let entry = this.#buttons.get(view.id);
      if (entry === undefined) {
        entry = { button: this.#create(view), key: "" };
        this.#buttons.set(view.id, entry);
        this.#parent.append(entry.button);
      }
      this.#show(entry.button);
      // The picture turns with the direction; the position changes every frame, the picture and the label only when
      // they must.
      const key = [Math.round(view.angle * 50), view.side, view.labelWidth, view.label].join("|");
      if (key !== entry.key) {
        entry.key = key;
        entry.button.setAttribute("aria-label", view.label);
        entry.button.style.flexDirection = view.side === "left" ? "row-reverse" : "row";
        entry.button.replaceChildren(
          ...(view.labelWidth > 0 ? [picture(view), label(view)] : [picture(view)]),
        );
      }
      const half = INDICATOR_TOUCH_SIZE / 2;
      // With the label on the left, the button ends at the circle's right edge; otherwise it starts at its left edge.
      const x =
        view.side === "left" && view.labelWidth > 0
          ? `calc(${String(Math.round(view.x))}px - 100% + ${String(half)}px)`
          : `${String(Math.round(view.x - half))}px`;
      entry.button.style.transform = `translate(${x}, ${String(Math.round(view.y - half))}px)`;
    }
  }

  destroy(): void {
    for (const { button } of this.#buttons.values()) button.remove();
    this.#buttons.clear();
  }

  #create(view: IndicatorView): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("data-testid", "edge-indicator");
    button.setAttribute("data-indicator", view.id);
    button.setAttribute("data-kind", view.kind);
    button.setAttribute("data-symbol", view.symbol);
    button.setAttribute("aria-label", view.label);
    button.style.cssText =
      `position:absolute;left:0;top:0;z-index:4;display:flex;align-items:center;gap:${String(LABEL_GAP)}px;` +
      `min-width:${String(INDICATOR_TOUCH_SIZE)}px;height:${String(INDICATOR_TOUCH_SIZE)}px;margin:0;padding:0;border:0;background:transparent;` +
      "cursor:pointer;touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent";
    button.addEventListener("click", () => {
      this.#onTap(view.id);
    });
    // A press on the button is not a press on the ground: the game's steering sees it first, in the capture phase of the window (a hold steers, GAME-52), and these events go no further, as
    // Phaser's own handling would see the press without its release, which is on this button, and then ignore every later tap on the
    // ground (the click above still runs).
    for (const type of [
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "touchstart",
      "touchend",
    ]) {
      button.addEventListener(type, (event) => {
        event.stopPropagation();
      });
    }
    return button;
  }
}
