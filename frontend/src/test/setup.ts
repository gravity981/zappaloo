// Setup for frontend component tests (jsdom).
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

// `findBy*` and `waitFor` give up after one second by default. A full run has 160 test files at once on the machine,
// and a rendering that takes a second there made the same few tests fail now and then; on CI even five seconds were
// not always enough (spec/test-strategy.md 8.8). It stays well below the test timeout of 30 seconds.
// The limit only decides how long a test that really fails waits; a passing one does not wait for it.
configure({ asyncUtilTimeout: 15_000 });

afterEach(() => {
  cleanup();
});

// jsdom does not scroll; a page that scrolls a section into view (the profile's "#anmeldung", "#erfolge") does nothing there.
if (typeof Element !== "undefined") Element.prototype.scrollIntoView = () => undefined;
