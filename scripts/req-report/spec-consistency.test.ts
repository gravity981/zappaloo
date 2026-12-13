// Checks the real spec files, so that an edit that breaks the requirement
// report's parsing (or makes the lists inconsistent) fails in CI right away.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildReport } from "./report.ts";
import {
  checkEpicStatuses,
  parseEpicHeader,
  parseEpics,
  parseNotImplemented,
  parseRequirementFiles,
  parseRequirements,
  parseRoadmap,
} from "./spec.ts";

const specDir = join(import.meta.dirname, "../../spec");
const read = (file: string) => readFileSync(join(specDir, file), "utf8");
const epicsDir = join(specDir, "backlog/epics");

describe("the project spec", () => {
  const requirementsDir = join(specDir, "requirements");
  const requirements = parseRequirementFiles(
    readdirSync(requirementsDir)
      .filter((name) => name.endsWith(".md"))
      .map((name) => ({ name, markdown: readFileSync(join(requirementsDir, name), "utf8") })),
  );
  const notImplemented = parseNotImplemented(read("test-strategy.md"));
  const epics = parseEpics(
    readdirSync(epicsDir)
      .filter((name) => name.endsWith(".md"))
      .map((name) => ({ name, markdown: readFileSync(join(epicsDir, name), "utf8") })),
  );

  it("has requirement tables without parse errors", () => {
    expect(requirements.errors).toEqual([]);
    expect(requirements.value.length).toBeGreaterThan(0);
  });

  it("keeps no requirement row in sw-architecture.md (the tables are in spec/requirements/ since story 7.3h)", () => {
    expect(parseRequirements(read("sw-architecture.md")).value.map((r) => r.id)).toEqual([]);
  });

  it("lists every requirement file in the index of spec/requirements/", () => {
    const index = read("requirements/README.md");
    const prefixes = [...new Set(requirements.value.map((r) => r.prefix))];
    for (const prefix of prefixes)
      expect(index, prefix).toContain(`| [${prefix}](${prefix.toLowerCase()}.md) |`);
  });

  it("has a consistent not-yet-implemented list", () => {
    expect(notImplemented.errors).toEqual([]);
  });

  it("plans epics 1 to 12, with 3.5, 3.9, 5.1 – 5.4, 6.1 – 6.5, 7.1 – 7.4, 7.9 inserted", () => {
    expect(epics.errors).toEqual([]);
    expect(epics.value.map((e) => e.number)).toEqual([
      1, 2, 3, 3.5, 3.9, 4, 5, 5.1, 5.2, 5.3, 5.4, 6, 6.1, 6.2, 6.3, 6.4, 6.5, 7, 7.1, 7.2, 7.3,
      7.4, 7.9, 8, 9, 10, 11, 12,
    ]);
  });

  it("lists only active requirements as not implemented, and plans every active requirement in an epic", () => {
    const report = buildReport({
      requirements: requirements.value,
      notImplemented: notImplemented.value.ids,
      epics: epics.value,
      tests: [],
    });
    const listErrors = report.errors.filter((e) => !e.includes("has no passing test"));
    expect(listErrors).toEqual([]);
    expect(report.warnings.filter((w) => w.includes("not planned in any epic"))).toEqual([]);
  });

  it("keeps the statuses and dependencies of the epics consistent with each other and the roadmap", () => {
    const headers = readdirSync(epicsDir)
      .filter((name) => name.endsWith(".md"))
      .map((name) => {
        const markdown = readFileSync(join(epicsDir, name), "utf8");
        const header = parseEpicHeader(markdown) ?? { status: "(no header table)", dependsOn: [] };
        return { number: parseEpics([{ name, markdown }]).value[0]?.number ?? -1, ...header };
      });
    expect(checkEpicStatuses(headers, parseRoadmap(read("backlog/roadmap.md")))).toEqual([]);
  });
});

describe("flaky end-to-end tests (test-strategy.md 8.8)", () => {
  const e2eDir = join(specDir, "../e2e");
  /** The files of the tests that end their title with `@flaky`, one entry per test. */
  const tagged = readdirSync(e2eDir)
    .filter((name) => name.endsWith(".spec.ts"))
    .flatMap((name) => {
      const count = (readFileSync(join(e2eDir, name), "utf8").match(/@flaky"/g) ?? []).length;
      return Array.from({ length: count }, () => `e2e/${name}`);
    })
    .sort();
  const section = read("test-strategy.md").split("### 8.8 Flaky end-to-end tests")[1] ?? "";
  const listed = [...section.matchAll(/^\| `(e2e\/[^`]+)` \|/gm)].map((match) => match[1]).sort();

  it("[OPS-19] lists every @flaky test, and only those", () => {
    expect(listed).toEqual(tagged);
  });
});
