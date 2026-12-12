// The runs of `npm run lint`: ESLint once per workspace, then once for the rest of the repository (the scripts, the
// end-to-end tests, the configuration), one after the other. One `eslint .` over the whole monorepo loads the type
// information of every TypeScript project at once (type-checked rules) and runs out of memory in the devcontainer
// (decided 2026-12-12). Together the runs check exactly the files `eslint .` checks.

/** One ESLint run: the paths it lints and the workspaces it leaves to their own run. */
export interface LintRun {
  name: string;
  args: string[];
}

/**
 * The runs for the given workspaces (the `workspaces` of the root package.json), in order; `extra` (e.g. `--fix`)
 * goes to every run.
 */
export function lintRuns(workspaces: readonly string[], extra: readonly string[] = []): LintRun[] {
  const common = ["--max-warnings", "0", ...extra];
  return [
    ...workspaces.map((workspace) => ({ name: workspace, args: [workspace, ...common] })),
    {
      name: "root",
      args: [
        ".",
        ...workspaces.flatMap((workspace) => ["--ignore-pattern", `${workspace}/`]),
        ...common,
      ],
    },
  ];
}
