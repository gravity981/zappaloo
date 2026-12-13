import { describe, expect, it } from "vitest";
import { runSteps, type Step } from "./run.ts";

const steps: Step[] = ["Prettier", "ESLint", "tsc in shared", "Related unit tests"].map((name) => ({
  name,
  command: "true",
  args: [],
}));

describe("running the checks before a commit", () => {
  it("stops at the first failed step and names the steps it skipped", () => {
    const ran: string[] = [];
    const result = runSteps(
      steps,
      (step) => {
        ran.push(step.name);
        return step.name !== "ESLint";
      },
      false,
    );
    expect(ran).toEqual(["Prettier", "ESLint"]);
    expect(result).toEqual({
      failed: ["ESLint"],
      skipped: ["tsc in shared", "Related unit tests"],
    });
  });

  it("runs every step with --all and reports every failure", () => {
    const ran: string[] = [];
    const result = runSteps(
      steps,
      (step) => {
        ran.push(step.name);
        return step.name === "tsc in shared";
      },
      true,
    );
    expect(ran).toHaveLength(4);
    expect(result).toEqual({
      failed: ["Prettier", "ESLint", "Related unit tests"],
      skipped: [],
    });
  });

  it("runs every step when all pass", () => {
    expect(runSteps(steps, () => true, false)).toEqual({ failed: [], skipped: [] });
  });
});
