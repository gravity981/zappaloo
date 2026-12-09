// The date and the date-and-time fields take `15.05.2027` and `12.06.2027 18:30`: they need the
// normal keyboard, because the number pad of iOS has no ".", space or ":" (story 6.5j).
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { DateField } from "./DateField.tsx";
import { DateTimeField } from "./DateTimeField.tsx";

beforeAll(async () => {
  await initI18n();
});

describe("the date and time fields", () => {
  it("[PRES-05][INV-04][RSVP-04][ACS-13] the date field does not ask for the number pad", () => {
    render(<DateField name="d" label="Datum" />);
    const field = screen.getByLabelText("Datum");
    expect(field.getAttribute("type")).toBe("text");
    expect(field.hasAttribute("inputmode")).toBe(false);
  });

  it("[PRES-05][INV-04][RSVP-04][ACS-13] the date and time field does not ask for the number pad", () => {
    render(<DateTimeField name="dt" label="Zeitpunkt" />);
    const field = screen.getByLabelText("Zeitpunkt");
    expect(field.getAttribute("type")).toBe("text");
    expect(field.hasAttribute("inputmode")).toBe(false);
  });
});
