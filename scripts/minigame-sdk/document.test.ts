import ts from "typescript";
import { describe, expect, it } from "vitest";
import { MINIGAME_ERROR_CODES, MINIGAME_METHODS } from "../../shared/src/minigame-sdk/protocol.ts";
import { SDK_TYPES_FILE, sdkDocument, sdkTypes } from "./document.ts";

/** The diagnostics of compiling `source` next to the generated declarations, in strict mode. */
function diagnose(source: string): string[] {
  const files: Record<string, string> = { [SDK_TYPES_FILE]: sdkTypes(), "game.ts": source };
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    lib: ["lib.es2024.d.ts", "lib.dom.d.ts"],
    target: ts.ScriptTarget.ES2024,
  };
  const host = ts.createCompilerHost(options);
  const read = host.readFile.bind(host);
  host.readFile = (name) => files[name] ?? read(name);
  host.fileExists = (name) => name in files || ts.sys.fileExists(name);
  host.getSourceFile = (name, version) => {
    const text = files[name] ?? read(name);
    return text === undefined ? undefined : ts.createSourceFile(name, text, version);
  };
  const program = ts.createProgram([SDK_TYPES_FILE, "game.ts"], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
}

describe("the SDK types and document (MG-16)", () => {
  it("[MG-16] the generated declaration file compiles and types a game's use of the SDK", () => {
    const game = `
      async function play(): Promise<void> {
        const session = await zappaloo.init();
        const variant: string = session.stats[0]?.variant ?? "";
        const attempt = await zappaloo.start({ variant, resume: true });
        const finished = await zappaloo.finish({ completed: true, score: 12, data: { a: 1 } });
        const best: number | null = finished.best;
        const board = await zappaloo.getLeaderboard({ variant, limit: 5 });
        const first: number | undefined = board?.entries[0]?.rank;
        await zappaloo.saveProgress({ stage: 2 });
        zappaloo.on("closing", () => undefined);
        zappaloo.exit();
        void [attempt.attemptId, best, first, session.capabilities.progress, window.zappaloo];
      }
      void play();`;
    expect(diagnose(game)).toEqual([]);
  });

  it("[MG-16] the declarations refuse a misuse", () => {
    expect(diagnose(`zappaloo.on("resized", () => undefined);`)).not.toEqual([]);
    expect(diagnose(`void zappaloo.finish({ score: 1 });`)).not.toEqual([]);
    expect(diagnose(`const code: "gone" = (null as unknown as ZappalooError).code;`)).not.toEqual(
      [],
    );
  });

  it("[MG-16][MG-19] the document names every method, every error code and the address of the script", () => {
    const document = sdkDocument();
    for (const method of [...MINIGAME_METHODS, "exit", "on"]) {
      expect(document, method).toContain(`\`${method}(`);
    }
    for (const code of MINIGAME_ERROR_CODES) expect(document, code).toContain(`| \`${code}\` |`);
    expect(document).toContain('<script src="/minigame-sdk/1/sdk.js"></script>');
    expect(document).toContain("interface ZappalooSdk");
  });
});
