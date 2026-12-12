import { describe, expect, it } from "vitest";
import { lintRuns } from "./targets.ts";

describe("the runs of npm run lint", () => {
  it("lints each workspace in a run of its own, then the rest without the workspaces, with no warnings allowed", () => {
    expect(lintRuns(["shared", "backend"])).toEqual([
      { name: "shared", args: ["shared", "--max-warnings", "0"] },
      { name: "backend", args: ["backend", "--max-warnings", "0"] },
      {
        name: "root",
        args: [
          ".",
          "--ignore-pattern",
          "shared/",
          "--ignore-pattern",
          "backend/",
          "--max-warnings",
          "0",
        ],
      },
    ]);
  });

  it("passes extra options such as --fix to every run", () => {
    expect(lintRuns(["shared"], ["--fix"]).map((run) => run.args.at(-1))).toEqual([
      "--fix",
      "--fix",
    ]);
  });
});
