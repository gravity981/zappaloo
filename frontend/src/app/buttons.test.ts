// Hover and pressed feedback for every button of the website and the admin area (WEB-15; UX mock,
// decision "Hover and pressed feedback"). The shared styles are parsed into rules, and one element
// of every kind of button is checked against the selectors of their :hover and :active rules. A
// pressed state itself cannot be seen in a unit test; it is looked at on the desktop and the iPhone.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

interface Rule {
  selectors: string[];
  style: CSSStyleDeclaration;
  media: string[];
}

/** The value, or a failed test that names what was missing. */
function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`missing: ${what}`);
  return value;
}

/** The style rules of a stylesheet, flattened, each with the media conditions it stands in. */
function rules(file: string): Rule[] {
  const style = document.createElement("style");
  style.textContent = readFileSync(join(import.meta.dirname, file), "utf8");
  document.head.append(style);
  const out: Rule[] = [];
  const walk = (list: CSSRuleList, media: string[]) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) walk(rule.cssRules, [...media, rule.media.mediaText]);
      else if (rule instanceof CSSStyleRule)
        out.push({ selectors: split(rule.selectorText), style: rule.style, media });
    }
  };
  walk(must(style.sheet, `the stylesheet of ${file}`).cssRules, []);
  style.remove();
  return out;
}

/** A selector list split at its top-level commas (not those inside `:is()` or `:not()`). */
function split(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === "(") depth++;
    else if (list[i] === ")") depth--;
    else if (list[i] === "," && depth === 0) {
      parts.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(list.slice(start).trim());
  return parts;
}

const HOVER = "(hover: hover)";
const MOTION = "(prefers-reduced-motion: no-preference)";
const SHADES = ["background", "background-color", "border-color", "border-bottom-color", "color"];

/** Whether the element is the one a selector with `state` styles, the state left out. */
function styles(el: Element, selector: string, state: ":hover" | ":active"): boolean {
  if (!selector.includes(state)) return false;
  return el.matches(selector.replaceAll(":hover", "").replaceAll(":active", ""));
}
const changesShade = (rule: Rule) => SHADES.some((p) => rule.style.getPropertyValue(p) !== "");
const moves = (rule: Rule) => !["", "none"].includes(rule.style.getPropertyValue("transform"));

// One element of every kind of button, in the frames the styles expect.
const FIXTURE = `
  <div class="admin">
    <nav class="admin-nav"><a href="/admin/x" data-kind="admin menu">Gäste</a></nav>
    <button class="btn" data-kind="button">Speichern</button>
    <a class="btn sm" href="/x" data-kind="link as button">Spiel</a>
    <label class="btn soft sm" data-kind="file button">Datei</label>
    <button class="btn soft sm" data-kind="soft button">Ändern</button>
    <button class="btn ghost" data-kind="ghost button">Abbrechen</button>
    <button class="btn danger sm" data-kind="danger button">Löschen</button>
    <button class="btn soft sm hold" data-kind="hold button">Halten</button>
    <button class="chip" data-kind="chip">Frau</button>
    <button class="chip small" aria-pressed="true" data-kind="chosen chip">Mann</button>
    <button class="iconbtn" data-kind="icon button">×</button>
    <div class="subtabs"><button data-kind="tab">Karten</button></div>
    <button class="switch" role="switch" aria-checked="false" data-kind="switch"></button>
    <button class="switch" role="switch" aria-checked="true" data-kind="switch on"></button>
    <ul class="list"><li class="li li-row" data-kind="list row"><a class="li-main" href="/x">Seite</a></li></ul>
    <ul class="list"><li><button class="li" data-kind="list row button">Gruppe</button></li></ul>
  </div>
  <div class="guest">
    <header class="guest-site-head">
      <nav class="site-nav"><a href="/programme" data-kind="site navigation">Programm</a></nav>
      <a class="site-avatar" href="/profile" data-kind="profile link">AB</a>
    </header>
    <div class="figure-grid"><button class="figure"><canvas class="figure-img" data-kind="figure tile"></canvas></button></div>
  </div>
  <div class="waiting">
    <div class="waiting-menu"><a href="/profile" data-kind="waiting menu link">Profil</a><button data-kind="waiting menu button">Ausloggen</button></div>
    <div class="waiting-hint"><button data-kind="waiting hint button">×</button></div>
    <a class="waiting-button" href="/rsvp" data-kind="waiting main button">Jetzt anmelden</a>
  </div>`;

describe("hover and pressed feedback (WEB-15)", () => {
  let all: Rule[];
  let kinds: HTMLElement[];
  beforeAll(() => {
    all = [...rules("ui.css"), ...rules("../waiting/waiting.css")];
    document.body.innerHTML = FIXTURE;
    kinds = Array.from(document.querySelectorAll<HTMLElement>("[data-kind]"));
  });
  const name = (el: Element) => el.getAttribute("data-kind");

  it("[WEB-15] every kind of button has a hover state on devices with one and a pressed state on all", () => {
    for (const el of kinds) {
      const hover = all.filter(
        (r) => changesShade(r) && r.selectors.some((s) => styles(el, s, ":hover")),
      );
      const press = all.filter(
        (r) => changesShade(r) && r.selectors.some((s) => styles(el, s, ":active")),
      );
      expect(hover.length, `${name(el)} has a hover state`).toBeGreaterThan(0);
      expect(press.length, `${name(el)} has a pressed state`).toBeGreaterThan(0);
      for (const r of press) expect(r.media, `${name(el)} is pressed on every device`).toEqual([]);
    }
  });

  it("[WEB-15] no hover state outside (hover: hover), so none stays on after a tap", () => {
    const loose = all.filter(
      (r) => !r.media.includes(HOVER) && r.selectors.some((s) => s.includes(":hover")),
    );
    expect(loose.map((r) => r.selectors.join(", "))).toEqual([]);
  });

  it("[WEB-15] a disabled button shows neither state", () => {
    const buttons = kinds.filter((el) => el.closest("button") !== null);
    expect(buttons.length).toBeGreaterThan(10);
    for (const el of buttons) {
      const button = must(el.closest("button"), "the button");
      button.disabled = true;
      const states = all.filter((r) =>
        r.selectors.some((s) => styles(el, s, ":hover") || styles(el, s, ":active")),
      );
      expect(
        states.map((r) => r.selectors.join(", ")),
        `${name(el)} disabled`,
      ).toEqual([]);
      button.disabled = false;
    }
  });

  it("[WEB-15] a press moves the button only without prefers-reduced-motion", () => {
    const moving = all.filter((r) => moves(r) && r.selectors.some((s) => s.includes(":active")));
    expect(moving.length).toBeGreaterThan(0);
    // Switched on for those who want motion, not undone afterwards (an override can lose on specificity).
    for (const r of moving) expect(r.media, r.selectors.join(", ")).toEqual([MOTION]);
  });

  it("[WEB-15] the hold button gets the shade but keeps still, so a long press is not cancelled", () => {
    const hold = must(document.querySelector('[data-kind="hold button"]'), "the hold button");
    const pressing = all.filter((r) => r.selectors.some((s) => styles(hold, s, ":active")));
    expect(pressing.some(changesShade)).toBe(true);
    expect(pressing.filter(moves).map((r) => r.selectors.join(", "))).toEqual([]);
  });
});
