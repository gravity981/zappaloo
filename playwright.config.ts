import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
/**
 * Flaky tests carry `@flaky` at the end of their title (spec/test-strategy.md, 8.8). A local run
 * leaves them out; `npm run test:e2e:flaky` runs only them, with retries, into its own reports. CI
 * runs all e2e tests in one run.
 */
const flakyRun = Boolean(process.env.E2E_FLAKY);
/** A second run in the same job (the smoke set of a pull request) writes its reports beside the first (`-smoke`). */
const reportSuffix = process.env.E2E_REPORT_SUFFIX ?? "";
const FLAKY = /@flaky/;
const PORT = 4173;
/** The game world tests; they run in the project "game" only. */
const GAME_SPEC = /game-world\.spec\.ts$/;
/** The e2e preview server has its own port, so it never meets the dev server of the game preview (5175). */
const PREVIEW_PORT = Number(process.env.ZAPPALOO_GAME_PREVIEW_PORT ?? 5185);
if (!Number.isInteger(PREVIEW_PORT) || PREVIEW_PORT < 1 || PREVIEW_PORT > 65535) {
  throw new Error("ZAPPALOO_GAME_PREVIEW_PORT must be a valid TCP port.");
}
/** A second installation that nobody has set up, for the setup test (CFG-02). */
const FRESH_PORT = 4174;
const sharedEnv = {
  APP_ENV: "test",
  // Each test comes from its own client address (X-Forwarded-For), so the rate limits
  // of one test do not block the others, which share the machine's address.
  TRUST_PROXY: "true",
  FRONTEND_DIR: "frontend/dist",
};

// End-to-end tests on desktop and mobile viewports (spec/test-strategy.md, section 2),
// against the backend serving the built frontend, as in production.
// The JSON results feed the requirement report.
export default defineConfig({
  testDir: "./e2e",
  // The installation gets the test world once, before any test (e2e/global-setup.ts).
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "./test-results",
  // Twice the default of 30 s: WebKit and parallel workers are slow on a busy machine.
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI || flakyRun ? 2 : 0,
  grep: flakyRun ? FLAKY : undefined,
  grepInvert: flakyRun || isCI ? undefined : FLAKY,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: flakyRun
          ? "reports/playwright-flaky.json"
          : `reports/playwright${reportSuffix}.json`,
      },
    ],
    [
      "html",
      {
        outputFolder: flakyRun ? "playwright-report-flaky" : `playwright-report${reportSuffix}`,
        open: "never",
      },
    ],
  ],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  webServer: [
    {
      // Fresh data directory per run; test build with the game test hook enabled. The example
      // event is set up with the CLI, as in development (CFG-07).
      command:
        "rm -rf .e2e-data && VITE_TEST_HOOKS=true npm run build -w frontend && node backend/src/cli.ts event seed-example && node backend/src/server.ts",
      url: `http://localhost:${PORT}/api/health`,
      // Always a fresh server: a server left over from an earlier run would serve an old build.
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...sharedEnv, PORT: String(PORT), DATA_DIR: ".e2e-data" },
    },
    {
      // Not set up, with the build of the first server (started in order).
      command: "rm -rf .e2e-data-fresh && node backend/src/server.ts",
      url: `http://localhost:${FRESH_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...sharedEnv, PORT: String(FRESH_PORT), DATA_DIR: ".e2e-data-fresh" },
    },
    {
      command: `./node_modules/.bin/vite game-preview --config game-preview/vite.config.ts --port ${PREVIEW_PORT}`,
      url: `http://localhost:${PREVIEW_PORT}/__game-preview/api/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: { APP_ENV: "dev" },
    },
  ],
  projects: [
    { name: "desktop-chromium", testIgnore: GAME_SPEC, use: { ...devices["Desktop Chrome"] } },
    { name: "desktop-webkit", testIgnore: GAME_SPEC, use: { ...devices["Desktop Safari"] } },
    { name: "mobile-android", testIgnore: GAME_SPEC, use: { ...devices["Pixel 7"] } },
    { name: "mobile-ios", testIgnore: GAME_SPEC, use: { ...devices["iPhone 15"] } },
    // The game tests: one browser, the tests of the file one after the other in one worker (the game is heavy:
    // software WebGL, and a busy machine slows its time, see spec/test-strategy.md 8.8). The project is listed last, so
    // that it starts when the other specs are mostly done. The tests do not depend on each other: a failure
    // retries that test alone. `npm run test:e2e:game` runs only this project.
    {
      name: "game",
      testMatch: GAME_SPEC,
      fullyParallel: false,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
