// node scripts/lint/cli.ts [ESLint options, e.g. --fix]
//
// `npm run lint`: ESLint with no warnings allowed, run once per workspace and once for the rest of the repository, one
// after the other, so that only one TypeScript project's type information is in memory at a time (targets.ts). Every
// run runs; the exit code says whether all passed.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { lintRuns } from "./targets.ts";

const { workspaces } = JSON.parse(readFileSync("package.json", "utf8")) as {
  workspaces: string[];
};

const failed: string[] = [];
for (const run of lintRuns(workspaces, process.argv.slice(2))) {
  const started = Date.now();
  console.log(`lint: ${run.name} …`);
  const result = spawnSync("npx", ["eslint", ...run.args], { stdio: "inherit" });
  const seconds = Math.round((Date.now() - started) / 1000);
  if (result.status === 0) console.log(`lint: ${run.name} passed (${String(seconds)} s)`);
  else {
    failed.push(run.name);
    console.log(`lint: ${run.name} failed (${String(seconds)} s)`);
  }
}
if (failed.length > 0) {
  console.error(`lint: failed: ${failed.join(", ")}.`);
  process.exit(1);
}
console.log("lint: all passed.");
