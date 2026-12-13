// Running the checks before a commit (spec/test-strategy.md 8.2): the steps run in their order, the cheapest first, and
// the run stops at the first one that fails, because any fix runs every step again anyway (a pass is remembered only for
// the exact content of the files, cache.ts). With `all` every step runs, to see every failure at once.

export interface Step {
  name: string;
  command: string;
  args: string[];
}

export interface RunResult {
  failed: string[];
  /** The steps not run because an earlier one failed. */
  skipped: string[];
}

/** Runs the steps with `run` (true: the step passed) and stops after the first failure unless `all` is set. */
export function runSteps(
  steps: readonly Step[],
  run: (step: Step) => boolean,
  all: boolean,
): RunResult {
  const failed: string[] = [];
  for (const [index, step] of steps.entries()) {
    if (run(step)) continue;
    failed.push(step.name);
    if (!all) return { failed, skipped: steps.slice(index + 1).map((next) => next.name) };
  }
  return { failed, skipped: [] };
}
